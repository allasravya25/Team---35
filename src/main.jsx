import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Bell, BriefcaseBusiness,
  CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3, Coins,
  CreditCard, Download, FileCheck2, FileText, Fingerprint, HeartHandshake, Home, Landmark,
  LockKeyhole, LogOut, Menu, Plus, Search, ShieldCheck, Sparkles, TrendingUp, UploadCloud,
  Wallet, X, Zap,
} from "lucide-react";
import "./styles.css";

const STORAGE_KEY = "loansphere.v1";
const money = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(value) || 0);
const dateLabel = (value) => new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));

function seedData() {
  return {
    user: null,
    role: "borrower",
    loans: [
      { id: "LN-2048", name: "Alex Morgan", email: "alex@example.com", purpose: "Home renovation", amount: 12500, income: 6800, tenure: 24, status: "Approved", createdAt: "2026-03-12T10:00:00.000Z", risk: 28, reason: "Stable income (2.4× requested payment) and a manageable debt-to-income estimate support this request.", reviewerReason: "Strong repayment capacity and clear renovation budget.", documents: ["renovation-estimate.pdf"], events: [] },
      { id: "LN-2047", name: "Jordan Lee", email: "jordan@example.com", purpose: "Debt consolidation", amount: 8400, income: 4200, tenure: 18, status: "Under review", createdAt: "2026-03-15T10:00:00.000Z", risk: 45, reason: "Requested payment is within the estimated affordability range. Recent credit history needs a closer look.", reviewerReason: "", documents: [], events: [] },
      { id: "LN-2046", name: "Sam Rivera", email: "sam@example.com", purpose: "Equipment purchase", amount: 22000, income: 9100, tenure: 36, status: "Rejected", createdAt: "2026-03-09T10:00:00.000Z", risk: 67, reason: "The requested amount creates a higher estimated payment burden relative to reported monthly income.", reviewerReason: "Please reapply with a lower amount or a longer repayment term.", documents: [], events: [] },
    ],
    activity: [],
  };
}

function readData() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored && Array.isArray(stored.loans)) return { ...seedData(), ...stored };
  } catch (error) {
    console.error("Could not read saved LoanSphere data.", error);
  }
  return seedData();
}

async function hashEvent(previousHash, event) {
  const payload = `${previousHash}|${JSON.stringify({ type: event.type, detail: event.detail, at: event.at, by: event.by })}`;
  if (!globalThis.crypto?.subtle) throw new Error("Secure event hashing is unavailable in this browser context.");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function encodeBase32(bytes) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  let buffer = 0;
  let bits = 0;
  let output = "";
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(buffer >> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) output += alphabet[(buffer << (5 - bits)) & 31];
  return output;
}

async function readDocument(file) {
  if (!globalThis.crypto?.subtle) throw new Error("Secure document hashing is unavailable in this browser context.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const cidBytes = new Uint8Array([1, 0x55, 0x12, 0x20, ...digest]);
  const content = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("The selected document could not be read."));
    reader.readAsDataURL(file);
  });
  return { name: file.name, size: file.size, contentType: file.type, content, cid: `b${encodeBase32(cidBytes)}` };
}

async function addLoanEvent(loan, type, detail, by) {
  const events = loan.events || [];
  const event = { type, detail, by, at: new Date().toISOString(), previousHash: events.at(-1)?.hash || "GENESIS" };
  event.hash = await hashEvent(event.previousHash, event);
  return { ...loan, events: [...events, event] };
}

async function checkEventChain(events) {
  let previousHash = "GENESIS";
  for (const event of events || []) {
    if (event.previousHash !== previousHash || await hashEvent(previousHash, event) !== event.hash) return false;
    previousHash = event.hash;
  }
  return true;
}

function IconBox({ icon: Icon, tone = "blue" }) {
  return <span className={`icon-box ${tone}`}><Icon size={19} strokeWidth={1.8} /></span>;
}

function Status({ children }) {
  const kind = String(children).toLowerCase().replaceAll(" ", "-");
  return <span className={`status status-${kind}`}><span className="status-dot" />{children}</span>;
}

function Brand({ onClick }) {
  return <button className="brand" onClick={onClick} aria-label="LoanSphere home"><span className="brand-mark"><Landmark size={21} strokeWidth={2.2} /></span><span>loan<span>sphere</span></span></button>;
}

function Header({ page, navigate, user, role, setRole, logout }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return <header className="topbar">
    <div className="topbar-inner">
      <div className="top-left">
        <Brand onClick={() => navigate("home")} />
        <span className="top-divider" />
        <nav className={`main-nav ${mobileOpen ? "nav-open" : ""}`}>
          <button className={page === "home" ? "nav-active" : ""} onClick={() => { navigate("home"); setMobileOpen(false); }}><Home size={16} />Home</button>
          {user && <button className={page === "dashboard" || page === "lender" ? "nav-active" : ""} onClick={() => { navigate("dashboard"); setMobileOpen(false); }}><Wallet size={16} />Dashboard</button>}
        </nav>
      </div>
      <div className="top-actions">
        {user ? <>
          <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /><i /></button>
          <div className="profile-wrap">
            <button className="profile-button" onClick={() => setProfileOpen(!profileOpen)} aria-expanded={profileOpen}>
              <span className="avatar">{(user.name || "A").split(" ").map((word) => word[0]).slice(0, 2).join("")}</span>
              <span className="profile-copy"><b>{user.name}</b><small>{role === "lender" ? "Lender account" : "Borrower account"}</small></span>
              <ChevronDown size={16} />
            </button>
            {profileOpen && <div className="profile-menu">
              <span className="menu-label">Switch demo role</span>
              <button onClick={() => { setRole("borrower"); setProfileOpen(false); }}><Wallet size={16} /> Borrower view {role === "borrower" && <Check size={15} />}</button>
              <button onClick={() => { setRole("lender"); setProfileOpen(false); }}><Landmark size={16} /> Lender view {role === "lender" && <Check size={15} />}</button>
              <span className="menu-divider" />
              <button onClick={() => { logout(); setProfileOpen(false); }}><LogOut size={16} /> Sign out</button>
            </div>}
          </div>
        </> : <button className="button button-dark button-small" onClick={() => navigate("auth")}>Sign in <ArrowRight size={15} /></button>}
        <button className="mobile-menu icon-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle navigation"><Menu size={20} /></button>
      </div>
    </div>
  </header>;
}

