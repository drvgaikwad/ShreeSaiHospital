"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowUp, ChevronRight, CircleHelp, Clock3, Layers, LocateFixed,
  Map as MapIcon, MapPin, MessageCircle, Plus, Search, Send, ShieldCheck, Sparkles, X, FileSearch, FileText
} from "lucide-react";

type Workspace = "map" | "chat";
type GeographyLevel = "district" | "taluka" | "village";
type GeographyResult = { id: string; level: GeographyLevel; name: string; code?: string | null; district?: string; taluka?: string; state?: { name?: string; code?: string }; matchedAlias?: string; language?: string };
type SearchKind = "person" | "parcel" | "document" | "registration" | "question" | "unknown";
type ParcelInfo = {
  surveyNumber?: string;
  ulpin?: string;
  subDivision?: string;
  village?: {
    name?: string;
    taluka?: {
      name?: string;
      district?: { name?: string; state?: { name?: string; code?: string } };
    };
  };
};
type SourceInfo = {
  recordId?: string;
  recordType?: string;
  recordStatus?: string;
  source?: string;
  sourceUrl?: string | null;
  accessMethod?: string;
  publishedAt?: string | null;
  retrievedAt?: string | null;
  contentHash?: string | null;
  teaser?: boolean;
  parcel?: ParcelInfo;
  registration?: { indexType?: string; registrationNumber?: string | null; documentNumber?: string | null; registrationYear?: number | null; subRegistrarOffice?: string | null; instrumentType?: string | null; executionDate?: string | null; registrationDate?: string | null; considerationAmount?: string | null; marketValue?: string | null; currency?: string; documentAvailability?: string | null };
};
type DiscoveryRecord = SourceInfo & {
  recordedPartyRole?: string;
  roleAsRecorded?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  sourceRecord?: SourceInfo;
};
type SearchResult = {
  status?: string;
  message?: string;
  results?: DiscoveryRecord[];
  requestId?: string;
};
type ChatMessage = { id: number; role: "user" | "assistant"; text: string; suggestions?: string[] };

const generalHints = [
  "Search a person, village, survey number or document…",
  "Find possible parcels in a village…",
  "Search by ULPIN / Bhu-Aadhaar…",
  "Search Index II by registration number and village…",
  "Find a registered sale deed…",
  "Explore registration history for a survey number…"
];

const propertyHints = [
  "What records are available for this parcel?",
  "Are older 7/12 extracts available?",
  "Can I examine mutation entries?",
  "What is the guideline value here?",
  "Which registration records may relate to this land?",
  "Find Index II entries for this survey number…",
  "Were sale deeds indexed for this parcel?"
];

const personHints = [
  "Can I narrow this name search by village?",
  "What other records may match this person?",
  "Can I explore the village on the map?",
  "Which record categories are indexed here?"
];

const contextualQuestions = [
  "What does this record actually establish?",
  "Which source supplied this information?",
  "Are earlier versions of this record available?"
];

