"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, FileText, Fingerprint, History, MapPin, RefreshCw, ShieldCheck } from "lucide-react";

const API=(process.env.NEXT_PUBLIC_API_BASE_URL||"http://localhost:8000").replace(/\/$/,"");
type AnyRow=Record<string, any>;
type Dossier={property:AnyRow;identifiers:AnyRow[];identity_links:AnyRow[];documents:AnyRow[];facts:AnyRow[];events:AnyRow[];notice:string};
const date=(v:string|null|undefined)=>v?new Date(v).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"Date not recorded";
const value=(v:unknown)=>v===null||v===undefined||v===""?"—":String(v);
export default function PropertyDossier(){
 const params=useParams<{id:string}>();const id=params.id;
 const [data,setData]=useState<Dossier|null>(null);const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 async function load(){setBusy(true);setError("");try{const r=await fetch(API+"/v1/properties/"+encodeURIComponent(id)+"/dossier");if(!r.ok)throw new Error("Dossier request failed ("+r.status+"): "+await r.text());setData(await r.json());}catch(e){setError(e instanceof Error?e.message:"Unable to load property dossier.");}finally{setBusy(false);}}
 useEffect(()=>{if(id)void load();},[id]);
 return <main className="dossier-shell">
 <Link href="/" className="dossier-back"><ArrowLeft size={16}/> Back to search</Link>
 <header className="dossier-header"><div><div className="dossier-eyebrow">Property intelligence · Evidence dossier</div><h1>{data?.property?.canonical_address||"Property record"}</h1><p className="dossier-id">Record ID · {id}</p></div><button className="dossier-refresh" onClick={load} disabled={busy}><RefreshCw size={16}/> Refresh</button></header>
 {error&&<div className="dossier-error"><AlertTriangle size={18}/>{error}</div>}
 {!data&&!error&&<div className="dossier-empty">{busy?"Loading evidence dossier…":"Preparing property record…"}</div>}
 {data&&<>
 <div className="dossier-notice"><ShieldCheck size={19}/><div><strong>Evidence-led record, not a title certificate</strong><span>{data.notice}</span></div></div>
 <div className="dossier-stats"><div><strong>{data.identifiers.length}</strong><span>Identifiers</span></div><div><strong>{data.documents.length}</strong><span>Source documents</span></div><div><strong>{data.facts.length}</strong><span>Extracted facts</span></div><div><strong>{data.events.length}</strong><span>Historical events</span></div></div>
 <section className="dossier-section"><div className="dossier-section-title"><Fingerprint/><div><h2>Property identity</h2><p>Identifiers are scoped to their issuing jurisdiction</p></div></div>
 {data.identifiers.length?<div className="dossier-table-wrap"><table className="dossier-table"><thead><tr><th>Identifier</th><th>Type / scheme</th><th>Jurisdiction</th><th>Validity</th><th>Assessment</th><th>Source</th></tr></thead><tbody>{data.identifiers.map((x,i)=><tr key={x.id||i}><td><strong>{value(x.raw_value||x.value)}</strong><small>Normalised: {value(x.normalized_value)}</small></td><td>{value(x.identifier_type)} · {value(x.scheme)}</td><td>{value(x.jurisdiction_name||x.jurisdiction_code)}<small>{value(x.issuing_authority)}</small></td><td>{date(x.valid_from)} – {date(x.valid_to)}</td><td><span className={"dossier-state "+x.verification_state}>{value(x.verification_state)}</span></td><td>{x.source_document_id?<Link href={"/review?document="+x.source_document_id}>Document</Link>:"—"}{x.source_page_id&&<small>Page ref: {x.source_page_id}</small>}</td></tr>)}</tbody></table></div>:<p className="dossier-muted">No identifiers recorded.</p>}
 {data.identity_links.length>0&&<div className="dossier-links"><h3>Related-record suggestions</h3>{data.identity_links.map((x,i)=><div className="dossier-link" key={x.id||i}><strong>{value(x.related_address||x.related_property_id)}</strong><span>{value(x.relationship_type)} · {value(x.review_state)} · {x.confidence==null?"No confidence score":Math.round(Number(x.confidence)*100)+"% rule score"}</span><small>Evidence link only; records are not merged.</small></div>)}</div>}</section>
 <section className="dossier-section"><div className="dossier-section-title"><FileText/><div><h2>Source documents and extracted facts</h2><p>Original documents remain the evidence source; extraction is a transcription aid</p></div></div>
 {data.documents.length?data.documents.map((d,i)=><article className="dossier-document" key={d.id}><div className="dossier-doc-head"><div><strong>{value(d.original_filename)}</strong><small>{value(d.mime_type)} · {value(d.file_size_bytes)} bytes · Uploaded {date(d.uploaded_at)}</small></div><span className="dossier-state unverified">{value(d.verification_state)}</span></div><div className="dossier-doc-meta"><span>SHA-256</span><code>{value(d.checksum_sha256)}</code><Link href={"/review?document="+d.id}>Open fact review</Link></div>
 {d.facts?.length?<div className="dossier-facts">{d.facts.map((f:AnyRow,j:number)=><div className="dossier-fact" key={f.id||j}><div><strong>{value(f.fact_key).replaceAll("_"," ")}</strong><span>{value(f.fact_type)} · Page {value(f.page_number)}</span></div><b>{value(f.raw_value)}</b><span className={"dossier-state "+f.review_state}>{value(f.review_state)}</span>{f.source_quote&&<blockquote>{f.source_quote}</blockquote>}</div>)}</div>:<p className="dossier-muted">No extracted candidate facts recorded.</p>}</article>):<p className="dossier-muted">No source documents linked to this property.</p>}</section>
 <section className="dossier-section"><div className="dossier-section-title"><History/><div><h2>Historical event timeline</h2><p>Chronology of recorded events and named participants</p></div></div>
 {data.events.length?<div className="dossier-timeline">{data.events.map((e,i)=><article className="dossier-event" key={e.id}><div className="dossier-event-marker"/><div className="dossier-event-card"><div className="dossier-event-top"><strong>{value(e.event_type).replaceAll("_"," ")}{e.event_subtype?" · "+e.event_subtype:""}</strong><span className={"dossier-state "+e.review_state}>{value(e.review_state)}</span></div><p>{date(e.effective_date||e.event_date)} · Registration {value(e.registration_number)} · {date(e.registration_date)}</p>{e.party_name&&<div className="dossier-party">Recorded party field: {e.party_name}</div>}{e.participants?.length>0&&<div className="dossier-participants">{e.participants.map((p:AnyRow,j:number)=><span key={j}>{p.name} <b>{p.role.replaceAll("_"," ")}</b></span>)}</div>}{e.source_quote&&<blockquote>{e.source_quote}</blockquote>}<small>Evidence: {e.source_document_id?<Link href={"/review?document="+e.source_document_id}>Source document</Link>:"No document linked"}{e.source_page_id?" · Page reference available":""} · {value(e.verification_state)}</small></div></article>)}</div>:<p className="dossier-muted">No historical events recorded.</p>}
 <p className="dossier-caution">A named participant or recorded party is not necessarily the current owner. Review status does not itself establish legal title.</p></section>
 </>}
 </main>;
}