function HomePage({ navigate }) {
  return <main className="home-page">
    <section className="hero shell">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-pulse" /> THE FUTURE OF FAIR FINANCE</div>
        <h1>Good money.<br /><span>Better possibilities.</span></h1>
        <p className="hero-description">A more human way to borrow and lend. Transparent decisions, thoughtful risk insights, and trust that travels with you.</p>
        <div className="hero-actions"><button className="button button-primary" onClick={() => navigate("auth")}>Get started <ArrowRight size={17} /></button><button className="text-button" onClick={() => navigate("auth")}>Explore the platform <span className="play-icon">▶</span></button></div>
        <div className="hero-proof"><div className="proof-avatars"><span>AM</span><span>JL</span><span>SR</span></div><p><strong>A fairer financial future</strong><br />Built around people, not paperwork.</p></div>
      </div>
      <div className="hero-art">
        <div className="art-glow" />
        <div className="orbit orbit-one" /><div className="orbit orbit-two" />
        <div className="hero-card">
          <div className="hero-card-top"><span className="mini-brand"><span className="brand-mark"><Landmark size={15} /></span> loan<span>sphere</span></span><span className="card-chip"><span /> TRUST SCORE</span></div>
          <div className="trust-score"><span>84</span><small>/ 100</small><span className="score-trend"><TrendingUp size={14} /> +6 pts</span></div>
          <div className="score-caption">Your financial trust is growing</div>
          <div className="score-graph"><svg viewBox="0 0 360 95" role="img" aria-label="Trust score trending upward"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#69b7ef" stopOpacity=".28" /><stop offset="100%" stopColor="#69b7ef" stopOpacity="0" /></linearGradient></defs><path d="M0 74 C35 69 36 46 72 56 S114 65 144 39 S192 58 221 30 S270 39 300 18 S335 22 360 6 V95 H0Z" fill="url(#area)" /><path d="M0 74 C35 69 36 46 72 56 S114 65 144 39 S192 58 221 30 S270 39 300 18 S335 22 360 6" fill="none" stroke="#61b2e9" strokeWidth="3" strokeLinecap="round" /><circle cx="360" cy="6" r="5" fill="#61b2e9" stroke="white" strokeWidth="3" /></svg></div>
          <div className="graph-labels"><span>JAN</span><span>FEB</span><span>MAR</span><span>APR</span><span>MAY</span><span>JUN</span></div>
          <div className="hero-card-bottom"><div><small>AVAILABLE TO YOU</small><strong>$12,500</strong></div><span className="approved-badge"><Check size={13} /> Pre-qualified</span></div>
        </div>
        <div className="floating-note note-top"><span className="note-icon"><ShieldCheck size={17} /></span><span><b>Trust, made visible</b><small>Every decision explained</small></span></div>
        <div className="floating-note note-bottom"><span className="note-icon note-green"><ArrowDownLeft size={17} /></span><span><b>$2,450.00</b><small>Payment received · just now</small></span></div>
        <div className="art-dot dot-one" /><div className="art-dot dot-two" /><div className="art-dot dot-three" />
      </div>
      <div className="hero-footnote"><span><LockKeyhole size={13} /> YOUR DATA, ALWAYS YOURS</span><span>01 — 03</span></div>
    </section>
    <section className="home-strip shell"><div className="strip-label">A smarter way forward</div><div className="strip-feature"><span className="strip-icon"><Sparkles size={17} /></span><span><b>Clear by design</b><small>Know why, every time.</small></span></div><div className="strip-feature"><span className="strip-icon"><Fingerprint size={17} /></span><span><b>Trust that travels</b><small>Your history stays yours.</small></span></div><div className="strip-feature"><span className="strip-icon"><HeartHandshake size={17} /></span><span><b>People over process</b><small>Finance with a human side.</small></span></div><button className="strip-arrow" aria-label="Get started" onClick={() => navigate("auth")}><ArrowRight size={19} /></button></section>
    <section className="home-below shell"><div><span className="eyebrow">HOW IT WORKS</span><h2>Financial trust, made simple.</h2><p>One thoughtful application. An explainable decision. A clearer path to what comes next.</p></div><button className="button button-outline" onClick={() => navigate("auth")}>See your dashboard <ArrowRight size={16} /></button></section>
  </main>;
}

