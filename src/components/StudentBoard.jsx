import { useState, useRef, useEffect, useCallback } from "react";
import { useCanvasDraw } from "../hooks/useCanvasDraw";

const PERSONAL_COLORS = ["#64ffda", "#ff6b6b", "#ffd93d", "#c77dff", "#ffffff", "#ff9f43"];

export default function StudentBoard({ syncChannel, vectorStore }) {
  /* ── Base layer (teacher feed) ── */
  const base = useCanvasDraw();
  /* ── Personal layer (student notes) ── */
  const pers = useCanvasDraw();
  const personalStrokes = useRef([]);
  const activeStroke = useRef(null);
  const isDrawing = useRef(false);
  const baseBuf = useRef(null); // current teacher stroke buffer

  const raf = useRef(null);

  const [tool, setTool] = useState("pen");
  const [color, setColor] = useState("#64ffda");
  const [width, setWidth] = useState(2);
  const [showPersonal, setShowPersonal] = useState(true);
  const [question, setQuestion] = useState("");
  const [qSent, setQSent] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [syncStatus, setSyncStatus] = useState("LIVE");
  const [latency, setLatency] = useState("—");
  const [personalCnt, setPersonalCnt] = useState(0);

  /* ── init + resize ── */
  useEffect(() => {
    const bCanvas = base.canvasRef.current;
    const pCanvas = pers.canvasRef.current;
    if (!bCanvas || !pCanvas) return;

    base.ctxRef.current = bCanvas.getContext("2d");
    pers.ctxRef.current = pCanvas.getContext("2d");

    const resize = () => {
      base.scaleToDPR(bCanvas, base.ctxRef.current);
      pers.scaleToDPR(pCanvas, pers.ctxRef.current);
      base.redrawStrokes(vectorStore.strokes, baseBuf.current);
      pers.redrawStrokes(personalStrokes.current);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(bCanvas);
    resize();
    return () => ro.disconnect();
  }, []);

  /* ── receive teacher strokes ── */
  useEffect(() => {
    const offStart = syncChannel.on("STROKE_START", (p) => {
      baseBuf.current = {
        id: Date.now(),
        points: [{ x: p.x, y: p.y, px: p.pressure }],
        color: p.color, width: p.width, tool: p.tool,
      };
    });

    const offPoint = syncChannel.on("STROKE_POINT", (p) => {
      if (!baseBuf.current) return;
      baseBuf.current.points.push({ x: p.x, y: p.y, px: p.pressure });
      const lat = p.ts ? Math.round(performance.now() - p.ts) : 0;
      setLatency(lat + "ms");

      if (!raf.current) {
        raf.current = requestAnimationFrame(() => {
          raf.current = null;
          base.redrawStrokes(vectorStore.strokes, baseBuf.current);
        });
      }
    });

    const offEnd = syncChannel.on("STROKE_END", () => {
      if (baseBuf.current) {
        vectorStore.strokes.push({ ...baseBuf.current });
        baseBuf.current = null;
      }
      base.redrawStrokes(vectorStore.strokes);
    });

    const offClear = syncChannel.on("CLEAR", () => {
      vectorStore.clear();
      const canvas = base.canvasRef.current;
      const ctx = base.ctxRef.current;
      const dpr = devicePixelRatio;
      if (ctx) ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    });

    /* heartbeat */
    const hb = setInterval(() => syncChannel.emit("STUDENT_HB", {}), 3000);

    return () => { offStart(); offPoint(); offEnd(); offClear(); clearInterval(hb); };
  }, []);

  /* ── offline detection ── */
  useEffect(() => {
    const goOff = () => { setIsOffline(true); setSyncStatus("OFFLINE"); };
    const goOn = () => {
      setIsOffline(false);
      setSyncStatus("SYNCING…");
      setTimeout(() => setSyncStatus("LIVE"), 1500);
    };
    window.addEventListener("offline", goOff);
    window.addEventListener("online", goOn);
    return () => {
      window.removeEventListener("offline", goOff);
      window.removeEventListener("online", goOn);
    };
  }, []);

  /* ── personal layer drawing ── */
  const onPointerDown = (e) => {
    e.preventDefault();
    isDrawing.current = true;
    const pos = pers.getPointerPos(e, pers.canvasRef.current);
    activeStroke.current = { id: Date.now(), points: [pos], color, width, tool };
  };

  const onPointerMove = useCallback((e) => {
    if (!isDrawing.current || !activeStroke.current) return;
    e.preventDefault();
    const pos = pers.getPointerPos(e, pers.canvasRef.current);
    activeStroke.current.points.push(pos);
    pers.redrawStrokes(personalStrokes.current, activeStroke.current);
  }, [color, width, tool]);

  const onPointerUp = useCallback(() => {
    if (!isDrawing.current || !activeStroke.current) return;
    isDrawing.current = false;
    personalStrokes.current.push({ ...activeStroke.current });
    activeStroke.current = null;
    setPersonalCnt((c) => c + 1);
    pers.redrawStrokes(personalStrokes.current);
  }, []);

  /* ── send question (no metadata) ── */
  const sendQuestion = () => {
    const text = question.trim();
    if (!text || text.length > 280) return;
    syncChannel.emit("QUESTION", { text }); // only text, zero metadata
    setQuestion("");
    setQSent(true);
    setTimeout(() => setQSent(false), 3000);
  };

  const liveColor = isOffline ? "#ef4444" : syncStatus === "LIVE" ? "#22c55e" : "#f59e0b";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>

      {/* ── TOOLBAR ── */}
      <div style={styles.toolbar}>

        {/* Status pill */}
        <div style={{ ...styles.pill, background: `${liveColor}18`, borderColor: `${liveColor}44` }}>
          <div style={{
            width: 7, height: 7, borderRadius: "50%", background: liveColor,
            boxShadow: isOffline ? "none" : `0 0 6px ${liveColor}`
          }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: liveColor, letterSpacing: ".5px" }}>
            {syncStatus}
          </span>
          {!isOffline && <span style={{ fontSize: 10, color: "rgba(255,255,255,.3)" }}>· {latency}</span>}
        </div>

        <div style={styles.divider} />

        <span style={styles.label}>Personal layer:</span>

        {PERSONAL_COLORS.map((c) => (
          <button key={c} onClick={() => setColor(c)} style={{
            width: color === c ? 24 : 20, height: color === c ? 24 : 20,
            borderRadius: "50%", background: c, padding: 0, cursor: "pointer",
            border: "none", outline: color === c ? "2px solid #fff" : "2px solid transparent",
            outlineOffset: 2, transition: "all .15s",
          }} />
        ))}

        <input type="range" min={1} max={14} value={width}
          onChange={(e) => setWidth(+e.target.value)}
          style={{ width: 70, accentColor: "#64ffda" }} />

        <button onClick={() => setShowPersonal((p) => !p)} style={{
          ...styles.toggleBtn,
          background: showPersonal ? "rgba(100,255,218,.1)" : "rgba(255,255,255,.04)",
          borderColor: showPersonal ? "rgba(100,255,218,.3)" : "rgba(255,255,255,.1)",
          color: showPersonal ? "#64ffda" : "rgba(255,255,255,.4)",
        }}>
          {showPersonal ? "👁 Notes ON" : "👁 Notes OFF"}
        </button>

        <span style={styles.label}>
          Notes: <b style={{ color: "#64ffda" }}>{personalCnt}</b>
        </span>
      </div>

      {/* ── MAIN ── */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

        {/* Layered canvas area */}
        <div style={{ flex: 1, position: "relative", background: "#0a0a12" }}>

          {/* Base Layer — teacher feed (read-only) */}
          <canvas ref={base.canvasRef}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />

          {/* Personal Layer — student notes */}
          <canvas ref={pers.canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            style={{
              position: "absolute", inset: 0, width: "100%", height: "100%",
              opacity: showPersonal ? 1 : 0, touchAction: "none", cursor: "crosshair",
            }}
          />

          <div style={styles.gridOverlay} />

          {/* Layer badges */}
          <div style={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 8 }}>
            <LayerBadge color="#a78bfa">BASE · Teacher</LayerBadge>
            {showPersonal && <LayerBadge color="#64ffda">PERSONAL · Your Notes</LayerBadge>}
          </div>

          {/* Offline banner */}
          {isOffline && (
            <div style={styles.offlineBanner}>
              ⚠ Offline — annotations cached locally, will sync on reconnect
            </div>
          )}
        </div>

        {/* Anonymous Q panel */}
        <div style={styles.sidePanel}>
          <div style={styles.sidePanelHeader}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#fbbf24", letterSpacing: ".8px" }}>ASK ANONYMOUSLY</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,.3)", marginTop: 3 }}>
              No name or ID is ever sent
            </div>
          </div>
          <div style={{ padding: 14, flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 280))}
              placeholder="Type your question…"
              style={styles.textarea}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 10, color: "rgba(255,255,255,.25)" }}>{question.length}/280</span>
              <button onClick={sendQuestion} disabled={!question.trim()} style={{
                padding: "8px 18px", borderRadius: 8, border: "none", fontSize: 12,
                fontWeight: 700, cursor: question.trim() ? "pointer" : "not-allowed",
                transition: "all .2s",
                background: question.trim() ? "linear-gradient(135deg,#7c3aed,#06b6d4)" : "rgba(255,255,255,.06)",
                color: question.trim() ? "#fff" : "rgba(255,255,255,.25)",
              }}>Send →</button>
            </div>
            {qSent && (
              <div style={styles.sentBadge}>✓ Question sent anonymously</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function LayerBadge({ color, children }) {
  return (
    <div style={{
      background: "rgba(0,0,0,.65)", backdropFilter: "blur(8px)",
      borderRadius: 8, padding: "4px 10px", fontSize: 10, color,
      border: `1px solid ${color}33`,
    }}>{children}</div>
  );
}

const styles = {
  toolbar: {
    display: "flex", alignItems: "center", gap: 8, padding: "9px 16px",
    background: "rgba(255,255,255,.025)", borderBottom: "1px solid rgba(255,255,255,.07)",
    flexWrap: "wrap", flexShrink: 0,
  },
  pill: {
    display: "flex", alignItems: "center", gap: 6, padding: "4px 10px",
    borderRadius: 20, border: "1px solid", flexShrink: 0,
  },
  divider: { width: 1, height: 24, background: "rgba(255,255,255,.1)", flexShrink: 0 },
  label: { fontSize: 11, color: "rgba(255,255,255,.4)", whiteSpace: "nowrap" },
  toggleBtn: {
    padding: "4px 10px", borderRadius: 6, fontSize: 11, cursor: "pointer",
    border: "1px solid", transition: "all .2s", fontFamily: "inherit",
  },
  gridOverlay: {
    position: "absolute", inset: 0, pointerEvents: "none",
    backgroundImage: "radial-gradient(circle, rgba(255,255,255,.03) 1px, transparent 1px)",
    backgroundSize: "32px 32px",
  },
  offlineBanner: {
    position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)",
    background: "rgba(239,68,68,.15)", backdropFilter: "blur(12px)",
    border: "1px solid rgba(239,68,68,.3)", borderRadius: 10,
    padding: "8px 20px", fontSize: 12, color: "#fca5a5", whiteSpace: "nowrap",
  },
  sidePanel: {
    width: 260, borderLeft: "1px solid rgba(255,255,255,.07)",
    display: "flex", flexDirection: "column", background: "rgba(0,0,0,.22)", flexShrink: 0,
  },
  sidePanelHeader: {
    padding: "14px 16px", borderBottom: "1px solid rgba(255,255,255,.06)", flexShrink: 0,
  },
  textarea: {
    flex: 1, minHeight: 120, background: "rgba(255,255,255,.04)",
    border: "1px solid rgba(255,255,255,.1)", borderRadius: 10,
    padding: 12, color: "#f0f0f0", fontSize: 13, resize: "none",
    outline: "none", lineHeight: 1.6, fontFamily: "inherit",
  },
  sentBadge: {
    background: "rgba(34,197,94,.1)", border: "1px solid rgba(34,197,94,.2)",
    borderRadius: 8, padding: "8px 12px", fontSize: 12, color: "#86efac", textAlign: "center",
  },
};
