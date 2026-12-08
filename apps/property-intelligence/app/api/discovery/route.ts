import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createNameMatchToken, normalizeGeographyName } from "@/lib/discovery/name-normalization";

export const runtime = "nodejs";

type ParcelQuery = { type: "PARCEL"; surveyNumber: string; village: string; district?: string; stateCode?: string };
type PersonQuery = { type: "PERSON"; name: string; village: string; district?: string; stateCode?: string };
type RegistrationQuery = { type: "REGISTRATION"; village: string; district?: string; registrationNumber?: string; documentNumber?: string; registrationYear?: number; surveyNumber?: string; subRegistrarOffice?: string; stateCode?: string };
type Query = ParcelQuery | PersonQuery | RegistrationQuery;
const clean = (value: unknown, max = 160) => typeof value === "string" ? value.trim().slice(0, max) : "";

const parcelDetails = {
  select: {
    surveyNumber: true,
    subDivision: true,
    village: {
      select: {
        name: true,
        taluka: {
          select: {
            name: true,
            district: {
              select: {
                name: true,
                state: { select: { name: true, code: true } }
              }
            }
          }
        }
      }
    }
  }
};

const sourceRecordDetails = {
  select: {
    id: true, recordType: true, status: true, sourcePublishedAt: true,
    retrievedAt: true, contentHash: true,
    sourceRegistry: { select: { name: true, officialUrl: true, accessMethod: true } },
    parcel: parcelDetails,
    registrationDetail: { select: { indexType: true, registrationNumber: true, documentNumber: true, registrationYear: true, subRegistrarOffice: true, instrumentType: true, executionDate: true, registrationDate: true, considerationAmount: true, marketValue: true, currency: true, documentAvailability: true } }
  }
};

