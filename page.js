"use client";
import { useEffect, useState } from "react";
import { SECTIONS, QUESTIONS, COV, LEGACY, OBJECTIVES } from "../lib/content";
import * as fb from "../lib/firebase";

const REPO = "https://github.com/kengio/databricks-certification-study-guide/blob/main/certifications/data-engineer-professional/";
const DIFF = ["", "Easy", "Medium", "Hard"];
const bump = (st, s, ok) => { const c = st[s] || { r: 0, t: 0 }; return { ...st, [s]: { r: c.r + (ok ? 1 : 0), t: c.t + 1 } }; };
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const grade = m => { const by = {}; let r = 0; m.qs.forEach((x, n) => { const c = by[x.s] || (by[x.s] = { r: 0, t: 0 }); c.t++; if (m.ans[n] === x.a) { c.r++; r++; } }); return { by, r }; };

export default function Home() {
  const [tab, setTab] = useState("story");
  const [sec, setSec] = useState(0);
  const [S, setS] = useState({ stats: {}, extra: [], done: {}, missed: [] });
  const [i, setI] = useState(0);
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [m, setM] = useState(null);

  useEffect(() => {
    const l = d => d && setS({ stats: {}, extra: [], done: {}, missed: [], ...d });
    try { l(JSON.parse(localStorage.getItem("p") || "null")); } catch {}
    fb.load().then(l).catch(() => {});
  }, []);
  useEffect(() => {
    if (!m || m.fin) return;
    const t = setInterval(() => setM(x => ({ ...x, left: x.left - 1 })), 1000);
    return () => clearInterval(t);
  }, [!!m, m && m.fin]);
  useEffect(() => { if (m && !m.fin && m.left <= 0) finish(); }, [m]);

  const upd = p => { const n = { ...S, ...p }; setS(n); localStorage.setItem("p", JSON.stringify(n)); fb.save(n).catch(() => {}); };
  const [onlyMissed, setOnlyMissed] = useState(false);
  const ord = Object.fromEntries(SECTIONS.map((s, n) => [s.id, n]));
  const pool = [...QUESTIONS, ...S.extra].filter(x => (!sec || x.s === sec) && (!onlyMissed || S.missed.includes(x.id)))
    .sort((a, b) => ord[a.s] - ord[b.s] || (a.d || 2) - (b.d || 2));
  const q = pool[i % Math.max(pool.length, 1)];
  const go = id => { setSec(id); setI(0); setPick(null); };
  const answer = k => { if (pick !== null) return; setPick(k); upd({ stats: bump(S.stats, q.s, k === q.a), missed: k === q.a ? S.missed.filter(z => z !== q.id) : [...new Set([...S.missed, q.id])] }); };
  const toggle = key => upd({ done: { ...S.done, [key]: !S.done[key] } });

  async function gen() {
    setBusy(true); setErr("");
    const s = sec ? SECTIONS.find(x => x.id === sec) : SECTIONS[Math.floor(Math.random() * SECTIONS.length)];
    try {
      const r = await fetch("/api/generate", { method: "POST", headers: { "content-type": "application/json", "x-code": localStorage.getItem("code") || "" }, body: JSON.stringify({ section: s.name }) });
      if (r.status === 401) { const c = prompt("Access code"); if (c) localStorage.setItem("code", c); throw new Error("Access code needed. Try again."); }
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const ex = [...S.extra, { id: "x" + Date.now(), s: s.id, q: d.q, o: d.options, a: d.answer, why: d.why, tip: d.tidbit, ai: 1 }];
      upd({ extra: ex });
      setSec(s.id); setI(QUESTIONS.filter(x => x.s === s.id).length + ex.filter(x => x.s === s.id).length - 1); setPick(null);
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
    let st = S.stats; m.qs.forEach((x, n) => { st = bump(st, x.s, m.ans[n] === x.a); });
    const ms = m.qs.filter((x, n) => m.ans[n] !== x.a).map(x => x.id);
    upd({ stats: st, missed: [...new Set([...S.missed, ...ms])] }); setM({ ...m, fin: true });
  }

  const total = Object.values(OBJECTIVES).flat().length;
  const checked = Object.values(S.done).filter(Boolean).length;
  const answered = Object.values(S.stats).reduce((a, c) => a + c.t, 0);
  const tabs = [["story", "Storyline"], ["legacy", "Old vs current"], ["quiz", "Practice"], ["mock", "Mock exam"]];

  return <main>
    <h1>Databricks Data Engineer Professional Coach</h1>
    <p className="mut">Aligned to the October 2026 exam guide. Objectives checked: {checked}/{total}. Questions answered: {answered}.</p>
    <nav className="row">{tabs.map(([k, n]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</nav>

    {tab === "story" && SECTIONS.map((s, n) => {
      const c = S.stats[s.id], p = c ? Math.round(100 * c.r / c.t) : 0, ob = OBJECTIVES[s.id] || [];
      const d = ob.filter((_, k) => S.done[s.id + "-" + k]).length;
      return <section className="card" key={s.id}>
        <span className="tag">Chapter {n + 1}, exam section {s.id}, {s.w}%</span><span className="tag">{COV[s.cov]}</span>
        <h2>{s.name}</h2>
        <p><b>You already know:</b> {s.known}</p>
        <p><b>The exam adds:</b> {s.adds}</p>
        <div className="tip">{s.tip}</div>
        <details><summary>Exam objectives ({d}/{ob.length})</summary>
          {ob.map((o, k) => <label key={k}><input type="checkbox" checked={!!S.done[s.id + "-" + k]} onChange={() => toggle(s.id + "-" + k)} /> {o}</label>)}
        </details>
        <div className="bar"><i style={{ width: p + "%" }} /></div>
        <button onClick={() => { go(s.id); setTab("quiz"); }}>Practice this chapter{c ? ` (${p}% of ${c.t})` : ""}</button>
      </section>;
    })}

    {tab === "legacy" && <div>
      <p className="mut">Where your mindmap's wording or advice has been superseded.</p>
      {LEGACY.map((r, k) => <div className="card" key={k}><b>{r.old}</b><br />Now: {r.now}<div className="mut">{r.why}</div></div>)}
    </div>}

    {tab === "quiz" && <div>
      <select aria-label="Chapter" value={sec} onChange={e => go(+e.target.value)}>
        <option value={0}>All chapters</option>
        {SECTIONS.map(s => <option key={s.id} value={s.id}>Section {s.id}: {s.name}</option>)}
      </select>{" "}
      <button onClick={gen} disabled={busy}>{busy ? "Generating…" : "Generate a new question"}</button>
      <label><input type="checkbox" checked={onlyMissed} onChange={e => { setOnlyMissed(e.target.checked); setI(0); setPick(null); }} /> Missed questions only ({S.missed.length})</label>
      {err && <p style={{ color: "var(--bad)" }}>{err}</p>}
      {q ? <div className="card">
        <span className="tag">Section {q.s}{q.d ? ", " + DIFF[q.d] : ""}{q.ai ? ", AI-generated" : ""}{q.src ? ", " + q.src : ""}</span>
        <p><b>{q.q}</b></p>
        {q.o.map((t, k) => <button key={k} className={"opt " + (pick === null ? "" : k === q.a ? "ok" : k === pick ? "bad" : "")} onClick={() => answer(k)}>{"ABCD"[k]}. {t}</button>)}
        {pick !== null && <>
          <p>{pick === q.a ? "Correct. " : `Not quite. You chose ${"ABCD"[pick]}; the answer is ${"ABCD"[q.a]}. `}{q.why}</p>
          {q.tip && <div className="tip"><b>Study note:</b> {q.tip} {q.ref && <a href={REPO + q.ref} target="_blank" rel="noreferrer">Open the full note</a>}</div>}
          {pick !== q.a && <p className="mut">Chapter reminder: {SECTIONS.find(z => z.id === q.s).tip} Added to your missed list.</p>}
          {q.bridge && <p className="mut">Mindmap bridge: {q.bridge}</p>}
          <button onClick={() => { setPick(null); setI(i + 1); }}>Next question</button>
        </>}
      </div> : <p>{onlyMissed ? "No missed questions here. Nice." : "No questions here yet. Generate one."}</p>}
    </div>}

    {tab === "mock" && (!m ? <div className="card">
      <p>Questions are drawn in proportion to the exam section weights, with no feedback until you submit. The full exam is 60 questions in 120 minutes; the quick check is 20 in 40.</p>
      <div className="row"><button onClick={() => start(60)}>Full mock (60 questions, 120 min)</button><button onClick={() => start(20)}>Quick check (20 questions, 40 min)</button></div>
    </div> : m.fin ? (() => { const g = grade(m); return <div>
      <div className="card"><h2>{g.r}/{m.qs.length} ({Math.round(100 * g.r / m.qs.length)}%)</h2>
        {Object.entries(g.by).map(([s, c]) => <p key={s}>Section {s}: {c.r}/{c.t} <button onClick={() => { go(+s); setTab("quiz"); }}>Review</button></p>)}
        <button onClick={() => setM(null)}>New mock exam</button></div>
      {m.qs.map((x, n) => m.ans[n] !== x.a && <div className="card" key={n}><b>{x.q}</b><p>Answer: {x.o[x.a]}</p><p>{x.why}</p>{x.tip && <div className="tip">{x.tip} {x.ref && <a href={REPO + x.ref} target="_blank" rel="noreferrer">Open the full note</a>}</div>}</div>)}
    </div>; })() : <div>
      <p className="mut">Time left: {mmss(Math.max(m.left, 0))}</p>
      {m.qs.map((x, n) => <div className="card" key={n}><p><b>{n + 1}. {x.q}</b></p>
        {x.o.map((t, k) => <button key={k} className={"opt " + (m.ans[n] === k ? "on" : "")} onClick={() => setM({ ...m, ans: { ...m.ans, [n]: k } })}>{"ABCD"[k]}. {t}</button>)}</div>)}
      <button className="on" onClick={finish}>Submit exam</button>
    </div>)}
    <p className="mut">Question bank: {QUESTIONS.length + S.extra.length} questions. Most are from kengio/databricks-certification-study-guide (MIT License); they are community-written, so verify answers against Databricks documentation.</p>
  </main>;
}