function AuthPage({ onLogin, navigate }) {
  const [role, setRole] = useState("borrower");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    if (!name.trim() || !email.includes("@")) { setError("Enter your name and a valid email address."); return; }
    onLogin({ name: name.trim(), email: email.trim().toLowerCase() }, role);
  }
  return <main className="auth-page shell">
    <button className="back-link" onClick={() => navigate("home")}><ArrowLeft size={16} /> Back to home</button>
    <div className="auth-layout">
      <div className="auth-intro"><span className="eyebrow"><span className="eyebrow-pulse" /> YOUR NEXT CHAPTER STARTS HERE</span><h1>Money moves<br />better <span>together.</span></h1><p>Step into a more transparent way to borrow and lend. Start with a demo account — no password needed.</p><div className="auth-trust"><ShieldCheck size={18} /><span><b>Private by design</b><small>Demo details stay in this browser.</small></span></div></div>
      <form className="auth-card" onSubmit={submit}><div className="auth-card-heading"><span className="icon-box blue"><LockKeyhole size={20} /></span><div><h2>Welcome to LoanSphere</h2><p>Choose your account and let's begin.</p></div></div>
        <label className="form-label">I’m here as a</label><div className="role-picker"><button type="button" className={role === "borrower" ? "role-option selected" : "role-option"} onClick={() => setRole("borrower")}><Wallet size={18} /><span><b>Borrower</b><small>Find the right loan</small></span>{role === "borrower" && <CheckCircle2 size={17} />}</button><button type="button" className={role === "lender" ? "role-option selected" : "role-option"} onClick={() => setRole("lender")}><Landmark size={18} /><span><b>Lender</b><small>Review applications</small></span>{role === "lender" && <CheckCircle2 size={17} />}</button></div>
        <label className="form-label" htmlFor="auth-name">Your name</label><input id="auth-name" className="input" placeholder="e.g. Alex Morgan" value={name} onChange={(event) => setName(event.target.value)} />
        <label className="form-label" htmlFor="auth-email">Email address</label><input id="auth-email" className="input" type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        {error && <p className="form-error">{error}</p>}<button className="button button-primary button-full" type="submit">Continue to dashboard <ArrowRight size={16} /></button><p className="auth-legal"><LockKeyhole size={12} /> Demo sign-in only — no password or external service.</p>
      </form>
    </div>
  </main>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}

function MetricCard({ icon: Icon, title, value, note, tone = "blue" }) {
  return <article className="metric-card"><div className="metric-top"><IconBox icon={Icon} tone={tone} /><span className="metric-note">{note}</span></div><div className="metric-value">{value}</div><div className="metric-title">{title}</div></article>;
}

function RiskCard({ loan }) {
  const rating = loan.risk < 35 ? "Lower" : loan.risk < 55 ? "Moderate" : "Higher";
  return <section className="panel risk-panel"><div className="panel-heading"><div><span className="eyebrow">EXPLAINABLE INSIGHT</span><h2>Your risk snapshot</h2></div><span className="simulated-tag"><Sparkles size={12} /> SIMULATED</span></div><div className="risk-body"><div className="risk-meter"><div className="risk-ring" style={{ "--risk": `${loan.risk * 3.6}deg` }}><div><strong>{loan.risk}</strong><small>/100</small></div></div><span className={`risk-rating risk-${rating.toLowerCase()}`}>{rating} estimated risk</span></div><div className="risk-copy"><strong>What shaped this estimate</strong><p>{loan.reason}</p><div className="risk-factors"><span><CheckCircle2 size={15} /> Income consistency</span><span><CheckCircle2 size={15} /> Payment affordability</span><span><CircleHelp size={15} /> Self-reported information</span></div></div></div><div className="disclaimer"><CircleHelp size={14} /> Illustrative estimate only. Not a credit score or lending decision.</div></section>;
}

function ActivityPanel({ loans, user }) {
  const entries = loans.filter((loan) => loan.events?.length).flatMap((loan) => loan.events.map((event) => ({ ...event, loanId: loan.id }))).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5);
  return <section className="panel activity-panel"><div className="panel-heading"><div><span className="eyebrow">YOUR TIMELINE</span><h2>Recent activity</h2></div><span className="activity-count">{entries.length} events</span></div>
    {entries.length ? <div className="activity-list">{entries.map((event, index) => <div className="activity-row" key={`${event.loanId}-${event.hash}`}><span className={`activity-icon activity-${index % 3}`}><FileCheck2 size={16} /></span><div><b>{event.type}</b><p>{event.detail}</p><small>{dateLabel(event.at)} · {event.loanId}</small></div><span className="chain-check" title={`Hash ${event.hash}`}><ShieldCheck size={17} /></span></div>)}</div> : <div className="empty-activity"><span className="empty-icon"><Clock3 size={19} /></span><b>Your activity will appear here</b><p>Apply for a loan to start your transparent event history.</p></div>}
    <div className="activity-foot"><ShieldCheck size={14} /> Event history is hash-linked in this demo browser.</div>
  </section>;
}

function LoanRow({ loan, onClick }) {
  return <button className="loan-row" onClick={onClick}><span className="loan-id-cell"><span className="loan-file"><FileText size={17} /></span><span><b>{loan.id}</b><small>{loan.purpose}</small></span></span><span className="loan-date">{dateLabel(loan.createdAt)}</span><span className="loan-amount">{money(loan.amount)}</span><Status>{loan.status}</Status><ChevronRight size={16} className="row-chevron" /></button>;
}

