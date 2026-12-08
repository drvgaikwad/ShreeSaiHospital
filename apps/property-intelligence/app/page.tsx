"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight, Building2, Check, ChevronDown, CircleHelp, FileSearch,
  FileText, Landmark, MapPin, Menu, Search, ShieldCheck,
  Sparkles, UserRound, X
} from "lucide-react";

type SearchMode = "person" | "parcel" | "document";
const modes: { id: SearchMode; label: string; detail: string }[] = [
  { id: "person", label: "By person", detail: "Find records associated with a person's name" },
  { id: "parcel", label: "By property", detail: "Search using village and survey / Gat number" },
  { id: "document", label: "By document", detail: "Use a registration or document reference" }
];

export default function Home() {
  const [mode, setMode] = useState<SearchMode>("parcel");
  const [name, setName] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [survey, setSurvey] = useState("");
  const [documentRef, setDocumentRef] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [apiMessage, setApiMessage] = useState("");
  const [requestId, setRequestId] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const valid = useMemo(() => {
    if (mode === "person") return name.trim().length > 1 && village.trim().length > 1;
    if (mode === "parcel") return village.trim().length > 1 && survey.trim().length > 0;
    return documentRef.trim().length > 2;
  }, [mode, name, village, survey, documentRef]);

  function changeMode(next: SearchMode) {
    setMode(next); setSubmitted(false); setApiMessage(""); setRequestId("");
  }

  async function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true); setSubmitted(false); setApiMessage("");
    const payload = mode === "person"
      ? { type: "person", name, village, district }
      : mode === "parcel"
        ? { type: "parcel", village, surveyNumber: survey, district }
        : { type: "document", documentReference: documentRef };
    try {
      const response = await fetch("/api/search", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Search request could not be submitted.");
      setRequestId(result.requestId || "");
      let message = result.message || "Request received.";
      if (mode !== "document") {
        try {
          const discoveryResponse = await fetch("/api/discovery", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(mode === "person"
              ? { type: "PERSON", name, village, district }
              : { type: "PARCEL", village, surveyNumber: survey, district })
          });
          const discovery = await discoveryResponse.json();
          if (discoveryResponse.ok) {
            message = discovery.message || message;
            if (Array.isArray(discovery.results) && discovery.results.length) {
              message += ` Retrieved ${discovery.results.length} matching indexed record(s). Review source details before drawing conclusions.`;
            }
          } else {
            message += " The indexed-record lookup is not available yet.";
          }
        } catch {
          message += " The indexed-record lookup could not be completed.";
        }
      }
      setApiMessage(message);
      setSubmitted(true);
    } catch (error) {
      setApiMessage(error instanceof Error ? error.message : "Unable to contact the search service.");
      setSubmitted(true);
    } finally { setBusy(false); }
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Property Intelligence home">
          <span className="brand-mark"><Landmark size={21} strokeWidth={2.1} /></span>
          <span>Property<span className="brand-light">Intelligence</span></span>
        </a>
        <nav className={menuOpen ? "nav-links nav-open" : "nav-links"}>
          <a href="#search">Property search</a><a href="#how-it-works">How it works</a><a href="#records">Records & documents</a>
        </nav>
        <div className="top-actions">
          <button className="text-button" onClick={() => document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" })}>How it works</button>
          <button className="sign-in" onClick={() => alert("Account sign-in will be added with the authentication module.")}>Sign in <ArrowRight size={15} /></button>
          <button className="menu-toggle" aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        </div>
      </header>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse" /> INDIA-WIDE PROPERTY INFORMATION</div>
          <h1>Know the records.<br /><em>Understand the property.</em></h1>
          <p className="hero-lead">Search public property records by a person, a survey number, or a document reference. Bring scattered information into one clear view.</p>
          <div className="trust-line"><ShieldCheck size={17} /> Source-led information. Clear limitations. No claims of guaranteed title.</div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
          <div className="map-sheet"><div className="map-grid" />
            <svg viewBox="0 0 420 300" role="img" aria-label="Abstract land parcel map">
              <path d="M25 48 L140 25 L195 74 L180 142 L70 160 L25 112 Z" /><path d="M140 25 L255 42 L285 105 L195 74 Z" /><path d="M285 105 L385 70 L397 168 L310 194 L260 160 Z" /><path d="M70 160 L180 142 L210 225 L95 270 L35 218 Z" /><path d="M180 142 L260 160 L310 194 L270 270 L210 225 Z" /><path d="M195 74 L285 105 L260 160 L180 142 Z" /><path d="M310 194 L397 168 L380 263 L270 270 Z" />
            </svg>
            <div className="map-pin"><MapPin size={19} fill="currentColor" /></div>
            <div className="map-caption"><span className="caption-dot" /> PARCEL VIEW <small>Illustrative map</small></div>
          </div>
          <div className="floating-card"><span className="floating-icon"><FileSearch size={18} /></span><span><b>One search workspace</b><small>People · Parcels · Documents</small></span><Check size={17} className="floating-check" /></div>
        </div>
      </section>
      <section className="search-section" id="search">
        <div className="section-heading"><div><div className="eyebrow dark">START WITH WHAT YOU KNOW</div><h2>What are you looking for?</h2></div><span className="secure-note"><ShieldCheck size={15} /> Your search stays private</span></div>
        <div className="search-card">
          <div className="mode-tabs" role="tablist" aria-label="Search type">
            {modes.map((item) => <button key={item.id} role="tab" aria-selected={mode === item.id} className={mode === item.id ? "mode-tab active" : "mode-tab"} onClick={() => changeMode(item.id)}>
              {item.id === "person" ? <UserRound size={18} /> : item.id === "parcel" ? <MapPin size={18} /> : <FileText size={18} />}<span>{item.label}</span>
            </button>)}
          </div>
          <form className="search-form" onSubmit={submitSearch}>
            {mode === "person" && <div className="field-grid">
              <label>Person&apos;s name<input value={name} onChange={e => setName(e.target.value)} placeholder="Enter full or partial name" autoComplete="name" /></label>
              <label>Village / locality<input value={village} onChange={e => setVillage(e.target.value)} placeholder="Enter village or locality" /></label>
              <label>District (optional)<input value={district} onChange={e => setDistrict(e.target.value)} placeholder="Select or enter district" /></label>
            </div>}
            {mode === "parcel" && <div className="field-grid">
              <label>Village / locality<input value={village} onChange={e => setVillage(e.target.value)} placeholder="Enter village name" /></label>
              <label>Survey / Gat / plot number<input value={survey} onChange={e => setSurvey(e.target.value)} placeholder="e.g. 124/2A" /></label>
              <label>District (optional)<input value={district} onChange={e => setDistrict(e.target.value)} placeholder="Select or enter district" /></label>
            </div>}
            {mode === "document" && <div className="field-grid single-field"><label>Document / registration reference<input value={documentRef} onChange={e => setDocumentRef(e.target.value)} placeholder="Enter document number or registration reference" /></label></div>}
            <div className="form-footer"><span className="helper"><CircleHelp size={15} /> {modes.find(m => m.id === mode)?.detail}</span><button className="search-submit" type="submit" disabled={!valid || busy}>{busy ? "Searching…" : "Search records"} <Search size={17} /></button></div>
          </form>
          {submitted && <div className="demo-result" role="status">
            <div className="result-icon"><Sparkles size={20} /></div>
            <div className="result-copy"><b>{requestId ? "Search request received" : "Search service response"}</b><p>{apiMessage}</p>{requestId && <span>Reference: {requestId}. Results are limited to indexed sources approved for access.</span>}</div>
            <button className="close-result" aria-label="Close result" onClick={() => setSubmitted(false)}><X size={17} /></button>
          </div>}
        </div>
        <p className="privacy-note">A name match or revenue-record entry is informational and must not be treated as conclusive proof of ownership or title.</p>
      </section>
      <section className="how-section" id="how-it-works">
        <div className="section-heading centered"><div className="eyebrow dark">A CLEARER WAY TO RESEARCH</div><h2>From a search to a useful record set</h2><p>Start with the information you have. Review what can be retrieved. Understand where every result came from.</p></div>
        <div className="steps">
          <article className="step"><span className="step-no">01</span><div className="step-icon"><Search /></div><h3>Search</h3><p>Start with a person&apos;s name, a parcel identifier, or a document reference.</p></article>
          <article className="step"><span className="step-no">02</span><div className="step-icon"><FileSearch /></div><h3>Discover</h3><p>See whether relevant records may be available. Actual matches are shown only when supported by retrieved sources.</p></article>
          <article className="step"><span className="step-no">03</span><div className="step-icon"><FileText /></div><h3>Retrieve</h3><p>Request available records and receive source details, retrieval dates, and document copies where authorised.</p></article>
        </div>
      </section>
      <section className="records-section" id="records">
        <div className="records-heading"><div><div className="eyebrow dark">RECORDS WE PLAN TO SUPPORT</div><h2>Different records. One organised view.</h2></div><span className="records-tag">Roadmap · India-wide</span></div>
        <div className="record-grid">
          <div className="record-item"><span><FileText /></span><div><b>7/12 and 8A</b><small>Revenue record extracts</small></div><ChevronDown size={15} /></div>
          <div className="record-item"><span><Landmark /></span><div><b>Property Card</b><small>Urban property records</small></div><ChevronDown size={15} /></div>
          <div className="record-item"><span><FileSearch /></span><div><b>Index II</b><small>Registered transaction index</small></div><ChevronDown size={15} /></div>
          <div className="record-item"><span><Building2 /></span><div><b>Mutation / Ferfar</b><small>Mutation entries and history</small></div><ChevronDown size={15} /></div>
        </div>
      </section>
      <section className="disclaimer"><ShieldCheck size={20} /><p><b>Important:</b> This service is designed for property information and document discovery. Government-record entries can be incomplete, delayed, disputed, or inconsistent. Our reports will identify their sources and will not be represented as legal proof of ownership or a title certificate.</p></section>
      <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Landmark size={18} /></span><span>Property<span className="brand-light">Intelligence</span></span></a><span>Independent platform · Product name provisional</span><span>© 2026 Property Intelligence</span></footer>
    </main>
  );
}
