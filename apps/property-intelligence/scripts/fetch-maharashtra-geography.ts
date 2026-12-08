import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const BASE = "http://115.124.105.220/API";
const OUTPUT = process.argv[2] ?? "./data/maharashtra-geography-snapshots";
const MAX_RESPONSE_BYTES = 15 * 1024 * 1024;
const CONCURRENCY = 3;

type Raw = Record<string, unknown>;
type Place = { code: string; nameEnglish: string; nameLocal?: string };

function str(value: unknown, field: string): string {
  if (typeof value !== "string" && typeof value !== "number") throw new Error(`Invalid ${field}`);
  const result = String(value).trim();
  if (!result || result.length > 180) throw new Error(`Invalid ${field}`);
  return result;
}
function array(value: unknown, label: string): Raw[] {
  if (!Array.isArray(value)) throw new Error(`${label} response is not an array`);
  return value as Raw[];
}
async function postJson(path: string, params: Record<string, string> = {}): Promise<unknown> {
  const url = new URL(`${BASE}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    method: "POST",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > MAX_RESPONSE_BYTES) throw new Error(`${path} exceeded response-size limit`);
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}
async function postList(path: string, params: Record<string, string> = {}): Promise<Raw[]> {
  return array(await postJson(path, params), path);
}
function place(row: Raw, codeKey: string, englishKey: string, localKey: string): Place {
  return {
    code: str(row[codeKey], codeKey),
    nameEnglish: str(row[englishKey], englishKey),
    ...(row[localKey] ? { nameLocal: str(row[localKey], localKey) } : {})
  };
}
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  }));
  return results;
}

async function main() {
  if (process.env.ALLOW_MH_MASTER_HTTP !== "true") {
    throw new Error("This documented legacy endpoint uses plain HTTP. Set ALLOW_MH_MASTER_HTTP=true only after reviewing source integrity and access terms.");
  }
  const operator = process.env.IMPORT_OPERATOR_ID?.trim();
  const sourceRegistryId = process.env.MH_GEOGRAPHY_SOURCE_REGISTRY_ID?.trim();
  if (!operator || !sourceRegistryId) {
    throw new Error("Set IMPORT_OPERATOR_ID and MH_GEOGRAPHY_SOURCE_REGISTRY_ID; snapshots are not imported automatically.");
  }

  const districtRows = await postList("GetAllDistricts");
  if (districtRows.length !== 36) {
    throw new Error(`Expected 36 Maharashtra districts from the documented master; received ${districtRows.length}. Review before using this snapshot.`);
  }
  const stateBody = await postJson("GetState");
  const stateRows = Array.isArray(stateBody) ? stateBody as Raw[] : [stateBody as Raw];
  const stateRow = stateRows.find(row => String(row.statecode) === "27");
  if (!stateRow) throw new Error("Maharashtra state code 27 was not returned.");
  const state = place(stateRow, "statecode", "statenameenglish", "statelocalname");

  const districts = await mapLimit(districtRows, CONCURRENCY, async row => {
    const district = place(row, "districtcode", "districtenglish", "districtlocalname");
    const talukaRows = await postList("GetTalukasOfDistrict", { distcode: district.code });
    const talukas = await mapLimit(talukaRows, CONCURRENCY, async talukaRow => {
      const taluka = place(talukaRow, "subdistrictcode", "subdistrictnameenglish", "subdistrictlocalname");
      const villageRows = await postList("GetVillagesOfDistrictAndTaluka", {
        distcode: district.code,
        talukacode: taluka.code
      });
      return {
        ...taluka,
        villages: villageRows.map(villageRow =>
          place(villageRow, "villagecode", "villagenameenglish", "villagelocalname")
        )
      };
    });
    return { ...district, talukas };
  });

  await mkdir(OUTPUT, { recursive: true });
  const retrievedAt = new Date().toISOString();
  let villageCount = 0;
  for (const district of districts) {
    villageCount += district.talukas.reduce((sum, taluka) => sum + taluka.villages.length, 0);
    const snapshot = {
      _templateOnly: false,
      sourceRegistryId,
      accessMethod: "OFFICIAL_API",
      authorizationReference: "Common Village Master web-service snapshot; review HTTP transport and current access terms before import",
      retrievedAt,
      state,
      district
    };
    const safeCode = district.code.replace(/[^a-zA-Z0-9_-]/g, "_");
    await writeFile(join(OUTPUT, `district-${safeCode}.json`), JSON.stringify(snapshot, null, 2), { mode: 0o600 });
  }
  process.stdout.write(JSON.stringify({
    ok: true,
    outputDirectory: OUTPUT,
    districtCount: districts.length,
    talukaCount: districts.reduce((sum, district) => sum + district.talukas.length, 0),
    villageCount,
    retrievedAt,
    imported: false,
    note: "Snapshots require source review and the existing approved geography importer; no database writes were performed."
  }, null, 2) + "\n");
}

main().catch(error => {
  process.stderr.write(`Maharashtra geography snapshot failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
  process.exitCode = 1;
});
