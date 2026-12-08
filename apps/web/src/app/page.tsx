"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, BookOpenCheck, Building2, ChevronRight, CircleHelp, Compass, FileSearch, FileText, Fingerprint, Layers3, LoaderCircle, MapPin, Search, ShieldCheck, Sparkles, WalletCards } from "lucide-react";

const API=(process.env.NEXT_PUBLIC_API_BASE_URL||"http://localhost:8000").replace(/\/$/,"");
type Property={id:string;canonical_address:string|null;identifiers:{scheme:string;value:string;jurisdiction_code:string|null}[]};
const suggestions=["Find a property by survey number","Check the records available for my land","Understand a property's ownership history"];

export default function Home(){
 const [query,setQuery]=useState("");const [results,setResults]=useState<Property[]>([]);
 const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();if(query.trim().length<3){setNotice("Enter at least three characters to search.");return;}setBusy(true);setNotice("");setResults([]);
  try{const r=await fetch(API+"/v1/properties?q="+encodeURIComponent(query.trim()));if(!r.ok)throw new Error("Search service returned "+r.status+".");const data:Property[]=await r.json();setResults(data);setNotice(data.length?data.length+" matching platform record(s).":"No matching platform records. Try another identifier or address spelling.");}
  catch(e){setNotice(e instanceof Error?e.message:"Search service is unavailable. Check the API connection.");}finally{setBusy(false);}}
 return <div className="app-shell">
  <aside className="app-sidebar">
   <Link href="/" className="app-brand"><span className="brand-mark"><Layers3 size={21}/></span><span><strong>BhoomiTrace</strong><small>PROPERTY INTELLIGENCE</small></span></Link>
   <div className="sidebar-caption">WORKSPACE</div>
   <Link className="side-link active" href="/"><Compass size={17}/> Discover</Link>
   <Link className="side-link" href="/#how-it-works"><MapPin size={17}/> Property research</Link>
   <Link className="side-link" href="/review"><BookOpenCheck size={17}/> Evidence review</Link>
   <Link className="side-link" href="/pricing"><WalletCards size={17}/> Plans & pricing</Link>
   <div className="sidebar-bottom"><div className="sidebar-note"><ShieldCheck size={18}/><div><strong>Evidence before opinion</strong><span>Every extracted fact should lead back to its source.</span></div></div><div className="sidebar-version">Independent property research · India</div></div>
  </aside>
  <main className="app-main">
   <header className="topbar"><div className="breadcrumb">Workspace <ChevronRight size={14}/> <strong>Discover</strong></div><div className="topbar-right"><span className="service-status"><i/> Development preview</span><Link href="/pricing" className="topbar-link">View plans <ArrowUpRight size={14}/></Link></div></header>
   <section className="welcome-section">
    <div className="welcome-copy"><div className="eyebrow"><Sparkles size={14}/> PROPERTY RESEARCH, REIMAGINED</div><h1>Know the property.<br/><em>Know what the records say.</em></h1><p>Bring scattered property information into one evidence-led workspace. Search, organise documents and understand what is known, unclear or still missing.</p></div>
    <div className="welcome-art" aria-hidden="true"><div className="art-grid"/><div className="art-pin"><MapPin size={28}/></div><div className="art-ring ring-one"/><div className="art-ring ring-two"/><div className="art-label label-top">PARCEL / RECORD</div><div className="art-label label-bottom">SOURCE-LINKED RESEARCH</div></div>
   </section>
   <section className="search-section">
    <div className="section-kicker">START WITH A PROPERTY</div><h2>What would you like to find?</h2><p className="section-sub">Search using an address, survey / GAT / CTS number or another property reference.</p>
    <form className="property-search" onSubmit={submit}><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Survey No. 112/3, Devanahalli or CTS number"/><button type="submit" disabled={busy}>{busy?<LoaderCircle className="spin" size={17}/>:<>Search records <ArrowRight size={16}/></>}</button></form>
    <div className="search-hints"><span>Try:</span>{suggestions.map((s,i)=><button key={i} type="button" onClick={()=>setQuery(s)}>{s}</button>)}</div>
    {notice&&<div className="search-notice" role="status">{notice}</div>}
    {results.length>0&&<section className="search-results"><div className="results-heading"><strong>Matching property records</strong><span>{results.length} result(s)</span></div>{results.map(p=><Link className="result-row" href={"/property/"+p.id} key={p.id}><span className="result-icon"><MapPin size={18}/></span><span className="result-copy"><strong>{p.canonical_address||"Property address not recorded"}</strong><small>{p.identifiers.length?p.identifiers.map(x=>x.scheme+": "+x.value+(x.jurisdiction_code?" · "+x.jurisdiction_code:"")).join("  |  "):"No identifiers recorded"}</small><small>Platform record · {p.id}</small></span><ArrowUpRight size={17}/></Link>)}</section>}
   </section>
   <section className="journey-section" id="how-it-works"><div className="section-heading-row"><div><div className="section-kicker">A CLEARER WAY TO INVESTIGATE</div><h2>From a question to supporting evidence.</h2></div><span className="quiet-tag">Built in stages</span></div>
    <div className="journey-grid">
     <article className="journey-card"><span className="journey-number">01</span><div className="journey-icon blue"><Search size={20}/></div><h3>Discover</h3><p>Start with a location or property identifier. Find records already available in your workspace.</p><span className="journey-state">Search foundation available</span></article>
     <article className="journey-card"><span className="journey-number">02</span><div className="journey-icon teal"><FileSearch size={20}/></div><h3>Collect</h3><p>Bring together authorised records and your own documents, preserving the original file and its source.</p><span className="journey-state planned">Retrieval integrations planned</span></article>
     <article className="journey-card"><span className="journey-number">03</span><div className="journey-icon violet"><Sparkles size={20}/></div><h3>Understand</h3><p>Organise facts, compare historical events and identify conflicts or gaps that need attention.</p><span className="journey-state planned">AI research engine planned</span></article>
     <article className="journey-card"><span className="journey-number">04</span><div className="journey-icon amber"><BadgeCheck size={20}/></div><h3>Verify</h3><p>Review every extracted candidate against its source page. Keep uncertainty visible.</p><Link href="/review" className="journey-link">Open evidence review <ArrowRight size={14}/></Link></article>
    </div>
   </section>
   <section className="trust-band"><div className="trust-symbol"><Fingerprint size={24}/></div><div><strong>A record is evidence—not automatically a title conclusion.</strong><p>We distinguish source documents, extracted text, reviewed facts and unresolved questions. Missing data is never presented as proof that something does not exist.</p></div><Link href="/pricing">How the service works <ArrowRight size={15}/></Link></section>
   <section className="bottom-cta"><div><div className="section-kicker">CLEAR PRICING, NO SURPRISES</div><h2>Research one property at a time.</h2><p>Start with free discovery. Pay when you choose to commission a property research pass.</p></div><Link href="/pricing" className="cta-button">See plans & pricing <ArrowRight size={16}/></Link></section>
   <footer className="app-footer"><span>© {new Date().getFullYear()} BhoomiTrace · Independent property intelligence</span><span><Link href="/pricing">Pricing</Link><Link href="/review">Evidence review</Link></span></footer>
  </main>
 </div>;
}
