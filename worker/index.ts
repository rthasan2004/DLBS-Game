// Cloudflare Worker + Durable Object backend for DLBS (method 2: GitHub + Cloudflare)

interface CfWebSocket extends WebSocket {
  accept(): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

interface CfDurableObjectStorage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
  setAlarm(scheduledTime: number | Date): Promise<void>;
}

interface CfDurableObjectState {
  storage: CfDurableObjectStorage;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): CfWebSocket[];
}

interface CfDurableObjectStub {
  fetch(input: Request | string, init?: RequestInit): Promise<Response>;
}

interface CfDurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): CfDurableObjectStub;
}

interface CfFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  DLBS_HUB: CfDurableObjectNamespace;
  ASSETS?: CfFetcher;
  GEMINI_API_KEY?: string;
  GOOGLE_MAPS_API_KEY?: string;
  VITE_GOOGLE_MAPS_API_KEY?: string;
  ALLOWED_ORIGIN?: string;
}

interface PlayerNetState {
  id: string;
  mode: 'bus' | 'rickshaw';
  busName: string;
  tier: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  direction: 'outbound' | 'return';
  routeId: string;
  indicator: 'none' | 'left' | 'right' | 'hazard';
  headlights: boolean;
  mudLevel: number;
  plateText: string;
  frameColor?: string;
  hoodColor?: string;
  earnings: number;
  trips: number;
  updatedAt: number;
}

interface SocketAttachment {
  playerId: string;
  roomId: string;
  state: PlayerNetState | null;
}

interface LeaderboardRecord {
  id: string;
  driverName: string;
  mode: 'bus' | 'rickshaw';
  earnings: number;
  trips: number;
  updatedAt: number;
}

interface IncomingWsMessage {
  type: 'join' | 'state' | 'horn' | 'bell' | 'ping';
  mode?: 'bus' | 'rickshaw';
  busName?: string;
  tier?: number;
  x?: number;
  y?: number;
  z?: number;
  heading?: number;
  speed?: number;
  direction?: 'outbound' | 'return';
  routeId?: string;
  indicator?: 'none' | 'left' | 'right' | 'hazard';
  headlights?: boolean;
  mudLevel?: number;
  plateText?: string;
  frameColor?: string;
  hoodColor?: string;
  earnings?: number;
  trips?: number;
  hornKind?: 'normal' | 'air';
  style?: string;
}

type TrafficSeverity = 'clear' | 'medium' | 'heavy';

interface LiveTrafficPayload {
  source: 'live' | 'fallback';
  quotaExceeded: boolean;
  updatedAt: number;
  zones: Record<string, TrafficSeverity>;
  error?: string;
}

const MAX_PLAYERS_PER_ROOM = 8;

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function corsHeaders(env: Env): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'X-TTS-Fallback, Retry-After',
  };
}

function jsonWithCors(data: unknown, env: Env, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
    },
  });
}

function randomPlayerId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

// ============================================================================
// Stateful WebSocket Room Hub & Leaderboard (Cloudflare Durable Object)
// Uses WebSocket Hibernation API + SQLite storage (Free Plan compatible)
// ============================================================================
export class DlbsRoomHub {
  private ctx: CfDurableObjectState;
  private env: Env;
  private leaderboardCache: Map<string, LeaderboardRecord> | null = null;

  constructor(ctx: CfDurableObjectState, env: Env) {
    this.ctx = ctx;
    this.env = env;
  }

  private async getLeaderboardMap(): Promise<Map<string, LeaderboardRecord>> {
    if (this.leaderboardCache) return this.leaderboardCache;
    const saved = await this.ctx.storage.get<LeaderboardRecord[]>('leaderboard');
    const map = new Map<string, LeaderboardRecord>();
    if (Array.isArray(saved)) {
      for (const entry of saved) {
        if (entry && typeof entry.id === 'string') map.set(entry.id, entry);
      }
    }
    this.leaderboardCache = map;
    return map;
  }

  private async persistLeaderboard(map: Map<string, LeaderboardRecord>): Promise<void> {
    const entries = Array.from(map.values())
      .sort((a, b) => b.earnings - a.earnings || b.trips - a.trips)
      .slice(0, 40);
    await this.ctx.storage.put('leaderboard', entries);
  }

