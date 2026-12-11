"use client";
import { useEffect, useState } from "react";
import { SECTIONS, QUESTIONS, COV, LEGACY, OBJECTIVES } from "../lib/content";
import * as fb from "../lib/firebase";

const REPO = "https://github.com/kengio/databricks-certification-study-guide/blob/main/certifications/data-engineer-professional/";
const KEY = "ABCDEF";
const DIFF = ["", "Easy", "Medium", "Hard"];
const SYNC = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const FRESH = { stats: {}, extra: [], done: {}, missed: [], xp: 0, streak: 0, best: 0, dayStreak: 0, lastDay: "", badges: {}, aiCount: 0, mockPassed: 0, mockFull: 0 };
const LEVELS = [
  { xp: 0, name: "Recruit" },
  { xp: 150, name: "Cluster Apprentice" },
  { xp: 400, name: "Delta Adept" },
  { xp: 800, name: "Pipeline Engineer" },
  { xp: 1400, name: "Lakehouse Architect" },
  { xp: 2200, name: "Medallion Master" },
  { xp: 3200, name: "Data Engineer Pro" },
];
const BADGES = [
  { id: "first", icon: "🎯", name: "First Strike", desc: "Answer your first drill correctly." },
  { id: "streak5", icon: "🔥", name: "On Fire", desc: "5 correct answers in a row." },
  { id: "streak10", icon: "⚡", name: "Unstoppable", desc: "10 correct answers in a row." },
  { id: "xp500", icon: "💎", name: "XP Hoarder", desc: "Bank 500 XP." },
  { id: "chapter", icon: "🏅", name: "Chapter Champion", desc: "80%+ accuracy over 10+ answers in one chapter." },
  { id: "goals25", icon: "🧱", name: "Pathfinder", desc: "Check off 25 exam objectives." },
  { id: "allgoals", icon: "🧭", name: "Mission Complete", desc: "Check off every exam objective." },
  { id: "mock60", icon: "🏁", name: "Full Distance", desc: "Finish a full 60-question mock exam." },
  { id: "ready", icon: "🎓", name: "Exam Ready", desc: "Score 80%+ on a mock exam." },
  { id: "curious", icon: "🤖", name: "AI Wrangler", desc: "Generate 5 AI questions." },
  { id: "cleanup", icon: "🧹", name: "Sweep Clean", desc: "Clear your missed-question list." },
];

const levelInfo = xp => {
  let i = 0;
  LEVELS.forEach((l, k) => { if (xp >= l.xp) i = k; });
  const cur = LEVELS[i], next = LEVELS[i + 1];
  const span = next ? next.xp - cur.xp : 1;
  return { i, name: cur.name, pct: next ? Math.min(100, Math.round(100 * (xp - cur.xp) / span)) : 100, toNext: next ? next.xp - xp : 0 };
};
const today = () => new Date().toISOString().slice(0, 10);
const bump = (st, s, ok) => { const c = st[s] || { r: 0, t: 0 }; return { ...st, [s]: { r: c.r + (ok ? 1 : 0), t: c.t + 1 } }; };
const mmss = s => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const grade = m => { const by = {}; let r = 0; m.qs.forEach((x, n) => { const c = by[x.s] || (by[x.s] = { r: 0, t: 0 }); c.t++; if (m.ans[n] === x.a) { c.r++; r++; } }); return { by, r }; };
const verdict = p => p >= 80 ? { t: "Exam ready", d: "Passing territory. Keep the streak alive.", cls: "ok" } : p >= 60 ? { t: "Nearly there", d: "Close the weak sections, then retake.", cls: "warn" } : { t: "Keep drilling", d: "Work the chapter missions, then retake.", cls: "bad" };
const secName = id => { const s = SECTIONS.find(x => x.id === id); return s ? s.name : "Section " + id; };

