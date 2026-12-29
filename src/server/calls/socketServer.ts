import crypto from "node:crypto";
import type { Namespace, Server as SocketIOServer, Socket } from "socket.io";
import { prisma } from "../../lib/prisma";
import { AuthenticatedUser, verifySessionToken } from "../auth";
import {
  isMissingAvatarColumnError,
  parseAvatarConfig,
} from "./avatarValidation";
import type {
  ActiveRoomPeerSummary,
  ActiveRoomSummary,
  AvatarConfig,
  CallAcceptPayload,
  CallCancelPayload,
  CallDeclinePayload,
  CallInvitePayload,
  CallMode,
  CallsClientToServerEvents,
  CallsServerToClientEvents,
  PresenceUser,
  RoomChatPayload,
  RoomJoinPayload,
  RoomLeavePayload,
  RoomMediaStatePayload,
  RoomPeerInfo,
  RoomReactionPayload,
  WebRTCAnswerPayload,
  WebRTCIceCandidatePayload,
  WebRTCOfferPayload,
} from "./types";

interface CallsSocketData {
  user?: AuthenticatedUser;
}

type CallsNamespace = Namespace<
  CallsClientToServerEvents,
  CallsServerToClientEvents,
  Record<string, never>,
  CallsSocketData
>;

type CallsSocket = Socket<
  CallsClientToServerEvents,
  CallsServerToClientEvents,
  Record<string, never>,
  CallsSocketData
>;

interface SocketPeerMeta {
  socketId: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  avatarConfig: AvatarConfig | null;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  avatarMode: boolean;
  roomId: string | null;
}

const VALID_CALL_MODES = new Set<CallMode>(["video", "avatar", "audio"]);

let callsNsRef: CallsNamespace | null = null;
const onlineUsers = new Map<string, Set<string>>();
const activeRooms = new Map<string, Set<string>>();
const socketMeta = new Map<string, SocketPeerMeta>();

let missingColumnWarned = false;

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) {
    return cookies;
  }

  for (const segment of cookieHeader.split(";")) {
    const eqIndex = segment.indexOf("=");
    if (eqIndex === -1) {
      continue;
    }
    const key = segment.slice(0, eqIndex).trim();
    const rawValue = segment.slice(eqIndex + 1).trim();
    if (!key) {
      continue;
    }
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

function extractHandshakeToken(socket: Socket): string | null {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === "string" && authToken.trim().length > 0) {
    return authToken.trim();
  }

  const authHeader = socket.handshake.headers.authorization;
  if (typeof authHeader === "string" && authHeader.trim().length > 0) {
    const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }

  const cookies = parseCookieHeader(socket.handshake.headers.cookie);
  if (cookies.token && cookies.token.trim().length > 0) {
    return cookies.token.trim();
  }

  return null;
}

async function loadUserAvatarConfig(
  userId: string
): Promise<AvatarConfig | null> {
  try {
    const row = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarConfig: true },
    });
    return parseAvatarConfig(row?.avatarConfig);
  } catch (err) {
    if (isMissingAvatarColumnError(err)) {
      if (!missingColumnWarned) {
        missingColumnWarned = true;
        console.warn(
          "[Calls] Coluna User.avatarConfig ainda não existe no banco (execute prisma db push). Retornando null."
        );
      }
      return null;
    }
    console.error("[Calls] Erro ao carregar avatarConfig do usuário:", err);
    return null;
  }
}

function buildPresenceList(): PresenceUser[] {
  const list: PresenceUser[] = [];
  for (const [userId, sockets] of onlineUsers.entries()) {
    if (sockets.size === 0) {
      continue;
    }
    let meta: SocketPeerMeta | undefined;
    for (const sid of sockets) {
      const candidate = socketMeta.get(sid);
      if (candidate) {
        meta = candidate;
        break;
      }
    }
    if (!meta) {
      continue;
    }
    list.push({
      userId,
      name: meta.name,
      avatarUrl: meta.avatarUrl,
      avatarConfig: meta.avatarConfig,
      online: true,
      socketCount: sockets.size,
    });
  }
  return list;
}

