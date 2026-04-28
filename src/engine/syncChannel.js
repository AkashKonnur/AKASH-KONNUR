/**
 * SyncChannel — BroadcastChannel adapter
 * Drop-in replacement interface for WebSocket.
 * Swap this file for a WS implementation in production.
 */
export class SyncChannel {
  constructor(roomId = "default") {
    this.roomId = roomId;
    this.channel = new BroadcastChannel(`classsync-${roomId}`);
    this.listeners = new Map();
    this.latencies = [];

    this.channel.onmessage = (e) => {
      const { type, payload, ts } = e.data;
      // Measure round-trip latency
      if (ts) {
        const lat = performance.now() - ts;
        this.latencies.push(lat);
        if (this.latencies.length > 20) this.latencies.shift();
      }
      const handlers = this.listeners.get(type) || [];
      handlers.forEach((fn) => fn(payload));
    };
  }

  /** Register a listener; returns an unsubscribe function */
  on(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
    return () => {
      const arr = this.listeners.get(type) || [];
      this.listeners.set(type, arr.filter((f) => f !== fn));
    };
  }

  /** Broadcast a message to all other tabs */
  emit(type, payload) {
    this.channel.postMessage({ type, payload, ts: performance.now() });
  }

  /** Average latency in ms over last 20 events */
  get avgLatency() {
    if (!this.latencies.length) return 0;
    return Math.round(this.latencies.reduce((a, b) => a + b, 0) / this.latencies.length);
  }

  destroy() {
    this.channel.close();
    this.listeners.clear();
  }
}