function BorrowerDashboard({ loans, user, navigate, selectLoan }) {
  const ownLoans = loans.filter((loan) => loan.email === user.email);
  const active = ownLoans.find((loan) => loan.status === "Approved");
  return <main className="dashboard shell"><PageHeading eyebrow="BORROWER OVERVIEW" title={`Good ${new Date().getHours() < 12 ? "morning" : "afternoon"}, ${user.name.split(" ")[0]}.`} description="Here’s your financial snapshot. Your next step is always clear." action={<button className="button button-primary" onClick={() => navigate("apply")}><Plus size={17} /> New application</button>} />
    <div className="metrics-grid"><MetricCard icon={Wallet} title="Total requested" value={money(ownLoans.reduce((sum, loan) => sum + loan.amount, 0))} note="Across all requests" /><MetricCard icon={FileCheck2} title="Applications" value={ownLoans.length} note="Your loan requests" tone="violet" /><MetricCard icon={BadgeCheck} title="Approved loans" value={ownLoans.filter((loan) => loan.status === "Approved").length} note={active ? "Ready for next step" : "Build your history"} tone="green" /><MetricCard icon={TrendingUp} title="Trust snapshot" value={ownLoans.length ? `${Math.max(0, 100 - ownLoans[0].risk)}/100` : "—"} note="Illustrative, not a score" tone="amber" /></div>
    <div className="dashboard-grid"><div className="dashboard-main">
      {active ? <section className="active-loan-card"><div className="active-loan-backdrop" /><div className="active-loan-top"><span><span className="active-loan-icon"><CreditCard size={19} /></span> ACTIVE LOAN</span><Status>{active.status}</Status></div><div className="active-loan-content"><div><small>APPROVED AMOUNT</small><strong>{money(active.amount)}</strong></div><div><small>REPAYMENT TERM</small><strong>{active.tenure} <em>months</em></strong></div><div><small>REFERENCE</small><strong className="active-ref">{active.id}</strong></div></div><div className="active-loan-bottom"><span><span className="soft-check"><Check size={12} /></span> {active.disbursed ? "Simulated funds disbursed" : "Review completed · ready to disburse"}</span><button onClick={() => selectLoan(active.id)}>View details <ArrowRight size={15} /></button></div></section> : <section className="empty-cta"><span className="empty-cta-icon"><Coins size={22} /></span><div><h3>Your next step starts here</h3><p>Tell us what you’re planning and we’ll help map out your options.</p></div><button className="button button-primary button-small" onClick={() => navigate("apply")}>Apply for a loan <ArrowRight size={15} /></button></section>}
      <section className="panel applications-panel"><div className="panel-heading"><div><span className="eyebrow">KEEPING YOU IN THE LOOP</span><h2>Your applications</h2></div><button className="link-button" onClick={() => navigate("details")}>View all <ArrowRight size={15} /></button></div>{ownLoans.length ? <div className="loan-table"><div className="loan-table-head"><span>APPLICATION</span><span>SUBMITTED</span><span>AMOUNT</span><span>STATUS</span><span /></div>{ownLoans.map((loan) => <LoanRow key={loan.id} loan={loan} onClick={() => selectLoan(loan.id)} />)}</div> : <div className="empty-table">No applications just yet. Your first one is a few clicks away.</div>}</section>
      <ActivityPanel loans={ownLoans} user={user} />
    </div><aside className="dashboard-side"><RiskCard loan={ownLoans[0] || { risk: 28, reason: "Share a few details to see an illustrative, explainable risk snapshot." }} /><WorkflowCard loan={active || ownLoans[0]} /><div className="side-help"><span className="side-help-icon"><CircleHelp size={19} /></span><div><b>Need a hand?</b><p>Our help center is here when you need us.</p><button className="link-button" onClick={() => window.alert("Demo support: hello@loansphere.example")}>Visit help center <ArrowRight size={14} /></button></div></div></aside></div>
  </main>;
}

function WorkflowCard({ loan }) {
  const status = loan?.status || "Not started";
  const steps = ["Application", "Review", "Decision", "Disbursement"];
  const activeStep = status === "Approved" ? (loan?.disbursed ? 4 : 3) : status === "Rejected" ? 3 : status === "Under review" ? 2 : 1;
  return <section className="panel workflow-panel"><div className="panel-heading"><div><span className="eyebrow">SMART CONTRACT WORKFLOW</span><h2>Where things stand</h2></div><span className="simulated-tag"><Zap size={12} /> SIMULATED</span></div><p className="workflow-note">On-chain steps are represented locally. No contract is deployed.</p><div className="workflow-list">{steps.map((step, index) => <div className={`workflow-step ${index + 1 <= activeStep ? "step-done" : ""}`} key={step}><span className="workflow-node">{index + 1 < activeStep ? <Check size={12} /> : index + 1}</span><span><b>{step}</b><small>{index + 1 < activeStep ? "Complete" : index + 1 === activeStep ? status : "Waiting"}</small></span>{index < steps.length - 1 && <i />}</div>)}</div></section>;
}

