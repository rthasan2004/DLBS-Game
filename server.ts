import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

// Dedicated v1beta client for Gemini TTS helper voice
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsCache = new Map<string, Buffer>();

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
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  const MAX_PLAYERS_PER_ROOM = 8;
  const players = new Map<string, PlayerNetState>();
  const sockets = new Map<string, WebSocket>();
  const playerRooms = new Map<string, string>();
  const pickRoom = (): string => {
    const counts = new Map<string, number>();
    for (const room of playerRooms.values()) {
      counts.set(room, (counts.get(room) || 0) + 1);
    }
    let idx = 1;
    while ((counts.get(`room-${idx}`) || 0) >= MAX_PLAYERS_PER_ROOM) idx++;
    return `room-${idx}`;
  };

  const leaderboardRecords = new Map<
    string,
    { id: string; driverName: string; mode: 'bus' | 'rickshaw'; earnings: number; trips: number; updatedAt: number }
  >();

  const getLeaderboardSnapshot = () => {
    const entries = Array.from(leaderboardRecords.values())
      .sort((a, b) => b.earnings - a.earnings || b.trips - a.trips)
      .slice(0, 10)
      .map((entry) => ({
        id: entry.id,
        driverName: entry.driverName,
        mode: entry.mode,
        earnings: Math.round(entry.earnings),
        trips: entry.trips,
        isLive: players.has(entry.id),
      }));
    return entries;
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'DLBS',
      onlinePlayers: players.size,
    });
  });

  app.get('/api/online-info', (_req, res) => {
    let busPlayers = 0;
    let rickshawPlayers = 0;
    for (const p of players.values()) {
      if (p.mode === 'rickshaw') rickshawPlayers++;
      else busPlayers++;
    }
    res.json({
      onlinePlayers: players.size,
      busPlayers,
      rickshawPlayers,
      leaderboard: getLeaderboardSnapshot(),
    });
  });

  // Google Routes API live traffic proxy (server-side key, cached 10 min, halt on 429/403/400)
  type TrafficSeverity = 'clear' | 'medium' | 'heavy';
  interface LiveTrafficPayload {
    source: 'live' | 'fallback';
    quotaExceeded: boolean;
    updatedAt: number;
    zones: Record<string, TrafficSeverity>;
    error?: string;
  }

  let liveTrafficCache: LiveTrafficPayload | null = null;
  let liveTrafficHaltedUntil = 0;
  let liveTrafficHaltedQuota = false;

  const parseDurationSec = (val: unknown): number => {
    if (typeof val !== 'string') return 0;
    const m = /^(\d+(?:\.\d+)?)s$/.exec(val.trim());
    return m ? Number(m[1]) : 0;
  };

  const ratioToSeverity = (ratio: number): TrafficSeverity => {
    if (ratio >= 1.5) return 'heavy';
    if (ratio >= 1.18) return 'medium';
    return 'clear';
  };

  async function fetchCorridorRoute(
    apiKey: string,
    coords: Array<{ lat: number; lng: number }>,
  ): Promise<{ legs?: Array<{ duration?: string; staticDuration?: string; distanceMeters?: number }>; quota?: boolean; halted?: boolean; status?: number }> {
    const toWp = (pt: { lat: number; lng: number }) => ({
      location: { latLng: { latitude: pt.lat, longitude: pt.lng } },
    });
    const body = {
      origin: toWp(coords[0]),
      destination: toWp(coords[coords.length - 1]),
      intermediates: coords.slice(1, -1).map(toWp),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_AWARE',
    };
    const resp = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.legs.duration,routes.legs.staticDuration,routes.legs.distanceMeters',
      },
      body: JSON.stringify(body),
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

  app.get('/api/live-traffic', async (_req, res) => {
    const now = Date.now();
    // Return fresh cached response (10 minutes TTL)
    if (liveTrafficCache && now - liveTrafficCache.updatedAt < 10 * 60_000) {
      res.json(liveTrafficCache);
      return;
    }

    // Never auto-retry after 429/403/400 until cooldown window expires
    if (now < liveTrafficHaltedUntil) {
      res.json({
        source: 'fallback',
        quotaExceeded: liveTrafficHaltedQuota,
        updatedAt: now,
        zones: {},
        error: liveTrafficHaltedQuota ? 'RESOURCE_EXHAUSTED' : 'LIVE_TRAFFIC_HALTED',
      } satisfies LiveTrafficPayload);
      return;
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
    if (!apiKey) {
      res.json({
        source: 'fallback',
        quotaExceeded: false,
        updatedAt: now,
        zones: {},
      } satisfies LiveTrafficPayload);
      return;
    }

    try {
      // Only 2 deduplicated calls cover all N5 & Dhaka branch jam zones
      const [mainRes, bijoyRes] = await Promise.all([
        fetchCorridorRoute(apiKey, [
          { lat: 23.9163, lng: 90.2141 }, // Dhulivita
          { lat: 23.9082, lng: 90.2647 }, // Nabinagar
          { lat: 23.8482, lng: 90.2580 }, // Savar / Hemayetpur corridor
          { lat: 23.7840, lng: 90.3444 }, // Gabtoli / Technical
          { lat: 23.7604, lng: 90.3712 }, // Asad Gate
          { lat: 23.7457, lng: 90.3941 }, // Banglamotor
          { lat: 23.7259, lng: 90.4119 }, // Gulistan
        ]),
        fetchCorridorRoute(apiKey, [
          { lat: 23.7604, lng: 90.3712 }, // Asad Gate
          { lat: 23.7647, lng: 90.3881 }, // Bijoy Sarani
          { lat: 23.7460, lng: 90.4121 }, // Mouchak / Moghbazar
          { lat: 23.7259, lng: 90.4119 }, // Gulistan
        ]),
      ]);

      if (mainRes.halted || bijoyRes.halted) {
        const quotaExceeded = Boolean(mainRes.quota || bijoyRes.quota);
        liveTrafficHaltedQuota = quotaExceeded;
        liveTrafficHaltedUntil = now + 30 * 60_000;
        res.json({
          source: 'fallback',
          quotaExceeded,
          updatedAt: now,
          zones: {},
          error: quotaExceeded ? 'RESOURCE_EXHAUSTED' : `HTTP_${mainRes.status || bijoyRes.status}`,
        } satisfies LiveTrafficPayload);
        return;
      }

      const zones: Record<string, TrafficSeverity> = {};
      const legSev = (legs: Array<{ duration?: string; staticDuration?: string }> | undefined, idx: number): TrafficSeverity | null => {
        const leg = legs?.[idx];
        if (!leg) return null;
        const dur = parseDurationSec(leg.duration);
        const stat = parseDurationSec(leg.staticDuration);
        if (dur <= 0 || stat <= 0) return null;
        return ratioToSeverity(dur / stat);
      };

      const sNabinagar = legSev(mainRes.legs, 0);
      const sHemayetpur = legSev(mainRes.legs, 1);
      const sTechnical = legSev(mainRes.legs, 2);
      const sAsad = legSev(mainRes.legs, 3);
      const sBanglamotor = legSev(mainRes.legs, 4);
      const sGulistan = legSev(mainRes.legs, 5);
      const sBijoy = legSev(bijoyRes.legs, 0);
      const sMouchak = legSev(bijoyRes.legs, 1);
      const sKakrail = legSev(bijoyRes.legs, 2);

      if (sNabinagar) zones.j_nabinagar = sNabinagar;
      if (sHemayetpur) zones.j_hemayetpur = sHemayetpur;
      if (sTechnical) zones.j_technical = sTechnical;
      if (sAsad) zones.j_asad = sAsad;
      if (sBanglamotor) zones.j_banglamotor = sBanglamotor;
      if (sGulistan) zones.j_gulistan = sGulistan;
      if (sBijoy) zones.j_bijoy = sBijoy;
      if (sMouchak) zones.j_mouchak = sMouchak;
      if (sKakrail) zones.j_kakrail = sKakrail;

      const hasData = Object.keys(zones).length > 0;
      const payload: LiveTrafficPayload = {
        source: hasData ? 'live' : 'fallback',
        quotaExceeded: false,
        updatedAt: now,
        zones,
      };
      if (hasData) liveTrafficCache = payload;
      res.json(payload);
    } catch (err) {
      console.error('Live traffic error:', err instanceof Error ? err.message : err);
      res.json({
        source: 'fallback',
        quotaExceeded: false,
        updatedAt: now,
        zones: {},
      } satisfies LiveTrafficPayload);
    }
  });

  // Server-side mature Bangladeshi male bus helper voice (cached WAV with 429 rate-limit latch)
  let ttsRateLimitedUntil = 0;
  let ttsRateLimitLogged = false;

  const parseRetryDelayMs = (msg: string): number => {
    let totalMs = 0;
    const h = /(\d+)\s*h/i.exec(msg);
    const m = /(\d+)\s*m/i.exec(msg);
    const s = /(\d+)\s*s/i.exec(msg);
    if (h) totalMs += Number(h[1]) * 3_600_000;
    if (m) totalMs += Number(m[1]) * 60_000;
    if (s) totalMs += Number(s[1]) * 1_000;
    return totalMs > 0 ? totalMs + 15_000 : 35 * 60_000;
  };

  app.post('/api/tts', async (req, res) => {
    const rawText = sanitizeText(req.body?.text, 180).replace(/\s+/g, ' ').trim();
    if (!rawText) {
      res.status(400).json({ error: 'Text is required' });
      return;
    }

    const cached = ttsCache.get(rawText);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached);
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.setHeader('X-TTS-Fallback', 'unavailable');
      res.status(204).end();
      return;
    }

    const now = Date.now();
    if (now < ttsRateLimitedUntil) {
      res.setHeader('X-TTS-Fallback', 'rate_limited');
      res.setHeader('Retry-After', String(Math.ceil((ttsRateLimitedUntil - now) / 1000)));
      res.status(204).end();
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: rawText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Older experienced Bangladeshi male bus helper shouting stops fast and energetically in rapid natural Dhaka street Bengali rhythm, deep slightly raspy mature voice, no slow pauses',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'bn-BD',
              voice: 'Charon',
            },
          ],
        },
        store: false,
      });

      const audioData = interaction.output_audio?.data;
      if (!audioData) {
        res.setHeader('X-TTS-Fallback', 'empty');
        res.status(204).end();
        return;
      }

      const wavBuffer = Buffer.from(audioData, 'base64');
      if (ttsCache.size > 200) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(rawText, wavBuffer);
      ttsRateLimitLogged = false;

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isRateLimit =
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.toLowerCase().includes('rate limit') ||
        msg.toLowerCase().includes('quota');
      if (isRateLimit) {
        const waitMs = parseRetryDelayMs(msg);
        ttsRateLimitedUntil = Date.now() + waitMs;
        if (!ttsRateLimitLogged) {
          ttsRateLimitLogged = true;
          console.warn(`TTS daily limit reached; switching to browser Bengali voice fallback for ~${Math.ceil(waitMs / 60_000)}m.`);
        }
        res.setHeader('X-TTS-Fallback', 'rate_limited');
        res.setHeader('Retry-After', String(Math.ceil(waitMs / 1000)));
        res.status(204).end();
        return;
      }
      console.warn('TTS fallback triggered:', msg);
      res.setHeader('X-TTS-Fallback', 'error');
      res.status(204).end();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite-plugin-pwa/pwa-entry-point-loaded', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send('export default function registerDevSW() {}\n');
    });
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send(
        "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',(e)=>e.waitUntil(caches.keys().then((ks)=>Promise.all(ks.map((k)=>caches.delete(k)))).then(()=>self.registration.unregister())));\n",
      );
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in middlewareMode */',
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;',
          );
        res.setHeader('Content-Type', 'application/javascript');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws/dlbs' });

  function broadcast(payload: unknown, excludeId?: string, roomId?: string): void {
    const raw = JSON.stringify(payload);
    for (const [id, ws] of sockets.entries()) {
      if (excludeId && id === excludeId) continue;
      if (roomId && playerRooms.get(id) !== roomId) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  }

  wss.on('connection', (ws: WebSocket) => {
    const playerId = crypto.randomBytes(6).toString('hex');
    const roomId = pickRoom();
    sockets.set(playerId, ws);
    playerRooms.set(playerId, roomId);

    const roomPlayers = Array.from(players.values()).filter((p) => playerRooms.get(p.id) === roomId);
    // Send initial authoritative snapshot scoped to assigned room
    ws.send(
      JSON.stringify({
        type: 'init',
        playerId,
        selfId: playerId,
        roomId,
        players: roomPlayers,
      }),
    );

    ws.on('message', (data) => {
      let msg: IncomingWsMessage;
      try {
        msg = JSON.parse(String(data)) as IncomingWsMessage;
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
        return;
      }

      if (msg.type === 'join' || msg.type === 'state') {
        const prev = players.get(playerId);
        const mode: 'bus' | 'rickshaw' = msg.mode === 'rickshaw' ? 'rickshaw' : prev?.mode || 'bus';
        const busName = sanitizeText(msg.busName, 24) || prev?.busName || (mode === 'rickshaw' ? 'ধামরাই রিক্সা' : 'D.LINK');
        const earnings = clampNum(msg.earnings, 0, 99_999_999, prev?.earnings ?? 0);
        const trips = Math.round(clampNum(msg.trips, 0, 99_999, prev?.trips ?? 0));
        const safeHex = (val: unknown, fb: string) =>
          typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fb;

        const state: PlayerNetState = {
          id: playerId,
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

        const isNew = !prev;
        players.set(playerId, state);
        if (earnings > 0 || trips > 0) {
          leaderboardRecords.set(playerId, {
            id: playerId,
            driverName: busName,
            mode,
            earnings,
            trips,
            updatedAt: state.updatedAt,
          });
          if (leaderboardRecords.size > 40) {
            const oldestKey = leaderboardRecords.keys().next().value;
            if (oldestKey && !players.has(oldestKey)) leaderboardRecords.delete(oldestKey);
          }
        }

        if (isNew) {
          broadcast({ type: 'player:joined', player: state }, playerId, roomId);
        } else {
          broadcast({ type: 'player:state', player: state }, playerId, roomId);
        }
        return;
      }

      if (msg.type === 'horn') {
        const rawStyle = (msg as IncomingWsMessage & { style?: string }).style || msg.hornKind || 'standard';
        const style = rawStyle === 'musical' ? 'musical' : rawStyle === 'hydraulic' ? 'hydraulic' : rawStyle === 'air' ? 'hydraulic' : 'standard';
        broadcast({ type: 'player:horn', playerId, id: playerId, style, hornKind: style === 'standard' ? 'normal' : 'air' }, playerId, roomId);
      } else if (msg.type === 'bell') {
        broadcast({ type: 'player:bell', playerId, id: playerId }, playerId, roomId);
      }
    });

    ws.on('close', () => {
      const rId = playerRooms.get(playerId);
      sockets.delete(playerId);
      playerRooms.delete(playerId);
      if (players.delete(playerId)) {
        broadcast({ type: 'player:left', playerId, id: playerId }, undefined, rId);
      }
    });

    ws.on('error', () => {
      const rId = playerRooms.get(playerId);
      sockets.delete(playerId);
      playerRooms.delete(playerId);
      if (players.delete(playerId)) {
        broadcast({ type: 'player:left', playerId, id: playerId }, undefined, rId);
      }
    });
  });

  // Drop stale ghosts periodically
  setInterval(() => {
    const cutoff = Date.now() - 20_000;
    for (const [id, st] of players.entries()) {
      if (st.updatedAt < cutoff) {
        const rId = playerRooms.get(id);
        players.delete(id);
        playerRooms.delete(id);
        const s = sockets.get(id);
        if (s) {
          s.terminate();
          sockets.delete(id);
        }
        broadcast({ type: 'player:left', playerId: id, id }, undefined, rId);
      }
    }
  }, 10_000);

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`DLBS server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DLBS server:', err);
  process.exit(1);
});