  private getAttachments(): Array<{ ws: CfWebSocket; att: SocketAttachment }> {
    const list: Array<{ ws: CfWebSocket; att: SocketAttachment }> = [];
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment() as SocketAttachment | null;
      if (att && att.playerId && att.roomId) {
        list.push({ ws, att });
      }
    }
    return list;
  }

  private pickRoom(): string {
    const counts = new Map<string, number>();
    for (const { att } of this.getAttachments()) {
      counts.set(att.roomId, (counts.get(att.roomId) || 0) + 1);
    }
    let idx = 1;
    while ((counts.get(`room-${idx}`) || 0) >= MAX_PLAYERS_PER_ROOM) idx++;
    return `room-${idx}`;
  }

  private broadcast(payload: unknown, excludeId?: string, roomId?: string): void {
    const raw = JSON.stringify(payload);
    for (const { ws, att } of this.getAttachments()) {
      if (excludeId && att.playerId === excludeId) continue;
      if (roomId && att.roomId !== roomId) continue;
      try {
        ws.send(raw);
      } catch {
        // Ignore broken sockets; webSocketClose/alarm cleans them up
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      const activePlayers = this.getAttachments().filter((x) => Boolean(x.att.state)).length;
      return jsonWithCors(
        {
          ok: true,
          app: 'DLBS',
          platform: 'cloudflare-workers',
          onlinePlayers: activePlayers,
        },
        this.env,
      );
    }

    if (url.pathname === '/api/online-info') {
      const attachments = this.getAttachments();
      const liveIds = new Set<string>();
      let busPlayers = 0;
      let rickshawPlayers = 0;
      for (const { att } of attachments) {
        if (!att.state) continue;
        liveIds.add(att.playerId);
        if (att.state.mode === 'rickshaw') rickshawPlayers++;
        else busPlayers++;
      }
      const lb = await this.getLeaderboardMap();
      const leaderboard = Array.from(lb.values())
        .sort((a, b) => b.earnings - a.earnings || b.trips - a.trips)
        .slice(0, 10)
        .map((entry) => ({
          id: entry.id,
          driverName: entry.driverName,
          mode: entry.mode,
          earnings: Math.round(entry.earnings),
          trips: entry.trips,
          isLive: liveIds.has(entry.id),
        }));

      return jsonWithCors(
        {
          onlinePlayers: liveIds.size,
          busPlayers,
          rickshawPlayers,
          leaderboard,
        },
        this.env,
      );
    }

    if (url.pathname === '/ws/dlbs') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }

      const WebSocketPairCtor = (
        globalThis as unknown as {
          WebSocketPair: new () => { 0: CfWebSocket; 1: CfWebSocket };
        }
      ).WebSocketPair;
      const pair = new WebSocketPairCtor();
      const client = pair[0];
      const server = pair[1];

      const playerId = randomPlayerId();
      const roomId = this.pickRoom();
      const roomPlayers = this.getAttachments()
        .filter((x) => x.att.roomId === roomId && x.att.state !== null)
        .map((x) => x.att.state as PlayerNetState);

      this.ctx.acceptWebSocket(server);
      const initialAttachment: SocketAttachment = {
        playerId,
        roomId,
        state: null,
      };
      server.serializeAttachment(initialAttachment);

      server.send(
        JSON.stringify({
          type: 'init',
          playerId,
          selfId: playerId,
          roomId,
          players: roomPlayers,
        }),
      );

      await this.ctx.storage.setAlarm(Date.now() + 20_000);

      return new Response(null, {
        status: 101,
        webSocket: client,
      } as ResponseInit);
    }

    return new Response('Not Found', { status: 404 });
  }

  async webSocketMessage(ws: CfWebSocket, message: string | ArrayBuffer): Promise<void> {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att || !att.playerId) return;

    let msg: IncomingWsMessage;
    try {
      const text = typeof message === 'string' ? message : new TextDecoder().decode(message);
      msg = JSON.parse(text) as IncomingWsMessage;
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      try {
        ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
      } catch {
        // ignore
      }
      return;
    }

    if (msg.type === 'join' || msg.type === 'state') {
      const prev = att.state;
      const mode: 'bus' | 'rickshaw' = msg.mode === 'rickshaw' ? 'rickshaw' : prev?.mode || 'bus';
      const busName =
        sanitizeText(msg.busName, 24) || prev?.busName || (mode === 'rickshaw' ? 'ধামরাই রিক্সা' : 'D.LINK');
      const earnings = clampNum(msg.earnings, 0, 99_999_999, prev?.earnings ?? 0);
      const trips = Math.round(clampNum(msg.trips, 0, 99_999, prev?.trips ?? 0));
      const safeHex = (val: unknown, fb: string) =>
        typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fb;

      const state: PlayerNetState = {
        id: att.playerId,
        mode,
        busName,
        tier: Math.round(clampNum(msg.tier, 1, 4, prev?.tier ?? 1)),
        x: clampNum(msg.x, -25000, 25000, prev?.x ?? 0),
        y: clampNum(msg.y, -200, 500, prev?.y ?? 0),
        z: clampNum(msg.z, -25000, 25000, prev?.z ?? 0),
        heading: clampNum(msg.heading, -Math.PI * 4, Math.PI * 4, prev?.heading ?? 0),
        speed: clampNum(msg.speed, -60, 160, prev?.speed ?? 0),
        direction: msg.direction === 'return' ? 'return' : 'outbound',
        routeId:
          msg.routeId === 'bijoy_sarani' ||
          msg.routeId === 'farmgate_shahbagh' ||
          msg.routeId === 'minto_kakrail'
            ? msg.routeId
            : prev?.routeId || 'bijoy_sarani',
        indicator:
          msg.indicator === 'left' || msg.indicator === 'right' || msg.indicator === 'hazard'
            ? msg.indicator
            : 'none',
        headlights: Boolean(msg.headlights),
        mudLevel: clampNum(msg.mudLevel, 0, 1, prev?.mudLevel ?? 0),
        plateText: sanitizeText(msg.plateText, 24) || prev?.plateText || 'গুলিস্তান',
        frameColor: safeHex(msg.frameColor, prev?.frameColor || '#0ea5e9'),
        hoodColor: safeHex(msg.hoodColor, prev?.hoodColor || '#e11d48'),
        earnings,
        trips,
        updatedAt: Date.now(),
      };

      const isNew = prev === null;
      att.state = state;
      ws.serializeAttachment(att);

      if (earnings > 0 || trips > 0) {
        const lb = await this.getLeaderboardMap();
        lb.set(att.playerId, {
          id: att.playerId,
          driverName: busName,
          mode,
          earnings,
          trips,
          updatedAt: state.updatedAt,
        });
        if (lb.size > 40) {
          const oldestKey = lb.keys().next().value;
          if (oldestKey) lb.delete(oldestKey);
        }
        await this.persistLeaderboard(lb);
      }

      if (isNew) {
        this.broadcast({ type: 'player:joined', player: state }, att.playerId, att.roomId);
      } else {
        this.broadcast({ type: 'player:state', player: state }, att.playerId, att.roomId);
      }
      return;
    }

    if (msg.type === 'horn') {
      const rawStyle = msg.style || msg.hornKind || 'standard';
      const style =
        rawStyle === 'musical' ? 'musical' : rawStyle === 'hydraulic' || rawStyle === 'air' ? 'hydraulic' : 'standard';
      this.broadcast(
        {
          type: 'player:horn',
          playerId: att.playerId,
          id: att.playerId,
          style,
          hornKind: style === 'standard' ? 'normal' : 'air',
        },
        att.playerId,
        att.roomId,
      );
    } else if (msg.type === 'bell') {
      this.broadcast(
        { type: 'player:bell', playerId: att.playerId, id: att.playerId },
        att.playerId,
        att.roomId,
      );
    }
  }

  async webSocketClose(ws: CfWebSocket): Promise<void> {
    this.cleanupSocket(ws);
  }

  async webSocketError(ws: CfWebSocket): Promise<void> {
    this.cleanupSocket(ws);
  }

  private cleanupSocket(ws: CfWebSocket): void {
    const att = ws.deserializeAttachment() as SocketAttachment | null;
    if (!att) return;
    const hadState = att.state !== null;
    att.state = null;
    try {
      ws.serializeAttachment(att);
    } catch {
      // ignore if already closed
    }
    if (hadState) {
      this.broadcast({ type: 'player:left', playerId: att.playerId, id: att.playerId }, att.playerId, att.roomId);
    }
  }

  async alarm(): Promise<void> {
    const cutoff = Date.now() - 25_000;
    const attachments = this.getAttachments();
    for (const { ws, att } of attachments) {
      if (att.state && att.state.updatedAt < cutoff) {
        this.cleanupSocket(ws);
        try {
          ws.close(1000, 'Idle timeout');
        } catch {
          // ignore
        }
      }
    }
    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 15_000);
    }
  }
}

