import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { SourceAccessMethod } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { assertSourceEligible } from "../lib/discovery/source-policy";
import { detectNameScript, normalizeGeographyName } from "../lib/discovery/name-normalization";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_VILLAGES = 10_000;
type Alias = { name: string; language: string; script?: string };
type Place = { code: string; nameEnglish: string; nameLocal?: string; aliases?: Alias[] };
type DistrictFile = {
 _templateOnly?: boolean; sourceRegistryId: string; accessMethod: SourceAccessMethod;
 authorizationReference?: string; retrievedAt: string; sourcePublishedAt?: string;
 state: Place; district: Place & { talukas: Array<Place & { villages: Place[] }> };
};
const clean=(v:unknown,label:string,max=180):string=>{
 if(typeof v!=="string"||!v.trim()||v.trim().length>max) throw new Error(label+" is required (max "+max+" characters).");
 return v.trim();
};
const date=(v:unknown,label:string):Date=>{
 if(typeof v!=="string"||Number.isNaN(Date.parse(v))) throw new Error(label+" must be an ISO date.");
 return new Date(v);
};
function validatePlace(p:Place,label:string) {
 clean(p.code,label+".code",30); clean(p.nameEnglish,label+".nameEnglish");
 if(p.nameLocal) clean(p.nameLocal,label+".nameLocal");
 if(p.aliases!==undefined&&!Array.isArray(p.aliases)) throw new Error(label+".aliases must be an array.");
 for(const a of p.aliases??[]){clean(a.name,label+".alias.name");clean(a.language,label+".alias.language",16);}
}
function aliases(p:Place):Alias[] {
 const list:Alias[]=[
  {name:p.nameEnglish,language:"en",script:"Latin"},
  ...(p.nameLocal?[{name:p.nameLocal,language:"mr",script:detectNameScript(p.nameLocal)}]:[]),
  ...(p.aliases??[])
 ];
 const seen=new Set<string>();
 return list.filter(a=>{const key=a.language.toLowerCase()+":"+normalizeGeographyName(a.name);if(seen.has(key))return false;seen.add(key);return true;});
}
async function saveExternalCode(tx:any, batchId:string, sourceRegistryId:string, retrievedAt:Date, entityType:"STATE"|"DISTRICT"|"TALUKA"|"VILLAGE", code:string, parent:Record<string,string>) {
 const data={
  sourceSystem:"MH_LGD",entityType,code,sourceRegistryId,sourceBatchId:batchId,retrievedAt,...parent
 };
 await tx.geographyExternalCode.upsert({
  where:{sourceSystem_entityType_code:{sourceSystem:"MH_LGD",entityType,code}},
  create:data,
  update:{sourceBatchId:batchId,retrievedAt,...parent}
 });
}
async function saveAliases(tx: any,batchId:string,sourceRegistryId:string,parent:Record<string,string>,p:Place) {
 for(const a of aliases(p)){
  const normalizedName=normalizeGeographyName(a.name),language=a.language.toLowerCase();
  const where={...parent,language,normalizedName};
  const found=await tx.geographyAlias.findFirst({where});
  if(!found) await tx.geographyAlias.create({data:{
   ...parent,sourceRegistryId,sourceBatchId:batchId,language,
   script:a.script??detectNameScript(a.name),name:a.name,normalizedName
  }});
 }
}
async function main(){
 const path=process.argv[2],operator=process.env.IMPORT_OPERATOR_ID?.trim();
 if(!path) throw new Error("Usage: npm run db:import-geography -- /secure/path/district.json");
 if(!operator) throw new Error("IMPORT_OPERATOR_ID must identify the authorised operator.");
 const bytes=await readFile(path);
 if(bytes.byteLength>MAX_BYTES) throw new Error("Geography file exceeds 10 MiB.");
 const f=JSON.parse(bytes.toString("utf8")) as DistrictFile;
 if(f._templateOnly) throw new Error("The example template cannot be imported.");
 clean(f.sourceRegistryId,"sourceRegistryId",100);
 const retrievedAt=date(f.retrievedAt,"retrievedAt");
 const sourcePublishedAt=f.sourcePublishedAt?date(f.sourcePublishedAt,"sourcePublishedAt"):null;
 validatePlace(f.state,"state");validatePlace(f.district,"district");
 if(!Array.isArray(f.district.talukas)||!f.district.talukas.length) throw new Error("district.talukas must be non-empty.");
 let villages=0;
 for(const [i,t] of f.district.talukas.entries()){
  validatePlace(t,"taluka "+(i+1));
  if(!Array.isArray(t.villages)) throw new Error("Every taluka requires villages array.");
  villages+=t.villages.length;
  for(const [j,v] of t.villages.entries()) validatePlace(v,"village "+(j+1));
 }
 if(!villages||villages>MAX_VILLAGES) throw new Error("District file must contain 1 to "+MAX_VILLAGES+" villages.");
 if((f.accessMethod==="CUSTOMER_UPLOAD"||f.accessMethod==="CUSTOMER_AUTHORISATION")&&!f.authorizationReference) throw new Error("Customer data requires authorisationReference.");
 const registry=await prisma.sourceRegistry.findUnique({where:{id:f.sourceRegistryId}});
 if(!registry) throw new Error("Geography source registry entry not found.");
 assertSourceEligible(registry);
 if(registry.recordCategory!=="GEOGRAPHY_MASTER") throw new Error("Source category must be GEOGRAPHY_MASTER.");
 if(registry.accessMethod!==f.accessMethod) throw new Error("Access method does not match approved registry.");
 if(registry.stateCode&&registry.stateCode!==f.state.code) throw new Error("State code does not match approved registry.");
 const payloadHash=createHash("sha256").update(bytes).digest("hex");
 const result=await prisma.$transaction(async tx=>{
  const batch=await tx.geographyImportBatch.create({data:{
   sourceRegistryId:registry.id,accessMethod:f.accessMethod,authorizationReference:f.authorizationReference,
   importedBy:operator,payloadHash,stateCode:f.state.code,districtCode:f.district.code,
   sourcePublishedAt,retrievedAt,recordCount:2+f.district.talukas.length+villages
  }});
  const state=await tx.state.upsert({where:{code:f.state.code},
   create:{code:f.state.code,name:f.state.nameEnglish,sourceBatchId:batch.id},
   update:{name:f.state.nameEnglish,sourceBatchId:batch.id}});
  await saveAliases(tx,batch.id,registry.id,{stateId:state.id},f.state);\n  await saveExternalCode(tx,batch.id,registry.id,retrievedAt,"STATE",f.state.code,{stateId:state.id});
  const district=await tx.district.upsert({where:{stateId_code:{stateId:state.id,code:f.district.code}},
   create:{stateId:state.id,code:f.district.code,name:f.district.nameEnglish,sourceBatchId:batch.id},
   update:{name:f.district.nameEnglish,sourceBatchId:batch.id}});
  await saveAliases(tx,batch.id,registry.id,{districtId:district.id},f.district);\n  await saveExternalCode(tx,batch.id,registry.id,retrievedAt,"DISTRICT",f.district.code,{districtId:district.id,stateId:state.id});
  for(const t of f.district.talukas){
   const taluka=await tx.taluka.upsert({where:{districtId_code:{districtId:district.id,code:t.code}},
    create:{districtId:district.id,code:t.code,name:t.nameEnglish,sourceBatchId:batch.id},
    update:{name:t.nameEnglish,sourceBatchId:batch.id}});
   await saveAliases(tx,batch.id,registry.id,{talukaId:taluka.id},t);\n   await saveExternalCode(tx,batch.id,registry.id,retrievedAt,"TALUKA",t.code,{talukaId:taluka.id,districtId:district.id,stateId:state.id});
   for(const v of t.villages){
    const village=await tx.village.upsert({where:{talukaId_localCode:{talukaId:taluka.id,localCode:v.code}},
     create:{talukaId:taluka.id,localCode:v.code,name:v.nameEnglish,language:"en",sourceBatchId:batch.id},
     update:{name:v.nameEnglish,language:"en",sourceBatchId:batch.id}});
    await saveAliases(tx,batch.id,registry.id,{villageId:village.id},v);\n    await saveExternalCode(tx,batch.id,registry.id,retrievedAt,"VILLAGE",v.code,{villageId:village.id,talukaId:taluka.id,districtId:district.id,stateId:state.id});
   }
  }
  return {batchId:batch.id,stateCode:f.state.code,districtCode:f.district.code,talukaCount:f.district.talukas.length,villageCount:villages};
 },{maxWait:10000,timeout:180000});
 process.stdout.write(JSON.stringify({ok:true,...result})+"\n");
}
main().catch((e:unknown)=>{process.stderr.write("Geography import failed: "+(e instanceof Error?e.message:"unknown error")+"\n");process.exitCode=1;}).finally(async()=>prisma.$disconnect());
