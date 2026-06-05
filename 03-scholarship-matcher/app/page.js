"use client";
import { useState } from "react";

const FIELD = {
  width: "100%", padding: 9, marginTop: 4, borderRadius: 7,
  border: "1px solid #262d36", background: "#161b22", color: "#e6edf3", boxSizing: "border-box",
};
const LABEL = { fontSize: 13, color: "#8b949e", display: "block", marginTop: 12 };

export default function Home() {
  const [p, setP] = useState({
    gpa: 3.9, gradeLevel: "10", citizenship: "US citizen", gender: "", ethnicity: "",
    state: "NC", firstGen: false, financialNeed: false,
    fieldsOfInterest: "computer science, biology, machine learning",
    activities: "ISEF lncRNA deep learning research, founded a SaaS startup, teen court, Star Scout",
    essay: "",
  });
  const [res, setRes] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setP({ ...p, [k]: v });
  };

  async function run() {
    setLoading(true);
    const body = { ...p, fieldsOfInterest: p.fieldsOfInterest.split(",").map((s) => s.trim()).filter(Boolean) };
    const r = await fetch("/api/match", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    setRes(await r.json());
    setLoading(false);
  }

  const color = (s) => (s >= 60 ? "#3fb950" : s >= 30 ? "#d29922" : "#8b949e");

  return (
    <main style={{ maxWidth: 920, margin: "0 auto", padding: "32px 20px 64px", display: "grid", gridTemplateColumns: "320px 1fr", gap: 28 }}>
      <section>
        <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Scholarship Matcher</h1>
        <p style={{ color: "#8b949e", fontSize: 13, marginTop: 0 }}>Fill your profile → ranked fit.</p>
        <label style={LABEL}>GPA<input style={FIELD} type="number" step="0.1" value={p.gpa} onChange={set("gpa")} /></label>
        <label style={LABEL}>Grade level
          <select style={FIELD} value={p.gradeLevel} onChange={set("gradeLevel")}>{["9","10","11","12"].map((g)=><option key={g}>{g}</option>)}</select>
        </label>
        <label style={LABEL}>Citizenship<input style={FIELD} value={p.citizenship} onChange={set("citizenship")} /></label>
        <label style={LABEL}>Gender (optional)<input style={FIELD} value={p.gender} onChange={set("gender")} /></label>
        <label style={LABEL}>Ethnicity (optional)<input style={FIELD} value={p.ethnicity} onChange={set("ethnicity")} /></label>
        <label style={LABEL}>State<input style={FIELD} value={p.state} onChange={set("state")} /></label>
        <label style={LABEL}>Fields of interest (comma-sep)<input style={FIELD} value={p.fieldsOfInterest} onChange={set("fieldsOfInterest")} /></label>
        <label style={LABEL}>Activities / essay<textarea style={{ ...FIELD, minHeight: 80 }} value={p.activities} onChange={set("activities")} /></label>
        <label style={{ ...LABEL, display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={p.firstGen} onChange={set("firstGen")} /> First-generation</label>
        <label style={{ ...LABEL, display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={p.financialNeed} onChange={set("financialNeed")} /> Financial need</label>
        <button onClick={run} disabled={loading} style={{ marginTop: 18, width: "100%", padding: 11, borderRadius: 8, border: 0, background: "#58a6ff", color: "#06121f", fontWeight: 600, cursor: "pointer" }}>
          {loading ? "Matching…" : "Find scholarships"}
        </button>
      </section>

      <section>
        {!res && <p style={{ color: "#8b949e" }}>Results appear here.</p>}
        {res && <p style={{ color: "#8b949e", fontSize: 13 }}>{res.eligible} eligible of {res.count} scholarships</p>}
        {res?.results.map((r) => (
          <div key={r.id} style={{ background: "#161b22", border: "1px solid #262d36", borderRadius: 10, padding: "14px 16px", marginBottom: 12, opacity: r.eligible ? 1 : 0.55 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <strong>{r.name}</strong>
              <span style={{ color: color(r.score), fontWeight: 700, fontSize: 20 }}>{r.score}</span>
            </div>
            <div style={{ color: "#8b949e", fontSize: 13 }}>${r.amount.toLocaleString()} · due {r.deadline} · {r.provider}</div>
            {r.reasons.map((x, i) => <div key={i} style={{ fontSize: 13, color: "#3fb950", marginTop: 4 }}>✓ {x}</div>)}
            {r.missing.map((x, i) => <div key={i} style={{ fontSize: 13, color: "#f85149", marginTop: 4 }}>✗ {x}</div>)}
          </div>
        ))}
      </section>
    </main>
  );
}
