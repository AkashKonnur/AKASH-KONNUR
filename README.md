# ClassSync — High-Performance Classroom Sync Engine

<div align="center">

![ClassSync](https://img.shields.io/badge/ClassSync-v1.0.0-7c3aed?style=for-the-badge&logo=react)
![React](https://img.shields.io/badge/React-18.3-61dafb?style=flat-square&logo=react)
![Vite](https://img.shields.io/badge/Vite-5.x-646cff?style=flat-square&logo=vite)
![License](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)

**Real-time vector sync · <30ms latency · Offline-resilient · Mobile-first**

</div>

---

## ✨ Features

| Feature | Details |
|---|---|
| **Vector Drawing Engine** | Strokes transmitted as `{x, y, pressure, color, tool}` JSON — never raster |
| **Real-Time Sync** | BroadcastChannel adapter (drop-in WebSocket swap for production) |
| **Dual-Layer Canvas** | Student Base Layer (teacher feed) + Personal Layer (own notes) |
| **Anonymous Q&A** | Only `{text}` is ever broadcast — zero metadata, zero user IDs |
| **PDF Export** | jsPDF compiles session vector strokes + Q&A into a structured PDF |
| **Offline Resilience** | IndexedDB caches strokes; auto-syncs when connection is restored |
| **Parent Snapshots** | Board state saved every 5 minutes; parents see progress without live stream |
| **Mobile-First** | ResizeObserver + DPR scaling; Pointer Events API for stylus pressure |

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org) v18+ (LTS recommended)

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/classsync.git
cd classsync

# 2. Install dependencies
npm install

# 3. Start the dev server
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## 🖥️ How to Demo (Multi-Tab Sync)

> No server required — everything runs in the browser using BroadcastChannel.

1. Open **Tab 1** → click **"Enter as Teacher"** → draw on the canvas
2. Open **Tab 2** → click **"Enter as Student"** → watch strokes mirror in real-time
3. In the Student tab, type a question → **Send →** (appears anonymously on Teacher's moderator panel)
4. Draw personal cyan notes on the **Personal Layer** (toggle on/off)
5. Open **Tab 3** → **"Enter as Parent"** → receive 5-min board snapshots
6. In the Teacher tab → click **⬇ PDF** to export the full session

---

## 📁 Project Structure

```
classsync/
├── index.html                  ← HTML entry point
├── main.jsx                    ← React root mount
├── App.jsx                     ← Role selector + app shell
├── vite.config.js              ← Vite configuration
├── package.json
└── src/
    ├── engine/
    │   ├── syncChannel.js      ← BroadcastChannel adapter (WebSocket-ready interface)
    │   ├── vectorStore.js      ← Stroke buffer + IndexedDB offline cache
    │   └── pdfExporter.js      ← jsPDF session export
    ├── hooks/
    │   └── useCanvasDraw.js    ← DPI-aware canvas draw hook
    └── components/
        ├── TeacherBoard.jsx    ← Canvas + tool palette + moderator Q panel
        ├── StudentBoard.jsx    ← Dual-layer canvas + anonymous Q send
        └── ParentView.jsx      ← Snapshot-only read view
```

---

## 🏗️ Architecture

```
BroadcastChannel Bus  (swap adapter → WebSocket for production)
         │
         ├── Teacher Tab ──► TeacherBoard
         │     ├── Vector canvas (Pen / Marker / Eraser / Laser)
         │     ├── Moderator panel (anonymous questions only)
         │     └── PDF Export
         │
         ├── Student Tab(s) ──► StudentBoard
         │     ├── Base Layer    ← teacher feed (read-only)
         │     ├── Personal Layer ← student annotations
         │     └── Anonymous Q send
         │
         └── Parent Tab ──► ParentView
               └── 5-min snapshot viewer (no live stream)
```

### Performance Design

| Constraint | Solution |
|---|---|
| **<30ms latency** | BroadcastChannel is synchronous within the browser |
| **Vector, not raster** | Each point ≈ 30 bytes; 1000 pts/sec ≈ 30 KB/s |
| **Minimal re-renders** | `useRef` for canvas; `requestAnimationFrame` batches draw calls |
| **Offline** | IndexedDB queue auto-flushes on `window.online` event |
| **Anonymous Q&A** | Only `{ text }` transmitted; no user ID, no timestamp |

---

## 🔌 Upgrading to WebSocket (Production)

The `SyncChannel` class in `src/engine/syncChannel.js` exposes an interface identical to a WebSocket client. To move to a real server:

1. Replace the `BroadcastChannel` calls inside `SyncChannel` with `ws.send()` / `ws.onmessage`
2. Spin up a Node.js `ws` server that broadcasts to a room
3. No other file needs to change

---

## 🛠️ Scripts

```bash
npm run dev       # Start dev server (http://localhost:5173)
npm run build     # Production build → dist/
npm run preview   # Preview production build locally
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m "feat: add my feature"`
4. Push and open a Pull Request

---

## 📄 License

MIT © 2026 — see [LICENSE](LICENSE)
