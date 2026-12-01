import { PresenceService } from "./presenceService";
import { PhoneCardRecord } from "./types";

export type DiagnosticEventType =
  | "identify"
  | "disconnect"
  | "disconnect_superseded";

export interface DiagnosticEvent {
  timestamp: string;
  type: DiagnosticEventType;
  deviceId: string;
  cardId: string | null;
  socketId: string;
  reason?: string;
  wentOffline?: boolean;
  sessionDurationMs?: number | null;
}

export interface DisconnectBurst {
  startedAt: string;
  endedAt: string;
  windowMs: number;
  count: number;
  reasons: Record<string, number>;
  deviceIds: string[];
}

export interface DeviceConnectionStats {
  deviceId: string;
  cardId: string | null;
  identifyCount: number;
  disconnectCount: number;
  supersededDisconnectCount: number;
  lastConnectedAt: string | null;
  lastDisconnectedAt: string | null;
  lastDisconnectReason: string | null;
  lastSessionDurationMs: number | null;
}

export interface SocketHeartbeatConfig {
  pingIntervalMs: number;
  pingTimeoutMs: number;
}

export interface PhoneFinderDiagnosticsSnapshot {
  server: {
    startedAt: string;
    uptimeSeconds: number;
    nodeVersion: string;
    memoryMB: {
      rss: number;
      heapUsed: number;
      heapTotal: number;
    };
    socketConfig: SocketHeartbeatConfig;
  };
  summary: {
    totalCards: number;
    pairedCards: number;
    onlineDevices: number;
    offlinePairedCards: number;
    activeDeviceSockets: number;
    totalSocketConnections: number;
    totalIdentifications: number;
    totalDeviceDisconnects: number;
    totalUnregisteredDisconnects: number;
    supersededDisconnects: number;
  };
  disconnectReasons: Record<string, number>;
  recentBursts: DisconnectBurst[];
  flappingDevices: Array<
    DeviceConnectionStats & {
      cardName: string | null;
      status: "online" | "offline" | "unpaired";
    }
  >;
  recentEvents: DiagnosticEvent[];
}

export interface ConnectionDiagnosticsOptions {
  maxRecentEvents?: number;
  maxRecentBursts?: number;
  burstWindowMs?: number;
  burstThreshold?: number;
  now?: () => number;
}

interface RecentDisconnectSample {
  atMs: number;
  deviceId: string;
  reason: string;
}

const DEFAULT_MAX_RECENT_EVENTS = 100;
const DEFAULT_MAX_RECENT_BURSTS = 20;
const DEFAULT_BURST_WINDOW_MS = 10_000;
const DEFAULT_BURST_THRESHOLD = 3;

export class ConnectionDiagnosticsService {
  private readonly maxRecentEvents: number;
  private readonly maxRecentBursts: number;
  private readonly burstWindowMs: number;
  private readonly burstThreshold: number;
  private readonly now: () => number;

  private readonly startedAtMs: number;
  private readonly startedAtIso: string;
  private socketConfig: SocketHeartbeatConfig = {
    pingIntervalMs: 25_000,
    pingTimeoutMs: 45_000,
  };

  private totalSocketConnections = 0;
  private totalIdentifications = 0;
  private totalDeviceDisconnects = 0;
  private totalUnregisteredDisconnects = 0;
  private supersededDisconnects = 0;

  private readonly disconnectReasons = new Map<string, number>();
  private readonly socketConnectedAt = new Map<string, number>();
  private readonly deviceStats = new Map<string, DeviceConnectionStats>();
  private readonly recentEvents: DiagnosticEvent[] = [];
  private readonly recentDisconnectSamples: RecentDisconnectSample[] = [];
  private readonly recentBursts: DisconnectBurst[] = [];

  constructor(options?: ConnectionDiagnosticsOptions) {
    this.maxRecentEvents =
      options?.maxRecentEvents ?? DEFAULT_MAX_RECENT_EVENTS;
    this.maxRecentBursts =
      options?.maxRecentBursts ?? DEFAULT_MAX_RECENT_BURSTS;
    this.burstWindowMs = options?.burstWindowMs ?? DEFAULT_BURST_WINDOW_MS;
    this.burstThreshold = options?.burstThreshold ?? DEFAULT_BURST_THRESHOLD;
    this.now = options?.now ?? (() => Date.now());
    this.startedAtMs = this.now();
    this.startedAtIso = new Date(this.startedAtMs).toISOString();
  }