function buildActiveRoomsList(): ActiveRoomSummary[] {
  const list: ActiveRoomSummary[] = [];
  for (const [roomId, sockets] of activeRooms.entries()) {
    if (sockets.size === 0) {
      continue;
    }
    const seenUsers = new Set<string>();
    const peers: ActiveRoomPeerSummary[] = [];
    for (const sid of sockets) {
      const candidate = socketMeta.get(sid);
      if (!candidate || seenUsers.has(candidate.userId)) {
        continue;
      }
      seenUsers.add(candidate.userId);
      peers.push({
        userId: candidate.userId,
        name: candidate.name,
        avatarUrl: candidate.avatarUrl,
        avatarConfig: candidate.avatarConfig,
      });
    }
    if (peers.length === 0) {
      continue;
    }
    list.push({
      roomId,
      participantCount: peers.length,
      peers,
      ownerUserId: roomId.startsWith("sala-") ? roomId.slice(5) || null : null,
    });
  }
  return list;
}

function broadcastActiveRooms(callsNs: CallsNamespace): void {
  callsNs.emit("rooms:updated", buildActiveRoomsList());
}

function toRoomPeerInfo(meta: SocketPeerMeta, roomId: string): RoomPeerInfo {
  return {
    socketId: meta.socketId,
    userId: meta.userId,
    name: meta.name,
    avatarUrl: meta.avatarUrl,
    avatarConfig: meta.avatarConfig,
    micMuted: meta.micMuted,
    camOff: meta.camOff,
    screenSharing: meta.screenSharing,
    handRaised: meta.handRaised,
    avatarMode: meta.avatarMode,
    roomId,
  };
}

