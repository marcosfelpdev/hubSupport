import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { io, Socket } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { getSocketBaseUrl, getToken } from "../services/api";
import { callsApi, CallUser } from "../services/callsApi";
import { AvatarConfig, DEFAULT_AVATAR_CONFIG } from "../components/calls/avatar/types";
import {
  buildComposedRecordingStream,
  pickSupportedRecordingMimeType,
} from "./calls/callRecorder";
import {
  ActiveRoomSummary,
  CallChatMessage,
  CallMode,
  CallRecordingResult,
  CallsContextValue,
  FloatingReaction,
  generateRoomCode,
  IncomingCallPayload,
  MediaStateSnapshot,
  normalizeAvatar,
  OutgoingCallPayload,
  RemotePeerState,
} from "./calls/callTypes";

export type {
  ActiveRoomSummary,
  CallChatMessage,
  CallMode,
  CallRecordingResult,
  CallsContextValue,
  FloatingReaction,
  IncomingCallPayload,
  OutgoingCallPayload,
  RemotePeerState,
};

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

const AVATAR_LOCAL_KEY = "relix_calls_avatar_config_v1";

const CallsContext = createContext<CallsContextValue | null>(null);

export function CallsProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user } = useAuth();

  const [socketConnected, setSocketConnected] = useState(false);
  const [users, setUsers] = useState<CallUser[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [activeRooms, setActiveRooms] = useState<ActiveRoomSummary[]>([]);
  const [myAvatar, setMyAvatar] = useState<AvatarConfig>(() => {
    try {
      const saved = localStorage.getItem(AVATAR_LOCAL_KEY);
      if (saved) return normalizeAvatar(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
    return DEFAULT_AVATAR_CONFIG;
  });

  const [incomingCall, setIncomingCall] = useState<IncomingCallPayload | null>(null);
  const [incomingCallHeight, setIncomingCallHeight] = useState(0);
  const [outgoingCall, setOutgoingCall] = useState<OutgoingCallPayload | null>(null);
  const [callNotice, setCallNotice] = useState<string | null>(null);

  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [callMode, setCallMode] = useState<CallMode>("video");
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [avatarMode, setAvatarMode] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [localSpeaking, setLocalSpeaking] = useState(false);

  const [peersMap, setPeersMap] = useState<Record<string, RemotePeerState>>({});
  const [chatMessages, setChatMessages] = useState<CallChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);

  const [preAuthScreenReady, setPreAuthScreenReady] = useState(false);
  const [isAutoRecordingCall, setIsAutoRecordingCall] = useState(false);
  const [autoRecordMode, setAutoRecordMode] = useState<"call" | "fullscreen">("call");
  const [autoRecordDurationSec, setAutoRecordDurationSec] = useState(0);
  const [lastRecording, setLastRecording] = useState<CallRecordingResult | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const localScreenStreamRef = useRef<MediaStream | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const chatOpenRef = useRef(false);
  const mediaStateRef = useRef<MediaStateSnapshot>({
    micMuted: false,
    camOff: false,
    screenSharing: false,
    handRaised: false,
    avatarMode: false,
  });
  const usersRef = useRef<CallUser[]>([]);
  const outgoingRef = useRef<OutgoingCallPayload | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analysersRef = useRef<Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; data: Uint8Array<ArrayBuffer> }>>(new Map());
  const preAuthStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef<number>(0);
  const recordRoomRef = useRef<string>("call");
  const recordModeRef = useRef<"call" | "fullscreen">("call");
  const lastRecordingUrlRef = useRef<string | null>(null);
  const composeCleanupRef = useRef<(() => void) | null>(null);
  const peersMapRef = useRef<Record<string, RemotePeerState>>({});

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  useEffect(() => {
    outgoingRef.current = outgoingCall;
  }, [outgoingCall]);

  useEffect(() => {
    activeRoomIdRef.current = activeRoomId;
  }, [activeRoomId]);

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    localScreenStreamRef.current = localScreenStream;
  }, [localScreenStream]);

  useEffect(() => {
    mediaStateRef.current = { micMuted, camOff, screenSharing, handRaised, avatarMode };
  }, [micMuted, camOff, screenSharing, handRaised, avatarMode]);

  useEffect(() => {
    peersMapRef.current = peersMap;
  }, [peersMap]);

  useEffect(() => {
    if (!incomingCall) {
      setIncomingCallHeight(0);
    }
  }, [incomingCall]);

  const showNotice = useCallback((msg: string) => {
    setCallNotice(msg);
  }, []);

  const clearCallNotice = useCallback(() => setCallNotice(null), []);
  const clearMediaWarning = useCallback(() => setMediaWarning(null), []);

  const setChatOpenState = useCallback((open: boolean) => {
    chatOpenRef.current = open;
    if (open) setUnreadChatCount(0);
  }, []);

  const getAvatarForUser = useCallback(
    (userId: string, fallback?: unknown): AvatarConfig => {
      if (fallback) return normalizeAvatar(fallback);
      const found = usersRef.current.find((u) => u.id === userId);
      if (found?.avatarConfig) return normalizeAvatar(found.avatarConfig);
      return DEFAULT_AVATAR_CONFIG;
    },
    []
  );

  const emitMediaState = useCallback(
    (override?: Partial<MediaStateSnapshot>) => {
      const roomId = activeRoomIdRef.current;
      const socket = socketRef.current;
      if (!roomId || !socket?.connected) return;
      const next = { ...mediaStateRef.current, ...override };
      mediaStateRef.current = next;
      socket.emit("room:media-state", { roomId, ...next });
    },
    []
  );

  const closePeerConnection = useCallback((socketId: string) => {
    const pc = pcsRef.current.get(socketId);
    if (pc) {
      try {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        pc.close();
      } catch {
        // ignore close error
      }
      pcsRef.current.delete(socketId);
    }
    const audioNode = analysersRef.current.get(socketId);
    if (audioNode) {
      try {
        audioNode.source.disconnect();
      } catch {
        // ignore
      }
      analysersRef.current.delete(socketId);
    }
  }, []);

  const stopAllMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localScreenStreamRef.current) {
      localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
      localScreenStreamRef.current = null;
    }
    setLocalStream(null);
    setLocalScreenStream(null);
    setScreenSharing(false);
    setLocalSpeaking(false);
    const localNode = analysersRef.current.get("__local__");
    if (localNode) {
      try {
        localNode.source.disconnect();
      } catch {
        // ignore
      }
      analysersRef.current.delete("__local__");
    }
  }, []);

  const registerAudioAnalyser = useCallback((key: string, stream: MediaStream | null) => {
    const existing = analysersRef.current.get(key);
    if (existing) {
      try {
        existing.source.disconnect();
      } catch {
        // ignore
      }
      analysersRef.current.delete(key);
    }
    if (!stream || stream.getAudioTracks().length === 0) return;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.5;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount) as Uint8Array<ArrayBuffer>;
      analysersRef.current.set(key, { analyser, source, data });
    } catch {
      // Ignore browsers disallowing AudioContext without gesture
    }
  }, []);

  // Periodic active-speaker check
  useEffect(() => {
    if (!activeRoomId) return;

    const timer = window.setInterval(() => {
      const localNode = analysersRef.current.get("__local__");
      if (localNode && !mediaStateRef.current.micMuted) {
        localNode.analyser.getByteFrequencyData(localNode.data);
        let sum = 0;
        for (let i = 0; i < localNode.data.length; i++) sum += localNode.data[i];
        const avg = sum / localNode.data.length;
        setLocalSpeaking(avg > 14);
      } else {
        setLocalSpeaking(false);
      }

      const speakingUpdates: Record<string, boolean> = {};
      analysersRef.current.forEach((node, key) => {
        if (key === "__local__") return;
        node.analyser.getByteFrequencyData(node.data);
        let sum = 0;
        for (let i = 0; i < node.data.length; i++) sum += node.data[i];
        speakingUpdates[key] = sum / node.data.length > 14;
      });

      if (Object.keys(speakingUpdates).length > 0) {
        setPeersMap((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [socketId, isSpeaking] of Object.entries(speakingUpdates)) {
            const peer = next[socketId];
            if (peer && !peer.micMuted && peer.speaking !== isSpeaking) {
              next[socketId] = { ...peer, speaking: isSpeaking };
              changed = true;
            } else if (peer && peer.micMuted && peer.speaking) {
              next[socketId] = { ...peer, speaking: false };
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    }, 180);

    return () => window.clearInterval(timer);
  }, [activeRoomId]);

  const createPeerConnection = useCallback(
    (targetSocketId: string, createOffer: boolean) => {
      const existing = pcsRef.current.get(targetSocketId);
      if (existing) {
        closePeerConnection(targetSocketId);
      }

      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcsRef.current.set(targetSocketId, pc);

      // Attach local audio/video tracks
      const baseStream = localStreamRef.current;
      const screenStream = localScreenStreamRef.current;
      const screenTrack = screenStream?.getVideoTracks()[0];

      if (baseStream) {
        baseStream.getAudioTracks().forEach((track) => {
          pc.addTrack(track, baseStream);
        });
        if (screenTrack && screenStream) {
          pc.addTrack(screenTrack, screenStream);
        } else {
          baseStream.getVideoTracks().forEach((track) => {
            pc.addTrack(track, baseStream);
          });
        }
      } else if (screenTrack && screenStream) {
        pc.addTrack(screenTrack, screenStream);
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socketRef.current?.connected) {
          socketRef.current.emit("webrtc:ice-candidate", {
            toSocketId: targetSocketId,
            candidate: event.candidate,
            roomId: activeRoomIdRef.current,
          });
        }
      };

      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (!remoteStream) return;
        registerAudioAnalyser(targetSocketId, remoteStream);
        setPeersMap((prev) => {
          const peer = prev[targetSocketId];
          if (!peer) return prev;
          return {
            ...prev,
            [targetSocketId]: {
              ...peer,
              stream: remoteStream,
            },
          };
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          setPeersMap((prev) => {
            const peer = prev[targetSocketId];
            if (!peer) return prev;
            return { ...prev, [targetSocketId]: { ...peer, speaking: false } };
          });
        }
      };

      if (createOffer) {
        pc.createOffer()
          .then((offer) => pc.setLocalDescription(offer).then(() => offer))
          .then((offer) => {
            socketRef.current?.emit("webrtc:offer", {
              toSocketId: targetSocketId,
              sdp: offer,
              offer,
              roomId: activeRoomIdRef.current,
            });
          })
          .catch((err) => {
            console.warn("[Calls] Falha ao criar oferta WebRTC:", err);
          });
      }

      return pc;
    },
    [closePeerConnection, registerAudioAnalyser]
  );

  const replaceOutgoingVideoTrack = useCallback((newTrack: MediaStreamTrack | null) => {
    pcsRef.current.forEach((pc) => {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (videoSender) {
        videoSender.replaceTrack(newTrack).catch(() => {});
      } else if (newTrack && localStreamRef.current) {
        pc.addTrack(newTrack, localStreamRef.current);
      }
    });
  }, []);

  const acquireLocalMedia = useCallback(
    async (mode: CallMode): Promise<{ stream: MediaStream | null; actualMode: CallMode; camOff: boolean; micMuted: boolean }> => {
      setMediaWarning(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setMediaWarning("Seu navegador não suporta acesso à câmera/microfone. Entrando em modo Avatar 2D.");
        return { stream: null, actualMode: "avatar", camOff: true, micMuted: true };
      }

      const wantVideo = mode === "video";
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: wantVideo ? { width: { ideal: 1280 }, height: { ideal: 720 } } : false,
        });
        registerAudioAnalyser("__local__", stream);
        return { stream, actualMode: mode, camOff: !wantVideo, micMuted: false };
      } catch {
        // Fallback: try audio only
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          registerAudioAnalyser("__local__", audioStream);
          if (wantVideo) {
            setMediaWarning("Câmera indisponível ou bloqueada. Entrando com microfone e seu Personagem 2D.");
          }
          return { stream: audioStream, actualMode: "avatar", camOff: true, micMuted: false };
        } catch {
          setMediaWarning("Câmera e microfone bloqueados pelo navegador. Entrando em modo Avatar 2D silencioso.");
          return { stream: null, actualMode: "avatar", camOff: true, micMuted: true };
        }
      }
    },
    [registerAudioAnalyser]
  );

  const refreshUsers = useCallback(async () => {
    if (!user) return;
    setIsLoadingUsers(true);
    try {
      const list = await callsApi.getUsers();
      setUsers(list);
    } catch (err) {
      console.warn("[Calls] Falha ao carregar diretório de usuários:", err);
    } finally {
      setIsLoadingUsers(false);
    }
  }, [user]);

  // Initial load of users & avatar
  useEffect(() => {
    if (!user) {
      setUsers([]);
      return;
    }

    refreshUsers();
    callsApi
      .getAvatar()
      .then((res) => {
        if (res?.avatarConfig) {
          const normalized = normalizeAvatar(res.avatarConfig);
          setMyAvatar(normalized);
          try {
            localStorage.setItem(AVATAR_LOCAL_KEY, JSON.stringify(normalized));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Keep default or localStorage fallback
      });
  }, [user, refreshUsers]);

  // Connect to /calls Socket.IO namespace
  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketConnected(false);
      setActiveRooms([]);
      return;
    }

    const token = getToken();
    const socket = io(`${getSocketBaseUrl()}/calls`, {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    const handlePresenceList = (payload: any) => {
      const list: string[] = Array.isArray(payload)
        ? payload.map((item) => (typeof item === "string" ? item : item?.userId)).filter(Boolean)
        : Array.isArray(payload?.userIds)
          ? payload.userIds
          : [];
      setOnlineUserIds(Array.from(new Set(list)));
    };

    const handlePresenceUpdated = (payload: any) => {
      if (Array.isArray(payload?.userIds)) {
        setOnlineUserIds(Array.from(new Set(payload.userIds)));
        return;
      }
      if (Array.isArray(payload)) {
        setOnlineUserIds(
          Array.from(new Set(payload.map((item) => (typeof item === "string" ? item : item?.userId)).filter(Boolean)))
        );
        return;
      }
      if (payload?.userId) {
        setOnlineUserIds((prev) => {
          const set = new Set(prev);
          if (payload.online === false || payload.status === "offline") {
            set.delete(payload.userId);
          } else {
            set.add(payload.userId);
          }
          return Array.from(set);
        });
      }
    };

    const handleRoomsUpdated = (payload: any) => {
      if (!Array.isArray(payload)) return;
      setActiveRooms(payload);
    };

    const handleAvatarUpdated = (payload: any) => {
      if (!payload?.userId || !payload?.avatarConfig) return;
      const updated = normalizeAvatar(payload.avatarConfig);
      if (payload.userId === user.id) {
        setMyAvatar(updated);
      }
      setUsers((prev) =>
        prev.map((u) => (u.id === payload.userId ? { ...u, avatarConfig: updated } : u))
      );
      setPeersMap((prev) => {
        let changed = false;
        const next = { ...prev };
        Object.entries(next).forEach(([socketId, peer]) => {
          if (peer.userId === payload.userId) {
            next[socketId] = { ...peer, avatarConfig: updated };
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    };

    const handleIncomingCall = (payload: any) => {
      const fromUserId = payload?.fromUser?.id || payload?.fromUserId;
      if (!payload?.roomId || !fromUserId) return;
      if (activeRoomIdRef.current) {
        // Busy: politely decline
        socket.emit("call:decline", {
          roomId: payload.roomId,
          toUserId: fromUserId,
          reason: "Ocupado em outra chamada",
        });
        return;
      }
      const mode: CallMode =
        payload.mode === "avatar" || payload.mode === "audio" ? payload.mode : "video";
      setIncomingCall({
        roomId: payload.roomId,
        mode,
        fromUserId,
        fromName: payload.fromUser?.name || payload.fromName || payload.callerName || "Colega",
        fromAvatarUrl: payload.fromUser?.avatarUrl || payload.fromAvatarUrl || null,
        fromAvatarConfig: getAvatarForUser(
          fromUserId,
          payload.fromUser?.avatarConfig || payload.fromAvatarConfig
        ),
      });
    };

    const handleCallAccepted = (payload: any) => {
      const current = outgoingRef.current;
      if (current && (!payload?.roomId || payload.roomId === current.roomId)) {
        setOutgoingCall(null);
      }
    };

    const handleCallDeclined = (payload: any) => {
      const current = outgoingRef.current;
      if (current && (!payload?.roomId || payload.roomId === current.roomId)) {
        setOutgoingCall(null);
        showNotice(
          payload?.reason
            ? `${current.toUser.name} recusou: ${payload.reason}`
            : `${current.toUser.name} recusou a chamada.`
        );
      }
    };

    const handleCallCancelled = (payload: any) => {
      setIncomingCall((prev) => {
        if (prev && (!payload?.roomId || prev.roomId === payload.roomId)) {
          return null;
        }
        return prev;
      });
    };

    const upsertPeer = (rawPeer: any): RemotePeerState | null => {
      const socketId = rawPeer?.socketId;
      if (!socketId || socketId === socket.id) return null;
      return {
        socketId,
        userId: rawPeer.userId || socketId,
        name: rawPeer.name || "Participante",
        avatarUrl: rawPeer.avatarUrl || null,
        avatarConfig: getAvatarForUser(rawPeer.userId, rawPeer.avatarConfig),
        micMuted: Boolean(rawPeer.micMuted),
        camOff: Boolean(rawPeer.camOff),
        screenSharing: Boolean(rawPeer.screenSharing),
        handRaised: Boolean(rawPeer.handRaised),
        avatarMode: Boolean(rawPeer.avatarMode ?? rawPeer.camOff),
        stream: null,
        speaking: false,
      };
    };

    const handleRoomPeers = (payload: any) => {
      const peerList = Array.isArray(payload) ? payload : Array.isArray(payload?.peers) ? payload.peers : [];
      const next: Record<string, RemotePeerState> = {};
      peerList.forEach((raw: any) => {
        const parsed = upsertPeer(raw);
        if (parsed) {
          next[parsed.socketId] = parsed;
        }
      });
      setPeersMap(next);
      // Create offers to all existing peers in the room
      Object.keys(next).forEach((socketId) => {
        createPeerConnection(socketId, true);
      });
    };

    const handleRoomPeerJoined = (payload: any) => {
      const parsed = upsertPeer(payload?.peer || payload);
      if (!parsed) return;
      setPeersMap((prev) => ({
        ...prev,
        [parsed.socketId]: {
          ...prev[parsed.socketId],
          ...parsed,
          stream: prev[parsed.socketId]?.stream || null,
        },
      }));
    };

    const handleRoomPeerLeft = (payload: any) => {
      const socketId = payload?.socketId;
      if (!socketId) return;
      closePeerConnection(socketId);
      setPeersMap((prev) => {
        if (!prev[socketId]) return prev;
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
    };

    const handleWebRtcOffer = async (payload: any) => {
      const fromSocketId = payload?.fromSocketId;
      const description = payload?.sdp || payload?.offer;
      if (!fromSocketId || !description) return;
      const pc = createPeerConnection(fromSocketId, false);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(description));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("webrtc:answer", {
          toSocketId: fromSocketId,
          sdp: answer,
          answer,
          roomId: activeRoomIdRef.current,
        });
      } catch (err) {
        console.warn("[Calls] Falha ao responder oferta WebRTC:", err);
      }
    };

    const handleWebRtcAnswer = async (payload: any) => {
      const fromSocketId = payload?.fromSocketId;
      const description = payload?.sdp || payload?.answer;
      if (!fromSocketId || !description) return;
      const pc = pcsRef.current.get(fromSocketId);
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(description));
      } catch (err) {
        console.warn("[Calls] Falha ao aplicar resposta WebRTC:", err);
      }
    };

    const handleIceCandidate = async (payload: any) => {
      const fromSocketId = payload?.fromSocketId;
      const candidate = payload?.candidate;
      if (!fromSocketId || !candidate) return;
      const pc = pcsRef.current.get(fromSocketId);
      if (!pc) return;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidates
      }
    };

    const handlePeerState = (payload: any) => {
      const socketId = payload?.socketId;
      if (!socketId) return;
      setPeersMap((prev) => {
        const peer = prev[socketId];
        if (!peer) return prev;
        return {
          ...prev,
          [socketId]: {
            ...peer,
            micMuted: payload.micMuted ?? peer.micMuted,
            camOff: payload.camOff ?? peer.camOff,
            screenSharing: payload.screenSharing ?? peer.screenSharing,
            handRaised: payload.handRaised ?? peer.handRaised,
            avatarMode: payload.avatarMode ?? peer.avatarMode,
          },
        };
      });
    };

    const handleChatMessage = (payload: any) => {
      if (!payload?.text) return;
      const msg: CallChatMessage = {
        id: payload.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        roomId: payload.roomId || activeRoomIdRef.current || "",
        userId: payload.userId || "",
        name: payload.name || "Participante",
        text: payload.text,
        timestamp: payload.timestamp || new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, msg]);
      if (!chatOpenRef.current && msg.userId !== user.id) {
        setUnreadChatCount((prev) => prev + 1);
      }
    };

    const handleReaction = (payload: any) => {
      if (!payload?.emoji) return;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const reaction: FloatingReaction = {
        id,
        roomId: payload.roomId || activeRoomIdRef.current || "",
        userId: payload.userId || "",
        name: payload.name || "Participante",
        emoji: payload.emoji,
        timestamp: Date.now(),
        offsetX: 15 + Math.random() * 70,
      };
      setReactions((prev) => [...prev.slice(-14), reaction]);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, 3200);
    };

    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("presence:list", handlePresenceList);
    socket.on("presence:updated", handlePresenceUpdated);
    socket.on("rooms:list", handleRoomsUpdated);
    socket.on("rooms:updated", handleRoomsUpdated);
    socket.on("user:avatar-updated", handleAvatarUpdated);
    socket.on("call:incoming", handleIncomingCall);
    socket.on("call:accepted", handleCallAccepted);
    socket.on("call:declined", handleCallDeclined);
    socket.on("call:cancelled", handleCallCancelled);
    socket.on("room:peers", handleRoomPeers);
    socket.on("room:peer-joined", handleRoomPeerJoined);
    socket.on("room:peer-left", handleRoomPeerLeft);
    socket.on("webrtc:offer", handleWebRtcOffer);
    socket.on("webrtc:answer", handleWebRtcAnswer);
    socket.on("webrtc:ice-candidate", handleIceCandidate);
    socket.on("room:peer-state", handlePeerState);
    socket.on("room:chat-message", handleChatMessage);
    socket.on("room:reaction", handleReaction);

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [user, closePeerConnection, createPeerConnection, getAvatarForUser, showNotice]);

  const cleanupComposer = useCallback(() => {
    if (composeCleanupRef.current) {
      composeCleanupRef.current();
      composeCleanupRef.current = null;
    }
  }, []);

  const stopAutoRecording = useCallback(() => {
    const rec = recorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
    recorderRef.current = null;
    cleanupComposer();
    setIsAutoRecordingCall(false);
  }, [cleanupComposer]);

  const startAutoRecording = useCallback(
    (roomId: string, preferredMode?: "call" | "fullscreen") => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        if (!preferredMode || recordModeRef.current === preferredMode) {
          return;
        }
        stopAutoRecording();
      }

      const preAuthStream = preAuthStreamRef.current;
      const hasLiveFullScreen = Boolean(
        preAuthStream?.getVideoTracks().some((t) => t.readyState === "live")
      );
      const mode: "call" | "fullscreen" =
        preferredMode === "call"
          ? "call"
          : hasLiveFullScreen
            ? "fullscreen"
            : "call";

      if (mode === "fullscreen" && !hasLiveFullScreen) {
        setPreAuthScreenReady(false);
        preAuthStreamRef.current = null;
      }

      const mimeType = pickSupportedRecordingMimeType();

      try {
        const composed = buildComposedRecordingStream(mode, {
          userName: user?.name,
          getLocalStream: () => localStreamRef.current,
          getLocalScreenStream: () => localScreenStreamRef.current,
          getDisplayStream: () => preAuthStreamRef.current,
          getLocalMediaState: () => mediaStateRef.current,
          getPeers: () => Object.values(peersMapRef.current),
        });
        composeCleanupRef.current = composed.cleanup;
        const recordStream = composed.stream;

        recordedChunksRef.current = [];
        recordRoomRef.current = roomId;
        recordModeRef.current = mode;
        recordStartTimeRef.current = Date.now();
        setAutoRecordMode(mode);
        setAutoRecordDurationSec(0);

        const recorder = new MediaRecorder(
          recordStream,
          mimeType ? { mimeType } : undefined
        );
        recorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            recordedChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const chunks = recordedChunksRef.current;
          recordedChunksRef.current = [];
          const elapsedSec = Math.max(
            1,
            Math.round((Date.now() - recordStartTimeRef.current) / 1000)
          );
          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: mimeType || "video/webm" });
            if (lastRecordingUrlRef.current) {
              URL.revokeObjectURL(lastRecordingUrlRef.current);
            }
            const url = URL.createObjectURL(blob);
            lastRecordingUrlRef.current = url;
            const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
            const suffix = recordModeRef.current === "fullscreen" ? "tela" : "call";
            setLastRecording({
              url,
              filename: `relix-${suffix}-${recordRoomRef.current}-${stamp}.webm`,
              sizeBytes: blob.size,
              durationSec: elapsedSec,
              mode: recordModeRef.current,
            });
          }
          setIsAutoRecordingCall(false);
        };

        recorder.start(1000);
        setIsAutoRecordingCall(true);
      } catch (err) {
        console.warn("[Calls] Falha ao iniciar gravação automática:", err);
        cleanupComposer();
        setMediaWarning("Não foi possível iniciar a gravação automática.");
      }
    },
    [cleanupComposer, stopAutoRecording, user?.name]
  );

  const disablePreAuthScreenRecording = useCallback(() => {
    if (preAuthStreamRef.current) {
      preAuthStreamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      preAuthStreamRef.current = null;
    }
    setPreAuthScreenReady(false);
    // Fallback cleanly to call-only recording if currently in a call
    if (activeRoomIdRef.current) {
      startAutoRecording(activeRoomIdRef.current, "call");
    } else {
      stopAutoRecording();
    }
  }, [startAutoRecording, stopAutoRecording]);

  const enablePreAuthScreenRecording = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaWarning("Seu navegador não suporta captura de tela (getDisplayMedia).");
      return false;
    }
    if (preAuthStreamRef.current?.getVideoTracks().some((t) => t.readyState === "live")) {
      setPreAuthScreenReady(true);
      if (activeRoomIdRef.current) {
        startAutoRecording(activeRoomIdRef.current, "fullscreen");
      }
      return true;
    }
    try {
      // Strictly for local recording — never shared with peers via WebRTC
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      preAuthStreamRef.current = stream;
      setPreAuthScreenReady(true);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          preAuthStreamRef.current = null;
          setPreAuthScreenReady(false);
          if (activeRoomIdRef.current) {
            startAutoRecording(activeRoomIdRef.current, "call");
          } else {
            stopAutoRecording();
          }
        };
      }

      if (activeRoomIdRef.current) {
        startAutoRecording(activeRoomIdRef.current, "fullscreen");
      }
      return true;
    } catch {
      return false;
    }
  }, [startAutoRecording, stopAutoRecording]);

  const clearLastRecording = useCallback(() => {
    if (lastRecordingUrlRef.current) {
      URL.revokeObjectURL(lastRecordingUrlRef.current);
      lastRecordingUrlRef.current = null;
    }
    setLastRecording(null);
  }, []);

  // Elapsed timer for active auto-recording
  useEffect(() => {
    if (!isAutoRecordingCall) return;
    const id = window.setInterval(() => {
      setAutoRecordDurationSec(
        Math.max(0, Math.floor((Date.now() - recordStartTimeRef.current) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [isAutoRecordingCall]);

  // Cleanup media & peer connections on unmount
  useEffect(() => {
    return () => {
      stopAutoRecording();
      if (preAuthStreamRef.current) {
        preAuthStreamRef.current.getTracks().forEach((t) => {
          t.onended = null;
          t.stop();
        });
        preAuthStreamRef.current = null;
      }
      if (lastRecordingUrlRef.current) {
        URL.revokeObjectURL(lastRecordingUrlRef.current);
        lastRecordingUrlRef.current = null;
      }
      pcsRef.current.forEach((_, socketId) => closePeerConnection(socketId));
      stopAllMedia();
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [closePeerConnection, stopAllMedia, stopAutoRecording]);

  const leaveRoom = useCallback(() => {
    stopAutoRecording();
    const roomId = activeRoomIdRef.current;
    if (roomId && socketRef.current?.connected) {
      socketRef.current.emit("room:leave", { roomId });
    }
    pcsRef.current.forEach((_, socketId) => closePeerConnection(socketId));
    stopAllMedia();
    setPeersMap({});
    setChatMessages([]);
    setUnreadChatCount(0);
    setReactions([]);
    setHandRaised(false);
    setActiveRoomId(null);
    setMediaWarning(null);
  }, [closePeerConnection, stopAllMedia, stopAutoRecording]);

  const joinRoom = useCallback(
    async (roomId: string, mode: CallMode = "video") => {
      const cleanRoomId = roomId.trim();
      if (!cleanRoomId) return;

      if (activeRoomIdRef.current && activeRoomIdRef.current !== cleanRoomId) {
        leaveRoom();
      }

      setCallMode(mode);
      const { stream, actualMode, camOff: initialCamOff, micMuted: initialMicMuted } =
        await acquireLocalMedia(mode);

      setLocalStream(stream);
      setMicMuted(initialMicMuted);
      setCamOff(initialCamOff);
      setAvatarMode(actualMode === "avatar" || initialCamOff);
      setHandRaised(false);
      setScreenSharing(false);
      setChatMessages([]);
      setUnreadChatCount(0);
      setPeersMap({});
      setActiveRoomId(cleanRoomId);

      const snapshot: MediaStateSnapshot = {
        micMuted: initialMicMuted,
        camOff: initialCamOff,
        screenSharing: false,
        handRaised: false,
        avatarMode: actualMode === "avatar" || initialCamOff,
      };
      mediaStateRef.current = snapshot;

      socketRef.current?.emit("room:join", {
        roomId: cleanRoomId,
        mediaState: snapshot,
      });

      // Option 2: start recording instantaneously if screen capture was pre-authorized
      startAutoRecording(cleanRoomId);
    },
    [acquireLocalMedia, leaveRoom, startAutoRecording]
  );

  const createInstantRoom = useCallback(
    async (mode: CallMode = "video") => {
      const roomId = generateRoomCode();
      await joinRoom(roomId, mode);
      return roomId;
    },
    [joinRoom]
  );

  const inviteUser = useCallback(
    async (target: CallUser, mode: CallMode = "video") => {
      const roomId = activeRoomIdRef.current || generateRoomCode();
      if (!activeRoomIdRef.current) {
        await joinRoom(roomId, mode);
      }
      setOutgoingCall({ roomId, mode, toUser: target });
      socketRef.current?.emit("call:invite", {
        toUserId: target.id,
        roomId,
        mode,
      });
    },
    [joinRoom]
  );

  const cancelOutgoingCall = useCallback(() => {
    const current = outgoingRef.current;
    if (current) {
      socketRef.current?.emit("call:cancel", {
        roomId: current.roomId,
        toUserId: current.toUser.id,
      });
      setOutgoingCall(null);
    }
  }, []);

  const acceptIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    socketRef.current?.emit("call:accept", {
      roomId: call.roomId,
      toUserId: call.fromUserId,
    });
    await joinRoom(call.roomId, call.mode);
  }, [incomingCall, joinRoom]);

  const declineIncomingCall = useCallback(
    (reason?: string) => {
      if (!incomingCall) return;
      socketRef.current?.emit("call:decline", {
        roomId: incomingCall.roomId,
        toUserId: incomingCall.fromUserId,
        reason,
      });
      setIncomingCall(null);
    },
    [incomingCall]
  );

  const toggleMic = useCallback(() => {
    const stream = localStreamRef.current;
    const nextMuted = !mediaStateRef.current.micMuted;
    if (stream) {
      stream.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
    }
    setMicMuted(nextMuted);
    emitMediaState({ micMuted: nextMuted });
  }, [emitMediaState]);

  const toggleCam = useCallback(async () => {
    const nextCamOff = !mediaStateRef.current.camOff;
    let stream = localStreamRef.current;

    if (!nextCamOff) {
      // Turning camera ON
      const existingVideo = stream?.getVideoTracks()[0];
      if (existingVideo && existingVideo.readyState === "live") {
        existingVideo.enabled = true;
      } else {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          });
          const newTrack = camStream.getVideoTracks()[0];
          if (stream) {
            stream.getVideoTracks().forEach((t) => {
              stream!.removeTrack(t);
              t.stop();
            });
            stream.addTrack(newTrack);
            setLocalStream(new MediaStream(stream.getTracks()));
          } else {
            stream = camStream;
            setLocalStream(camStream);
          }
          if (!mediaStateRef.current.screenSharing) {
            replaceOutgoingVideoTrack(newTrack);
          }
        } catch {
          setMediaWarning("Não foi possível ativar a câmera. Permanecendo no modo Avatar 2D.");
          return;
        }
      }
      setCamOff(false);
      setAvatarMode(false);
      emitMediaState({ camOff: false, avatarMode: false });
    } else {
      if (stream) {
        stream.getVideoTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setCamOff(true);
      setAvatarMode(true);
      emitMediaState({ camOff: true, avatarMode: true });
    }
  }, [emitMediaState, replaceOutgoingVideoTrack]);

  const toggleAvatarMode = useCallback(async () => {
    const nextAvatar = !mediaStateRef.current.avatarMode;
    if (nextAvatar) {
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setAvatarMode(true);
      setCamOff(true);
      emitMediaState({ avatarMode: true, camOff: true });
    } else {
      await toggleCam();
    }
  }, [emitMediaState, toggleCam]);

  const toggleScreenShare = useCallback(async () => {
    if (mediaStateRef.current.screenSharing) {
      const screenStream = localScreenStreamRef.current;
      if (screenStream) {
        screenStream.getTracks().forEach((t) => t.stop());
        localScreenStreamRef.current = null;
      }
      setLocalScreenStream(null);
      setScreenSharing(false);
      const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
      replaceOutgoingVideoTrack(camTrack);
      emitMediaState({ screenSharing: false });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaWarning("Compartilhamento de tela não suportado neste navegador.");
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      localScreenStreamRef.current = displayStream;
      setLocalScreenStream(displayStream);
      setScreenSharing(true);
      replaceOutgoingVideoTrack(screenTrack);
      emitMediaState({ screenSharing: true });

      screenTrack.onended = () => {
        if (localScreenStreamRef.current) {
          localScreenStreamRef.current.getTracks().forEach((t) => t.stop());
          localScreenStreamRef.current = null;
        }
        setLocalScreenStream(null);
        setScreenSharing(false);
        const camTrack = localStreamRef.current?.getVideoTracks()[0] || null;
        replaceOutgoingVideoTrack(camTrack);
        emitMediaState({ screenSharing: false });
      };
    } catch {
      // User cancelled picker
    }
  }, [emitMediaState, replaceOutgoingVideoTrack]);

  const toggleHandRaise = useCallback(() => {
    const next = !mediaStateRef.current.handRaised;
    setHandRaised(next);
    emitMediaState({ handRaised: next });
  }, [emitMediaState]);

  const sendChatMessage = useCallback((text: string) => {
    const roomId = activeRoomIdRef.current;
    const clean = text.trim();
    if (!roomId || !clean || !socketRef.current?.connected) return;
    socketRef.current.emit("room:chat", { roomId, text: clean });
  }, []);

  const sendReaction = useCallback((emoji: string) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId || !emoji || !socketRef.current?.connected) return;
    socketRef.current.emit("room:reaction", { roomId, emoji });
  }, []);

  const updateMyAvatar = useCallback(async (config: AvatarConfig) => {
    const normalized = normalizeAvatar(config);
    setMyAvatar(normalized);
    try {
      localStorage.setItem(AVATAR_LOCAL_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
    try {
      const res = await callsApi.updateAvatar(normalized);
      if (res?.avatarConfig) {
        setMyAvatar(normalizeAvatar(res.avatarConfig));
      }
    } catch (err) {
      console.warn("[Calls] Falha ao salvar avatar no servidor (salvo localmente):", err);
      throw err;
    }
  }, []);

  const peers = useMemo(() => Object.values(peersMap), [peersMap]);

  const value: CallsContextValue = useMemo(
    () => ({
      socketConnected,
      users,
      isLoadingUsers,
      onlineUserIds,
      activeRooms,
      myAvatar,
      updateMyAvatar,
      refreshUsers,
      incomingCall,
      incomingCallHeight,
      setIncomingCallHeight,
      outgoingCall,
      callNotice,
      clearCallNotice,
      activeRoomId,
      inCall: !!activeRoomId,
      callMode,
      mediaWarning,
      clearMediaWarning,
      localStream,
      localScreenStream,
      micMuted,
      camOff,
      avatarMode,
      screenSharing,
      handRaised,
      localSpeaking,
      peers,
      chatMessages,
      unreadChatCount,
      setChatOpenState,
      reactions,
      preAuthScreenReady,
      isAutoRecordingCall,
      autoRecordMode,
      autoRecordDurationSec,
      lastRecording,
      enablePreAuthScreenRecording,
      disablePreAuthScreenRecording,
      clearLastRecording,
      inviteUser,
      cancelOutgoingCall,
      acceptIncomingCall,
      declineIncomingCall,
      createInstantRoom,
      joinRoom,
      leaveRoom,
      toggleMic,
      toggleCam,
      toggleAvatarMode,
      toggleScreenShare,
      toggleHandRaise,
      sendChatMessage,
      sendReaction,
    }),
    [
      socketConnected,
      users,
      isLoadingUsers,
      onlineUserIds,
      activeRooms,
      myAvatar,
      updateMyAvatar,
      refreshUsers,
      incomingCall,
      incomingCallHeight,
      outgoingCall,
      callNotice,
      clearCallNotice,
      activeRoomId,
      callMode,
      mediaWarning,
      clearMediaWarning,
      localStream,
      localScreenStream,
      micMuted,
      camOff,
      avatarMode,
      screenSharing,
      handRaised,
      localSpeaking,
      peers,
      chatMessages,
      unreadChatCount,
      setChatOpenState,
      reactions,
      preAuthScreenReady,
      isAutoRecordingCall,
      autoRecordMode,
      autoRecordDurationSec,
      lastRecording,
      enablePreAuthScreenRecording,
      disablePreAuthScreenRecording,
      clearLastRecording,
      inviteUser,
      cancelOutgoingCall,
      acceptIncomingCall,
      declineIncomingCall,
      createInstantRoom,
      joinRoom,
      leaveRoom,
      toggleMic,
      toggleCam,
      toggleAvatarMode,
      toggleScreenShare,
      toggleHandRaise,
      sendChatMessage,
      sendReaction,
    ]
  );

  return <CallsContext.Provider value={value}>{children}</CallsContext.Provider>;
}

export function useCalls(): CallsContextValue {
  const ctx = useContext(CallsContext);
  if (!ctx) {
    throw new Error("useCalls deve ser utilizado dentro de um CallsProvider");
  }
  return ctx;
}

export function useCallsOptional(): CallsContextValue | null {
  return useContext(CallsContext);
}