function award(n, ev) {
  const add = {};
  const give = id => { if (!n.badges[id]) add[id] = true; };
  if (ev.type === "answer" && ev.ok) give("first");
  if (n.streak >= 5) give("streak5");
  if (n.streak >= 10) give("streak10");
  if (n.xp >= 500) give("xp500");
  SECTIONS.forEach(s => { const c = n.stats[s.id]; if (c && c.t >= 10 && 100 * c.r / c.t >= 80) give("chapter"); });
  const total = Object.values(OBJECTIVES).flat().length;
  const done = Object.values(n.done).filter(Boolean).length;
  if (done >= 25) give("goals25");
  if (done >= total) give("allgoals");
  if (n.mockFull > 0) give("mock60");
  if (n.mockPassed > 0) give("ready");
  if (n.aiCount >= 5) give("curious");
  if (ev.type === "answer" && ev.ok && n.missed.length === 0) give("cleanup");
  return add;
}

function Burst({ seed }) {
  const parts = [];
  for (let k = 0; k < 16; k++) {
    const ang = (k / 16) * Math.PI * 2 + (seed % 7) * 0.3;
    const dist = 46 + 30 * (((k * 37 + seed) % 10) / 10);
    parts.push(<i key={k} style={{ "--dx": Math.round(Math.cos(ang) * dist) + "px", "--dy": Math.round(Math.sin(ang) * dist) + "px", "--bc": k % 3 === 0 ? "var(--ok)" : k % 3 === 1 ? "var(--ac)" : "var(--warn)" }} />);
  }
  return <span className="burst" aria-hidden="true">{parts}</span>;
}

