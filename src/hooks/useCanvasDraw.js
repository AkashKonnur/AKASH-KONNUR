/**
 * useCanvasDraw — shared canvas drawing hook
 * Handles DPI scaling, resize, and stroke rendering.
 */
import { useRef, useCallback, useEffect } from "react";

export function useCanvasDraw() {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);

  const initCanvas = useCallback((canvas) => {
    if (!canvas) return;
    canvasRef.current = canvas;
    const ctx = canvas.getContext("2d");
    ctxRef.current = ctx;
    scaleToDPR(canvas, ctx);
  }, []);

  function scaleToDPR(canvas, ctx) {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
  }

  const drawStroke = useCallback((ctx, stroke) => {
    if (!stroke?.points?.length) return;
    const { points, color, width, tool } = stroke;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = (width || 20) * 2;
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else if (tool === "marker") {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = color || "#ffff00";
      ctx.lineWidth = width || 18;
    } else if (tool === "laser") {
      ctx.strokeStyle = "#ff2244";
      ctx.lineWidth = 3;
      ctx.shadowColor = "#ff2244";
      ctx.shadowBlur = 10;
    } else {
      ctx.strokeStyle = color || "#ffffff";
      ctx.lineWidth = width || 3;
    }

    if (points.length === 1) {
      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.globalCompositeOperation = tool === "eraser" ? "destination-out" : "source-over";
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        const mx = (points[i].x + points[i + 1].x) / 2;
        const my = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
      }
      ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
      ctx.stroke();
    }
    ctx.restore();
  }, []);

  const redrawStrokes = useCallback((strokes, currentStroke = null) => {
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const lw = canvas.width / dpr;
    const lh = canvas.height / dpr;
    ctx.clearRect(0, 0, lw, lh);
    strokes.forEach((s) => drawStroke(ctx, s));
    if (currentStroke) drawStroke(ctx, currentStroke);
  }, [drawStroke]);

  const getPointerPos = useCallback((e, canvas) => {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: cx - rect.left,
      y: cy - rect.top,
      pressure: e.pressure != null ? e.pressure : 0.5,
    };
  }, []);

  return { canvasRef, ctxRef, initCanvas, drawStroke, redrawStrokes, getPointerPos, scaleToDPR };
}
