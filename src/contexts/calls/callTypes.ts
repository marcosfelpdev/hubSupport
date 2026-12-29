import type { CallUser } from "../../services/callsApi";
import { AvatarConfig, DEFAULT_AVATAR_CONFIG } from "../../components/calls/avatar/types";

export type CallMode = "video" | "avatar" | "audio";

export interface IncomingCallPayload {
  roomId: string;
  mode: CallMode;
  fromUserId: string;
  fromName: string;
  fromAvatarUrl?: string | null;
  fromAvatarConfig?: AvatarConfig | null;
}

export interface OutgoingCallPayload {
  roomId: string;
  mode: CallMode;
  toUser: CallUser;
}

export interface RemotePeerState {
  socketId: string;
  userId: string;
  name: string;
  avatarUrl?: string | null;
  avatarConfig: AvatarConfig;
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  avatarMode: boolean;
  stream: MediaStream | null;
  speaking: boolean;
}

export interface CallChatMessage {
  id: string;
  roomId: string;
  userId: string;
  name: string;
  text: string;
  timestamp: string;
}

export interface FloatingReaction {
  id: string;
  roomId: string;
  userId: string;
  name: string;
  emoji: string;
  timestamp: number;
  offsetX: number;
}

export interface MediaStateSnapshot {
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  avatarMode: boolean;
}

export interface CallRecordingResult {
  url: string;
  filename: string;
  sizeBytes: number;
  durationSec: number;
  mode: "call" | "fullscreen";
}

export interface ActiveRoomPeerSummary {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  avatarConfig?: AvatarConfig | null;
}

export interface ActiveRoomSummary {
  roomId: string;
  participantCount: number;
  peers: ActiveRoomPeerSummary[];
  ownerUserId: string | null;
}

export interface CallsContextValue {
  socketConnected: boolean;
  users: CallUser[];
  isLoadingUsers: boolean;
  onlineUserIds: string[];
  activeRooms: ActiveRoomSummary[];
  myAvatar: AvatarConfig;
  updateMyAvatar: (config: AvatarConfig) => Promise<void>;
  refreshUsers: () => Promise<void>;

  incomingCall: IncomingCallPayload | null;
  incomingCallHeight: number;
  setIncomingCallHeight: (height: number) => void;
  outgoingCall: OutgoingCallPayload | null;
  callNotice: string | null;
  clearCallNotice: () => void;

  activeRoomId: string | null;
  inCall: boolean;
  callMode: CallMode;
  mediaWarning: string | null;
  clearMediaWarning: () => void;

  localStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  micMuted: boolean;
  camOff: boolean;
  avatarMode: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  localSpeaking: boolean;

  peers: RemotePeerState[];
  chatMessages: CallChatMessage[];
  unreadChatCount: number;
  setChatOpenState: (open: boolean) => void;
  reactions: FloatingReaction[];

  preAuthScreenReady: boolean;
  isAutoRecordingCall: boolean;
  autoRecordMode: "call" | "fullscreen";
  autoRecordDurationSec: number;
  lastRecording: CallRecordingResult | null;
  enablePreAuthScreenRecording: () => Promise<boolean>;
  disablePreAuthScreenRecording: () => void;
  clearLastRecording: () => void;

  inviteUser: (target: CallUser, mode?: CallMode) => Promise<void>;
  cancelOutgoingCall: () => void;
  acceptIncomingCall: () => Promise<void>;
  declineIncomingCall: (reason?: string) => void;
  createInstantRoom: (mode?: CallMode) => Promise<string>;
  joinRoom: (roomId: string, mode?: CallMode) => Promise<void>;
  leaveRoom: () => void;

  toggleMic: () => void;
  toggleCam: () => Promise<void>;
  toggleAvatarMode: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  toggleHandRaise: () => void;
  sendChatMessage: (text: string) => void;
  sendReaction: (emoji: string) => void;
}

export function normalizeAvatar(raw: unknown): AvatarConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_AVATAR_CONFIG;
  return {
    ...DEFAULT_AVATAR_CONFIG,
    ...(raw as Partial<AvatarConfig>),
  };
}

export function generateRoomCode(): string {
  const chunk = () => Math.random().toString(36).slice(2, 5);
  return `${chunk()}-${chunk()}-${chunk()}`;
}

export function getMemberRoomId(userId: string): string {
  return `sala-${userId}`;
}
