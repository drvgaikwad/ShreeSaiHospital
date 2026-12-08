import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNameMatchToken } from "@/lib/discovery/name-normalization";

export const runtime = "nodejs";

type ParcelQuery = {
  type: "PARCEL";
  surveyNumber: string;
  village: string;
  taluka?: string;
  district?: string;
  stateCode?: string;
};
type PersonQuery = {
  type: "PERSON";
  name: string;
};
type Query = ParcelQuery | PersonQuery;

function clean(value: unknown, max = 160): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function POST(request: NextRequest) {
  let body: Query;
  try {
    body = await request.json() as Query;
  } catch {
    return NextResponse.json({ error: "A valid JSON request is required." }, { status: 400 });
  }

  try {
    if (body?.type === "PARCEL") {
      const surveyNumber = clean(body.surveyNumber, 100);
      const village = clean(body.village, 160);
      const taluka = clean(body.taluka, 120);
      const district = clean(body.district, 120);
      const stateCode = clean(body.stateCode, 10).toUpperCase();
      if (!surveyNumber || !village) {
        return NextResponse.json({ error: "Survey/Gat number and village are required." }, { status: 400 });
      }

      const records = await prisma.sourceRecord.findMany({
        where: {
          parcel: {
            surveyNumber,
            village: {
              name: { equals: village, mode: "insensitive" },
              taluka: {
                ...(taluka ? { name: { equals: taluka, mode: "insensitive" } } : {}),
                district: {
                  ...(district ? { name: { equals: district, mode: "insensitive" } } : {}),
                  state: stateCode ? { code: stateCode } : undefined
                }
              }
            }
          },
          sourceRegistry: { enabled: true, termsReviewed: true }
        },
        select: {
          id: true,
          recordType: true,
          status: true,
          sourcePublishedAt: true,
          retrievedAt: true,
          contentHash: true,
          sourceRegistry: { select: { name: true, officialUrl: true, accessMethod: true } },
          parcel: {
            select: {
              surveyNumber: true,
              subDivision: true,
              village: {
                select: {
                  name: true,
                  taluka: { select: { name: true, district: { select: { name: true, state: { select: { name: true, code: true } } } } } }
                }
              }
            }
          }
        },
        orderBy: { retrievedAt: "desc" },
        take: 50
      });

      return NextResponse.json({
        status: records.length ? "POSSIBLE_RECORD_MATCHES" : "NO_INDEXED_RECORDS",
        message: records.length
          ? "These are indexed record matches, not a title or ownership determination."
          : "No matching records were found in the currently approved and indexed sources. This does not mean that no government record exists.",
        results: records.map((record) => ({
          recordId: record.id,
          recordType: record.recordType,
          recordStatus: record.status,
          source: record.sourceRegistry.name,
          sourceUrl: record.sourceRegistry.officialUrl,
          accessMethod: record.sourceRegistry.accessMethod,
          publishedAt: record.sourcePublishedAt,
          retrievedAt: record.retrievedAt,
          contentHash: record.contentHash,
          parcel: record.parcel
        }))
      });
    }

    if (body?.type === "PERSON") {
      const name = clean(body.name, 180);
      if (name.length < 2) {
        return NextResponse.json({ error: "Enter a name containing at least two characters." }, { status: 400 });
      }
      const nameToken = createNameMatchToken(name);
      const links = await prisma.parcelPersonLink.findMany({
        where: {
          person: { nameToken },
          sourceRecord: { sourceRegistry: { enabled: true, termsReviewed: true } }
        },
        select: {
          role: true,
          roleAsRecorded: true,
          validFrom: true,
          validTo: true,
          sourceRecord: {
            select: {
              id: true,
              recordType: true,
              status: true,
              sourcePublishedAt: true,
              retrievedAt: true,
              sourceRegistry: { select: { name: true, officialUrl: true } },
              parcel: {
                select: {
                  surveyNumber: true,
                  subDivision: true,
                  village: { select: { name: true, taluka: { select: { name: true, district: { select: { name: true, state: { select: { name: true, code: true } } } } } } }
                }
              }
            }
          }
        },
        orderBy: { createdAt: "desc" },
        take: 50
      });

      return NextResponse.json({
        status: links.length ? "POSSIBLE_RECORD_MATCHES" : "NO_INDEXED_RECORDS",
        message: links.length
          ? "An exact normalised-name token matched indexed records. This does not establish that the records refer to the person searched, or prove ownership or title."
          : "No exact name-token matches were found in currently approved and indexed sources. Variants, aliases, transliterations, and records not yet indexed may be absent.",
        results: links.map((link) => ({
          recordedPartyRole: link.role,
          roleAsRecorded: link.roleAsRecorded,
          validFrom: link.validFrom,
          validTo: link.validTo,
          sourceRecord: link.sourceRecord
        }))
      });
    }

    return NextResponse.json({ error: "Search type must be PERSON or PARCEL." }, { status: 400 });
  } catch (error) {
    console.error("Discovery query failed", error);
    return NextResponse.json({ error: "Discovery is temporarily unavailable. Check server configuration." }, { status: 503 });
  }
}
