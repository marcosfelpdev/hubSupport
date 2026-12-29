export const EYE_STYLES = ["round", "almond", "happy", "sharp", "sleepy"] as const;
export type EyeStyle = (typeof EYE_STYLES)[number];

export const HAIR_STYLES = [
  "short",
  "fade",
  "bob",
  "long",
  "curly",
  "bun",
  "spiky",
  "bald",
  "ponytail",
  "wavy",
] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

export const TOP_STYLES = [
  "tshirt",
  "shirt",
  "hoodie",
  "polo",
  "sweater",
  "tank",
] as const;
export type TopStyle = (typeof TOP_STYLES)[number];

export const OUTER_STYLES = [
  "none",
  "jacket",
  "blazer",
  "vest",
  "cardigan",
] as const;
export type OuterStyle = (typeof OUTER_STYLES)[number];

export const ACCESSORY_STYLES = [
  "none",
  "glasses",
  "sunglasses",
  "headphones",
  "cap",
  "beanie",
  "earrings",
  "necklace",
] as const;
export type AccessoryStyle = (typeof ACCESSORY_STYLES)[number];

export interface AvatarConfig {
  skinColor: string;
  eyeColor: string;
  eyeStyle: EyeStyle;
  hairStyle: HairStyle;
  hairColor: string;
  topStyle: TopStyle;
  topColor: string;
  outerStyle: OuterStyle;
  outerColor: string;
  accessoryStyle: AccessoryStyle;
  accessoryColor: string;
  bgColor: string;
}

export type CallMode = "video" | "avatar" | "audio";

export interface CallUserSummary {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string | null;
  avatarConfig: AvatarConfig | null;
}

export interface PeerMediaState {
  micMuted: boolean;
  camOff: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  avatarMode: boolean;
}

export interface RoomPeerInfo extends PeerMediaState {
  socketId: string;
  userId: string;
  name: string;
  avatarUrl: string | null;
  avatarConfig: AvatarConfig | null;
  roomId: string;
}

export interface PresenceUser {
  userId: string;
  name: string;
  avatarUrl: string | null;
  avatarConfig: AvatarConfig | null;
  online: boolean;
  socketCount: number;
}

export interface ActiveRoomPeerSummary {
  userId: string;
  name: string;
  avatarUrl: string | null;
  avatarConfig: AvatarConfig | null;
}

export interface ActiveRoomSummary {
  roomId: string;
  participantCount: number;
  peers: ActiveRoomPeerSummary[];
  ownerUserId: string | null;
}

export interface CallInvitePayload {
  toUserId: string;
  roomId: string;
  mode: CallMode;
}

export interface CallIncomingPayload {
  roomId: string;
  mode: CallMode;
  fromSocketId: string;
  fromUser: {
    id: string;
    name: string;
    avatarUrl: string | null;
    avatarConfig: AvatarConfig | null;
  };
  timestamp: string;
}

export interface CallAcceptPayload {
  roomId: string;
  toUserId: string;
}

export interface CallAcceptedPayload {
  roomId: string;
  byUserId: string;
  byUser: {
    id: string;
    name: string;
    avatarUrl: string | null;
    avatarConfig: AvatarConfig | null;
  };
  timestamp: string;
}

export interface CallDeclinePayload {
  roomId: string;
  toUserId: string;
  reason?: string;
}

export interface CallDeclinedPayload {
  roomId: string;
  byUserId: string;
  byUser: {
    id: string;
    name: string;
    avatarUrl: string | null;
    avatarConfig: AvatarConfig | null;
  };
  reason?: string;
  timestamp: string;
}

export interface CallCancelPayload {
  roomId: string;
  toUserId: string;
}

export interface CallCancelledPayload {
  roomId: string;
  byUserId: string;
  timestamp: string;
}

export interface RoomJoinPayload {
  roomId: string;
  mediaState?: Partial<PeerMediaState>;
}

export interface RoomLeavePayload {
  roomId: string;
}

export interface RoomPeersPayload {
  roomId: string;
  peers: RoomPeerInfo[];
}