// ============================================================================
// Stateless Edge API & Asset Router
// ============================================================================
let liveTrafficCache: LiveTrafficPayload | null = null;
let liveTrafficHaltedUntil = 0;
let liveTrafficHaltedQuota = false;

const ttsCache = new Map<string, Uint8Array>();
let ttsRateLimitedUntil = 0;

function parseDurationSec(val: unknown): number {
  if (typeof val !== 'string') return 0;
  const m = /^(\d+(?:\.\d+)?)s$/.exec(val.trim());
  return m ? Number(m[1]) : 0;
}

function ratioToSeverity(ratio: number): TrafficSeverity {
  if (ratio >= 1.5) return 'heavy';
  if (ratio >= 1.18) return 'medium';
  return 'clear';
}

function parseRetryDelayMs(msg: string): number {
  let totalMs = 0;
  const h = /(\d+)\s*h/i.exec(msg);
  const m = /(\d+)\s*m/i.exec(msg);
  const s = /(\d+)\s*s/i.exec(msg);
  if (h) totalMs += Number(h[1]) * 3_600_000;
  if (m) totalMs += Number(m[1]) * 60_000;
  if (s) totalMs += Number(s[1]) * 1_000;
  return totalMs > 0 ? totalMs + 15_000 : 35 * 60_000;
}