  setSocketConfig(config: SocketHeartbeatConfig): void {
    this.socketConfig = { ...config };
  }

  recordSocketConnect(socketId: string): void {
    this.totalSocketConnections += 1;
    this.socketConnectedAt.set(socketId, this.now());
  }

  recordDeviceIdentify(
    deviceId: string,
    cardId: string | null,
    socketId: string
  ): void {
    const nowMs = this.now();
    const timestamp = new Date(nowMs).toISOString();
    this.totalIdentifications += 1;

    if (!this.socketConnectedAt.has(socketId)) {
      this.socketConnectedAt.set(socketId, nowMs);
    }

    const stats = this.getOrCreateDeviceStats(deviceId);
    stats.cardId = cardId ?? stats.cardId;
    stats.identifyCount += 1;
    stats.lastConnectedAt = timestamp;

    this.pushEvent({
      timestamp,
      type: "identify",
      deviceId,
      cardId,
      socketId,
    });
  }

  recordSocketDisconnect(params: {
    socketId: string;
    reason: string;
    deviceId: string | null;
    cardId: string | null;
    wentOffline: boolean;
  }): { sessionDurationMs: number | null } {
    const nowMs = this.now();
    const timestamp = new Date(nowMs).toISOString();
    const connectedAt = this.socketConnectedAt.get(params.socketId);
    this.socketConnectedAt.delete(params.socketId);

    const sessionDurationMs =
      connectedAt !== undefined ? Math.max(0, nowMs - connectedAt) : null;
    const normalizedReason =
      typeof params.reason === "string" && params.reason.trim().length > 0
        ? params.reason.trim()
        : "unknown";

    if (!params.deviceId) {
      this.totalUnregisteredDisconnects += 1;
      return { sessionDurationMs };
    }

    this.totalDeviceDisconnects += 1;
    this.disconnectReasons.set(
      normalizedReason,
      (this.disconnectReasons.get(normalizedReason) ?? 0) + 1
    );

    const stats = this.getOrCreateDeviceStats(params.deviceId);
    stats.cardId = params.cardId ?? stats.cardId;
    stats.disconnectCount += 1;
    stats.lastDisconnectedAt = timestamp;
    stats.lastDisconnectReason = normalizedReason;
    stats.lastSessionDurationMs = sessionDurationMs;

    this.pushEvent({
      timestamp,
      type: "disconnect",
      deviceId: params.deviceId,
      cardId: params.cardId,
      socketId: params.socketId,
      reason: normalizedReason,
      wentOffline: params.wentOffline,
      sessionDurationMs,
    });

    if (params.wentOffline) {
      this.trackDisconnectBurst(nowMs, params.deviceId, normalizedReason);
    }

    return { sessionDurationMs };
  }

  recordDisconnectSuperseded(
    deviceId: string,
    cardId: string | null,
    socketId: string,
    reason: string
  ): void {
    const timestamp = new Date(this.now()).toISOString();
    this.supersededDisconnects += 1;

    const stats = this.getOrCreateDeviceStats(deviceId);
    stats.cardId = cardId ?? stats.cardId;
    stats.supersededDisconnectCount += 1;

    this.pushEvent({
      timestamp,
      type: "disconnect_superseded",
      deviceId,
      cardId,
      socketId,
      reason,
    });
  }

  clearDevice(deviceId: string): void {
    this.deviceStats.delete(deviceId);
  }

