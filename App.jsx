import { useState, useEffect, useRef, createContext, useContext } from "react";
import { SyncChannel }  from "./src/engine/syncChannel";
import { VectorStore }  from "./src/engine/vectorStore";
import TeacherBoard     from "./src/components/TeacherBoard";
import StudentBoard     from "./src/components/StudentBoard";
import ParentView       from "./src/components/ParentView";

/* ── Shared engine instances (per tab) ── */
const channel = new SyncChannel("room-001");
const vStore  = new VectorStore();

/* ────────────────────────────────────────────────────────────
   ROLE SELECTOR
──────────────────────────────────────────────────────────── */
const ROLES = [
  {
    id: "teacher",
    icon: "🎓",
    title: "Teacher",
    sub: "Broadcast Live",
    desc: "Draw, annotate, and present in real-time. Moderate anonymous student questions.",
    gradient: "135deg, #7c3aed 0%, #4f46e5 100%",
    glow: "rgba(124,58,237,.45)",
    features: ["Live canvas broadcast", "Anonymous question moderation", "Export session to PDF"],
  },
  {
    id: "student",
    icon: "📚",
    title: "Student",
    sub: "Join Session",
    desc: "Receive the teacher's live board. Annotate with your own personal layer on top.",
    gradient: "135deg, #0891b2 0%, #06b6d4 100%",
    glow: "rgba(6,182,212,.4)",
    features: ["Real-time teacher feed", "Personal annotation layer", "Anonymous Q&A"],
  },
  {
    id: "parent",
    icon: "👨‍👩‍👧",
    title: "Parent",
    sub: "View Progress",
    desc: "See periodic snapshots of the classroom board. Low-data, no live stream.",
    gradient: "135deg, #d97706 0%, #f59e0b 100%",
    glow: "rgba(217,119,6,.4)",
    features: ["5-min snapshot updates", "Low bandwidth (no live stream)", "Session progress overview"],
  },
];

