import { useState, useRef, useEffect } from "react";
import { useCanvasDraw } from "../hooks/useCanvasDraw";

export default function ParentView({ syncChannel }) {
  const { canvasRef, ctxRef, drawStroke, scaleToDPR } = useCanvasDraw();
  const [snapshot,    setSnapshot]    = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [countdown,   setCountdown]   = useState(300); // 5 min

  /* ── listen for snapshots ── */
  useEffect(() => {
    return syncChannel.on("SNAPSHOT", (p) => {
      setSnapshot(p.data);
      setLastUpdated(new Date());
      setCountdown(300);
    });
  }, []);

  /* ── countdown timer ── */
  useEffect(() => {
    const iv = setInterval(() => setCountdown((c) => (c <= 1 ? 300 : c - 1)), 1000);
    return () => clearInterval(iv);
  }, []);

  /* ── render snapshot on canvas ── */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ctxRef.current = canvas.getContext("2d");
    const resize = () => {
      scaleToDPR(canvas, ctxRef.current);
      renderSnapshot(snapshot);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    return () => ro.disconnect();
  }, [snapshot]);

  function renderSnapshot(snap) {
    const ctx    = ctxRef.current;
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return;
    const dpr = devicePixelRatio;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    if (!snap?.strokes?.length) return;
    snap.strokes.forEach((s) => drawStroke(ctx, s));
  }

  const mins = Math.floor(countdown / 60);
  const secs = String(countdown % 60).padStart(2, "0");

  return (
    <div style={{ display:"flex", flexDirection:"column", height:"100%", overflow:"hidden" }}>

      {/* ── Header bar ── */}
      <div style={styles.header}>
        <div style={styles.pill}>📸 PARENT VIEW · SNAPSHOT MODE</div>
        <span style={{ fontSize:12, color:"rgba(255,255,255,.35)" }}>
          Not live — refreshes every 5 minutes
        </span>
        <div style={{ flex:1 }} />
        <span style={{ fontSize:12, color:"rgba(255,255,255,.4)" }}>
          Next snapshot:{" "}
          <b style={{ color:"#fbbf24", fontVariantNumeric:"tabular-nums" }}>{mins}:{secs}</b>
        </span>
        {lastUpdated && (
          <span style={{ fontSize:11, color:"rgba(255,255,255,.25)" }}>
            · Last: {lastUpdated.toLocaleTimeString()}
          </span>
        )}
      </div>

      {/* ── Canvas ── */}
      <div style={{ flex:1, position:"relative", background:"#0a0a12" }}>
        <canvas ref={canvasRef} style={{ width:"100%", height:"100%" }} />
        <div style={styles.gridOverlay} />

        {!snapshot && (
          <div style={styles.emptyState}>
            <div style={{ fontSize:52, opacity:.25, marginBottom:16 }}>📸</div>
            <div style={{ fontSize:17, color:"rgba(255,255,255,.3)", marginBottom:8 }}>
              Waiting for first snapshot…
            </div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,.18)", maxWidth:320, textAlign:"center", lineHeight:1.7 }}>
              Open a <b style={{ color:"rgba(255,255,255,.4)" }}>Teacher</b> tab in the same browser
              to start a session. Snapshots are captured every 5 minutes.
            </div>
          </div>
        )}

        {/* Snapshot timestamp watermark */}
        {snapshot && (
          <div style={styles.watermark}>
            Snapshot · {lastUpdated ? lastUpdated.toLocaleString() : ""}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  header: {
    display:"flex", alignItems:"center", gap:14, padding:"11px 20px",
    background:"rgba(255,255,255,.025)", borderBottom:"1px solid rgba(255,255,255,.07)",
    flexWrap:"wrap", flexShrink:0,
  },
  pill: {
    padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700, letterSpacing:".5px",
    background:"rgba(251,191,36,.1)", border:"1px solid rgba(251,191,36,.25)", color:"#fbbf24",
  },
  gridOverlay: {
    position:"absolute", inset:0, pointerEvents:"none",
    backgroundImage:"radial-gradient(circle, rgba(255,255,255,.03) 1px, transparent 1px)",
    backgroundSize:"32px 32px",
  },
  emptyState: {
    position:"absolute", inset:0,
    display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
  },
  watermark: {
    position:"absolute", bottom:12, right:16,
    fontSize:10, color:"rgba(255,255,255,.18)", letterSpacing:".5px",
  },
};
