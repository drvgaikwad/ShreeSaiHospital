import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeGeographyName } from "@/lib/discovery/name-normalization";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LEVELS = new Set(["state", "district", "taluka", "village"]);

/**
 * Search the imported, provenance-backed geography master.
 * This endpoint returns administrative geography only, never party/parcel links.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("q") ?? "";
  const level = request.nextUrl.searchParams.get("level") ?? "village";
  const query = normalizeGeographyName(raw);
  if (query.length < 2 || query.length > 100) {
    return NextResponse.json({ error: "Enter at least two characters." }, { status: 400 });
  }
  if (!LEVELS.has(level)) {
    return NextResponse.json({ error: "Unsupported geography level." }, { status: 400 });
  }

  const parentId = request.nextUrl.searchParams.get("parentId")?.trim();
  if (parentId && parentId.length > 100) {
    return NextResponse.json({ error: "Invalid parent geography reference." }, { status: 400 });
  }
  const where = {
    normalizedName: { contains: query },
    ...(level === "state" ? { stateId: { not: null } } : {}),
    ...(level === "district" ? { districtId: { not: null }, ...(parentId ? { stateId: parentId } : {}) } : {}),
    ...(level === "taluka" ? { talukaId: { not: null }, ...(parentId ? { districtId: parentId } : {}) } : {}),
    ...(level === "village" ? { villageId: { not: null }, ...(parentId ? { talukaId: parentId } : {}) } : {})
  };

  const rows = await prisma.geographyAlias.findMany({
    where,
    take: 30,
    orderBy: { normalizedName: "asc" },
    include: {
      state: {
        select: { id: true, name: true, code: true }
      },
      district: {
        select: {
          id: true, name: true, code: true,
          state: { select: { name: true, code: true } }
        }
      },
      taluka: {
        select: {
          id: true, name: true, code: true,
          district: {
            select: {
              name: true, code: true,
              state: { select: { name: true, code: true } }
            }
          }
        }
      },
      village: {
        select: {
          id: true, name: true, localCode: true,
          taluka: {
            select: {
              name: true, code: true,
              district: {
                select: {
                  name: true, code: true,
                  state: { select: { name: true, code: true } }
                }
              }
            }
          }
        }
      }
    }
  });

  const results = rows.map(row => {
    if (row.state) return { level: "state", id: row.state.id, name: row.state.name, code: row.state.code, matchedAlias: row.name, language: row.language };
    if (row.district) return { level: "district", id: row.district.id, name: row.district.name, code: row.district.code, state: row.district.state, matchedAlias: row.name, language: row.language };
    if (row.taluka) return { level: "taluka", id: row.taluka.id, name: row.taluka.name, code: row.taluka.code, district: row.taluka.district.name, state: row.taluka.district.state, matchedAlias: row.name, language: row.language };
    if (row.village) return { level: "village", id: row.village.id, name: row.village.name, code: row.village.localCode, taluka: row.village.taluka.name, talukaCode: row.village.taluka.code, district: row.village.taluka.district.name, districtCode: row.village.taluka.district.code, state: row.village.taluka.district.state, matchedAlias: row.name, language: row.language };
    return null;
  }).filter(Boolean);

  return NextResponse.json({ query: raw, normalizedQuery: query, level, count: results.length, results }, {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" }
  });
}
