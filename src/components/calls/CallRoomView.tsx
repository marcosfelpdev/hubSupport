import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Disc,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Pin,
  Send,
  Shirt,
  Smile,
  Sparkles,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useCalls, RemotePeerState } from "../../contexts/CallsContext";
import { Character2D } from "./avatar/Character2D";
import { AvatarConfig } from "./avatar/types";
import { AvatarWardrobeModal } from "./avatar/AvatarWardrobeModal";

const REACTION_EMOJIS = ["👍", "👏", "❤️", "😂", "🎉"];

interface ParticipantTileData {
  key: string;
  userId: string;
  name: string;
  isLocal: boolean;
  avatarConfig: AvatarConfig;
  stream: MediaStream | null;
  micMuted: boolean;
  camOff: boolean;
  avatarMode: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  speaking: boolean;
}

interface ParticipantTileProps {
  participant: ParticipantTileData;
  pinned: boolean;
  large?: boolean;
  onTogglePin: () => void;
}

const ParticipantTile: React.FC<ParticipantTileProps> = ({
  participant,
  pinned,
  large = false,
  onTogglePin,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const hasVideoTrack = Boolean(
    participant.stream &&
      participant.stream.getVideoTracks().some((t) => t.readyState === "live" && t.enabled)
  );
  const showVideo =
    hasVideoTrack && (participant.screenSharing || (!participant.camOff && !participant.avatarMode));

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.srcObject !== participant.stream) {
      el.srcObject = participant.stream;
    }
  }, [participant.stream, showVideo]);

  return (
    <div
      onClick={onTogglePin}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onTogglePin();
        }
      }}
      title={pinned ? "Desafixar participante" : "Fixar em destaque"}
      className={`group relative overflow-hidden rounded-2xl border bg-slate-900/90 transition-all cursor-pointer select-none flex items-center justify-center ${
        participant.speaking
          ? "border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg shadow-emerald-500/10"
          : "border-slate-700/70 hover:border-slate-500/80"
      } ${large ? "min-h-[340px] md:min-h-[420px]" : "min-h-[200px] md:min-h-[240px]"}`}
    >
      {/* Hidden audio element for remote peer even when avatar mode is shown */}
      {showVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={participant.isLocal}
          className={`w-full h-full object-cover ${
            participant.isLocal && !participant.screenSharing ? "scale-x-[-1]" : ""
          }`}
        />
      ) : (
        <>
          {!participant.isLocal && participant.stream && (
            <video ref={videoRef} autoPlay playsInline className="hidden" />
          )}
          <div className="relative flex flex-col items-center justify-center w-full h-full bg-gradient-to-br from-slate-800 via-slate-900 to-[#0d1322] p-4">
            <div
              className={`rounded-full overflow-hidden shadow-xl transition-transform duration-200 ${
                participant.speaking ? "scale-105" : "scale-100"
              }`}
            >
              <Character2D
                config={participant.avatarConfig}
                size={large ? 220 : 148}
                speaking={participant.speaking}
                label={participant.name}
              />
            </div>
          </div>
        </>
      )}

      {/* Top badges */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5">
          {participant.handRaised && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500 text-slate-950 text-[11px] font-bold shadow-md animate-bounce">
              <Hand className="w-3.5 h-3.5" />
              <span>Mão levantada</span>
            </span>
          )}
          {participant.screenSharing && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-accent text-brand-accent-foreground text-[11px] font-semibold shadow-md">
              <MonitorUp className="w-3 h-3" />
              <span>Apresentando</span>
            </span>
          )}
        </div>

        <span
          className={`p-1.5 rounded-full bg-black/55 backdrop-blur-xs text-white transition-opacity ${
            pinned ? "opacity-100 text-emerald-400" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <Pin className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Bottom name bar */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-sm border border-white/10 text-white text-xs font-medium max-w-[85%]">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              participant.speaking
                ? "bg-emerald-400 animate-pulse"
                : participant.micMuted
                  ? "bg-rose-400"
                  : "bg-slate-400"
            }`}
          />
          <span className="truncate">
            {participant.name}
            {participant.isLocal ? " (Você)" : ""}
          </span>
          {participant.avatarMode && !participant.screenSharing && (
            <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
          )}
        </div>

        {participant.micMuted && (
          <span
            title="Microfone silenciado"
            className="p-1.5 rounded-full bg-rose-600/90 text-white shadow-sm"
          >
            <MicOff className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  );
};

