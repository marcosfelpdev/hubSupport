import assert from "node:assert/strict";
import { ConnectionDiagnosticsService } from "../src/server/phoneFinder/diagnosticsService";
import { PresenceService } from "../src/server/phoneFinder/presenceService";
import { PhoneCardRecord } from "../src/server/phoneFinder/types";

function makeCard(id: string, name: string, deviceId: string | null): PhoneCardRecord {
  const now = new Date();
  return {
    id,
    name,
    description: null,
    pairedDeviceId: deviceId,
    pushToken: deviceId ? `token-${id}` : null,
    createdAt: now,
    updatedAt: now,
  };
}

function runDiagnosticsUnitTests(): void {
  let currentMs = 1_700_000_000_000;
  const diag = new ConnectionDiagnosticsService({
    maxRecentEvents: 10,
    maxRecentBursts: 5,
    burstWindowMs: 10_000,
    burstThreshold: 3,
    now: () => currentMs,
  });
  const presence = new PresenceService();

  diag.setSocketConfig({ pingIntervalMs: 25_000, pingTimeoutMs: 45_000 });

  const cards = [
    makeCard("card-1", "0101", "dev-1"),
    makeCard("card-2", "0202", "dev-2"),
    makeCard("card-3", "0303", "dev-3"),
    makeCard("card-4", "0404", null),
  ];

  // Conecta e identifica 3 dispositivos
  for (let i = 1; i <= 3; i++) {
    diag.recordSocketConnect(`sock-${i}`);
    presence.registerSocket(`dev-${i}`, `sock-${i}`, undefined, `card-${i}`, true);
    diag.recordDeviceIdentify(`dev-${i}`, `card-${i}`, `sock-${i}`);
  }

  // Avança 30 segundos e simula rajada de 3 quedas em 2 segundos (ping timeout)
  currentMs += 30_000;
  for (let i = 1; i <= 3; i++) {
    currentMs += 500;
    const unreg = presence.unregisterSocket(`sock-${i}`);
    assert.ok(unreg?.wentOffline);
    const { sessionDurationMs } = diag.recordSocketDisconnect({
      socketId: `sock-${i}`,
      reason: "ping timeout",
      deviceId: `dev-${i}`,
      cardId: `card-${i}`,
      wentOffline: true,
    });
    assert.equal(sessionDurationMs, 30_000 + i * 500);
  }

  // Simula 1 desconexão extra para dev-1 com motivo diferente + 1 socket não registrado (ex: ACK efêmero)
  currentMs += 15_000;
  diag.recordSocketConnect("sock-ephemeral");
  diag.recordSocketDisconnect({
    socketId: "sock-ephemeral",
    reason: "client namespace disconnect",
    deviceId: null,
    cardId: null,
    wentOffline: false,
  });

  diag.recordSocketConnect("sock-1b");
  presence.registerSocket("dev-1", "sock-1b", undefined, "card-1", true);
  diag.recordDeviceIdentify("dev-1", "card-1", "sock-1b");
  currentMs += 5_000;
  presence.unregisterSocket("sock-1b");
  diag.recordSocketDisconnect({
    socketId: "sock-1b",
    reason: "transport close",
    deviceId: "dev-1",
    cardId: "card-1",
    wentOffline: true,
  });

  // dev-2 reconecta e permanece online
  diag.recordSocketConnect("sock-2b");
  presence.registerSocket("dev-2", "sock-2b", undefined, "card-2", true);
  diag.recordDeviceIdentify("dev-2", "card-2", "sock-2b");

  const snap = diag.getSnapshot(presence, cards);

  assert.equal(snap.server.socketConfig.pingIntervalMs, 25_000);
  assert.equal(snap.server.socketConfig.pingTimeoutMs, 45_000);
  assert.equal(snap.server.uptimeSeconds, 51);
  assert.equal(snap.summary.totalCards, 4);
  assert.equal(snap.summary.pairedCards, 3);
  assert.equal(snap.summary.onlineDevices, 1);
  assert.equal(snap.summary.offlinePairedCards, 2);
  assert.equal(snap.summary.activeDeviceSockets, 1);
  assert.equal(snap.summary.totalDeviceDisconnects, 4);
  assert.equal(snap.summary.totalUnregisteredDisconnects, 1);
  assert.equal(snap.disconnectReasons["ping timeout"], 3);
  assert.equal(snap.disconnectReasons["transport close"], 1);

  // Verifica detecção da rajada (burst) de 3 dispositivos dentro de 10s
  assert.equal(snap.recentBursts.length, 1);
  assert.equal(snap.recentBursts[0].count, 3);
  assert.equal(snap.recentBursts[0].reasons["ping timeout"], 3);

  // Verifica ranking de flapping (dev-1 tem 2 quedas, vem primeiro)
  assert.equal(snap.flappingDevices[0].deviceId, "dev-1");
  assert.equal(snap.flappingDevices[0].cardName, "0101");
  assert.equal(snap.flappingDevices[0].disconnectCount, 2);
  assert.equal(snap.flappingDevices[0].status, "offline");
  assert.equal(snap.flappingDevices[0].lastDisconnectReason, "transport close");

  // Verifica status online para dev-2
  const dev2Stats = snap.flappingDevices.find((d) => d.deviceId === "dev-2");
  assert.equal(dev2Stats?.status, "online");

  // Verifica limite do ring buffer (maxRecentEvents = 10)
  assert.ok(snap.recentEvents.length <= 10);

  console.log("✅ Todos os testes unitários do ConnectionDiagnosticsService passaram!");
}

runDiagnosticsUnitTests();
