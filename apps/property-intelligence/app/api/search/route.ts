import { NextRequest, NextResponse } from "next/server";
import { SearchType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { encryptSearchPayload } from "@/lib/search-encryption";

export const runtime = "nodejs";

type SearchBody =
  | { type: "person"; name: string; village: string; district?: string }
  | { type: "parcel"; village?: string; surveyNumber?: string; ulpin?: string; district?: string }
  | { type: "document"; documentReference: string }
  | { type: "registration"; village: string; district?: string; registrationNumber?: string; documentNumber?: string; registrationYear?: number; surveyNumber?: string; subRegistrarOffice?: string };

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export async function POST(request: NextRequest) {
  let body: SearchBody;
  try {
    body = (await request.json()) as SearchBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }

  let type: SearchType;
  let payload: Record<string, string>;

  if (body?.type === "person") {
    const name = clean(body.name, 160);
    const village = clean(body.village, 120);
    const district = clean(body.district, 120);
    if (name.length < 2 || village.length < 2) {
      return NextResponse.json({ error: "Enter a person's name and village." }, { status: 400 });
    }
    type = SearchType.PERSON;
    payload = { name, village, district };
  } else if (body?.type === "parcel") {
    const village = clean(body.village, 120);
    const surveyNumber = clean(body.surveyNumber, 80);
    const ulpin = clean(body.ulpin, 40);
    const district = clean(body.district, 120);
    if ((!ulpin && (village.length < 2 || !surveyNumber)) || (surveyNumber && village.length < 2)) {
      return NextResponse.json({ error: "Enter a ULPIN, or a village and survey/Gat number." }, { status: 400 });
    }
    type = SearchType.PARCEL;
    payload = { village, surveyNumber, ulpin, district };
  } else if (body?.type === "registration") {
    const village = clean(body.village, 160);
    const district = clean(body.district, 120);
    const registrationNumber = clean(body.registrationNumber, 120);
    const documentNumber = clean(body.documentNumber, 120);
    const surveyNumber = clean(body.surveyNumber, 100);
    const subRegistrarOffice = clean(body.subRegistrarOffice, 180);
    const registrationYear = Number(body.registrationYear);
    if (village.length < 2 || (!registrationNumber && !documentNumber && !surveyNumber)) return NextResponse.json({ error: "Enter a village and at least one Index II/document number or survey/Gat number." }, { status: 400 });
    if (documentNumber && (!body.registrationYear || !subRegistrarOffice)) return NextResponse.json({ error: "A document-number search requires its registration year and Sub-Registrar office." }, { status: 400 });
    if (body.registrationYear !== undefined && (!Number.isInteger(registrationYear) || registrationYear < 1800 || registrationYear > 2200)) return NextResponse.json({ error: "Enter a valid registration year." }, { status: 400 });
    type = SearchType.REGISTRATION;
    payload = { village, district, registrationNumber, documentNumber, surveyNumber, subRegistrarOffice, ...(body.registrationYear !== undefined ? { registrationYear: String(registrationYear) } : {}) };
  } else if (body?.type === "document") {
    const documentReference = clean(body.documentReference, 160);
    if (documentReference.length < 3) {
      return NextResponse.json({ error: "Enter a valid document reference." }, { status: 400 });
    }
    type = SearchType.DOCUMENT;
    payload = { documentReference };
  } else {
    return NextResponse.json({ error: "Unsupported search type." }, { status: 400 });
  }

  try {
    const encrypted = encryptSearchPayload(payload);
    const saved = await prisma.searchRequest.create({
      data: {
        searchType: type,
        status: "QUEUED",
        ...encrypted,
        events: {
          create: { eventType: "SEARCH_RECEIVED", detail: "Validated and queued; no government source queried yet." }
        }
      },
      select: { id: true, status: true, createdAt: true }
    });

    return NextResponse.json({
      requestId: saved.id,
      status: saved.status,
      createdAt: saved.createdAt,
      message: "Your search request has been securely received. Record-source integration is not enabled yet."
    }, { status: 202 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search service unavailable.";
    const status = message.includes("DATA_ENCRYPTION_KEY") ? 503 : 503;
    return NextResponse.json({ error: status === 503 ? "Search service is not configured yet. Please try again later." : message }, { status });
  }
}