async function fetchCorridorRoute(
  apiKey: string,
  coords: Array<{ lat: number; lng: number }>,
): Promise<{
  legs?: Array<{ duration?: string; staticDuration?: string; distanceMeters?: number }>;
  quota?: boolean;
  halted?: boolean;
  status?: number;
}> {
  const toWp = (pt: { lat: number; lng: number }) => ({
    location: { latLng: { latitude: pt.lat, longitude: pt.lng } },
  });
  const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'routes.legs.duration,routes.legs.staticDuration,routes.legs.distanceMeters',
    },
    body: JSON.stringify({
      origin: toWp(coords[0]),
      destination: toWp(coords[coords.length - 1]),
      intermediates: coords.slice(1, -1).map(toWp),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
    }),
  });
  if (resp.status === 429 || resp.status === 403 || resp.status === 400) {
    const text = await resp.text().catch(() => '');
    const isQuota = resp.status === 429 || text.includes('RESOURCE_EXHAUSTED');
    return { quota: isQuota, halted: true, status: resp.status };
  }
  if (!resp.ok) {
    return { status: resp.status };
  }
  const json = (await resp.json()) as {
    routes?: Array<{ legs?: Array<{ duration?: string; staticDuration?: string; distanceMeters?: number }> }>;
  };
  return { legs: json.routes?.[0]?.legs || [] };
}