function normalizeId(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function emitToUser(
  callsNs: CallsNamespace,
  targetUserId: string,
  emitFn: (socketId: string) => void
): void {
  const targetSockets = onlineUsers.get(targetUserId);
  if (!targetSockets || targetSockets.size === 0) {
    return;
  }
  for (const targetSocketId of targetSockets) {
    emitFn(targetSocketId);
  }
  void callsNs;
}

function leaveRoomInternal(
  callsNs: CallsNamespace,
  socket: CallsSocket,
  meta: SocketPeerMeta,
  roomId: string
): void {
  const roomSet = activeRooms.get(roomId);
  if (roomSet) {
    roomSet.delete(socket.id);
    if (roomSet.size === 0) {
      activeRooms.delete(roomId);
    }
  }

  void socket.leave(roomId);

  if (meta.roomId === roomId) {
    meta.roomId = null;
  }

  callsNs.to(roomId).emit("room:peer-left", {
    roomId,
    socketId: socket.id,
    userId: meta.userId,
  });

  broadcastActiveRooms(callsNs);
}

export function broadcastUserAvatarUpdated(
  userId: string,
  avatarConfig: AvatarConfig | null
): void {
  for (const meta of socketMeta.values()) {
    if (meta.userId === userId) {
      meta.avatarConfig = avatarConfig;
    }
  }

  if (callsNsRef) {
    callsNsRef.emit("user:avatar-updated", { userId, avatarConfig });
  }
}

export function getCallsNamespace(): CallsNamespace | null {
  return callsNsRef;
}

export function attachCallsSocketServer(io: SocketIOServer): CallsNamespace {
  const callsNs = io.of("/calls") as unknown as CallsNamespace;
  callsNsRef = callsNs;

  callsNs.use(async (socket, next) => {
    try {
      const token = extractHandshakeToken(socket);
      if (!token) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      const user = await verifySessionToken(token);
      if (!user) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      socket.data.user = user;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  callsNs.on("connection", async (socket) => {
    const user = socket.data.user;
    if (!user) {
      socket.disconnect(true);
      return;
    }

    const avatarConfig = await loadUserAvatarConfig(user.id);

    // Previne leak de presença caso o socket desconecte durante o await
    if (!socket.connected) {
      return;
    }

    const meta: SocketPeerMeta = {
      socketId: socket.id,
      userId: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl ?? null,
      avatarConfig,
      micMuted: false,
      camOff: false,
      screenSharing: false,
      handRaised: false,
      avatarMode: false,
      roomId: null,
    };

    socketMeta.set(socket.id, meta);

    let userSockets = onlineUsers.get(user.id);
    if (!userSockets) {
      userSockets = new Set<string>();
      onlineUsers.set(user.id, userSockets);
    }
    userSockets.add(socket.id);

    const presence = buildPresenceList();
    socket.emit("presence:list", presence);
    socket.emit("rooms:list", buildActiveRoomsList());
    callsNs.emit("presence:updated", presence);

    socket.on("call:invite", (payload: CallInvitePayload) => {
      const toUserId = normalizeId(payload?.toUserId);
      const roomId = normalizeId(payload?.roomId);
      const mode: CallMode = VALID_CALL_MODES.has(payload?.mode)
        ? payload.mode
        : "video";

      if (!toUserId || !roomId || toUserId === user.id) {
        return;
      }

      const currentMeta = socketMeta.get(socket.id) ?? meta;
      const timestamp = new Date().toISOString();

      emitToUser(callsNs, toUserId, (targetSocketId) => {
        callsNs.to(targetSocketId).emit("call:incoming", {
          roomId,
          mode,
          fromSocketId: socket.id,
          fromUser: {
            id: currentMeta.userId,
            name: currentMeta.name,
            avatarUrl: currentMeta.avatarUrl,
            avatarConfig: currentMeta.avatarConfig,
          },
          timestamp,
        });
      });
    });

    socket.on("call:accept", (payload: CallAcceptPayload) => {
      const toUserId = normalizeId(payload?.toUserId);
      const roomId = normalizeId(payload?.roomId);
      if (!toUserId || !roomId) {
        return;
      }

      const currentMeta = socketMeta.get(socket.id) ?? meta;
      const timestamp = new Date().toISOString();

      emitToUser(callsNs, toUserId, (targetSocketId) => {
        callsNs.to(targetSocketId).emit("call:accepted", {
          roomId,
          byUserId: currentMeta.userId,
          byUser: {
            id: currentMeta.userId,
            name: currentMeta.name,
            avatarUrl: currentMeta.avatarUrl,
            avatarConfig: currentMeta.avatarConfig,
          },
          timestamp,
        });
      });
    });

    socket.on("call:decline", (payload: CallDeclinePayload) => {
      const toUserId = normalizeId(payload?.toUserId);
      const roomId = normalizeId(payload?.roomId);
      if (!toUserId || !roomId) {
        return;
      }

      const reason =
        typeof payload?.reason === "string"
          ? payload.reason.trim().slice(0, 200)
          : undefined;
      const currentMeta = socketMeta.get(socket.id) ?? meta;
      const timestamp = new Date().toISOString();

      emitToUser(callsNs, toUserId, (targetSocketId) => {
        callsNs.to(targetSocketId).emit("call:declined", {
          roomId,
          byUserId: currentMeta.userId,
          byUser: {
            id: currentMeta.userId,
            name: currentMeta.name,
            avatarUrl: currentMeta.avatarUrl,
            avatarConfig: currentMeta.avatarConfig,
          },
          ...(reason ? { reason } : {}),
          timestamp,
        });
      });
    });

    socket.on("call:cancel", (payload: CallCancelPayload) => {
      const toUserId = normalizeId(payload?.toUserId);
      const roomId = normalizeId(payload?.roomId);
      if (!toUserId || !roomId) {
        return;
      }

      const timestamp = new Date().toISOString();

      emitToUser(callsNs, toUserId, (targetSocketId) => {
        callsNs.to(targetSocketId).emit("call:cancelled", {
          roomId,
          byUserId: meta.userId,
          timestamp,
        });
      });
    });

    socket.on("room:join", (payload: RoomJoinPayload) => {
      const roomId = normalizeId(payload?.roomId);
      if (!roomId) {
        return;
      }

      const currentMeta = socketMeta.get(socket.id);
      if (!currentMeta) {
        return;
      }

      if (currentMeta.roomId && currentMeta.roomId !== roomId) {
        leaveRoomInternal(callsNs, socket, currentMeta, currentMeta.roomId);
      }

      if (payload?.mediaState && typeof payload.mediaState === "object") {
        if (typeof payload.mediaState.micMuted === "boolean") {
          currentMeta.micMuted = payload.mediaState.micMuted;
        }
        if (typeof payload.mediaState.camOff === "boolean") {
          currentMeta.camOff = payload.mediaState.camOff;
        }
        if (typeof payload.mediaState.screenSharing === "boolean") {
          currentMeta.screenSharing = payload.mediaState.screenSharing;
        }
        if (typeof payload.mediaState.handRaised === "boolean") {
          currentMeta.handRaised = payload.mediaState.handRaised;
        }
        if (typeof payload.mediaState.avatarMode === "boolean") {
          currentMeta.avatarMode = payload.mediaState.avatarMode;
        }
      }

      let roomSet = activeRooms.get(roomId);
      if (!roomSet) {
        roomSet = new Set<string>();
        activeRooms.set(roomId, roomSet);
      }

      const existingPeers: RoomPeerInfo[] = [];
      for (const peerSocketId of roomSet) {
        if (peerSocketId === socket.id) {
          continue;
        }
        const peerMeta = socketMeta.get(peerSocketId);
        if (peerMeta) {
          existingPeers.push(toRoomPeerInfo(peerMeta, roomId));
        }
      }

      roomSet.add(socket.id);
      currentMeta.roomId = roomId;
      void socket.join(roomId);

      socket.emit("room:peers", {
        roomId,
        peers: existingPeers,
      });

      socket.to(roomId).emit("room:peer-joined", {
        roomId,
        peer: toRoomPeerInfo(currentMeta, roomId),
      });

      broadcastActiveRooms(callsNs);
    });

    socket.on("room:leave", (payload: RoomLeavePayload) => {
      const roomId = normalizeId(payload?.roomId) || meta.roomId || "";
      if (!roomId) {
        return;
      }

      const currentMeta = socketMeta.get(socket.id);
      if (!currentMeta) {
        return;
      }

      leaveRoomInternal(callsNs, socket, currentMeta, roomId);
    });

    socket.on("webrtc:offer", (payload: WebRTCOfferPayload) => {
      const toSocketId = normalizeId(payload?.toSocketId);
      if (!toSocketId || !payload?.offer) {
        return;
      }

      const roomId = normalizeId(payload?.roomId) || meta.roomId || undefined;
      callsNs.to(toSocketId).emit("webrtc:offer", {
        fromSocketId: socket.id,
        fromUserId: meta.userId,
        ...(roomId ? { roomId } : {}),
        offer: payload.offer,
      });
    });

    socket.on("webrtc:answer", (payload: WebRTCAnswerPayload) => {
      const toSocketId = normalizeId(payload?.toSocketId);
      if (!toSocketId || !payload?.answer) {
        return;
      }

      const roomId = normalizeId(payload?.roomId) || meta.roomId || undefined;
      callsNs.to(toSocketId).emit("webrtc:answer", {
        fromSocketId: socket.id,
        fromUserId: meta.userId,
        ...(roomId ? { roomId } : {}),
        answer: payload.answer,
      });
    });

    socket.on("webrtc:ice-candidate", (payload: WebRTCIceCandidatePayload) => {
      const toSocketId = normalizeId(payload?.toSocketId);
      if (!toSocketId || payload?.candidate === undefined) {
        return;
      }

      const roomId = normalizeId(payload?.roomId) || meta.roomId || undefined;
      callsNs.to(toSocketId).emit("webrtc:ice-candidate", {
        fromSocketId: socket.id,
        fromUserId: meta.userId,
        ...(roomId ? { roomId } : {}),
        candidate: payload.candidate,
      });
    });

    socket.on("room:media-state", (payload: RoomMediaStatePayload) => {
      const currentMeta = socketMeta.get(socket.id);
      if (!currentMeta) {
        return;
      }

      const roomId = normalizeId(payload?.roomId) || currentMeta.roomId || "";
      if (!roomId) {
        return;
      }

      if (typeof payload?.micMuted === "boolean") {
        currentMeta.micMuted = payload.micMuted;
      }
      if (typeof payload?.camOff === "boolean") {
        currentMeta.camOff = payload.camOff;
      }
      if (typeof payload?.screenSharing === "boolean") {
        currentMeta.screenSharing = payload.screenSharing;
      }
      if (typeof payload?.handRaised === "boolean") {
        currentMeta.handRaised = payload.handRaised;
      }
      if (typeof payload?.avatarMode === "boolean") {
        currentMeta.avatarMode = payload.avatarMode;
      }

      callsNs.to(roomId).emit("room:peer-state", {
        roomId,
        socketId: socket.id,
        userId: currentMeta.userId,
        micMuted: currentMeta.micMuted,
        camOff: currentMeta.camOff,
        screenSharing: currentMeta.screenSharing,
        handRaised: currentMeta.handRaised,
        avatarMode: currentMeta.avatarMode,
      });
    });

    socket.on("room:chat", (payload: RoomChatPayload) => {
      const currentMeta = socketMeta.get(socket.id);
      if (!currentMeta) {
        return;
      }

      const roomId = normalizeId(payload?.roomId) || currentMeta.roomId || "";
      const text =
        typeof payload?.text === "string"
          ? payload.text.trim().slice(0, 2000)
          : "";

      if (!roomId || !text) {
        return;
      }

      callsNs.to(roomId).emit("room:chat-message", {
        id: crypto.randomUUID(),
        roomId,
        userId: currentMeta.userId,
        name: currentMeta.name,
        text,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("room:reaction", (payload: RoomReactionPayload) => {
      const currentMeta = socketMeta.get(socket.id);
      if (!currentMeta) {
        return;
      }

      const roomId = normalizeId(payload?.roomId) || currentMeta.roomId || "";
      const emoji =
        typeof payload?.emoji === "string"
          ? payload.emoji.trim().slice(0, 16)
          : "";

      if (!roomId || !emoji) {
        return;
      }

      callsNs.to(roomId).emit("room:reaction", {
        roomId,
        userId: currentMeta.userId,
        name: currentMeta.name,
        emoji,
        timestamp: new Date().toISOString(),
      });
    });

    socket.on("disconnect", () => {
      const currentMeta = socketMeta.get(socket.id);
      if (currentMeta) {
        if (currentMeta.roomId) {
          leaveRoomInternal(callsNs, socket, currentMeta, currentMeta.roomId);
        } else {
          for (const [roomId, roomSet] of activeRooms.entries()) {
            if (roomSet.has(socket.id)) {
              leaveRoomInternal(callsNs, socket, currentMeta, roomId);
            }
          }
        }
        socketMeta.delete(socket.id);
      }

      const socketsForUser = onlineUsers.get(user.id);
      if (socketsForUser) {
        socketsForUser.delete(socket.id);
        if (socketsForUser.size === 0) {
          onlineUsers.delete(user.id);
        }
      }

      callsNs.emit("presence:updated", buildPresenceList());
    });
  });

  return callsNs;
}
