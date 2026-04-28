import { useState, useRef, useEffect, useCallback } from "react";
import { useCanvasDraw } from "../hooks/useCanvasDraw";
import { exportSessionPDF } from "../engine/pdfExporter";

const COLORS = ["#ffffff","#ff6b6b","#ffd93d","#6bcb77","#4d96ff","#c77dff","#ff9f43","#00d2d3"];
const TOOLS  = [
  { id: "pen",    icon: "✏️",  label: "Pen"    },
  { id: "marker", icon: "🖊️",  label: "Marker" },
  { id: "eraser", icon: "◻",   label: "Eraser" },
  { id: "laser",  icon: "🔴",  label: "Laser"  },
];

export default function TeacherBoard({ syncChannel, vectorStore }) {
  const { canvasRef, ctxRef, drawStroke, redrawStrokes, getPointerPos, scaleToDPR } = useCanvasDraw();

  const isDrawing    = useRef(false);
  const rafPending   = useRef(null);

  const [tool,      setTool]      = useState("pen");
  const [color,     setColor]     = useState("#ffffff");
  const [width,     setWidth]     = useState(3);
  const [questions, setQuestions] = useState([]);
  const [strokeCnt, setStrokeCnt] = useState(0);
  const [latency,   setLatency]   = useState("—");
  const [exporting, setExporting] = useState(false);

  /* ── canvas resize ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ctxRef.current = canvas.getContext("2d");
    const ro = new ResizeObserver(() => {
      scaleToDPR(canvas, ctxRef.current);
      redrawStrokes(vectorStore.strokes, vectorStore.currentStroke);
    });
    ro.observe(canvas);
    scaleToDPR(canvas, ctxRef.current);
    return () => ro.disconnect();
  }, []);

  /* ── heartbeat + snapshot ── */
  useEffect(() => {
    const hb = setInterval(() => syncChannel.emit("TEACHER_HB", { ts: Date.now() }), 2000);
    const snap = setInterval(() => {
      const s = vectorStore.takeSnapshot();
      syncChannel.emit("SNAPSHOT", { data: s });
    }, 5 * 60 * 1000);
    return () => { clearInterval(hb); clearInterval(snap); };
  }, []);

  /* ── listen for student questions ── */
  useEffect(() => {
    return syncChannel.on("QUESTION", (p) => {
      // only text — no metadata reaches here
      setQuestions((prev) => [...prev, { id: `Q${prev.length + 1}`, text: p.text }]);
    });
  }, []);

  /* ── latency display ── */
  useEffect(() => {
    const iv = setInterval(() => setLatency(syncChannel.avgLatency + "ms"), 1000);
    return () => clearInterval(iv);
  }, []);

  /* ── pointer handlers ── */
  const onPointerDown = (e) => {
    e.preventDefault();
    isDrawing.current = true;
    const pos = getPointerPos(e, canvasRef.current);
    vectorStore.beginStroke({ ...pos, color, width, tool });
    syncChannel.emit("STROKE_START", { ...pos, color, width, tool });
  };

  const onPointerMove = useCallback((e) => {
    if (!isDrawing.current) return;
    e.preventDefault();
    const pos = getPointerPos(e, canvasRef.current);
    vectorStore.addPoint(pos);
    syncChannel.emit("STROKE_POINT", { ...pos, ts: performance.now() });

    if (!rafPending.current) {
      rafPending.current = requestAnimationFrame(() => {
        rafPending.current = null;
        redrawStrokes(vectorStore.strokes, vectorStore.currentStroke);
      });
    }
  }, [color, width, tool]);

  const onPointerUp = useCallback(() => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    vectorStore.endStroke();
    syncChannel.emit("STROKE_END", {});
    setStrokeCnt((c) => c + 1);
    redrawStrokes(vectorStore.strokes);
  }, []);

  const clearBoard = () => {
    vectorStore.clear();
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    const dpr = devicePixelRatio;
    if (ctx) ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    syncChannel.emit("CLEAR", {});
    setStrokeCnt(0);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportSessionPDF(vectorStore.strokes, questions, "ClassSync · " + new Date().toLocaleDateString());
    } catch (e) {
      alert("Export failed: " + e.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%", overflow:"hidden" }}>

      {/* ── TOOLBAR ── */}
      <div style={styles.toolbar}>
        {/* Tools */}
        <div style={{ display:"flex", gap:4 }}>
          {TOOLS.map((t) => (
            <button key={t.id} title={t.label} onClick={() => setTool(t.id)} style={{
              ...styles.iconBtn,
              borderColor: tool===t.id ? "rgba(124,58,237,.9)" : "rgba(255,255,255,.1)",
              background:  tool===t.id ? "rgba(124,58,237,.22)" : "rgba(255,255,255,.04)",
            }}>{t.icon}</button>
          ))}
        </div>

        <div style={styles.divider} />

        {/* Colors */}
        <div style={{ display:"flex", gap:5, alignItems:"center" }}>
          {COLORS.map((c) => (
            <button key={c} onClick={() => setColor(c)} style={{
              width: color===c ? 26 : 22, height: color===c ? 26 : 22,
              borderRadius:"50%", background: c, padding:0, cursor:"pointer", border:"none",
              outline: color===c ? "2px solid #fff" : "2px solid transparent",
              outlineOffset: 2, transition:"all .15s",
            }} />
          ))}
        </div>

        <div style={styles.divider} />

        {/* Width */}
        <input type="range" min={1} max={28} value={width}
          onChange={(e) => setWidth(+e.target.value)}
          style={{ width:90, accentColor:"#7c3aed" }} />
        <span style={styles.statLabel}>{width}px</span>

        <div style={{ flex:1 }} />

        {/* Stats */}
        <span style={styles.statLabel}>Strokes <b style={{color:"#a78bfa"}}>{strokeCnt}</b></span>
        <span style={styles.statLabel}>Latency <b style={{color:"#34d399"}}>{latency}</b></span>
        <span style={styles.statLabel}>Qs <b style={{color:"#fbbf24"}}>{questions.length}</b></span>

        <div style={styles.divider} />

        <button onClick={clearBoard} style={styles.btnDanger}>Clear</button>
        <button onClick={handleExport} disabled={exporting} style={styles.btnPrimary}>
          {exporting ? "…" : "⬇ PDF"}
        </button>
      </div>

      {/* ── MAIN ── */}
      <div style={{ flex:1, display:"flex", overflow:"hidden" }}>

        {/* Canvas */}
        <div style={{ flex:1, position:"relative", background:"#0a0a12" }}>
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            style={{ width:"100%", height:"100%", touchAction:"none",
              cursor: tool==="eraser" ? "cell" : "crosshair" }}
          />
          <div style={styles.gridOverlay} />
          <div style={styles.badge("linear-gradient(135deg,#7c3aed,#4f46e5)")}>
            🎓 TEACHER
          </div>
        </div>

        {/* Moderator Q Panel */}
        <div style={styles.sidePanel}>
          <div style={styles.sidePanelHeader}>
            <div style={{ fontSize:11, fontWeight:700, color:"#fbbf24", letterSpacing:".8px" }}>
              MODERATOR — QUESTIONS
            </div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,.3)", marginTop:3 }}>
              All metadata stripped · anonymous only
            </div>
          </div>
          <div style={styles.qList}>
            {questions.length === 0 ? (
              <div style={{ color:"rgba(255,255,255,.2)", fontSize:12, textAlign:"center", marginTop:48, lineHeight:1.8 }}>
                No questions yet.<br/>Students can ask<br/>from their panel.
              </div>
            ) : questions.map((q, i) => (
              <div key={i} style={styles.qCard}>
                <div style={{ fontSize:10, color:"rgba(251,191,36,.6)", marginBottom:4, letterSpacing:".5px" }}>
                  {q.id} · ANONYMOUS
                </div>
                <div style={{ fontSize:13, color:"#f0f0f0", lineHeight:1.6 }}>{q.text}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── inline style objects ── */
const styles = {
  toolbar: {
    display:"flex", alignItems:"center", gap:8, padding:"10px 16px",
    background:"rgba(255,255,255,.035)", borderBottom:"1px solid rgba(255,255,255,.07)",
    flexWrap:"wrap", flexShrink:0,
  },
  iconBtn: {
    width:36, height:36, borderRadius:8, border:"1px solid", cursor:"pointer",
    display:"flex", alignItems:"center", justifyContent:"center",
    fontSize:16, transition:"all .15s", color:"#fff",
  },
  divider: { width:1, height:28, background:"rgba(255,255,255,.1)", flexShrink:0 },
  statLabel: { fontSize:11, color:"rgba(255,255,255,.38)", whiteSpace:"nowrap" },
  btnDanger: {
    padding:"6px 14px", borderRadius:8, border:"1px solid rgba(239,68,68,.3)",
    background:"rgba(239,68,68,.08)", color:"#fca5a5", fontSize:12, cursor:"pointer",
  },
  btnPrimary: {
    padding:"6px 14px", borderRadius:8, border:"1px solid rgba(124,58,237,.4)",
    background:"rgba(124,58,237,.15)", color:"#c4b5fd", fontSize:12, cursor:"pointer",
  },
  gridOverlay: {
    position:"absolute", inset:0, pointerEvents:"none",
    backgroundImage:"radial-gradient(circle, rgba(255,255,255,.035) 1px, transparent 1px)",
    backgroundSize:"32px 32px",
  },
  badge: (bg) => ({
    position:"absolute", top:12, left:12,
    background: bg, borderRadius:8, padding:"4px 12px",
    fontSize:11, fontWeight:700, letterSpacing:"1px", color:"#fff",
    boxShadow:"0 4px 16px rgba(0,0,0,.4)",
  }),
  sidePanel: {
    width:272, borderLeft:"1px solid rgba(255,255,255,.07)",
    display:"flex", flexDirection:"column", background:"rgba(0,0,0,.25)",
    flexShrink:0,
  },
  sidePanelHeader: {
    padding:"14px 16px", borderBottom:"1px solid rgba(255,255,255,.06)", flexShrink:0,
  },
  qList: { flex:1, overflowY:"auto", padding:12, display:"flex", flexDirection:"column", gap:8 },
  qCard: {
    background:"rgba(251,191,36,.06)", border:"1px solid rgba(251,191,36,.15)",
    borderRadius:10, padding:"10px 12px",
  },
};