async function handleLiveTraffic(env: Env): Promise<Response> {
  const now = Date.now();
  if (liveTrafficCache && now - liveTrafficCache.updatedAt < 10 * 60_000) {
    return jsonWithCors(liveTrafficCache, env);
  }

  if (now < liveTrafficHaltedUntil) {
    return jsonWithCors(
      {
        source: 'fallback',
        quotaExceeded: liveTrafficHaltedQuota,
        updatedAt: now,
        zones: {},
        error: liveTrafficHaltedQuota ? 'RESOURCE_EXHAUSTED' : 'LIVE_TRAFFIC_HALTED',
      } satisfies LiveTrafficPayload,
      env,
    );
  }

  const apiKey = env.GOOGLE_MAPS_API_KEY || env.VITE_GOOGLE_MAPS_API_KEY || '';
  if (!apiKey) {
    return jsonWithCors(
      {
        source: 'fallback',
        quotaExceeded: false,
        updatedAt: now,
        zones: {},
      } satisfies LiveTrafficPayload,
      env,
    );
  }

  try {
    const [mainRes, bijoyRes] = await Promise.all([
      fetchCorridorRoute(apiKey, [
        { lat: 23.9163, lng: 90.2141 },
        { lat: 23.9082, lng: 90.2647 },
        { lat: 23.8482, lng: 90.258 },
        { lat: 23.784, lng: 90.3444 },
        { lat: 23.7604, lng: 90.3712 },
        { lat: 23.7457, lng: 90.3941 },
        { lat: 23.7259, lng: 90.4119 },
      ]),
      fetchCorridorRoute(apiKey, [
        { lat: 23.7604, lng: 90.3712 },
        { lat: 23.7647, lng: 90.3881 },
        { lat: 23.746, lng: 90.4121 },
        { lat: 23.7259, lng: 90.4119 },
      ]),
    ]);

    if (mainRes.halted || bijoyRes.halted) {
      const quotaExceeded = Boolean(mainRes.quota || bijoyRes.quota);
      liveTrafficHaltedQuota = quotaExceeded;
      liveTrafficHaltedUntil = now + 30 * 60_000;
      return jsonWithCors(
        {
          source: 'fallback',
          quotaExceeded,
          updatedAt: now,
          zones: {},
          error: quotaExceeded ? 'RESOURCE_EXHAUSTED' : `HTTP_${mainRes.status || bijoyRes.status}`,
        } satisfies LiveTrafficPayload,
        env,
      );
    }

    const legSev = (
      legs: Array<{ duration?: string; staticDuration?: string }> | undefined,
      idx: number,
    ): TrafficSeverity | null => {
      const leg = legs?.[idx];
      if (!leg) return null;
      const dur = parseDurationSec(leg.duration);
      const stat = parseDurationSec(leg.staticDuration);
      if (dur <= 0 || stat <= 0) return null;
      return ratioToSeverity(dur / stat);
    };

    const zones: Record<string, TrafficSeverity> = {};
    const assign = (key: string, val: TrafficSeverity | null) => {
      if (val) zones[key] = val;
    };
    assign('j_nabinagar', legSev(mainRes.legs, 0));
    assign('j_hemayetpur', legSev(mainRes.legs, 1));
    assign('j_technical', legSev(mainRes.legs, 2));
    assign('j_asad', legSev(mainRes.legs, 3));
    assign('j_banglamotor', legSev(mainRes.legs, 4));
    assign('j_gulistan', legSev(mainRes.legs, 5));
    assign('j_bijoy', legSev(bijoyRes.legs, 0));
    assign('j_mouchak', legSev(bijoyRes.legs, 1));
    assign('j_kakrail', legSev(bijoyRes.legs, 2));

    const hasData = Object.keys(zones).length > 0;
    const payload: LiveTrafficPayload = {
      source: hasData ? 'live' : 'fallback',
      quotaExceeded: false,
      updatedAt: now,
      zones,
    };
    if (hasData) liveTrafficCache = payload;
    return jsonWithCors(payload, env);
  } catch {
    return jsonWithCors(
      {
        source: 'fallback',
        quotaExceeded: false,
        updatedAt: now,
        zones: {},
      } satisfies LiveTrafficPayload,
      env,
    );
  }
}