export default function CallRoomView(): React.JSX.Element {
  const { user } = useAuth();
  const {
    users,
    activeRoomId,
    myAvatar,
    updateMyAvatar,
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
    mediaWarning,
    clearMediaWarning,
    outgoingCall,
    cancelOutgoingCall,
    toggleMic,
    toggleCam,
    toggleAvatarMode,
    toggleScreenShare,
    toggleHandRaise,
    sendChatMessage,
    sendReaction,
    leaveRoom,
    isAutoRecordingCall,
    autoRecordMode,
    autoRecordDurationSec,
    preAuthScreenReady,
    enablePreAuthScreenRecording,
    disablePreAuthScreenRecording,
  } = useCalls();

  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<"chat" | "participants" | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [reactionsOpen, setReactionsOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setChatOpenState(drawerTab === "chat");
    return () => setChatOpenState(false);
  }, [drawerTab, setChatOpenState]);

  useEffect(() => {
    if (drawerTab === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, drawerTab]);

  const roomDisplayTitle = useMemo(() => {
    if (!activeRoomId) return "";
    if (activeRoomId.startsWith("sala-")) {
      const ownerId = activeRoomId.slice(5);
      if (ownerId === user?.id) {
        return `Minha Sala (${user.name})`;
      }
      const owner = users.find((u) => u.id === ownerId);
      if (owner) {
        return `Sala de ${owner.name}`;
      }
    }
    return activeRoomId;
  }, [activeRoomId, user?.id, user?.name, users]);

  const participants = useMemo<ParticipantTileData[]>(() => {
    const localTile: ParticipantTileData = {
      key: "__local__",
      userId: user?.id || "__local__",
      name: user?.name || "Você",
      isLocal: true,
      avatarConfig: myAvatar,
      stream: screenSharing && localScreenStream ? localScreenStream : localStream,
      micMuted,
      camOff,
      avatarMode,
      screenSharing,
      handRaised,
      speaking: localSpeaking,
    };

    const remoteTiles: ParticipantTileData[] = peers.map((peer: RemotePeerState) => ({
      key: peer.socketId,
      userId: peer.userId,
      name: peer.name,
      isLocal: false,
      avatarConfig: peer.avatarConfig,
      stream: peer.stream,
      micMuted: peer.micMuted,
      camOff: peer.camOff,
      avatarMode: peer.avatarMode,
      screenSharing: peer.screenSharing,
      handRaised: peer.handRaised,
      speaking: peer.speaking,
    }));

    return [localTile, ...remoteTiles];
  }, [
    user,
    myAvatar,
    localStream,
    localScreenStream,
    screenSharing,
    micMuted,
    camOff,
    avatarMode,
    handRaised,
    localSpeaking,
    peers,
  ]);

  const pinnedParticipant = pinnedKey
    ? participants.find((p) => p.key === pinnedKey) || null
    : null;
  const secondaryParticipants = pinnedParticipant
    ? participants.filter((p) => p.key !== pinnedParticipant.key)
    : participants;

  const gridClass = useMemo(() => {
    const count = participants.length;
    if (count === 1) return "grid-cols-1 max-w-3xl mx-auto w-full";
    if (count === 2) return "grid-cols-1 md:grid-cols-2";
    if (count <= 4) return "grid-cols-1 sm:grid-cols-2";
    return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";
  }, [participants.length]);

  const handleCopyLink = async () => {
    if (!activeRoomId) return;
    const url = `${window.location.origin}/dashboard/chamadas?room=${encodeURIComponent(activeRoomId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendChatMessage(chatInput);
    setChatInput("");
  };

  const toggleDrawer = (tab: "chat" | "participants") => {
    setDrawerTab((prev) => (prev === tab ? null : tab));
  };

  return (
    <div className="relative h-full min-h-[calc(100vh-4rem)] flex flex-col bg-[#0b101b] text-white overflow-hidden">
      {/* Top status bar */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-slate-800/80 bg-[#0d1422]/90 backdrop-blur-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Ao vivo</span>
          </span>
          {isAutoRecordingCall && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-semibold shrink-0">
              <Disc className="w-3.5 h-3.5 animate-pulse text-rose-400" />
              <span className="font-mono">
                REC {autoRecordMode === "fullscreen" ? "TELA " : "CALL "}
                {String(Math.floor(autoRecordDurationSec / 60)).padStart(2, "0")}:
                {String(autoRecordDurationSec % 60).padStart(2, "0")}
              </span>
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              Sala: <span className="font-mono text-slate-300">{roomDisplayTitle}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {preAuthScreenReady ? (
            <button
              type="button"
              onClick={disablePreAuthScreenRecording}
              title="A captura da tela inteira é apenas para sua gravação local (não é compartilhada na sala)."
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-medium text-emerald-200 transition-colors cursor-pointer"
            >
              <Disc className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Gravação: Tela inteira</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void enablePreAuthScreenRecording()}
              title="Libera a captura da tela inteira apenas para a gravação local (sem compartilhar com a equipe)."
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <Disc className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden sm:inline">Gravar tela inteira</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copiedLink ? "Link copiado!" : "Copiar link"}</span>
          </button>
        </div>
      </div>

      {/* Outgoing call waiting strip */}
      {outgoingCall && (
        <div className="shrink-0 px-4 sm:px-6 py-2 bg-brand-accent/20 border-b border-brand-accent/30 flex items-center justify-between gap-3 text-xs">
          <span className="text-slate-100 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            Chamando <strong>{outgoingCall.toUser.name}</strong>...
          </span>
          <button
            type="button"
            onClick={cancelOutgoingCall}
            className="px-2.5 py-1 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white font-semibold transition-colors cursor-pointer"
          >
            Cancelar convite
          </button>
        </div>
      )}

      {/* Media warning notice */}
      {mediaWarning && (
        <div className="shrink-0 mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>{mediaWarning}</span>
          </span>
          <button
            type="button"
            onClick={clearMediaWarning}
            className="p-1 hover:bg-white/10 rounded-lg cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Stage + Optional Drawer */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Main video / avatar stage */}
        <div className="flex-1 min-w-0 relative overflow-y-auto p-4 sm:p-6 flex flex-col justify-center">
          {/* Floating emoji reactions */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
            {reactions.map((r) => (
              <div
                key={r.id}
                style={{ left: `${r.offsetX}%` }}
                className="absolute bottom-8 flex flex-col items-center animate-bounce"
              >
                <span className="text-4xl drop-shadow-lg">{r.emoji}</span>
                <span className="mt-1 px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-medium text-white">
                  {r.name}
                </span>
              </div>
            ))}
          </div>

          {pinnedParticipant ? (
            <div className="flex flex-col gap-4 h-full">
              <div className="flex-1 min-h-0">
                <ParticipantTile
                  participant={pinnedParticipant}
                  pinned
                  large
                  onTogglePin={() => setPinnedKey(null)}
                />
              </div>
              {secondaryParticipants.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {secondaryParticipants.map((p) => (
                    <ParticipantTile
                      key={p.key}
                      participant={p}
                      pinned={false}
                      onTogglePin={() => setPinnedKey(p.key)}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className={`grid gap-4 ${gridClass}`}>
              {participants.map((p) => (
                <ParticipantTile
                  key={p.key}
                  participant={p}
                  pinned={false}
                  large={participants.length <= 2}
                  onTogglePin={() => setPinnedKey(p.key)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Slide-in right drawer */}
        {drawerTab && (
          <aside className="w-80 max-w-[85vw] shrink-0 border-l border-slate-800 bg-[#111726] flex flex-col animate-fade-in z-30">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setDrawerTab("chat")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    drawerTab === "chat" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab("participants")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    drawerTab === "participants" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Pessoas ({participants.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar painel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {drawerTab === "chat" ? (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      Nenhuma mensagem ainda. Diga oi para a equipe!
                    </p>
                  ) : (
                    chatMessages.map((msg) => {
                      const isMe = msg.userId === user?.id;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                        >
                          <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                            {isMe ? "Você" : msg.name}
                          </span>
                          <div
                            className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                              isMe
                                ? "bg-brand-accent text-brand-accent-foreground"
                                : "bg-slate-800 text-slate-100"
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="p-3 border-t border-slate-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Escreva uma mensagem..."
                    className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-focus-ring"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar mensagem"
                    className="p-2 rounded-xl bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {participants.map((p) => (
                  <div
                    key={p.key}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80"
                  >
                    <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 ring-1 ring-slate-700">
                      <Character2D config={p.avatarConfig} size={40} speaking={p.speaking} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white truncate">
                        {p.name}
                        {p.isLocal ? " (Você)" : ""}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {p.screenSharing
                          ? "Compartilhando tela"
                          : p.avatarMode
                            ? "Modo Avatar 2D"
                            : "Câmera ativa"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {p.handRaised && <Hand className="w-3.5 h-3.5 text-amber-400" />}
                      {p.micMuted ? (
                        <MicOff className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Google Meet-style bottom toolbar */}
      <div className="shrink-0 px-4 py-3 border-t border-slate-800/80 bg-[#0d1422]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
          {/* Mic */}
          <button
            type="button"
            onClick={toggleMic}
            title={micMuted ? "Ativar microfone" : "Silenciar microfone"}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              micMuted
                ? "bg-rose-600 hover:bg-rose-700 text-white"
                : "bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
            }`}
          >
            {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* Camera */}
          <button
            type="button"
            onClick={toggleCam}
            title={camOff ? "Ligar câmera" : "Desligar câmera"}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              camOff
                ? "bg-rose-600 hover:bg-rose-700 text-white"
                : "bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
            }`}
          >
            {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
          </button>

          {/* Avatar Mode */}
          <button
            type="button"
            onClick={toggleAvatarMode}
            title={avatarMode ? "Sair do modo Avatar 2D" : "Usar meu Personagem 2D"}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
              avatarMode
                ? "bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400"
                : "bg-slate-800 hover:bg-slate-700 text-white border-slate-700"
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </button>

          {/* Screen Share */}
          <button
            type="button"
            onClick={toggleScreenShare}
            title={screenSharing ? "Parar compartilhamento" : "Compartilhar tela"}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
              screenSharing
                ? "bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground border-brand-accent"
                : "bg-slate-800 hover:bg-slate-700 text-white border-slate-700"
            }`}
          >
            <MonitorUp className="w-5 h-5" />
          </button>

          {/* Raise Hand */}
          <button
            type="button"
            onClick={toggleHandRaise}
            title={handRaised ? "Abaixar mão" : "Levantar mão"}
            className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
              handRaised
                ? "bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400"
                : "bg-slate-800 hover:bg-slate-700 text-white border-slate-700"
            }`}
          >
            <Hand className="w-5 h-5" />
          </button>

          {/* Emoji Reactions */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setReactionsOpen((prev) => !prev)}
              title="Reações"
              className="w-11 h-11 rounded-full flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all cursor-pointer"
            >
              <Smile className="w-5 h-5" />
            </button>
            {reactionsOpen && (
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1.5 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl z-40">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      sendReaction(emoji);
                      setReactionsOpen(false);
                    }}
                    className="w-9 h-9 rounded-xl hover:bg-slate-800 text-xl flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Wardrobe */}
          <button
            type="button"
            onClick={() => setWardrobeOpen(true)}
            title="Armário do Personagem 2D"
            className="w-11 h-11 rounded-full flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 transition-all cursor-pointer"
          >
            <Shirt className="w-5 h-5" />
          </button>

          {/* Chat */}
          <button
            type="button"
            onClick={() => toggleDrawer("chat")}
            title="Chat da chamada"
            className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
              drawerTab === "chat"
                ? "bg-white text-slate-900 border-white"
                : "bg-slate-800 hover:bg-slate-700 text-white border-slate-700"
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            {unreadChatCount > 0 && drawerTab !== "chat" && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadChatCount}
              </span>
            )}
          </button>

          {/* Participants */}
          <button
            type="button"
            onClick={() => toggleDrawer("participants")}
            title="Participantes"
            className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer border ${
              drawerTab === "participants"
                ? "bg-white text-slate-900 border-white"
                : "bg-slate-800 hover:bg-slate-700 text-white border-slate-700"
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-600 text-white text-[10px] font-bold flex items-center justify-center">
              {participants.length}
            </span>
          </button>

          {/* Leave call */}
          <button
            type="button"
            onClick={leaveRoom}
            title="Sair da chamada"
            className="h-11 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs inline-flex items-center gap-2 transition-colors cursor-pointer ml-1"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Mid-call Wardrobe Modal */}
      <AvatarWardrobeModal
        isOpen={wardrobeOpen}
        initialConfig={myAvatar}
        onClose={() => setWardrobeOpen(false)}
        onSave={updateMyAvatar}
        userName={user?.name}
      />
    </div>
  );
}
