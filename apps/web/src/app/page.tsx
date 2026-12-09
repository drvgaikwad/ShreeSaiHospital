"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, Building2,
  ChevronDown, ChevronRight, CircleHelp, Compass, FileCheck2, FileSearch,
  Fingerprint, Home, Layers3, LoaderCircle, Map, MapPin, Menu, MessageCircle,
  Search, ShieldCheck, Sparkles, UploadCloud, WalletCards, X
} from "lucide-react";

const API = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/$/, "");
type Property = { id: string; canonical_address: string | null; identifiers: { scheme: string; value: string; jurisdiction_code: string | null }[] };

const chatPrompts = [
  "Find a property by survey, gat or CTS number",
  "What records are available for this village?",
  "Trace the recorded history of this property",
  "Find the 7/12, 8A and mutation records",
  "What should I examine before buying this property?",
  "Explain the documents I have uploaded",
  "Search a property by owner name and village",
];
const mapPrompts = [
  "Search a village, locality or full address",
  "Show parcels around this location",
  "Find survey boundaries for this village",
  "Explore property records around Thane",
  "Locate a CTS number on the map",
];
const quickPrompts = [
  { icon: MapPin, label: "Find by location", prompt: "Find a property by village, locality or address" },
  { icon: Fingerprint, label: "Survey / CTS search", prompt: "Find a property using its survey, gat or CTS number" },
  { icon: FileSearch, label: "Explore land records", prompt: "Which land records are available for this property?" },
  { icon: ShieldCheck, label: "Before you buy", prompt: "Prepare a due-diligence checklist for this property" },
];

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<"chat" | "map">("chat");
  const [promptIndex, setPromptIndex] = useState(0);
  const [region, setRegion] = useState("Maharashtra");
  const [regionOpen, setRegionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [results, setResults] = useState<Property[]>([]);
  const prompts = mode === "chat" ? chatPrompts : mapPrompts;
  const activePrompt = prompts[promptIndex % prompts.length];

  useEffect(() => {
    if (query.trim()) return;
    const timer = window.setInterval(() => setPromptIndex((n) => (n + 1) % prompts.length), 3200);
    return () => window.clearInterval(timer);
  }, [query, prompts.length, mode]);

  const navItems = useMemo(() => [
    { href: "/", label: "Discover", icon: Home, active: true },
    { href: "/#map-explore", label: "Explore map", icon: Map },
    { href: "/#research-tools", label: "Research tools", icon: Sparkles },
    { href: "/review", label: "Evidence review", icon: FileCheck2 },
    { href: "/pricing", label: "Plans & pricing", icon: WalletCards },
  ], []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = query.trim();
    if (value.length < 3) { setNotice("Enter a village, address or property identifier to begin."); return; }
    setBusy(true); setNotice(""); setResults([]);
    try {
      const response = await fetch(API + "/v1/properties?q=" + encodeURIComponent(value));
      if (!response.ok) throw new Error("Property search is unavailable right now. Please try again later.");
      const data: Property[] = await response.json();
      setResults(data);
      setNotice(data.length ? `${data.length} matching platform record${data.length === 1 ? "" : "s"} found.` : "No matching records are indexed in BhoomiTrace yet. This does not mean government records do not exist.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not connect to the property search service.");
    } finally { setBusy(false); }
  }

  function choosePrompt(value: string) { setQuery(value); setNotice(""); setResults([]); }
  function switchMode(next: "chat" | "map") { setMode(next); setPromptIndex(0); setNotice(""); }

  return (
    <div className="bt-shell">
      <aside className="bt-sidebar">
        <Link href="/" className="bt-brand" aria-label="BhoomiTrace home">
          <span className="bt-brand-mark"><Layers3 size={22}/></span>
          <span className="bt-brand-copy"><strong>BhoomiTrace</strong><small>PROPERTY INTELLIGENCE</small></span>
        </Link>
        <div className="bt-nav-label">WORKSPACE</div>
        <nav className="bt-nav" aria-label="Main navigation">
          {navItems.map(({href,label,icon:Icon,active}) => <Link key={label} href={href} className={active ? "bt-nav-link active" : "bt-nav-link"}><Icon size={18}/><span>{label}</span>{label === "Evidence review" && <span className="bt-nav-count">Review</span>}</Link>)}
        </nav>
        <div className="bt-sidebar-spacer"/>
        <div className="bt-side-assurance"><ShieldCheck size={19}/><div><strong>Evidence-led research</strong><span>Every finding should trace back to a source. Uncertainty stays visible.</span></div></div>
        <div className="bt-side-footer"><span className="bt-live-dot"/> India-wide platform · Maharashtra first</div>
      </aside>

      <main className="bt-main">
        <header className="bt-topbar">
          <button className="bt-mobile-menu" aria-label={menuOpen ? "Close navigation" : "Open navigation"} onClick={() => setMenuOpen(v => !v)}>{menuOpen ? <X size={21}/> : <Menu size={21}/>}</button>
          <div className="bt-breadcrumb"><span>Workspace</span><ChevronRight size={14}/><strong>Discover</strong></div>
          <div className="bt-top-actions">
            <button className="bt-region" onClick={() => setRegionOpen(v => !v)} aria-expanded={regionOpen}><MapPin size={15}/>{region}<ChevronDown size={14}/></button>
            {regionOpen && <div className="bt-region-menu">{["Maharashtra","Karnataka","Telangana","Tamil Nadu","All India"].map(item => <button key={item} onClick={() => {setRegion(item);setRegionOpen(false);}}>{item}{region === item && <BadgeCheck size={14}/>}</button>)}</div>}
            <Link href="/review" className="bt-icon-action" aria-label="Evidence review"><FileCheck2 size={18}/></Link>
            <Link href="/pricing" className="bt-account-action"><span>Explore plans</span><ArrowUpRight size={15}/></Link>
          </div>
        </header>

        {menuOpen && <div className="bt-mobile-drawer"><nav>{navItems.map(({href,label,icon:Icon}) => <Link href={href} key={label} onClick={() => setMenuOpen(false)}><Icon size={18}/>{label}<ChevronRight size={15}/></Link>)}</nav><p>Independent property intelligence for India.</p></div>}

        <div className="bt-content">
          <section className="bt-intro">
            <div className="bt-intro-copy">
              <div className="bt-overline"><span className="bt-overline-spark"><Sparkles size={13}/></span> YOUR PROPERTY RESEARCH WORKSPACE</div>
              <div className="bt-live-headline" aria-live="polite">
                <span className="bt-headline-kicker">Start with what you know</span>
                <h1>{mode === "chat" ? ["What do you want to understand about this property?","Which property record are you looking for?","Let's investigate the records, not guess the answer."][promptIndex % 3] : ["Explore a place. Find the property context.","Move from the map to the records.","Where should we look next?"][promptIndex % 3]}</h1>
              </div>
              <p>Search across locations and property identifiers, organise documents, and follow every finding back to its source.</p>
            </div>
            <div className="bt-intro-badge"><span className="bt-badge-icon"><Fingerprint size={22}/></span><span><strong>Research with provenance</strong><small>Sources · chronology · confidence</small></span></div>
          </section>

          <section className="bt-composer-wrap" aria-label="Property search and research">
            <form className="bt-composer" onSubmit={submit}>
              <div className="bt-composer-top"><span className="bt-composer-context"><Sparkles size={15}/>{mode === "chat" ? "Ask BhoomiTrace" : "Explore the map"} <span className="bt-context-region">· {region}</span></span><span className="bt-composer-hint">AI-assisted · source-aware</span></div>
              <label className="bt-sr-only" htmlFor="property-query">Ask about a property, location or record</label>
              <textarea id="property-query" value={query} onChange={e => {setQuery(e.target.value);setNotice("");}} placeholder={activePrompt} rows={2} onKeyDown={e => {if(e.key === "Enter" && !e.shiftKey){e.preventDefault();e.currentTarget.form?.requestSubmit();}}}/>
              <div className="bt-composer-bottom">
                <div className="bt-composer-controls">
                  <button type="button" className="bt-attach" title="Document upload is being connected" onClick={() => setNotice("Document upload is being connected to the secure document workspace.")}><UploadCloud size={19}/><span>Attach</span></button>
                  <div className="bt-mode-switch" role="group" aria-label="Research mode">
                    <button type="button" className={mode === "chat" ? "selected" : ""} onClick={() => switchMode("chat")}><MessageCircle size={16}/>Chat</button>
                    <button type="button" className={mode === "map" ? "selected" : ""} onClick={() => switchMode("map")}><Map size={16}/>Map</button>
                  </div>
                </div>
                <button type="submit" className="bt-send" disabled={busy || !query.trim()} aria-label="Search BhoomiTrace">{busy ? <LoaderCircle className="bt-spin" size={19}/> : <ArrowUpRight size={21}/>}</button>
              </div>
            </form>
            <div className="bt-suggestion-row"><span>Try asking</span>{(mode === "chat" ? chatPrompts.slice(0,3) : mapPrompts.slice(0,3)).map(p => <button key={p} onClick={() => choosePrompt(p)}>{p}<ArrowUpRight size={12}/></button>)}</div>
            {notice && <div className="bt-notice" role="status">{notice}</div>}
            {results.length > 0 && <div className="bt-results"><div className="bt-results-heading"><strong>Matching platform records</strong><span>{results.length} result(s)</span></div>{results.map(p => <Link href={"/property/" + p.id} key={p.id} className="bt-result"><span className="bt-result-icon"><Building2 size={18}/></span><span><strong>{p.canonical_address || "Address not recorded"}</strong><small>{p.identifiers.map(x => x.scheme + ": " + x.value).join(" · ") || "No identifiers recorded"} · Platform record</small></span><ArrowUpRight size={17}/></Link>)}</div>}
          </section>

          <section className="bt-quick-grid" aria-label="Popular property tasks">
            {quickPrompts.map(({icon:Icon,label,prompt}) => <button className="bt-quick-card" key={label} onClick={() => {choosePrompt(prompt);window.scrollTo({top:0,behavior:"smooth"});}}><span className="bt-quick-icon"><Icon size={19}/></span><span><strong>{label}</strong><small>{label === "Find by location" ? "Village, locality or address" : label === "Survey / CTS search" ? "Survey, gat, CTS or ULPIN" : label === "Explore land records" ? "7/12, 8A, mutation and more" : "Build a document checklist"}</small></span><ArrowUpRight size={16} className="bt-quick-arrow"/></button>)}
          </section>

          <section className="bt-map-section" id="map-explore">
            <div className="bt-section-head"><div><span className="bt-section-eyebrow">GEOGRAPHIC DISCOVERY</span><h2>Start from the place, not just the paperwork.</h2><p>Explore a location and narrow down to the records and identifiers available for it.</p></div><button className="bt-text-link" onClick={() => {switchMode("map");document.getElementById("property-query")?.focus();}}>Open map search <ArrowRight size={15}/></button></div>
            <div className="bt-map-preview">
              <div className="bt-map-art" aria-label="Illustrative map preview; live parcel layers are not connected yet">
                <div className="bt-map-water water-a"/><div className="bt-map-water water-b"/>
                <div className="bt-map-road road-a"/><div className="bt-map-road road-b"/><div className="bt-map-road road-c"/><div className="bt-map-road road-d"/>
                <div className="bt-map-block block-a"/><div className="bt-map-block block-b"/><div className="bt-map-block block-c"/><div className="bt-map-block block-d"/>
                <span className="bt-map-label label-city">THANE</span><span className="bt-map-label label-place">MANPADA</span><span className="bt-map-label label-road">GHODBUNDER ROAD</span>
                <span className="bt-map-pin"><MapPin size={18}/></span>
                <span className="bt-map-attribution">Illustrative map preview</span>
              </div>
              <div className="bt-map-aside"><span className="bt-map-aside-icon"><MapPin size={19}/></span><div><strong>Explore Maharashtra first</strong><p>Begin with a village, locality, survey number or CTS reference. Parcel-level map data will appear only when a permitted source is connected.</p></div><button onClick={() => {switchMode("map");choosePrompt("Explore property records around Thane, Maharashtra");document.getElementById("property-query")?.focus();}}>Explore this area <ArrowRight size={15}/></button></div>
            </div>
          </section>

          <section className="bt-tools-section" id="research-tools">
            <div className="bt-section-head"><div><span className="bt-section-eyebrow">THE RESEARCH WORKFLOW</span><h2>From discovery to evidence.</h2><p>A connected workspace for every stage of property investigation.</p></div></div>
            <div className="bt-tools-grid">
              <Link href="/review" className="bt-tool-card"><span className="bt-tool-icon mint"><FileCheck2 size={20}/></span><strong>Evidence review</strong><p>Review extracted facts against their original pages and keep uncertain items visible.</p><span>Open workspace <ArrowRight size={14}/></span></Link>
              <Link href="/review" className="bt-tool-card"><span className="bt-tool-icon blue"><BookOpen size={20}/></span><strong>Document intelligence</strong><p>Organise property files and preserve document provenance, page references and extraction history.</p><span>Explore documents <ArrowRight size={14}/></span></Link>
              <Link href="/pricing" className="bt-tool-card"><span className="bt-tool-icon sand"><WalletCards size={20}/></span><strong>Research services</strong><p>Understand the proposed scope and pricing before commissioning a research pass.</p><span>View plans <ArrowRight size={14}/></span></Link>
            </div>
          </section>

          <section className="bt-trust-strip"><span><ShieldCheck size={20}/></span><div><strong>Information is not a title certificate.</strong><p>Search results and extracted facts are informational. We distinguish government documents, source-linked evidence, reviewed facts and legal conclusions. Missing records are not proof of absence.</p></div><Link href="/pricing">How research works <ArrowRight size={14}/></Link></section>
          <footer className="bt-footer"><Link href="/" className="bt-footer-brand"><Layers3 size={17}/> BhoomiTrace</Link><span>Independent property intelligence · India</span><div><Link href="/pricing">Pricing</Link><Link href="/review">Evidence review</Link><a href="mailto:support@bhoomitrace.in">Support</a></div></footer>
        </div>
      </main>

      <nav className="bt-mobile-bottom" aria-label="Mobile navigation">
        <Link href="/" className="current"><Home size={19}/><span>Home</span></Link>
        <Link href="/#map-explore"><Map size={19}/><span>Map</span></Link>
        <button onClick={() => {switchMode("chat");document.getElementById("property-query")?.focus();}}><Sparkles size={20}/><span>Ask</span></button>
        <Link href="/review"><FileCheck2 size={19}/><span>Evidence</span></Link>
        <Link href="/pricing"><WalletCards size={19}/><span>Plans</span></Link>
      </nav>
    </div>
  );
}
