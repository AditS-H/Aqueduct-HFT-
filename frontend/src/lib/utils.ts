import type { SymbolName } from '@/types/market';

// ── Price formatting (input is CENTS from wire) ───────────────
export function formatPrice(cents: number, symbol: string): string {
  const dollars = cents / 100;
  if (symbol === 'BTC' || symbol === 'ETH') {
    return dollars.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (dollars >= 1000) return dollars.toFixed(2);
  return dollars.toFixed(4);
}

export function centsToDisplay(cents: number): number {
  return cents / 100;
}

// ── Quantity formatting ───────────────────────────────────────
export function formatQty(qty: number): string {
  if (qty >= 1_000_000) return `${(qty / 1_000_000).toFixed(1)}M`;
  if (qty >= 1_000)     return `${(qty / 1_000).toFixed(1)}K`;
  return qty.toString();
}

// ── Timestamp formatting ──────────────────────────────────────
// Input: nanoseconds since epoch
export function formatTimestamp(tsNs: number): string {
  const d = new Date(tsNs / 1_000_000);   // ns → ms
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  const ss = d.getSeconds().toString().padStart(2, '0');
  const ms = d.getMilliseconds().toString().padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

export function formatTimestampMs(tsMs: number): string {
  const d = new Date(tsMs);
  const hh = d.getHours().toString().padStart(2, '0');
  const mm = d.getMinutes().toString().padStart(2, '0');
  const ss = d.getSeconds().toString().padStart(2, '0');
  const ms = d.getMilliseconds().toString().padStart(3, '0');
  return `${hh}:${mm}:${ss}.${ms}`;
}

// ── Math helpers ──────────────────────────────────────────────
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ── Color helpers ─────────────────────────────────────────────
export function bidColor(alpha = 1): string {
  return `rgba(30, 112, 64, ${alpha})`;
}
export function askColor(alpha = 1): string {
  return `rgba(122, 31, 31, ${alpha})`;
}
export function bidBrightColor(alpha = 1): string {
  return `rgba(46, 204, 113, ${alpha})`;
}
export function askBrightColor(alpha = 1): string {
  return `rgba(231, 76, 60, ${alpha})`;
}
export function goldColor(alpha = 1): string {
  return `rgba(200, 150, 12, ${alpha})`;
}

// ── Canvas DPR helper ─────────────────────────────────────────
export function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width  = rect.width  * dpr;
  canvas.height = rect.height * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  return ctx;
}

// ── Number helpers ────────────────────────────────────────────
export function formatLatency(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}µs`;
  return `${ms.toFixed(1)}ms`;
}

export function formatOps(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M/s`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K/s`;
  return `${n}/s`;
}