  getSnapshot(
    presenceService: PresenceService,
    cards: PhoneCardRecord[]
  ): PhoneFinderDiagnosticsSnapshot {
    const nowMs = this.now();
    const uptimeSeconds = Math.max(
      0,
      Math.floor((nowMs - this.startedAtMs) / 1000)
    );
    const mem = process.memoryUsage();
    const toMB = (bytes: number) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

    const cardByDeviceId = new Map<string, PhoneCardRecord>();
    let pairedCards = 0;
    let offlinePairedCards = 0;

    for (const card of cards) {
      if (card.pairedDeviceId) {
        pairedCards += 1;
        cardByDeviceId.set(card.pairedDeviceId, card);
        if (!presenceService.isOnline(card.pairedDeviceId)) {
          offlinePairedCards += 1;
        }
      }
    }

    const reasonsObj: Record<string, number> = {};
    for (const [reason, count] of this.disconnectReasons.entries()) {
      reasonsObj[reason] = count;
    }

    const flappingDevices = Array.from(this.deviceStats.values())
      .filter((s) => s.disconnectCount > 0)
      .sort((a, b) => {
        if (b.disconnectCount !== a.disconnectCount) {
          return b.disconnectCount - a.disconnectCount;
        }
        return (b.lastDisconnectedAt ?? "").localeCompare(
          a.lastDisconnectedAt ?? ""
        );
      })
      .slice(0, 15)
      .map((stats) => {
        const card = cardByDeviceId.get(stats.deviceId);
        const status: "online" | "offline" | "unpaired" = !card
          ? "unpaired"
          : presenceService.isOnline(stats.deviceId)
            ? "online"
            : "offline";

        return {
          ...stats,
          cardId: card?.id ?? stats.cardId,
          cardName: card?.name ?? null,
          status,
        };
      });

    return {
      server: {
        startedAt: this.startedAtIso,
        uptimeSeconds,
        nodeVersion: process.version,
        memoryMB: {
          rss: toMB(mem.rss),
          heapUsed: toMB(mem.heapUsed),
          heapTotal: toMB(mem.heapTotal),
        },
        socketConfig: { ...this.socketConfig },
      },
      summary: {
        totalCards: cards.length,
        pairedCards,
        onlineDevices: presenceService.getOnlineDeviceCount(),
        offlinePairedCards,
        activeDeviceSockets: presenceService.getActiveSocketCount(),
        totalSocketConnections: this.totalSocketConnections,
        totalIdentifications: this.totalIdentifications,
        totalDeviceDisconnects: this.totalDeviceDisconnects,
        totalUnregisteredDisconnects: this.totalUnregisteredDisconnects,
        supersededDisconnects: this.supersededDisconnects,
      },
      disconnectReasons: reasonsObj,
      recentBursts: [...this.recentBursts].reverse(),
      flappingDevices,
      recentEvents: [...this.recentEvents].reverse().slice(0, 50),
    };
  }

  private getOrCreateDeviceStats(deviceId: string): DeviceConnectionStats {
    let stats = this.deviceStats.get(deviceId);
    if (!stats) {
      stats = {
        deviceId,
        cardId: null,
        identifyCount: 0,
        disconnectCount: 0,
        supersededDisconnectCount: 0,
        lastConnectedAt: null,
        lastDisconnectedAt: null,
        lastDisconnectReason: null,
        lastSessionDurationMs: null,
      };
      this.deviceStats.set(deviceId, stats);
    }
    return stats;
  }

  private pushEvent(event: DiagnosticEvent): void {
    this.recentEvents.push(event);
    if (this.recentEvents.length > this.maxRecentEvents) {
      this.recentEvents.splice(0, this.recentEvents.length - this.maxRecentEvents);
    }
  }

  private trackDisconnectBurst(
    nowMs: number,
    deviceId: string,
    reason: string
  ): void {
    this.recentDisconnectSamples.push({ atMs: nowMs, deviceId, reason });
    const cutoff = nowMs - this.burstWindowMs;
    while (
      this.recentDisconnectSamples.length > 0 &&
      this.recentDisconnectSamples[0].atMs < cutoff
    ) {
      this.recentDisconnectSamples.shift();
    }

    const uniqueDevices = new Set(
      this.recentDisconnectSamples.map((sample) => sample.deviceId)
    );
    if (uniqueDevices.size < this.burstThreshold) {
      return;
    }

    const reasons: Record<string, number> = {};
    for (const sample of this.recentDisconnectSamples) {
      reasons[sample.reason] = (reasons[sample.reason] ?? 0) + 1;
    }

    const firstAtMs = this.recentDisconnectSamples[0].atMs;
    const burst: DisconnectBurst = {
      startedAt: new Date(firstAtMs).toISOString(),
      endedAt: new Date(nowMs).toISOString(),
      windowMs: this.burstWindowMs,
      count: uniqueDevices.size,
      reasons,
      deviceIds: Array.from(uniqueDevices),
    };

    const lastBurst = this.recentBursts[this.recentBursts.length - 1];
    if (
      lastBurst &&
      nowMs - new Date(lastBurst.endedAt).getTime() <= this.burstWindowMs
    ) {
      this.recentBursts[this.recentBursts.length - 1] = burst;
    } else {
      this.recentBursts.push(burst);
      if (this.recentBursts.length > this.maxRecentBursts) {
        this.recentBursts.shift();
      }
    }
  }
}