export default function Home() {
  const [tab, setTab] = useState("mission");
  const [sec, setSec] = useState(0);
  const [S, setS] = useState(FRESH);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [m, setM] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [celebrate, setC] = useState(0);
  const [floatXp, setFloatXp] = useState(null);
  const [onlyMissed, setOnlyMissed] = useState(false);

  useEffect(() => {
    const l = d => d && setS({ ...FRESH, ...d });
    try { l(JSON.parse(localStorage.getItem("p") || "null")); } catch {}
    fb.load().then(l).catch(() => {});
  }, []);
  useEffect(() => {
    if (!m || m.fin) return;
    const t = setInterval(() => setM(x => ({ ...x, left: x.left - 1 })), 1000);
    return () => clearInterval(t);
  }, [!!m, m && m.fin]);
  useEffect(() => { if (m && !m.fin && m.left <= 0) finish(); }, [m]);

  const toast = (icon, text) => {
    const id = Math.random();
    setToasts(q => [...q, { id, icon, text }]);
    setTimeout(() => setToasts(q => q.filter(x => x.id !== id)), 3400);
  };
  const upd = p => {
    setS(cur => {
      const n = { ...FRESH, ...cur, ...p };
      try { localStorage.setItem("p", JSON.stringify(n)); } catch {}
      fb.save(n).catch(() => {});
      return n;
    });
  };
  const commit = (n, gain) => {
    const add = award(n, n._ev || { type: "other" });
    if (Object.keys(add).length) n.badges = { ...n.badges, ...add };
    delete n._ev;
    upd(n);
    if (gain > 0) { setFloatXp("+" + gain + " XP"); setC(c => c + 1); setTimeout(() => setFloatXp(null), 1500); }
    const before = levelInfo(S.xp).i;
    if (levelInfo(n.xp).i > before) toast("🚀", "Level up: " + LEVELS[levelInfo(n.xp).i].name);
    Object.keys(add).forEach(id => { const b = BADGES.find(x => x.id === id); toast(b.icon, "Badge unlocked: " + b.name); });
  };

  const ord = Object.fromEntries(SECTIONS.map((s, n) => [s.id, n]));
  const pool = [...QUESTIONS, ...S.extra].filter(x => (!sec || x.s === sec) && (!onlyMissed || S.missed.includes(x.id)))
    .sort((a, b) => ord[a.s] - ord[b.s] || (a.d || 2) - (b.d || 2));
  const q = pool.length ? pool[i % pool.length] : null;
  const go = id => { setSec(id); setI(0); setPick(null); };

  const answer = k => {
    if (pick !== null || !q) return;
    setPick(k);
    const ok = k === q.a;
    const streak = ok ? S.streak + 1 : 0;
    const gain = ok ? 10 + 2 * Math.min(streak, 5) : 0;
    let dayStreak = S.dayStreak, lastDay = S.lastDay;
    if (ok && lastDay !== today()) {
      const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      dayStreak = lastDay === y ? dayStreak + 1 : 1;
      lastDay = today();
    }
    const missed = ok ? S.missed.filter(z => z !== q.id) : [...new Set([...S.missed, q.id])];
    commit({ ...S, stats: bump(S.stats, q.s, ok), xp: S.xp + gain, streak, best: Math.max(S.best, streak), dayStreak, lastDay, missed, _ev: { type: "answer", ok } }, gain);
  };
  const toggle = key => commit({ ...S, done: { ...S.done, [key]: !S.done[key] }, _ev: { type: "toggle" } }, 0);

  async function gen() {
    setBusy(true); setErr("");
    const s = sec ? SECTIONS.find(x => x.id === sec) : SECTIONS[Math.floor(Math.random() * SECTIONS.length)];
    try {
      const r = await fetch("/api/generate", { method: "POST", headers: { "content-type": "application/json", "x-code": localStorage.getItem("code") || "" }, body: JSON.stringify({ section: s.name }) });
      if (r.status === 401) { const c = prompt("Access code"); if (c) localStorage.setItem("code", c); throw new Error("Access code needed. Try again."); }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const ex = [...S.extra, { id: "x" + Date.now(), s: s.id, q: d.q, o: d.options, a: d.answer, why: d.why, tip: d.tidbit, ai: 1 }];
      setSec(s.id); setI(QUESTIONS.filter(x => x.s === s.id).length + ex.filter(x => x.s === s.id).length - 1); setPick(null);
      commit({ ...S, extra: ex, aiCount: S.aiCount + 1, _ev: { type: "ai" } }, 0);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  }
  function start(n) {
    const all = [...QUESTIONS, ...S.extra].sort(() => Math.random() - 0.5);
    let qs = [];
    SECTIONS.forEach(s => { qs.push(...all.filter(x => x.s === s.id).slice(0, Math.max(1, Math.round(n * s.w / 100)))); });
    qs = qs.sort(() => Math.random() - 0.5).slice(0, n);
    setM({ qs, ans: {}, left: n * 120, fin: false });
  }
  function finish() {
    let st = S.stats;
    m.qs.forEach((x, n) => { st = bump(st, x.s, m.ans[n] === x.a); });
    const ms = m.qs.filter((x, n) => m.ans[n] !== x.a).map(x => x.id);
    const g = grade(m);
    const pct = 100 * g.r / m.qs.length;
    commit({ ...S, stats: st, missed: [...new Set([...S.missed, ...ms])], mockPassed: pct >= 80 ? S.mockPassed + 1 : S.mockPassed, mockFull: m.qs.length >= 60 ? S.mockFull + 1 : S.mockFull, _ev: { type: "mock", ok: pct >= 80 } }, 0);
    setM({ ...m, fin: true, score: g.r });
  }

  useEffect(() => {
    const h = e => {
      if (tab !== "quiz" || !q) return;
      if (pick === null && ["1", "2", "3", "4"].includes(e.key)) { const k = +e.key - 1; if (k < q.o.length) answer(k); }
      else if (pick !== null && (e.key === "Enter" || e.key === "ArrowRight")) { setPick(null); setI(i + 1); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const total = Object.values(OBJECTIVES).flat().length;
  const checked = Object.values(S.done).filter(Boolean).length;
  const answered = Object.values(S.stats).reduce((a, c) => a + c.t, 0);
  const correct = Object.values(S.stats).reduce((a, c) => a + c.r, 0);
  const acc = answered ? Math.round(100 * correct / answered) : 0;
  const attemptedW = SECTIONS.reduce((a, s) => { const c = S.stats[s.id]; return c && c.t ? a + s.w : a; }, 0);
  const ready = attemptedW ? Math.round(SECTIONS.reduce((a, s) => { const c = S.stats[s.id]; return c && c.t ? a + s.w * c.r / c.t : a; }, 0) / attemptedW) : 0;
  const li = levelInfo(S.xp);
  const tabs = [["mission", "Mission"], ["patch", "Patch Notes"], ["quiz", "Drills"], ["mock", "Mock Exam"], ["trophies", "Trophies"]];
  const lines = [
    { c: "cmd", t: "dbx-coach --status" },
    { c: "ok", t: "✔ objectives      " + checked + "/" + total + " checked" },
    { c: "ok", t: "✔ drills          " + answered + " answered · " + acc + "% accuracy" },
    { c: "ok", t: "✔ streaks         best " + S.best + " in a row · " + S.dayStreak + "-day habit" },
    { c: ready >= 80 ? "acc hot" : "acc", t: "▸ exam readiness  " + ready + "%" + (answered ? (ready >= 80 ? "   — on track" : ready >= 50 ? "   — warming up" : "   — grind the missions") : "   — answer drills to calibrate") },
  ];

  return <main>
    <div className="toasts">{toasts.map(t => <div key={t.id} className="toast">{t.icon} {t.text}</div>)}</div>

    <header className="top">
      <div className="brand">
        <span className="logo">◆</span>
        <div>
          <h1>DBX PDE Coach</h1>
          <p className="mut">Databricks Certified Data Engineer Professional · October 2026 outline</p>
        </div>
      </div>
      <div className="hud">
        <div className="lvl">
          <span className="lvlname">LVL {li.i + 1} · {li.name}</span>
          <div className="lvlbar"><i style={{ width: li.pct + "%" }} /></div>
          <span className="mut small">{S.xp} XP{li.toNext ? " · " + li.toNext + " to next level" : " · max level"}</span>
        </div>
        <div className="chips">
          <span className="chip flame" title="Current answer streak">🔥 {S.streak}</span>
          <span className="chip" title="Consecutive active days">📅 {S.dayStreak}d</span>
          <span className="chip" title="Badges unlocked">🎖 {Object.keys(S.badges).length}/{BADGES.length}</span>
        </div>
      </div>
    </header>

    <section className="term">
      <div className="termhead"><i /><i /><i /><span>readiness report</span></div>
      <div className="termbody">
        {lines.map((l, k) => <div key={k} className={"tline " + l.c}>{l.c === "cmd" ? <b>$ </b> : null}{l.t}</div>)}
        <div className="tline cmd"><b>$ </b><span className="cursor" /></div>
      </div>
    </section>

    <nav className="tabs">{tabs.map(([k, n]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</nav>

    {tab === "mission" && SECTIONS.map((s, n) => {
      const c = S.stats[s.id], p = c && c.t ? Math.round(100 * c.r / c.t) : 0, ob = OBJECTIVES[s.id] || [];
      const d = ob.filter((_, k) => S.done[s.id + "-" + k]).length;
      return <section className="card" key={s.id}>
        <div className="chap">
          <div className="ring" style={{ background: "conic-gradient(var(--ac) " + p + "%, var(--bd) 0)" }}><span>{p}%</span></div>
          <div className="chapmain">
            <span className="tag acc">MISSION {n + 1}</span>
            <span className="tag">{s.w}% of the exam</span>
            <span className={s.cov === 0 ? "tag bad" : s.cov === 1 ? "tag warn" : "tag"}>{COV[s.cov]}</span>
            <h2>{s.name}</h2>
            <p><b>You already know:</b> {s.known}</p>
            <p><b>The exam adds:</b> {s.adds}</p>
            <div className="tip">💡 {s.tip}</div>
            <details><summary>Objectives ({d}/{ob.length} checked)</summary>
              {ob.map((o, k) => <label key={k}><input type="checkbox" checked={!!S.done[s.id + "-" + k]} onChange={() => toggle(s.id + "-" + k)} /> {o}</label>)}
            </details>
            <div className="btnrow">
              <button className="cta" onClick={() => { go(s.id); setTab("quiz"); }}>Drill this chapter{c && c.t ? " (" + p + "% over " + c.t + " answers)" : ""}</button>
            </div>
          </div>
        </div>
      </section>;
    })}

    {tab === "patch" && <div>
      <p className="mut">Study notes that aged out. The current name or method is on the right.</p>
      {LEGACY.map((r, k) => <div className="card" key={k}>
        <div><span className="tag bad">was</span><b className="old">{r.old}</b></div>
        <div style={{ marginTop: 6 }}><span className="tag acc">now</span><b>{r.now}</b></div>
        <p className="mut small" style={{ marginTop: 8 }}>{r.why}</p>
      </div>)}
    </div>}

    {tab === "quiz" && <div>
      <div className="toolbar">
        <select aria-label="Chapter" value={sec} onChange={e => go(+e.target.value)}>
          <option value={0}>All chapters</option>
          {SECTIONS.map(s => <option key={s.id} value={s.id}>Section {s.id}: {s.name}</option>)}
        </select>
        <button className="cta" onClick={gen} disabled={busy}>{busy ? "Generating…" : "🤖 Generate AI question"}</button>
        <label><input type="checkbox" checked={onlyMissed} onChange={e => { setOnlyMissed(e.target.checked); setI(0); setPick(null); }} /> Missed only ({S.missed.length})</label>
      </div>
      {err && <p style={{ color: "var(--bad)" }}>{err}</p>}
      {q ? <div className="card">
        {celebrate > 0 && <Burst key={celebrate} />}
        {floatXp && <span key={celebrate} className="floatxp">{floatXp}</span>}
        <div className="qprogress">
          <span>QUESTION {i + 1} / {pool.length}</span>
          <span className="streakdots">{[0, 1, 2, 3, 4].map(k => <i key={k} className={S.streak > k ? "on" : ""} />)}{S.streak >= 5 ? <b className="hotn">🔥 x{S.streak}</b> : null}</span>
        </div>
        <div className="qmeta">
          <span className="tag acc">{secName(q.s)}</span>
          {q.d ? <span className={q.d === 1 ? "tag" : q.d === 2 ? "tag warn" : "tag bad"}>{DIFF[q.d]}</span> : null}
          {q.ai ? <span className="tag acc">AI-generated</span> : null}
          {q.src ? <span className="tag">{q.src}</span> : null}
          <span className="tag">worth +{10 + 2 * Math.min(S.streak + 1, 5)} XP</span>
        </div>
        <p className="qtext">{q.q}</p>
        {q.o.map((t, k) => <button key={k} className={"opt " + (pick === null ? "" : k === q.a ? "ok" : k === pick ? "bad" : "")} disabled={pick !== null} onClick={() => answer(k)}><span className="key">{KEY[k]}</span>{t}</button>)}
        {pick !== null && <div className={"feedback " + (pick === q.a ? "good" : "badf")}>
          <p><b>{pick === q.a ? "✔ Correct" : "✘ Not quite"}</b>{pick !== q.a ? " You chose " + KEY[pick] + "; the answer is " + KEY[q.a] + "." : ""}</p>
          <p>{q.why}</p>
          {q.tip && <div className="tip"><b>Study note:</b> {q.tip} {q.ref && <a href={REPO + q.ref} target="_blank" rel="noreferrer">Open the full note</a>}</div>}
          {pick !== q.a && <p className="mut small">Chapter reminder: {SECTIONS.find(z => z.id === q.s).tip} Added to your missed list.</p>}
          <button className="cta" onClick={() => { setPick(null); setI(i + 1); }}>Next question →</button>
        </div>}
      </div> : <p className="card">{onlyMissed ? "No missed questions here. Nice." : "No questions here yet. Generate one."}</p>}
      <p className="mut small">Keyboard: 1–4 to answer, Enter for the next question.</p>
    </div>}

    {tab === "mock" && (!m ? <div className="card">
      <span className="tag acc">EXAM SIMULATION</span>
      <h2>Mock exam</h2>
      <p>Questions are drawn in proportion to the official section weights, with no feedback until you submit. The full exam is 60 questions in 120 minutes; the quick check is 20 in 40.</p>
      <p className="mut small">Mocks passed (80%+): {S.mockPassed} · full exams completed: {S.mockFull}</p>
      <div className="btnrow">
        <button className="cta" onClick={() => start(60)}>🏁 Full mock (60 questions, 120 min)</button>
        <button onClick={() => start(20)}>⚡ Quick check (20 questions, 40 min)</button>
      </div>
    </div>
    : m.fin ? (() => { const g = grade(m); const p = Math.round(100 * g.r / m.qs.length); const v = verdict(p); return <div>
      <div className="card">
        <div className="qmeta"><span className={"tag " + v.cls}>{v.t}</span></div>
        <div className="bigscore">{g.r}/{m.qs.length} <span className="mut" style={{ fontSize: "1.1rem" }}>({p}%)</span></div>
        <p className="mut">{v.d}</p>
        <div style={{ margin: "12px 0" }}>
          {Object.entries(g.by).map(([s, c]) => { const sp = Math.round(100 * c.r / c.t); return <div key={s} className="mrow">
            <span>{secName(+s)}</span>
            <div className="mbar"><i style={{ width: sp + "%", background: sp >= 80 ? "var(--ok)" : sp >= 60 ? "var(--warn)" : "var(--bad)" }} /></div>
            <span className="mut small">{c.r}/{c.t}</span>
            <button onClick={() => { go(+s); setTab("quiz"); }}>Drill</button>
          </div>; })}
        </div>
        <button className="cta" onClick={() => setM(null)}>New mock exam</button>
      </div>
      {m.qs.map((x, n) => m.ans[n] !== x.a && <div className="card" key={n}><span className="tag bad">MISSED</span><b>{x.q}</b><p>Answer: {x.o[x.a]}</p><p className="small">{x.why}</p>{x.tip && <div className="tip">{x.tip} {x.ref && <a href={REPO + x.ref} target="_blank" rel="noreferrer">Open the full note</a>}</div>}</div>)}
    </div>; })()
    : <div>
      <div className="qprogress" style={{ margin: "0 0 10px" }}>
        <span className="timer">⏱ {mmss(Math.max(m.left, 0))}</span>
        <span className="mut small">{Object.keys(m.ans).length}/{m.qs.length} answered</span>
      </div>
      {m.qs.map((x, n) => <div className="card" key={n}><p><b>{n + 1}. {x.q}</b></p>
        {x.o.map((t, k) => <button key={k} className={"opt " + (m.ans[n] === k ? "on" : "")} onClick={() => setM({ ...m, ans: { ...m.ans, [n]: k } })}><span className="key">{KEY[k]}</span>{t}</button>)}</div>)}
      <button className="cta" onClick={finish}>Submit exam</button>
    </div>)}

    {tab === "trophies" && <div>
      <div className="statgrid">
        <div className="stat"><b>{S.xp}</b><span>Total XP</span></div>
        <div className="stat"><b>{li.name}</b><span>Current level</span></div>
        <div className="stat"><b>{S.best}</b><span>Best answer streak</span></div>
        <div className="stat"><b>{S.dayStreak}d</b><span>Day streak</span></div>
        <div className="stat"><b>{ready}%</b><span>Exam readiness</span></div>
        <div className="stat"><b>{S.mockPassed}</b><span>Mocks passed (80%+)</span></div>
      </div>
      <h2>Badges</h2>
      <div className="badges">
        {BADGES.map(b => { const got = !!S.badges[b.id]; return <div key={b.id} className={"badge" + (got ? "" : " locked")}>
          <span className="bic">{got ? b.icon : "🔒"}</span>
          <div><b>{b.name}</b><p>{b.desc}</p></div>
        </div>; })}
      </div>
    </div>}

    <footer className="note mut">
      Question bank: {QUESTIONS.length + S.extra.length} questions. Most are from kengio/databricks-certification-study-guide (MIT License); they are community-written, so verify answers against Databricks documentation. Progress is saved locally{SYNC ? " and synced to Firebase" : ""}.
    </footer>
  </main>;
}
