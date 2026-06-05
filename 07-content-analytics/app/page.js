"use client";
import { useEffect, useRef, useState } from "react";

const CARD = { background: "#161b22", border: "1px solid #262d36", borderRadius: 12, padding: 18 };

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [pred, setPred] = useState(null);
  const typeRef = useRef(null);
  const topicRef = useRef(null);
  const charts = useRef({});

  async function load() {
    const [a, p] = await Promise.all([
      fetch("/api/analytics").then((r) => r.json()),
      fetch("/api/predict").then((r) => r.json()),
    ]);
    setData(a); setPred(p);
  }
  useEffect(() => { load(); }, []);

  // (re)draw charts whenever data arrives and Chart.js (CDN) is ready
  useEffect(() => {
    if (!data || typeof window === "undefined" || !window.Chart) return;
    const mk = (ref, key, label, color) => {
      if (charts.current[key]) charts.current[key].destroy();
      charts.current[key] = new window.Chart(ref.current, {
        type: "bar",
        data: {
          labels: data[key].map((d) => d.key),
          datasets: [{ label, data: data[key].map((d) => +(d.avgEngagement * 100).toFixed(2)), backgroundColor: color }],
        },
        options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: "engagement %" } } } },
      });
    };
    mk(typeRef, "byType", "by type", "#58a6ff");
    mk(topicRef, "byTopic", "by topic", "#a371f7");
  }, [data]);

  async function ingest() {
    await fetch("/api/ingest", { method: "POST" });
    load();
  }

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: "32px 20px 64px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontSize: 24, margin: "0 0 2px" }}>Content Analytics Pipeline</h1>
          <p style={{ color: "#8b949e", margin: 0 }}>Track performance · predict what to post next</p>
        </div>
        <button onClick={ingest} style={{ background: "#58a6ff", color: "#06121f", border: 0, borderRadius: 8, padding: "9px 16px", fontWeight: 600, cursor: "pointer" }}>
          Ingest new posts
        </button>
      </div>

      {pred?.recommendation && (
        <div style={{ ...CARD, marginTop: 20, borderColor: "#1f6feb" }}>
          <div style={{ fontSize: 13, color: "#8b949e" }}>NEXT POST RECOMMENDATION · confidence {pred.confidence}</div>
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 6 }}>
            {pred.recommendation.type} · {pred.recommendation.topic} · {pred.recommendation.timeWindow} · {pred.recommendation.dayOfWeek} on {pred.recommendation.platform}
          </div>
          <div style={{ color: "#3fb950", marginTop: 4 }}>expected engagement ≈ {(pred.expectedEngagement * 100).toFixed(1)}%</div>
          <ul style={{ color: "#8b949e", fontSize: 13, marginTop: 8 }}>{pred.rationale.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      )}

      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginTop: 18 }}>
          <div style={CARD}><h3 style={{ margin: "0 0 10px" }}>Engagement by type</h3><canvas ref={typeRef} height="180" /></div>
          <div style={CARD}><h3 style={{ margin: "0 0 10px" }}>Engagement by topic</h3><canvas ref={topicRef} height="180" /></div>
          <div style={{ ...CARD, gridColumn: "1 / -1" }}>
            <h3 style={{ margin: "0 0 10px" }}>Overview</h3>
            <span style={{ color: "#8b949e" }}>{data.totalPosts} posts · avg engagement {(data.avgEngagement * 100).toFixed(1)}%</span>
            <div style={{ marginTop: 8, fontSize: 13, color: "#8b949e" }}>
              Best window: {data.byHourBucket[0]?.key} · Best day: {data.byDayOfWeek[0]?.key} · Best platform: {data.byPlatform[0]?.key}
            </div>
          </div>
        </div>
      )}
      {!data && <p style={{ color: "#8b949e", marginTop: 20 }}>Loading… (run <code>npm run seed</code> if empty)</p>}
    </main>
  );
}