async function handleTts(request: Request, env: Env): Promise<Response> {
  let body: { text?: unknown } = {};
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return jsonWithCors({ error: 'Invalid JSON body' }, env, 400);
  }

  const rawText = sanitizeText(body.text, 180).replace(/\s+/g, ' ').trim();
  if (!rawText) {
    return jsonWithCors({ error: 'Text is required' }, env, 400);
  }

  const cached = ttsCache.get(rawText);
  if (cached) {
    const copy = new Uint8Array(cached.byteLength);
    copy.set(cached);
    return new Response(copy, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'public, max-age=86400',
        ...corsHeaders(env),
      },
    });
  }

  if (!env.GEMINI_API_KEY) {
    return new Response(null, {
      status: 204,
      headers: {
        'X-TTS-Fallback': 'unavailable',
        ...corsHeaders(env),
      },
    });
  }

  const now = Date.now();
  if (now < ttsRateLimitedUntil) {
    return new Response(null, {
      status: 204,
      headers: {
        'X-TTS-Fallback': 'rate_limited',
        'Retry-After': String(Math.ceil((ttsRateLimitedUntil - now) / 1000)),
        ...corsHeaders(env),
      },
    });
  }

  try {
    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: rawText,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  'Older experienced Bangladeshi male bus helper shouting stops fast and energetically in rapid natural Dhaka street Bengali rhythm, deep slightly raspy mature voice, no slow pauses',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: 'bn-BD', voice: 'Charon' }],
        },
        store: false,
      }),
    });

    if (resp.status === 429) {
      const textErr = await resp.text().catch(() => '');
      const waitMs = parseRetryDelayMs(textErr);
      ttsRateLimitedUntil = Date.now() + waitMs;
      return new Response(null, {
        status: 204,
        headers: {
          'X-TTS-Fallback': 'rate_limited',
          'Retry-After': String(Math.ceil(waitMs / 1000)),
          ...corsHeaders(env),
        },
      });
    }

    if (!resp.ok) {
      return new Response(null, {
        status: 204,
        headers: {
          'X-TTS-Fallback': 'error',
          ...corsHeaders(env),
        },
      });
    }

    const json = (await resp.json()) as {
      output_audio?: { data?: string };
      outputs?: Array<{ type?: string; data?: string }>;
      steps?: Array<{ type?: string; content?: Array<{ type?: string; data?: string }> }>;
    };

    const audioBase64 =
      json.output_audio?.data ||
      json.outputs?.find((item) => item.type === 'audio')?.data ||
      json.steps
        ?.flatMap((step) => (step.type === 'model_output' && step.content ? step.content : []))
        .find((item) => item.type === 'audio')?.data;

    if (!audioBase64) {
      return new Response(null, {
        status: 204,
        headers: {
          'X-TTS-Fallback': 'empty',
          ...corsHeaders(env),
        },
      });
    }

    const wavBytes = base64ToBytes(audioBase64);
    if (ttsCache.size > 120) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(rawText, wavBytes);

    const outCopy = new Uint8Array(wavBytes.byteLength);
    outCopy.set(wavBytes);
    return new Response(outCopy, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'public, max-age=86400',
        ...corsHeaders(env),
      },
    });
  } catch {
    return new Response(null, {
      status: 204,
      headers: {
        'X-TTS-Fallback': 'error',
        ...corsHeaders(env),
      },
    });
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && (url.pathname.startsWith('/api/') || url.pathname === '/ws/dlbs')) {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(env),
      });
    }

    if (url.pathname === '/ws/dlbs' || url.pathname === '/api/health' || url.pathname === '/api/online-info') {
      const stub = env.DLBS_HUB.get(env.DLBS_HUB.idFromName('global-dlbs-hub'));
      return stub.fetch(request);
    }

    if (url.pathname === '/api/live-traffic' && request.method === 'GET') {
      return handleLiveTraffic(env);
    }

    if (url.pathname === '/api/tts' && request.method === 'POST') {
      return handleTts(request, env);
    }

    if (url.pathname === '/.well-known/assetlinks.json') {
      return new Response(
        JSON.stringify(
          [
            {
              relation: ['delegate_permission/common.handle_all_urls'],
              target: {
                namespace: 'android_app',
                package_name: 'dev.workers.rhusama2004.dlbs_game.twa',
                sha256_cert_fingerprints: [
                  'B2:1E:CD:07:DD:0F:07:6C:A6:D0:EF:A0:78:E6:60:F3:5D:42:B5:E7:BD:7E:ED:6C:E9:3B:CD:DE:63:E4:9A:4D',
                ],
              },
            },
          ],
          null,
          2,
        ),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=3600',
            ...corsHeaders(env),
          },
        },
      );
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return jsonWithCors({ error: 'Not Found' }, env, 404);
  },
};