function parseSearch(raw: string): { kind: SearchKind; payload?: Record<string, string>; explanation?: string } {
  const value = raw.trim();
  const person = value.match(/^person\s*:\s*(.+?)\s*(?:\||,|;|\bin\b)\s*(?:village\s*[:=]?\s*)?(.+)$/i);
  if (person) return { kind: "person", payload: { type: "person", name: person[1].trim(), village: person[2].trim() } };
  const ulpin = value.match(/^ulpin\s*[:#]?\s*([A-Za-z0-9-]{8,40})$/i);
  if (ulpin) return { kind: "parcel", payload: { type: "parcel", ulpin: ulpin[1].trim() } };
  const parcel = value.match(/^(?:survey|gat|parcel)\s*[:#]?\s*([\w./-]+)\s*(?:\||,|;|\bin\b)\s*(?:village\s*[:=]?\s*)?(.+)$/i);
  if (parcel) return { kind: "parcel", payload: { type: "parcel", surveyNumber: parcel[1].trim(), village: parcel[2].trim() } };
  const indexProperty = value.match(/^index\s*ii\s*[:#]?\s*(?:survey|gat|property|cts|plot)\s*[:#]?\s*([\w./-]+)\s*(?:\||,|;)\s*(?:village\s*[:=]?\s*)?(.+)$/i);
  if (indexProperty) return { kind: "registration", payload: { type: "registration", surveyNumber: indexProperty[1].trim(), village: indexProperty[2].trim() } };
  const registrationDocument = value.match(/^(?:index\s*ii|registration|sale\s*deed)\s*[:#]?\s*(?:document\s*)?([\w./-]+)\s*\|\s*(\d{4})\s*\|\s*(.+?)\s*\|\s*(?:village\s*[:=]?\s*)?(.+)$/i);
  if (registrationDocument) return { kind: "registration", payload: { type: "registration", documentNumber: registrationDocument[1].trim(), registrationYear: registrationDocument[2], subRegistrarOffice: registrationDocument[3].trim(), village: registrationDocument[4].trim() } };
  const registration = value.match(/^(?:index\s*ii|registration|sale\s*deed)\s*[:#]?\s*(.+?)\s*(?:\||,|;)\s*(?:village\s*[:=]?\s*)?(.+)$/i);
  if (registration) return { kind: "registration", payload: { type: "registration", registrationNumber: registration[1].trim(), village: registration[2].trim() } };
  const document = value.match(/^(?:document)\s*[:#]?\s*(.+)$/i);
  if (document) return { kind: "document", payload: { type: "document", documentReference: document[1].trim() } };
  if (/^(who|what|when|where|how|why|can|is|are|show|explain|tell|find|compare)\b/i.test(value) || value.endsWith("?")) {
    return { kind: "question", explanation: "This is a natural-language question. The AI provider is not connected yet, so it has not been answered or sent to an external AI service." };
  }
  return {
    kind: "unknown",
    explanation: "Use a clear search prefix: person: name | village, survey: number | village, ULPIN: unique parcel code, Index II: survey 694 | village, or Index II: document number | year | Sub-Registrar office | village."
  };
}

export default function Home() {
  const [workspace, setWorkspace] = useState<Workspace>("map");
  const [query, setQuery] = useState("");
  const [chatDraft, setChatDraft] = useState("");
  const [hintIndex, setHintIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [activeSearch, setActiveSearch] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [statusText, setStatusText] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: "assistant", text: "Welcome. Search for a person, land parcel or document using the omnibox. I’ll keep the investigation context here as you move between Map and Chat." }
  ]);
  const [mapZoom, setMapZoom] = useState(1);
  const [selectedRecordId, setSelectedRecordId] = useState("");
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false);
  const [geoQuery, setGeoQuery] = useState("");
  const [geoLevel, setGeoLevel] = useState<GeographyLevel>("village");
  const [geoResults, setGeoResults] = useState<GeographyResult[]>([]);
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [selectedGeography, setSelectedGeography] = useState<GeographyResult | null>(null);
  const [geoParentId, setGeoParentId] = useState("");

  const selectedRecord = result?.results?.find((record, index) =>
    (record.sourceRecord?.recordId || record.recordId || String(index)) === selectedRecordId
  ) || null;
  const hints = useMemo(() => {
    if (selectedRecord) return [
      "What does this specific record establish?",
      "Can I see the source and retrieval date?",
      "What other records relate to this survey number?",
      "Is the original document available?"
    ];
    if (result?.status === "POSSIBLE_RECORD_MATCHES" || /survey|parcel|gat/i.test(activeSearch)) return propertyHints;
    if (/person/i.test(activeSearch)) return personHints;
    return generalHints;
  }, [result?.status, activeSearch, selectedRecord]);

  useEffect(() => {
    const timer = window.setInterval(() => setHintIndex((current) => (current + 1) % hints.length), 3600);
    return () => window.clearInterval(timer);
  }, [hints]);

  const currentHint = hints[hintIndex % hints.length];

  async function searchGeography(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = geoQuery.trim();
    if (value.length < 2 || geoBusy) return;
    setGeoBusy(true);
    setGeoError("");
    setGeoResults([]);
    try {
      const parent = geoParentId ? `&parentId=${encodeURIComponent(geoParentId)}` : "";
      const response = await fetch(`/api/geography/lookup?q=${encodeURIComponent(value)}&level=${geoLevel}${parent}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Location lookup failed.");
      setGeoResults((body.results || []) as GeographyResult[]);
      if (!body.results?.length) setGeoError("No matching location in the imported geography index. The official master has not yet been loaded.");
    } catch (error) {
      setGeoError(error instanceof Error ? error.message : "Location lookup is unavailable.");
    } finally {
      setGeoBusy(false);
    }
  }

  function addAssistantMessage(text: string, suggestions: string[] = contextualQuestions) {
    setMessages((items) => [...items, { id: Date.now(), role: "assistant", text, suggestions }]);
  }

  async function runSearch(raw: string) {
    const value = raw.trim();
    if (!value || busy) return;
    setBusy(true);
    setActiveSearch(value);
    setStatusText("");
    setResult(null);
    setSelectedRecordId("");
    const parsed = parseSearch(value);
    const selectedVillage = selectedGeography?.level === "village" ? selectedGeography : null;
    const searchPayload = parsed.payload ? {
      ...parsed.payload,
      ...(selectedVillage ? {
        village: parsed.payload.village || selectedVillage.name,
        district: parsed.payload.district || selectedVillage.district,
        stateCode: parsed.payload.stateCode || selectedVillage.state?.code
      } : {})
    } : undefined);

    if (!parsed.payload) {
      const message = parsed.explanation || "I could not identify the search type.";
      setStatusText(message);
      setMessages((items) => [...items, { id: Date.now(), role: "user", text: value }, { id: Date.now() + 1, role: "assistant", text: message, suggestions: ["person: full name | village", "survey: survey number | village", "ULPIN: parcel identifier", "Index II: survey number | village"] }]);
      setBusy(false);
      setWorkspace("chat");
      return;
    }

    setMessages((items) => [...items, { id: Date.now(), role: "user", text: value }]);
    try {
      const intake = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(searchPayload)
      });
      const intakeBody = await intake.json();
      if (!intake.ok) throw new Error(intakeBody.error || "The search request could not be submitted.");

      let found: SearchResult = { requestId: intakeBody.requestId, message: intakeBody.message };
      if (parsed.kind === "person" || parsed.kind === "parcel" || parsed.kind === "registration") {
        const discovery = await fetch("/api/discovery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(searchPayload || {}),
            type: parsed.kind === "person" ? "PERSON" : parsed.kind === "registration" ? "REGISTRATION" : "PARCEL"
          })
        });
        const body = await discovery.json();
        if (!discovery.ok) throw new Error(body.error || "The indexed-record search is temporarily unavailable.");
        found = { ...found, ...body, requestId: intakeBody.requestId };
      }
      setResult(found);
      setStatusText(found.message || "Search request received.");
      const count = found.results?.length || 0;
      const responseText = parsed.kind === "document"
        ? "Your document-reference search request has been securely queued. Document retrieval is not connected yet; no government portal has been queried."
        : count
          ? `The approved indexed sources returned ${count} possible record match(es). These are informational matches only, not proof of identity, ownership or title. Review the source and retrieval details before drawing conclusions.`
          : found.message || "No matching records were found in the currently approved indexed sources. This does not mean that no government record exists.";
      addAssistantMessage(responseText, parsed.kind === "person" ? personHints.slice(0, 3) : parsed.kind === "registration" ? ["Show the Index II details", "Is the full registered deed available?", "Find other registrations for this survey number"] : propertyHints.slice(0, 3));
      setWorkspace("chat");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Search could not be completed.";
      setStatusText(message);
      addAssistantMessage(message, ["Try a more specific village name", "Search by survey number", "Check the search format"]);
      setWorkspace("chat");
    } finally {
      setBusy(false);
    }
  }

  function submitOmnibox(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSearch(query);
  }

  function submitChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = chatDraft.trim();
    if (!value) return;
    setChatDraft("");
    setQuery(value);
    void runSearch(value);
  }

  function chooseSuggestion(value: string) {
    setChatDraft(value);
    setQuery(value);
  }

  const recordCount = result?.results?.length || 0;
  const isPersonSearch = parseSearch(activeSearch).kind === "person";
  const sourceOf = (record: DiscoveryRecord) => record.sourceRecord || record;
  const parcelOf = (record: DiscoveryRecord) => sourceOf(record).parcel;
  const recordKey = (record: DiscoveryRecord, index: number) => sourceOf(record).recordId || record.recordId || String(index);
  const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "Not supplied";

  return (
    <main className="terra-app">
      <header className="terra-header">
        <a className="terra-brand" href="#" aria-label="Property Intelligence home">
          <span className="terra-brand-mark"><Layers size={20} /></span>
          <span>Property Intelligence</span>
        </a>
        <div className="header-state"><span className="state-dot" /> INDIA-WIDE PROPERTY INFORMATION</div>
        <button className="header-help" type="button" onClick={() => setMobileInfoOpen((open) => !open)} aria-label="About this workspace"><CircleHelp size={19} /></button>
      </header>

      <div className="workspace-tabs" role="tablist" aria-label="Workspace">
        <button type="button" role="tab" aria-selected={workspace === "map"} className={workspace === "map" ? "workspace-tab active" : "workspace-tab"} onClick={() => setWorkspace("map")}><MapIcon size={18} /> Map</button>
        <button type="button" role="tab" aria-selected={workspace === "chat"} className={workspace === "chat" ? "workspace-tab active" : "workspace-tab"} onClick={() => setWorkspace("chat")}><Sparkles size={18} /> Terra AI <span className="ai-live-dot" /></button>
      </div>

      <section className="omni-shell" aria-label="Universal property search">
        <form className="omni-form" onSubmit={submitOmnibox}>
          <Search size={21} className="omni-search-icon" />
          <input
            aria-label="Search people, parcels, villages or documents"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={currentHint}
            autoComplete="off"
          />
          {query && <button type="button" className="omni-clear" aria-label="Clear search" onClick={() => setQuery("")}><X size={17} /></button>}
          <button type="submit" className="omni-submit" disabled={!query.trim() || busy} aria-label="Search"><ArrowUp size={19} /></button>
        </form>
        <div className="omni-foot"><span>One search for people, parcels and documents</span><span>Enter to search</span></div>
      </section>

      {mobileInfoOpen && <div className="workspace-notice"><ShieldCheck size={17} /> Results are informational and source-dependent. A name match or revenue entry is not proof of ownership or title.</div>}

      <div className={workspace === "map" ? "main-workspace map-workspace" : "main-workspace chat-workspace"}>
        <section className="map-panel" aria-label="Property map">
          <div className="map-topline"><div><b>Explore land parcels</b><span>Search a location or select a map area</span></div><button type="button" aria-label="Locate map" className="map-tool" onClick={() => setStatusText("Map positioning is illustrative until a live map and approved parcel-geometry source are connected.")}><LocateFixed size={18} /></button></div>
          <form className="geo-search" onSubmit={searchGeography}>
            <div className="geo-search-row">
              <Search size={17} />
              <input aria-label="Find district, taluka or village" value={geoQuery} onChange={(event) => setGeoQuery(event.target.value)} placeholder="Find a district, taluka or village" />
              <select aria-label="Location level" value={geoLevel} onChange={(event) => setGeoLevel(event.target.value as GeographyLevel)}>
                <option value="village">Village</option><option value="taluka">Taluka</option><option value="district">District</option>
              </select>
              <button type="submit" disabled={geoBusy || geoQuery.trim().length < 2}>{geoBusy ? "…" : "Find"}</button>
            </div>
            {geoError && <p className="geo-feedback" role="status">{geoError}</p>}
            {geoResults.length > 0 && <div className="geo-results" role="listbox" aria-label="Location matches">
              {geoResults.map((item) => <button key={item.id} type="button" role="option" aria-selected={selectedGeography?.id === item.id} onClick={() => { setSelectedGeography(item); setGeoResults([]); setGeoError(""); setGeoParentId(""); }}>
                <span><b>{item.name}</b><small>{[item.taluka, item.district, item.state?.name].filter(Boolean).join(" · ") || item.level}</small></span><ChevronRight size={15} />
              </button>)}
            </div>}
            {selectedGeography && <div className="geo-selected"><MapPin size={15} /><span><b>{selectedGeography.name}</b><small>{[selectedGeography.taluka, selectedGeography.district, selectedGeography.state?.name].filter(Boolean).join(" · ") || selectedGeography.level}</small></span>{selectedGeography.level !== "village" && <button type="button" className="geo-drill" onClick={() => { setGeoParentId(selectedGeography.id); setGeoLevel(selectedGeography.level === "district" ? "taluka" : "village"); setGeoQuery(""); setGeoResults([]); setGeoError(""); }}>{selectedGeography.level === "district" ? "Explore talukas" : "Explore villages"} <ChevronRight size={13} /></button>}<button type="button" onClick={() => { setSelectedGeography(null); setGeoParentId(""); }} aria-label="Clear selected location"><X size={15} /></button></div>}
          </form>
          <div className="map-canvas">
            <div className="map-grid-lines" />
            <svg className="parcel-art" style={{ transform: `scale(${mapZoom})` }} viewBox="0 0 900 620" preserveAspectRatio="xMidYMid slice" aria-label="Illustrative parcel boundary canvas">
              <path d="M40 80 L235 45 L325 118 L300 250 L105 278 L25 190 Z" />
              <path d="M235 45 L440 65 L485 190 L325 118 Z" />
              <path d="M485 190 L660 115 L850 160 L810 325 L620 350 L530 270 Z" />
              <path d="M105 278 L300 250 L375 420 L180 530 L45 430 Z" />
              <path d="M300 250 L530 270 L620 350 L550 545 L375 420 Z" />
              <path d="M325 118 L485 190 L530 270 L300 250 Z" />
              <path d="M620 350 L810 325 L870 520 L650 565 L550 545 Z" />
              <path d="M40 80 L25 190 M440 65 L660 115 M180 530 L375 420" className="road-line" />
            </svg>
            <div className="map-center-marker"><MapPin size={23} fill="currentColor" /></div>
            <div className="map-disclaimer"><MapIcon size={14} /> Illustrative map canvas · parcel geometry not connected</div>
            <div className="map-zoom"><button type="button" aria-label="Zoom in" onClick={() => setMapZoom((zoom) => Math.min(1.5, zoom + 0.1))}>+</button><button type="button" aria-label="Zoom out" onClick={() => setMapZoom((zoom) => Math.max(0.8, zoom - 0.1))}>−</button></div>
          </div>
          <div className="map-bottom-note"><ShieldCheck size={15} /> Actual parcel boundaries will appear only from an approved, attributable data source.</div>
        </section>

        <aside className="context-panel">
          <div className="context-heading"><div><span className="eyebrow-small">CURRENT INVESTIGATION</span><h2>{activeSearch ? "Search context" : "Start exploring"}</h2></div><span className="context-icon"><Sparkles size={19} /></span></div>
          {activeSearch ? (
            <div className="context-card">
              <span className="context-label">SEARCH QUERY</span>
              <b>{activeSearch}</b>
              {result && <div className="result-metric"><span>{recordCount}</span><small>{isPersonSearch ? "possible parcel candidates" : "possible indexed record matches"}</small></div>}
              {statusText && <p>{statusText}</p>}
              {result?.requestId && <small className="request-ref">Request reference: {result.requestId}</small>}
            </div>
          ) : (
            <div className="context-empty"><Search size={23} /><b>No active search yet</b><p>Use the omnibox to begin with a person, parcel or document reference.</p></div>
          )}
          {result?.results && result.results.length > 0 && (
            <div className="record-results">
              <div className="record-results-heading">
                <span className="context-label">{isPersonSearch ? "CANDIDATE AREAS" : "INDEXED RECORDS"}</span>
                <span className="record-count">{result.results.length}</span>
              </div>
              {result.results.map((record, index) => {
                const source = sourceOf(record);
                const parcel = parcelOf(record);
                const key = recordKey(record, index);
                const selected = selectedRecordId === key;
                const place = [parcel?.village?.name, parcel?.village?.taluka?.name, parcel?.village?.taluka?.district?.name].filter(Boolean).join(", ");
                return (
                  <button key={key} type="button" className={selected ? "record-result selected" : "record-result"} onClick={() => setSelectedRecordId(key)}>
                    <span className="record-result-icon"><FileSearch size={17} /></span>
                    <span className="record-result-copy">
                      <b>{isPersonSearch ? "Potential parcel area " + (index + 1) : source.recordType || "Property record"}</b>
                      <small>{isPersonSearch ? "Parcel details available after unlock" : parcel?.ulpin ? "ULPIN " + parcel.ulpin : source.registration?.registrationNumber ? "Index II " + source.registration.registrationNumber + (source.registration.registrationYear ? "/" + source.registration.registrationYear : "") : parcel?.surveyNumber ? "Survey " + parcel.surveyNumber + (parcel.subDivision ? "/" + parcel.subDivision : "") : "Indexed record"}</small>
                      <small>{place || source.source || "Source details available"}</small>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                );
              })}
            </div>
          )}
          {selectedRecord && (() => {
            const source = sourceOf(selectedRecord);
            const parcel = parcelOf(selectedRecord);
            const location = parcel?.village?.taluka?.district;
            return (
              <div className="selected-record-card">
                <div className="selected-record-title"><FileText size={17} /><b>{isPersonSearch ? "Candidate area preview" : "Selected record details"}</b></div>
                {isPersonSearch && <p className="record-caveat">A possible match was found in this locality. The parcel number, exact map location and record-party association are withheld until unlock.</p>}
                <dl>
                  {!isPersonSearch && parcel?.ulpin && <><dt>Official ULPIN / Bhu-Aadhaar</dt><dd>{parcel.ulpin}</dd></>}
                  {!isPersonSearch && parcel?.surveyNumber && <><dt>Survey / Gat number</dt><dd>{parcel.surveyNumber}{parcel.subDivision ? `/${parcel.subDivision}` : ""}</dd></>}
                  {parcel?.village?.name && <><dt>Village</dt><dd>{parcel.village.name}</dd></>}
                  {parcel?.village?.taluka?.name && <><dt>Taluka</dt><dd>{parcel.village.taluka.name}</dd></>}
                  {location?.name && <><dt>District</dt><dd>{location.name}</dd></>}
                  {location?.state?.name && <><dt>State</dt><dd>{location.state.name}</dd></>}
                  {!isPersonSearch && source.registration?.documentNumber && <><dt>Document number</dt><dd>{source.registration.documentNumber}</dd></>}
                  {!isPersonSearch && source.registration?.registrationYear && <><dt>Registration year</dt><dd>{source.registration.registrationYear}</dd></>}
                  {!isPersonSearch && source.registration?.subRegistrarOffice && <><dt>Sub-Registrar Office</dt><dd>{source.registration.subRegistrarOffice}</dd></>}
                  {!isPersonSearch && source.registration?.instrumentType && <><dt>Instrument type</dt><dd>{source.registration.instrumentType}</dd></>}
                  {!isPersonSearch && source.registration?.registrationDate && <><dt>Registration date</dt><dd>{formatDate(source.registration.registrationDate)}</dd></>}
                  {!isPersonSearch && source.registration?.executionDate && <><dt>Execution date</dt><dd>{formatDate(source.registration.executionDate)}</dd></>}
                  {!isPersonSearch && source.registration?.considerationAmount && <><dt>Consideration (recorded)</dt><dd>{"₹" + Number(source.registration.considerationAmount).toLocaleString("en-IN")}</dd></>}
                  {!isPersonSearch && source.registration?.marketValue && <><dt>Market value (recorded)</dt><dd>{"₹" + Number(source.registration.marketValue).toLocaleString("en-IN")}</dd></>}
                  {!isPersonSearch && source.registration?.documentAvailability && <><dt>Document availability</dt><dd>{source.registration.documentAvailability}</dd></>}
                  {isPersonSearch || source.teaser ? <><dt>Preview status</dt><dd>Record availability preview · not yet unlocked</dd></> : <><dt>Record type</dt><dd>{source.recordType || "Not supplied"}</dd>
                  <dt>Record status</dt><dd>{source.recordStatus || "Not supplied"}</dd>
                  <dt>Source registry</dt><dd>{source.source || "Not supplied"}</dd>
                  <dt>Published</dt><dd>{formatDate(source.publishedAt)}</dd>
                  <dt>Retrieved</dt><dd>{formatDate(source.retrievedAt)}</dd>
                  <dt>Access method</dt><dd>{source.accessMethod || "Not supplied"}</dd></>}
                </dl>
                {!isPersonSearch && source.teaser && <p className="record-caveat">Potential indexed records are available. Source identities, document references and full record details remain hidden until an authorised paid unlock. Checkout and retrieval are not connected yet.</p>}
                {!isPersonSearch && source.sourceUrl && <a className="source-link" href={source.sourceUrl} target="_blank" rel="noreferrer">Open source registry <ArrowUp size={13} /></a>}
                {!isPersonSearch && <p className="record-caveat">Index II is a registration summary, not the full registered deed. A copy is shown as available only when an authorised source confirms access. This record is not a legal determination of ownership or title.</p>}
                {isPersonSearch && <p className="record-caveat">Name-based discovery is informational. It does not verify identity, current ownership or title. Checkout and authorised retrieval are not connected yet.</p>}
              </div>
            );
          })()}
          <div className="context-suggestions">
            <span className="context-label">{selectedRecord ? "QUESTIONS ABOUT THIS RECORD" : "QUESTIONS TO EXPLORE"}</span>
            {(selectedRecord ? hints : result?.status === "POSSIBLE_RECORD_MATCHES" ? contextualQuestions : propertyHints.slice(0, 3)).slice(0, 4).map((item) => (
              <button key={item} type="button" className="context-question" onClick={() => { chooseSuggestion(item); setWorkspace("chat"); }}>{item}<ChevronRight size={15} /></button>
            ))}
          </div>
          <div className="source-note"><ShieldCheck size={16} /><span>Source-backed results only. No inferred ownership claims.</span></div>
        </aside>
      </div>

      {workspace === "chat" && <section className="chat-dock" aria-label="Terra AI conversation">
        <div className="chat-dock-heading"><div className="terra-orb"><Sparkles size={17} /></div><div><b>Terra AI</b><small>Contextual property investigation</small></div><span className="preview-label">AI PROVIDER NOT CONNECTED</span></div>
        <div className="chat-messages" aria-live="polite">
          {messages.slice(-4).map((message) => (
            <article key={message.id} className={message.role === "user" ? "chat-message user-message" : "chat-message assistant-message"}>
              <p>{message.text}</p>
              {message.role === "assistant" && message.suggestions && <div className="message-suggestions">{message.suggestions.slice(0, 3).map((item) => <button key={item} type="button" onClick={() => chooseSuggestion(item)}>{item}<ChevronRight size={13} /></button>)}</div>}
            </article>
          ))}
        </div>
        <form className="chat-composer" onSubmit={submitChat}>
          <textarea
            aria-label="Ask Terra AI a question"
            value={chatDraft}
            onChange={(event) => setChatDraft(event.target.value)}
            placeholder={currentHint}
            rows={2}
          />
          <div className="composer-tools">
            <button type="button" className="composer-icon" aria-label="Add attachment (coming soon)" onClick={() => setStatusText("Document upload will be added with the secure document intake module.")}><Plus size={20} /></button>
            <div className="composer-tabs"><button type="button" className="composer-tab active" onClick={() => setWorkspace("chat")}><MessageCircle size={15} /> Chat</button><button type="button" className="composer-tab" onClick={() => setWorkspace("map")}><MapIcon size={15} /> Map</button></div>
            <span className="composer-spacer" />
            <button type="submit" className="composer-send" aria-label="Send question" disabled={!chatDraft.trim() || busy}>{busy ? <Clock3 size={18} /> : <Send size={18} />}</button>
          </div>
        </form>
        <p className="composer-disclaimer">Terra AI is not connected yet. Search results shown here come only from the existing approved-source index.</p>
      </section>}
      <footer className="terra-footer"><span>Property Intelligence · Independent platform</span><span>Informational research, not proof of ownership or title</span></footer>
    </main>
  );
}