export async function POST(request: NextRequest) {
  let body: Query;
  try { body = await request.json() as Query; }
  catch { return NextResponse.json({ error: "A valid JSON request is required." }, { status: 400 }); }

  try {
    const village = clean(body?.village, 160);
    const district = clean(body?.district, 120);
    const stateCode = clean(body?.stateCode, 10).toUpperCase();
    if (!village) return NextResponse.json({ error: "Village is required for this search." }, { status: 400 });

    const geography = {
      OR: [
        { name: { equals: village, mode: "insensitive" as const } },
        { aliases: { some: { normalizedName: normalizeGeographyName(village) } } }
      ],
      taluka: {
        district: {
          ...(district ? {
            OR: [
              { name: { equals: district, mode: "insensitive" as const } },
              { aliases: { some: { normalizedName: normalizeGeographyName(district) } } }
            ]
          } : {}),
          ...(stateCode ? { state: { code: stateCode } } : {})
        }
      }
    };

    if (body.type === "PARCEL") {
      const surveyNumber = clean(body.surveyNumber, 100);
      if (!surveyNumber) return NextResponse.json({ error: "Survey/Gat number is required." }, { status: 400 });
      const records = await prisma.sourceRecord.findMany({
        where: {
          parcel: { surveyNumber, village: geography },
          sourceRegistry: { enabled: true, termsReviewed: true }
        },
        include: {
          sourceRegistry: { select: { name: true, officialUrl: true, accessMethod: true } },
          parcel: parcelDetails
        },
        orderBy: { retrievedAt: "desc" },
        take: 50
      });
      return NextResponse.json({
        status: records.length ? "POSSIBLE_RECORD_MATCHES" : "NO_INDEXED_RECORDS",
        message: records.length
          ? "These are indexed record matches, not a title or ownership determination."
          : "No matching records were found in approved, indexed sources. This does not mean that no government record exists.",
        results: records.map((r) => ({
          recordId: r.id, recordType: r.recordType, recordStatus: r.status,
          source: r.sourceRegistry.name, sourceUrl: r.sourceRegistry.officialUrl,
          accessMethod: r.sourceRegistry.accessMethod, publishedAt: r.sourcePublishedAt,
          retrievedAt: r.retrievedAt, contentHash: r.contentHash, parcel: r.parcel
        }))
      });
    }

    if (body.type === "REGISTRATION") {
      const registrationNumber = clean(body.registrationNumber, 120);
      const documentNumber = clean(body.documentNumber, 120);
      const surveyNumber = clean(body.surveyNumber, 100);
      const subRegistrarOffice = clean(body.subRegistrarOffice, 180);
      const registrationYear = body.registrationYear === undefined ? undefined : Number(body.registrationYear);
      if (registrationYear !== undefined && (!Number.isInteger(registrationYear) || registrationYear < 1800 || registrationYear > 2200)) return NextResponse.json({ error: "Enter a valid registration year." }, { status: 400 });
      if (!registrationNumber && !documentNumber && !surveyNumber) return NextResponse.json({ error: "Provide an Index II number, document number, or survey/Gat number." }, { status: 400 });
      const detailFilter = {
        ...(registrationNumber ? { registrationNumber: { equals: registrationNumber, mode: "insensitive" as const } } : {}),
        ...(documentNumber ? { documentNumber: { equals: documentNumber, mode: "insensitive" as const } } : {}),
        ...(registrationYear ? { registrationYear } : {}),
        ...(subRegistrarOffice ? { subRegistrarOffice: { contains: subRegistrarOffice, mode: "insensitive" as const } } : {})
      };
      const villageRecord = await prisma.village.findFirst({ where: geography, select: { id: true } });
      if (!villageRecord) return NextResponse.json({ status: "NO_INDEXED_RECORDS", message: "The village is not present in the approved geography master.", results: [] });
      const records = await prisma.sourceRecord.findMany({
        where: {
          sourceRegistry: { enabled: true, termsReviewed: true },
          registrationDetail: { is: { ...detailFilter, villageId: villageRecord.id } },
          ...(surveyNumber ? { parcel: { surveyNumber, village: geography } } : {})
        },
        include: {
          sourceRegistry: { select: { name: true, officialUrl: true, accessMethod: true } },
          parcel: parcelDetails,
          registrationDetail: true,
          partyLinks: { select: { role: true, roleAsRecorded: true } }
        },
        orderBy: { retrievedAt: "desc" },
        take: 50
      });
      return NextResponse.json({
        status: records.length ? "POSSIBLE_RECORD_MATCHES" : "NO_INDEXED_RECORDS",
        message: records.length ? "These are indexed registration-record matches. Index II is a registration index/summary, not the full registered instrument or a title determination." : "No matching Index II or registered-instrument records were found in approved, indexed sources. This does not mean that no registration record exists.",
        results: records.map((r) => ({
          recordId: r.id, recordType: r.recordType, recordStatus: r.status,
          source: r.sourceRegistry.name, sourceUrl: r.sourceRegistry.officialUrl,
          accessMethod: r.sourceRegistry.accessMethod, publishedAt: r.sourcePublishedAt,
          retrievedAt: r.retrievedAt, contentHash: r.contentHash, parcel: r.parcel,
          registration: r.registrationDetail ? {
            indexType: r.registrationDetail.indexType, registrationNumber: r.registrationDetail.registrationNumber,
            documentNumber: r.registrationDetail.documentNumber, registrationYear: r.registrationDetail.registrationYear,
            subRegistrarOffice: r.registrationDetail.subRegistrarOffice, instrumentType: r.registrationDetail.instrumentType,
            executionDate: r.registrationDetail.executionDate, registrationDate: r.registrationDetail.registrationDate,
            considerationAmount: r.registrationDetail.considerationAmount?.toString() ?? null,
            marketValue: r.registrationDetail.marketValue?.toString() ?? null, currency: r.registrationDetail.currency,
            documentAvailability: r.registrationDetail.documentAvailability
          } : null,
          recordedParties: r.partyLinks.map((p) => ({ role: p.role, roleAsRecorded: p.roleAsRecorded }))
        }))
      });
    }

    if (body.type === "PERSON") {
      const name = clean(body.name, 180);
      if (name.length < 2) return NextResponse.json({ error: "Enter a name containing at least two characters." }, { status: 400 });
      const nameToken = createNameMatchToken(name);
      const links = await prisma.parcelPersonLink.findMany({
        where: {
          person: { OR: [{ nameToken }, { nameVariants: { some: { nameToken } } }] },
          sourceRecord: {
            sourceRegistry: { enabled: true, termsReviewed: true },
            parcel: { village: geography }
          }
        },
        include: { sourceRecord: sourceRecordDetails },
        orderBy: { createdAt: "desc" },
        take: 50
      });
      return NextResponse.json({
        status: links.length ? "POSSIBLE_RECORD_MATCHES" : "NO_INDEXED_RECORDS",
        message: links.length
          ? "An exact normalised-name token matched indexed records in this locality. This does not establish identity, ownership, or title."
          : "No exact name-token matches were found in approved, indexed sources for this locality. Variants and unindexed records may be absent.",
        results: links.map((link) => ({
          recordedPartyRole: link.role, roleAsRecorded: link.roleAsRecorded,
          validFrom: link.validFrom, validTo: link.validTo,
          sourceRecord: {
            recordId: link.sourceRecord.id,
            recordType: link.sourceRecord.recordType,
            recordStatus: link.sourceRecord.status,
            publishedAt: link.sourceRecord.sourcePublishedAt,
            retrievedAt: link.sourceRecord.retrievedAt,
            contentHash: link.sourceRecord.contentHash,
            source: link.sourceRecord.sourceRegistry.name,
            sourceUrl: link.sourceRecord.sourceRegistry.officialUrl,
            accessMethod: link.sourceRecord.sourceRegistry.accessMethod,
            parcel: link.sourceRecord.parcel
          }
        }))
      });
    }
    return NextResponse.json({ error: "Search type must be PERSON, PARCEL or REGISTRATION." }, { status: 400 });
  } catch (error) {
    console.error("Discovery query failed", error);
    return NextResponse.json({ error: "Discovery is temporarily unavailable. Check server configuration." }, { status: 503 });
  }
}