function LoanApplication({ user, onSubmit, navigate }) {
  const [amount, setAmount] = useState("10000");
  const [income, setIncome] = useState("");
  const [tenure, setTenure] = useState("24");
  const [purpose, setPurpose] = useState("Home improvement");
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const parsedAmount = Number(amount);
  const parsedIncome = Number(income);
  const estimatedPayment = parsedAmount > 0 && Number(tenure) > 0 ? parsedAmount / Number(tenure) : 0;
  const risk = Math.min(88, Math.max(18, Math.round(68 - (parsedIncome ? parsedIncome / Math.max(estimatedPayment, 1) * 11 : 0) + (parsedAmount > 20000 ? 12 : 0))));
  async function submit(event) {
    event.preventDefault();
    if (!parsedAmount || parsedAmount < 500 || !parsedIncome || parsedIncome < 1) { setError("Enter a loan amount of at least $500 and your monthly income."); return; }
    if (parsedAmount > 100000) { setError("For this demo, applications are capped at $100,000."); return; }
    const reason = `Monthly income is ${Math.max(0, parsedIncome / Math.max(estimatedPayment, 1)).toFixed(1)}× the estimated principal-only payment. This illustrative estimate uses self-reported income and requested amount; no credit bureau data is checked.`;
    try {
      const document = file ? await readDocument(file) : null;
      await onSubmit({ amount: parsedAmount, income: parsedIncome, tenure: Number(tenure), purpose, risk, reason, document });
    } catch (submitError) {
      setError(submitError.message);
    }
  }
  function chooseFile(event) {
    const selected = event.target.files?.[0] || null;
    if (selected?.size > 1024 * 1024) {
      setFile(null);
      setError("Choose a document smaller than 1 MB for browser storage.");
      event.target.value = "";
      return;
    }
    setError("");
    setFile(selected);
  }
  return <main className="dashboard shell"><button className="back-link dashboard-back" onClick={() => navigate("dashboard")}><ArrowLeft size={16} /> Back to dashboard</button><PageHeading eyebrow="A FEW DETAILS TO GET STARTED" title="Start your application." description="A little about your plans helps us find the right way forward." /><div className="application-layout"><form className="panel application-form" onSubmit={submit}><div className="form-section-title"><span className="section-count">01</span><div><h2>Tell us what you need</h2><p>There’s no impact to your credit in this demo.</p></div></div>
      <label className="form-label" htmlFor="loan-purpose">What’s the loan for?</label><select className="input select-input" id="loan-purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)}><option>Home improvement</option><option>Debt consolidation</option><option>Business equipment</option><option>Education</option><option>Medical expenses</option><option>Other personal need</option></select>
      <div className="form-two-col"><div><label className="form-label" htmlFor="loan-amount">Loan amount</label><div className="input-with-prefix"><span>$</span><input id="loan-amount" type="number" min="500" max="100000" step="100" value={amount} onChange={(event) => setAmount(event.target.value)} /></div></div><div><label className="form-label" htmlFor="loan-income">Monthly income</label><div className="input-with-prefix"><span>$</span><input id="loan-income" type="number" min="1" step="100" placeholder="e.g. 5,000" value={income} onChange={(event) => setIncome(event.target.value)} /></div></div></div>
      <label className="form-label" htmlFor="loan-tenure">Preferred repayment term</label><select className="input select-input" id="loan-tenure" value={tenure} onChange={(event) => setTenure(event.target.value)}><option value="12">12 months</option><option value="18">18 months</option><option value="24">24 months</option><option value="36">36 months</option><option value="48">48 months</option><option value="60">60 months</option></select>
      <div className="form-section-title document-title"><span className="section-count">02</span><div><h2>Supporting documents <span className="optional">(optional)</span></h2><p>Attach an estimate or a document that supports your request.</p></div></div>
      <label className="upload-zone" htmlFor="loan-document"><UploadCloud size={21} /><b>{file ? file.name : "Drop a file here or browse"}</b><small>{file ? "Stored in this browser · not uploaded externally" : "PDF, JPG or PNG · max 1 MB · local only"}</small><input id="loan-document" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={chooseFile} />{file && <span className="upload-selected"><CheckCircle2 size={14} /> Ready to attach</span>}</label>
      {error && <p className="form-error">{error}</p>}<div className="form-submit-row"><span><LockKeyhole size={13} /> Your details stay in this demo browser.</span><button className="button button-primary" type="submit">Review my application <ArrowRight size={16} /></button></div></form>
      <aside className="application-aside"><div className="estimate-card"><span className="estimate-label"><Sparkles size={14} /> PAYMENT ESTIMATE · SIMULATED</span><strong>{money(estimatedPayment)}<small> / month</small></strong><p>Principal-only estimate over {tenure} months. Actual lender terms may differ.</p><div className="estimate-divider" /><div className="estimate-line"><span>Requested amount</span><b>{money(parsedAmount)}</b></div><div className="estimate-line"><span>Monthly income</span><b>{parsedIncome ? money(parsedIncome) : "—"}</b></div><div className="estimate-line"><span>Estimated risk</span><b className="risk-text">{risk < 35 ? "Lower" : risk < 55 ? "Moderate" : "Higher"} · {risk}/100</b></div></div><div className="privacy-card"><span className="privacy-icon"><ShieldCheck size={20} /></span><div><b>A clearer kind of borrowing</b><p>See what informs your estimate. No opaque score, no hard credit check.</p></div></div><div className="aside-disclaimer"><CircleHelp size={14} /> Prototype only. No credit bureau, lender network, or real funds involved.</div></aside></div></main>;
}

