/**
 * VectorStore — in-memory stroke buffer + IndexedDB persistence
 * Handles offline caching and 5-minute parent snapshots
 */
export class VectorStore {
  constructor() {
    this.strokes = [];
    this.currentStroke = null;
    this.snapshots = [];
    this.offlineQueue = [];
    this.db = null;
    this._initDB();

    // Auto-flush offline queue when back online
    window.addEventListener("online", () => this._flushQueue());
  }

  async _initDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("classsync-v1", 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("strokes")) {
          db.createObjectStore("strokes", { keyPath: "id", autoIncrement: true });
        }
        if (!db.objectStoreNames.contains("snapshots")) {
          db.createObjectStore("snapshots", { keyPath: "ts" });
        }
      };
      req.onsuccess = (e) => {
        this.db = e.target.result;
        resolve();
      };
      req.onerror = reject;
    });
  }

  /** Start a new in-progress stroke */
  beginStroke({ x, y, pressure = 0.5, color, width, tool }) {
    this.currentStroke = {
      id: Date.now() + Math.random(),
      points: [{ x, y, px: pressure }],
      color,
      width,
      tool,
    };
  }

  /** Add a point to the current stroke */
  addPoint({ x, y, pressure = 0.5 }) {
    if (!this.currentStroke) return;
    this.currentStroke.points.push({ x, y, px: pressure });
  }

  /** Commit the current stroke */
  endStroke() {
    if (!this.currentStroke || this.currentStroke.points.length === 0) {
      this.currentStroke = null;
      return;
    }
    this.strokes.push({ ...this.currentStroke });
    this._persistStroke(this.currentStroke);
    this.currentStroke = null;
  }

  _persistStroke(stroke) {
    if (!this.db) {
      this.offlineQueue.push(stroke);
      return;
    }
    try {
      const tx = this.db.transaction("strokes", "readwrite");
      tx.objectStore("strokes").add(stroke);
    } catch (_) {
      this.offlineQueue.push(stroke);
    }
  }

  async _flushQueue() {
    if (!this.db || !this.offlineQueue.length) return;
    const tx = this.db.transaction("strokes", "readwrite");
    const store = tx.objectStore("strokes");
    this.offlineQueue.forEach((s) => store.add(s));
    this.offlineQueue = [];
  }

  /** Take a snapshot of current state (for parent view) */
  takeSnapshot() {
    const snap = {
      ts: Date.now(),
      strokes: this.strokes.map((s) => ({ ...s, points: [...s.points] })),
    };
    this.snapshots.push(snap);
    if (this.db) {
      const tx = this.db.transaction("snapshots", "readwrite");
      tx.objectStore("snapshots").put(snap);
    }
    return snap;
  }

  getLatestSnapshot() {
    return this.snapshots[this.snapshots.length - 1] || null;
  }

  clear() {
    this.strokes = [];
    this.currentStroke = null;
  }

  /** Load strokes from IndexedDB after offline session */
  async loadFromDB() {
    if (!this.db) return [];
    return new Promise((resolve) => {
      const tx = this.db.transaction("strokes", "readonly");
      const req = tx.objectStore("strokes").getAll();
      req.onsuccess = (e) => {
        this.strokes = e.target.result || [];
        resolve(this.strokes);
      };
      req.onerror = () => resolve([]);
    });
  }
}
