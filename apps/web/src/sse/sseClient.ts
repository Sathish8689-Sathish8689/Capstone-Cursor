import { getLastEventId, setLastEventId } from '../api/client';

export type SseHandler = (event: MessageEvent) => void;

export interface SseClientOptions {
  url?: string;
  onEvent?: SseHandler;
  onFullRefresh?: (reason: string) => void;
  onSessionExpired?: () => void;
  onConnectionChange?: (connected: boolean) => void;
  /** Initial backoff ms */
  initialBackoffMs?: number;
  maxBackoffMs?: number;
}

/**
 * SSE client with Last-Event-ID resume and exponential backoff reconnect.
 * Handles sync.full_refresh and session.expired events.
 */
export class SseClient {
  private es: EventSource | null = null;
  private stopped = false;
  private backoff: number;
  private readonly maxBackoff: number;
  private readonly initialBackoff: number;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly opts: SseClientOptions;

  constructor(opts: SseClientOptions = {}) {
    this.opts = opts;
    this.initialBackoff = opts.initialBackoffMs ?? 1000;
    this.maxBackoff = opts.maxBackoffMs ?? 30000;
    this.backoff = this.initialBackoff;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.es?.close();
    this.es = null;
    this.opts.onConnectionChange?.(false);
  }

  private connect(): void {
    if (this.stopped) return;
    this.es?.close();

    const base = this.opts.url ?? '/sse';
    const lastId = getLastEventId();
    const url = lastId
      ? `${base}${base.includes('?') ? '&' : '?'}lastEventId=${encodeURIComponent(lastId)}`
      : base;

    const es = new EventSource(url, { withCredentials: true });
    this.es = es;

    es.onopen = () => {
      this.backoff = this.initialBackoff;
      this.opts.onConnectionChange?.(true);
    };

    es.onerror = () => {
      this.opts.onConnectionChange?.(false);
      es.close();
      this.es = null;
      this.scheduleReconnect();
    };

    const handleNamed = (type: string) => (ev: MessageEvent) => {
      if (ev.lastEventId) setLastEventId(ev.lastEventId);
      if (type === 'sync.full_refresh') {
        let reason = 'gap_too_old';
        try {
          const data = JSON.parse(String(ev.data)) as { reason?: string };
          reason = data.reason ?? reason;
        } catch {
          /* ignore */
        }
        this.opts.onFullRefresh?.(reason);
      } else if (type === 'session.expired') {
        this.opts.onSessionExpired?.();
      }
      this.opts.onEvent?.(ev);
    };

    const eventTypes = [
      'task.created',
      'task.updated',
      'task.deleted',
      'category.created',
      'category.updated',
      'category.deleted',
      'preference.updated',
      'profile.updated',
      'notification.created',
      'session.expired',
      'sync.full_refresh',
      'message',
    ];

    for (const type of eventTypes) {
      es.addEventListener(type, handleNamed(type) as EventListener);
    }

    // Also capture anonymous messages / heartbeats that carry ids
    es.onmessage = (ev) => {
      if (ev.lastEventId) setLastEventId(ev.lastEventId);
      this.opts.onEvent?.(ev);
    };
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    const delay = this.backoff;
    this.backoff = Math.min(this.backoff * 2, this.maxBackoff);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }
}

/** Build EventSource URL with Last-Event-ID query (EventSource cannot set custom headers). */
export function buildSseUrl(lastEventId: string | null, base = '/sse'): string {
  if (!lastEventId) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}lastEventId=${encodeURIComponent(lastEventId)}`;
}