function RoleSelector({ onSelect }) {
  const [hovered, setHovered] = useState(null);

  return (
    <div style={sel.root}>
      {/* Ambient background blobs */}
      <div style={sel.blob1} />
      <div style={sel.blob2} />

      {/* Logo */}
      <div style={sel.logoRow}>
        <div style={sel.logoIcon}>⬡</div>
        <span style={sel.logoText}>ClassSync</span>
      </div>

      <h1 style={sel.h1}>
        High-Performance<br />Classroom Engine
      </h1>
      <p style={sel.sub}>
        Vector sync · &lt;30ms latency · Offline-resilient · Mobile-first
      </p>

      {/* Role cards */}
      <div style={sel.grid}>
        {ROLES.map((r) => {
          const active = hovered === r.id;
          return (
            <button
              key={r.id}
              onClick={() => onSelect(r.id)}
              onMouseEnter={() => setHovered(r.id)}
              onMouseLeave={() => setHovered(null)}
              style={{
                ...sel.card,
                background:   active ? "rgba(255,255,255,.075)" : "rgba(255,255,255,.03)",
                borderColor:  active ? "rgba(255,255,255,.18)"  : "rgba(255,255,255,.08)",
                boxShadow:    active ? `0 24px 60px ${r.glow}`  : "none",
                transform:    active ? "translateY(-6px)"        : "translateY(0)",
              }}
            >
              {/* Icon */}
              <div style={{ ...sel.cardIcon, background:`linear-gradient(${r.gradient})`,
                boxShadow: active ? `0 8px 28px ${r.glow}` : "none" }}>
                <span style={{ fontSize:28 }}>{r.icon}</span>
              </div>

              {/* Title */}
              <div style={{ marginBottom:4 }}>
                <div style={sel.cardTitle}>{r.title}</div>
                <div style={{ ...sel.cardSub, background:`linear-gradient(${r.gradient})`,
                  WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
                  {r.sub}
                </div>
              </div>

              <p style={sel.cardDesc}>{r.desc}</p>

              {/* Feature list */}
              <ul style={sel.featureList}>
                {r.features.map((f) => (
                  <li key={f} style={sel.featureItem}>
                    <span style={{ ...sel.dot, background:`linear-gradient(${r.gradient})` }} />
                    {f}
                  </li>
                ))}
              </ul>

              {/* CTA */}
              <div style={{ ...sel.cta, background:`linear-gradient(${r.gradient})`,
                boxShadow: active ? `0 4px 20px ${r.glow}` : "none" }}>
                Enter as {r.title} →
              </div>
            </button>
          );
        })}
      </div>

      {/* Demo hint */}
      <div style={sel.hint}>
        💡 Open <b>multiple browser tabs</b> — one as Teacher, one as Student — to see live sync in action.
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   APP SHELL
──────────────────────────────────────────────────────────── */
export default function App() {
  const [role, setRole] = useState(null); // null | "teacher" | "student" | "parent"

  const BOARD_TITLES = {
    teacher: "ClassSync · Teacher Board",
    student: "ClassSync · Student Board",
    parent:  "ClassSync · Parent View",
  };

  const BOARD_ACCENT = {
    teacher: "linear-gradient(135deg,#7c3aed,#4f46e5)",
    student: "linear-gradient(135deg,#0891b2,#06b6d4)",
    parent:  "linear-gradient(135deg,#d97706,#f59e0b)",
  };

  if (!role) return (
    <>
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />
      <GlobalStyle />
      <RoleSelector onSelect={setRole} />
    </>
  );

  return (
    <>
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"
        rel="stylesheet"
      />
      <GlobalStyle />
      <div style={app.root}>

        {/* Top nav */}
        <header style={app.nav}>
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ ...app.navLogo, background: BOARD_ACCENT[role] }}>⬡</div>
            <span style={app.navTitle}>ClassSync</span>
          </div>

          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            {/* Role badge */}
            <div style={{
              padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700,
              letterSpacing:".6px", background:"rgba(255,255,255,.06)",
              border:"1px solid rgba(255,255,255,.1)", color:"#fff",
            }}>
              {{teacher:"🎓 TEACHER", student:"📚 STUDENT", parent:"👨‍👩‍👧 PARENT"}[role]}
            </div>

            <button
              onClick={() => setRole(null)}
              style={app.switchBtn}
            >
              Switch Role
            </button>
          </div>
        </header>

        {/* Board area */}
        <main style={app.main}>
          {role === "teacher" && <TeacherBoard syncChannel={channel} vectorStore={vStore} />}
          {role === "student" && <StudentBoard syncChannel={channel} vectorStore={vStore} />}
          {role === "parent"  && <ParentView  syncChannel={channel} />}
        </main>
      </div>
    </>
  );
}

/* ────────────────────────────────────────────────────────────
   GLOBAL STYLE INJECTION
──────────────────────────────────────────────────────────── */
function GlobalStyle() {
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      html, body, #root { height: 100%; overflow: hidden; }
      body {
        background: #070710;
        color: #f0f0f0;
        font-family: 'Inter', system-ui, sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      button { font-family: inherit; }
      textarea { font-family: inherit; }
      ::-webkit-scrollbar { width: 4px; }
      ::-webkit-scrollbar-thumb { background: rgba(255,255,255,.15); border-radius: 4px; }
      ::-webkit-scrollbar-track { background: transparent; }
    `;
    document.head.appendChild(el);
    return () => document.head.removeChild(el);
  }, []);
  return null;
}

/* ────────────────────────────────────────────────────────────
   STYLE OBJECTS
──────────────────────────────────────────────────────────── */
const sel = {
  root: {
    minHeight:"100vh", background:"#070710", display:"flex", flexDirection:"column",
    alignItems:"center", justifyContent:"center", padding:"40px 24px",
    position:"relative", overflow:"hidden",
  },
  blob1: {
    position:"absolute", top:"10%", left:"15%", width:500, height:500, borderRadius:"50%",
    background:"radial-gradient(circle, rgba(124,58,237,.12) 0%, transparent 70%)",
    pointerEvents:"none",
  },
  blob2: {
    position:"absolute", bottom:"15%", right:"10%", width:400, height:400, borderRadius:"50%",
    background:"radial-gradient(circle, rgba(6,182,212,.08) 0%, transparent 70%)",
    pointerEvents:"none",
  },
  logoRow: { display:"flex", alignItems:"center", gap:12, marginBottom:24 },
  logoIcon: {
    width:48, height:48, borderRadius:14,
    background:"linear-gradient(135deg,#7c3aed,#06b6d4)",
    display:"flex", alignItems:"center", justifyContent:"center",
    fontSize:24, boxShadow:"0 8px 32px rgba(124,58,237,.45)",
  },
  logoText: { fontSize:26, fontWeight:800, color:"#fff", letterSpacing:"-0.5px" },
  h1: {
    fontSize:"clamp(2rem, 5vw, 3.2rem)", fontWeight:800,
    color:"#fff", letterSpacing:"-1.5px", textAlign:"center",
    lineHeight:1.15, marginBottom:14,
  },
  sub: {
    fontSize:"clamp(13px, 2vw, 16px)", color:"rgba(255,255,255,.4)",
    textAlign:"center", marginBottom:48,
  },
  grid: {
    display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(280px, 1fr))",
    gap:20, maxWidth:960, width:"100%",
  },
  card: {
    borderRadius:20, padding:"28px 24px", cursor:"pointer", textAlign:"left",
    border:"1px solid", transition:"all .25s cubic-bezier(.25,.8,.25,1)",
    backdropFilter:"blur(16px)", display:"flex", flexDirection:"column", gap:14,
    background:"none",
  },
  cardIcon: {
    width:60, height:60, borderRadius:16,
    display:"flex", alignItems:"center", justifyContent:"center",
    transition:"box-shadow .25s",
  },
  cardTitle: { fontSize:20, fontWeight:700, color:"#fff", letterSpacing:"-0.3px" },
  cardSub:   { fontSize:12, fontWeight:600, letterSpacing:".5px", marginTop:2 },
  cardDesc:  { fontSize:13, color:"rgba(255,255,255,.45)", lineHeight:1.7, margin:"4px 0" },
  featureList: { listStyle:"none", display:"flex", flexDirection:"column", gap:6 },
  featureItem: {
    display:"flex", alignItems:"center", gap:8,
    fontSize:12, color:"rgba(255,255,255,.5)",
  },
  dot:  { width:6, height:6, borderRadius:"50%", flexShrink:0 },
  cta: {
    marginTop:4, borderRadius:10, padding:"11px 0", textAlign:"center",
    fontSize:13, fontWeight:700, color:"#fff", letterSpacing:".3px",
    transition:"box-shadow .25s",
  },
  hint: {
    marginTop:40, fontSize:13, color:"rgba(255,255,255,.3)",
    textAlign:"center", lineHeight:1.7, maxWidth:500,
  },
};

const app = {
  root: { display:"flex", flexDirection:"column", height:"100vh", overflow:"hidden" },
  nav: {
    display:"flex", alignItems:"center", justifyContent:"space-between",
    padding:"0 20px", height:52, flexShrink:0,
    background:"rgba(255,255,255,.03)",
    borderBottom:"1px solid rgba(255,255,255,.07)",
    backdropFilter:"blur(12px)",
  },
  navLogo: {
    width:32, height:32, borderRadius:9,
    display:"flex", alignItems:"center", justifyContent:"center", fontSize:18,
  },
  navTitle: { fontSize:17, fontWeight:800, color:"#fff", letterSpacing:"-0.3px" },
  switchBtn: {
    padding:"5px 14px", borderRadius:8, border:"1px solid rgba(255,255,255,.12)",
    background:"rgba(255,255,255,.05)", color:"rgba(255,255,255,.6)",
    fontSize:12, cursor:"pointer", transition:"all .15s",
  },
  main: { flex:1, overflow:"hidden" },
};