export interface RoomPeerJoinedPayload {
  roomId: string;
  peer: RoomPeerInfo;
}

export interface RoomPeerLeftPayload {
  roomId: string;
  socketId: string;
  userId: string;
}

export interface WebRTCOfferPayload {
  toSocketId: string;
  roomId?: string;
  offer: unknown;
}

export interface WebRTCAnswerPayload {
  toSocketId: string;
  roomId?: string;
  answer: unknown;
}

export interface WebRTCIceCandidatePayload {
  toSocketId: string;
  roomId?: string;
  candidate: unknown;
}

export interface WebRTCRelayedOfferPayload {
  fromSocketId: string;
  fromUserId: string;
  roomId?: string;
  offer: unknown;
}

export interface WebRTCRelayedAnswerPayload {
  fromSocketId: string;
  fromUserId: string;
  roomId?: string;
  answer: unknown;
}

export interface WebRTCRelayedIceCandidatePayload {
  fromSocketId: string;
  fromUserId: string;
  roomId?: string;
  candidate: unknown;
}

export interface RoomMediaStatePayload extends Partial<PeerMediaState> {
  roomId: string;
}

export interface RoomPeerStatePayload extends PeerMediaState {
  roomId: string;
  socketId: string;
  userId: string;
}

export interface RoomChatPayload {
  roomId: string;
  text: string;
}

export interface RoomChatMessagePayload {
  id: string;
  roomId: string;
  userId: string;
  name: string;
  text: string;
  timestamp: string;
}

export interface RoomReactionPayload {
  roomId: string;
  emoji: string;
}

export interface RoomReactionBroadcastPayload {
  roomId: string;
  userId: string;
  name: string;
  emoji: string;
  timestamp: string;
}

export interface UserAvatarUpdatedPayload {
  userId: string;
  avatarConfig: AvatarConfig | null;
}

export interface CallsClientToServerEvents {
  "call:invite": (payload: CallInvitePayload) => void;
  "call:accept": (payload: CallAcceptPayload) => void;
  "call:decline": (payload: CallDeclinePayload) => void;
  "call:cancel": (payload: CallCancelPayload) => void;
  "room:join": (payload: RoomJoinPayload) => void;
  "room:leave": (payload: RoomLeavePayload) => void;
  "webrtc:offer": (payload: WebRTCOfferPayload) => void;
  "webrtc:answer": (payload: WebRTCAnswerPayload) => void;
  "webrtc:ice-candidate": (payload: WebRTCIceCandidatePayload) => void;
  "room:media-state": (payload: RoomMediaStatePayload) => void;
  "room:chat": (payload: RoomChatPayload) => void;
  "room:reaction": (payload: RoomReactionPayload) => void;
}

export interface CallsServerToClientEvents {
  "presence:list": (users: PresenceUser[]) => void;
  "presence:updated": (users: PresenceUser[]) => void;
  "rooms:list": (rooms: ActiveRoomSummary[]) => void;
  "rooms:updated": (rooms: ActiveRoomSummary[]) => void;
  "call:incoming": (payload: CallIncomingPayload) => void;
  "call:accepted": (payload: CallAcceptedPayload) => void;
  "call:declined": (payload: CallDeclinedPayload) => void;
  "call:cancelled": (payload: CallCancelledPayload) => void;
  "room:peers": (payload: RoomPeersPayload) => void;
  "room:peer-joined": (payload: RoomPeerJoinedPayload) => void;
  "room:peer-left": (payload: RoomPeerLeftPayload) => void;
  "room:peer-state": (payload: RoomPeerStatePayload) => void;
  "webrtc:offer": (payload: WebRTCRelayedOfferPayload) => void;
  "webrtc:answer": (payload: WebRTCRelayedAnswerPayload) => void;
  "webrtc:ice-candidate": (payload: WebRTCRelayedIceCandidatePayload) => void;
  "room:chat-message": (payload: RoomChatMessagePayload) => void;
  "room:reaction": (payload: RoomReactionBroadcastPayload) => void;
  "user:avatar-updated": (payload: UserAvatarUpdatedPayload) => void;
}