function LenderDashboard({ loans, selectLoan, navigate }) {
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const filtered = loans.filter((loan) => (filter === "All" || loan.status === filter) && `${loan.name} ${loan.id} ${loan.purpose}`.toLowerCase().includes(search.toLowerCase()));
  return <main className="dashboard shell"><PageHeading eyebrow="LENDER OVERVIEW" title="Good to see you." description="Thoughtful decisions start with a clearer picture." action={<button className="button button-outline" onClick={() => navigate("details")}><FileText size={16} /> Event history</button>} />
    <div className="metrics-grid"><MetricCard icon={FileText} title="Total applications" value={loans.length} note="All submitted requests" /><MetricCard icon={Clock3} title="Awaiting review" value={loans.filter((loan) => loan.status === "Under review").length} note="Ready for your attention" tone="amber" /><MetricCard icon={BadgeCheck} title="Approved" value={loans.filter((loan) => loan.status === "Approved").length} note="With clear decisions" tone="green" /><MetricCard icon={Coins} title="Capital requested" value={money(loans.reduce((sum, loan) => sum + loan.amount, 0))} note="Across all applications" tone="violet" /></div>
    <section className="panel lender-panel"><div className="panel-heading lender-list-heading"><div><span className="eyebrow">YOUR LENDING PIPELINE</span><h2>Applications to review</h2></div><div className="search-wrap"><Search size={16} /><input placeholder="Search applicants..." value={search} onChange={(event) => setSearch(event.target.value)} /></div></div>
      <div className="filter-tabs">{["All", "Under review", "Approved", "Rejected"].map((item) => <button key={item} onClick={() => setFilter(item)} className={filter === item ? "filter-active" : ""}>{item}<span>{item === "All" ? loans.length : loans.filter((loan) => loan.status === item).length}</span></button>)}</div>
      <div className="lender-table"><div className="lender-table-head"><span>APPLICANT</span><span>REQUEST</span><span>INCOME / MO.</span><span>EST. RISK</span><span>STATUS</span><span /></div>{filtered.length ? filtered.map((loan) => <button className="lender-row" key={loan.id} onClick={() => selectLoan(loan.id)}><span className="applicant-cell"><span className="avatar avatar-small">{loan.name.split(" ").map((word) => word[0]).slice(0, 2).join("")}</span><span><b>{loan.name}</b><small>{loan.id} · {loan.purpose}</small></span></span><span className="lender-money">{money(loan.amount)}<small>{loan.tenure} mo.</small></span><span className="lender-income">{money(loan.income)}</span><span><span className={`risk-pill pill-${loan.risk < 35 ? "low" : loan.risk < 55 ? "medium" : "high"}`}><i />{loan.risk < 35 ? "Lower" : loan.risk < 55 ? "Moderate" : "Higher"}</span></span><span><Status>{loan.status}</Status></span><ChevronRight size={16} className="row-chevron" /></button>) : <div className="empty-table">No applications match this filter.</div>}</div><div className="table-foot"><ShieldCheck size={14} /> Applications and decisions are stored in this browser only. <span>SIMULATED LENDING</span></div></section>
    <div className="lender-note-row"><span className="note-card-icon"><Zap size={17} /></span><div><b>Decision workflow is simulated</b><p>Review and record a demo decision with a reason. No real funds or credit decisions are involved.</p></div></div>
  </main>;
}

function LoanDetail({ loan, user, role, onUpdate, onBack, onCheckIntegrity }) {
  const [reason, setReason] = useState("");
  const [integrity, setIntegrity] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function decide(status) {
    if ((status === "Approved" || status === "Rejected") && reason.trim().length < 8) { setMessage("Please add a brief reason (at least 8 characters) for this decision."); return; }
    setBusy(true); setMessage("");
    try {
      await onUpdate(loan.id, status, reason.trim());
      setReason("");
      setMessage(status === "Disburse" ? "Simulated disbursement recorded in the event history." : status === "Repay" ? "Simulated repayment recorded in the event history." : `Application ${status.toLowerCase()} with reason added to the simulated event history.`);
    }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function verify() {
    setIntegrity(null);
    try { setIntegrity(await onCheckIntegrity(loan.id)); }
    catch (error) { setMessage(error.message); }
  }
  const canDecide = role === "lender" && loan.status === "Under review";
  const canDisburse = role === "lender" && loan.status === "Approved" && !loan.disbursed;
  const canRepay = role === "borrower" && loan.status === "Approved" && loan.disbursed;
  return <main className="dashboard shell"><button className="back-link dashboard-back" onClick={onBack}><ArrowLeft size={16} /> Back to {role === "lender" ? "applications" : "dashboard"}</button><div className="detail-heading"><div><span className="eyebrow">APPLICATION DETAILS</span><h1>{loan.purpose}</h1><p>{loan.id} · Submitted {dateLabel(loan.createdAt)}</p></div><Status>{loan.status}</Status></div>
    {message && <div className="notice-banner"><CheckCircle2 size={17} />{message}<button aria-label="Dismiss" onClick={() => setMessage("")}><X size={15} /></button></div>}
    <div className="detail-layout"><div className="detail-main">
      <section className="panel detail-summary"><div className="panel-heading"><div><span className="eyebrow">REQUEST OVERVIEW</span><h2>{role === "lender" ? loan.name : "Your loan request"}</h2></div><span className="simulated-tag"><FileCheck2 size={12} /> DEMO APPLICATION</span></div><div className="detail-metrics"><div><small>LOAN AMOUNT</small><b>{money(loan.amount)}</b></div><div><small>MONTHLY INCOME</small><b>{money(loan.income)}</b></div><div><small>TENURE</small><b>{loan.tenure} months</b></div><div><small>SUBMITTED</small><b>{dateLabel(loan.createdAt)}</b></div></div><div className="detail-purpose"><span><BriefcaseBusiness size={15} /> Loan purpose</span><b>{loan.purpose}</b></div></section>
      <RiskCard loan={loan} />
      <section className="panel workflow-panel detail-workflow"><div className="panel-heading"><div><span className="eyebrow">SMART CONTRACT WORKFLOW</span><h2>Application lifecycle</h2></div><span className="simulated-tag"><Zap size={12} /> SIMULATED</span></div><p className="workflow-note">The steps below are a local prototype workflow, not an on-chain transaction.</p><div className="workflow-list">{["Application", "Review", "Decision", "Disbursement"].map((step, index) => { const current = loan.status === "Approved" ? (loan.disbursed ? 4 : 3) : loan.status === "Rejected" ? 3 : 2; const complete = index + 1 < current || (loan.disbursed && index === 3); return <div className={`workflow-step ${complete || index + 1 === current ? "step-done" : ""}`} key={step}><span className="workflow-node">{complete ? <Check size={12} /> : index + 1}</span><span><b>{step}</b><small>{complete ? "Complete" : index + 1 === current ? loan.status : "Waiting"}</small></span>{index < 3 && <i />}</div>; })}</div></section>
      {loan.reviewerReason && <section className="panel reviewer-note"><span className="reviewer-icon"><FileCheck2 size={17} /></span><div><span className="eyebrow">LENDER'S NOTE</span><p>{loan.reviewerReason}</p></div></section>}
      <section className="panel history-panel"><div className="panel-heading"><div><span className="eyebrow">TAMPER-EVIDENT DEMO LOG</span><h2>Event history</h2></div><button className="button button-outline button-small" onClick={verify}><ShieldCheck size={15} /> Verify chain</button></div><p className="history-explain">Each event is linked with a SHA-256 hash in this browser. This is a local integrity demo, not a blockchain.</p>
        {loan.events?.length ? <div className="event-list">{[...loan.events].reverse().map((event) => <div className="event-row" key={event.hash}><span className="event-dot"><Check size={12} /></span><div className="event-main"><b>{event.type}</b><p>{event.detail}</p><small>{dateLabel(event.at)} · {new Date(event.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {event.by}</small><code title={event.hash}>{event.hash.slice(0, 16)}…</code></div></div>)}</div> : <div className="empty-table">No events recorded yet for this seeded demo application.</div>}
        {integrity !== null && <div className={`integrity-result ${integrity ? "integrity-good" : "integrity-bad"}`}><ShieldCheck size={16} />{integrity ? "Hash chain verified — all recorded events match." : "Chain verification failed. Event data may have changed."}</div>}
      </section>
    </div><aside className="detail-side">
      {canDecide && <section className="panel decision-panel"><div className="panel-heading"><div><span className="eyebrow">LENDER REVIEW</span><h2>Record your decision</h2></div></div><p className="decision-copy">Review the details and record a simulated outcome. A brief reason is required for every decision.</p><label className="form-label" htmlFor="review-reason">Decision reason</label><textarea className="input textarea" id="review-reason" placeholder="Explain what informed your decision..." value={reason} onChange={(event) => setReason(event.target.value)} /><div className="decision-buttons"><button className="button button-primary button-full" disabled={busy} onClick={() => decide("Approved")}><Check size={16} /> Approve request</button><button className="button button-reject button-full" disabled={busy} onClick={() => decide("Rejected")}><X size={16} /> Reject with reason</button></div></section>}
      {canDisburse && <section className="panel action-panel"><span className="action-panel-icon"><Wallet size={21} /></span><span className="eyebrow">APPROVED REQUEST</span><h2>Ready to disburse?</h2><p>Record a simulated disbursement of {money(loan.amount)}. No funds will be transferred.</p><button className="button button-primary button-full" onClick={() => decide("Disburse")}>Record demo disbursement <ArrowRight size={15} /></button></section>}
      {canRepay && <section className="panel action-panel"><span className="action-panel-icon green-action"><CreditCard size={21} /></span><span className="eyebrow">SIMULATED REPAYMENT</span><h2>Repayment tracker</h2><p>Log a demo repayment against the approved request.</p><div className="repayment-progress"><span style={{ width: `${Math.min(100, (loan.repayments || 0) * 12.5)}%` }} /></div><small className="repayment-caption">{loan.repayments || 0} of 8 demo payments recorded</small><button className="button button-primary button-full" onClick={() => decide("Repay")}>Record a demo payment <ArrowRight size={15} /></button></section>}
      {loan.documents?.length > 0 ? <section className="panel document-panel"><div className="panel-heading"><div><span className="eyebrow">ATTACHMENTS</span><h2>Supporting files</h2></div></div>{loan.documents.map((item) => { const document = typeof item === "string" ? { name: item } : item; return <div className="document-item" key={document.name}><span className="file-icon"><FileText size={17} /></span><span><b>{document.name}</b><small>Saved in this browser · not sent to a service</small></span><span className="cid-badge" title={document.cid ? `Locally computed CID preview: ${document.cid}` : "CID not available for this sample document"}>{document.cid ? `CID · ${document.cid.slice(0, 14)}…` : "CID unavailable"}</span>{document.content && <a className="document-download" href={document.content} download={document.name} aria-label={`Download ${document.name}`}><Download size={14} /></a>}</div>; })}<p className="cid-note">CID preview is computed locally. Files are not pinned or uploaded to IPFS.</p></section> : <section className="panel document-panel"><div className="panel-heading"><div><span className="eyebrow">ATTACHMENTS</span><h2>Supporting files</h2></div></div><p className="empty-document">No supporting documents attached.</p><p className="cid-note">The demo does not connect to IPFS.</p></section>}
      <WorkflowCard loan={loan} />
    </aside></div>
  </main>;
}

function DetailsIndex({ loans, role, user, selectLoan }) {
  const visible = role === "lender" ? loans : loans.filter((loan) => loan.email === user.email);
  return <main className="dashboard shell"><PageHeading eyebrow="APPLICATION HISTORY" title="Every step, in the open." description="Your applications and their current status, all in one place." action={<button className="button button-outline" onClick={() => window.print()}><Download size={15} /> Save as PDF</button>} /><section className="panel history-index-panel"><div className="panel-heading"><div><span className="eyebrow">LOCAL DEMO RECORDS</span><h2>{visible.length} {visible.length === 1 ? "application" : "applications"}</h2></div></div>{visible.length ? visible.map((loan) => <LoanRow key={loan.id} loan={loan} onClick={() => selectLoan(loan.id)} />) : <div className="empty-table">Your applications will appear here after you apply.</div>}<div className="table-foot"><ShieldCheck size={14} /> Stored locally in this browser, not on a blockchain.</div></section></main>;
}

function App() {
  const [data, setData] = useState(readData);
  const [page, setPage] = useState("home");
  const [selectedId, setSelectedId] = useState(null);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
    catch (error) { console.error("Could not save LoanSphere data to this browser.", error); }
  }, [data]);
  const selectedLoan = useMemo(() => data.loans.find((loan) => loan.id === selectedId), [data.loans, selectedId]);
  function login(user, role) { setData((current) => ({ ...current, user, role })); setPage("dashboard"); }
  function setRole(role) { setData((current) => ({ ...current, role })); setPage("dashboard"); }
  function logout() { setData((current) => ({ ...current, user: null })); setSelectedId(null); setPage("home"); }
  function navigate(next) { setPage(next); setSelectedId(null); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function selectLoan(id) { setSelectedId(id); setPage("loan"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  async function submitLoan(input) {
    const loan = { ...input, id: `LN-${Date.now().toString().slice(-6)}`, name: data.user.name, email: data.user.email, status: "Under review", createdAt: new Date().toISOString(), documents: input.document ? [input.document] : [], reviewerReason: "", events: [] };
    const withEvent = await addLoanEvent(loan, "Application submitted", `Requested ${money(loan.amount)} for ${loan.purpose} over ${loan.tenure} months.`, data.user.name);
    setData((current) => ({ ...current, loans: [withEvent, ...current.loans] }));
    setSelectedId(loan.id); setPage("loan");
  }
  async function updateLoan(id, action, reason) {
    const loan = data.loans.find((item) => item.id === id);
    if (!loan) throw new Error("Application could not be found.");
    let updated = { ...loan };
    let type = action;
    let detail = reason || `Application ${action.toLowerCase()} by ${data.user.name}.`;
    if (action === "Disburse") { updated.disbursed = true; type = "Simulated disbursement"; detail = `${money(loan.amount)} recorded as simulated disbursement. No funds transferred.`; }
    else if (action === "Repay") { updated.repayments = (loan.repayments || 0) + 1; type = "Simulated repayment"; detail = `Demo repayment ${updated.repayments} of 8 recorded. No payment processed.`; }
    else { updated.status = action; updated.reviewerReason = reason; }
    updated = await addLoanEvent(updated, type, detail, data.user.name);
    setData((current) => ({ ...current, loans: current.loans.map((item) => item.id === id ? updated : item) }));
  }
  async function verifyIntegrity(id) {
    const loan = data.loans.find((item) => item.id === id);
    if (!loan) throw new Error("Application could not be found.");
    return checkEventChain(loan.events);
  }
  const currentRole = data.role;
  return <><Header page={page} navigate={navigate} user={data.user} role={currentRole} setRole={setRole} logout={logout} />
    {page === "home" && <HomePage navigate={navigate} />}
    {page === "auth" && <AuthPage onLogin={login} navigate={navigate} />}
    {page === "dashboard" && data.user && (currentRole === "lender" ? <LenderDashboard loans={data.loans} selectLoan={selectLoan} navigate={navigate} /> : <BorrowerDashboard loans={data.loans} user={data.user} navigate={navigate} selectLoan={selectLoan} />)}
    {page === "apply" && data.user && currentRole === "borrower" && <LoanApplication user={data.user} onSubmit={submitLoan} navigate={navigate} />}
    {page === "loan" && selectedLoan && data.user && <LoanDetail loan={selectedLoan} user={data.user} role={currentRole} onUpdate={updateLoan} onBack={() => navigate(currentRole === "lender" ? "dashboard" : "dashboard")} onCheckIntegrity={verifyIntegrity} />}
    {page === "details" && data.user && <DetailsIndex loans={data.loans} role={currentRole} user={data.user} selectLoan={selectLoan} />}
    <footer className="footer"><div className="shell footer-inner"><Brand onClick={() => navigate("home")} /><span>Money moves better together.</span><span className="footer-disclaimer">Demo prototype · No real lending, blockchain, ML, or IPFS integrations.</span><span>© 2026 LoanSphere</span></div></footer>
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
