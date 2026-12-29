import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Disc,
  Download,
  LogIn,
  MonitorCheck,
  MonitorOff,
  Phone,
  Play,
  RefreshCw,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { ActiveRoomSummary, useCalls } from "../contexts/CallsContext";
import { getMemberRoomId } from "../contexts/calls/callTypes";
import CallRoomView from "../components/calls/CallRoomView";
import { Character2D } from "../components/calls/avatar/Character2D";
import { AvatarWardrobeModal } from "../components/calls/avatar/AvatarWardrobeModal";
import { DEFAULT_AVATAR_CONFIG } from "../components/calls/avatar/types";

export default function CallsPage(): React.JSX.Element {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    socketConnected,
    users,
    isLoadingUsers,
    onlineUserIds,
    activeRooms,
    myAvatar,
    updateMyAvatar,
    refreshUsers,
    inCall,
    callNotice,
    clearCallNotice,
    createInstantRoom,
    joinRoom,
    inviteUser,
    preAuthScreenReady,
    lastRecording,
    enablePreAuthScreenRecording,
    disablePreAuthScreenRecording,
    clearLastRecording,
  } = useCalls();

  const [roomCode, setRoomCode] = useState("");
  const [search, setSearch] = useState("");
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [previewRecording, setPreviewRecording] = useState(false);

  // Auto-join room when opening ?room=<code>
  useEffect(() => {
    const queryRoom = searchParams.get("room");
    if (queryRoom && !inCall) {
      joinRoom(queryRoom, "video");
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, inCall, joinRoom, setSearchParams]);

  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);

  const activeRoomsById = useMemo(() => {
    const map = new Map<string, ActiveRoomSummary>();
    for (const room of activeRooms) {
      map.set(room.roomId, room);
    }
    return map;
  }, [activeRooms]);

  const usersById = useMemo(() => {
    const map = new Map<string, (typeof users)[number]>();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const myRoomId = user?.id ? getMemberRoomId(user.id) : null;
  const myRoomInfo = myRoomId ? activeRoomsById.get(myRoomId) : undefined;

  const getRoomDisplayName = (room: ActiveRoomSummary): string => {
    if (room.ownerUserId) {
      if (room.ownerUserId === user?.id) {
        return `Minha Sala (${user.name})`;
      }
      const owner = usersById.get(room.ownerUserId);
      if (owner) {
        return `Sala de ${owner.name}`;
      }
    }
    return `Sala ${room.roomId}`;
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => u.id !== user?.id)
      .filter((u) => {
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.role || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aOnline = onlineSet.has(a.id) ? 1 : 0;
        const bOnline = onlineSet.has(b.id) ? 1 : 0;
        if (aOnline !== bOnline) return bOnline - aOnline;
        return a.name.localeCompare(b.name);
      });
  }, [users, user?.id, search, onlineSet]);

  if (inCall) {
    return <CallRoomView />;
  }

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    joinRoom(roomCode.trim(), "video");
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Relix Chamadas
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                socketConnected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                  : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  socketConnected ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                }`}
              />
              {socketConnected ? "Conectado" : "Reconectando"}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Reuniões em vídeo, voz ou com seu personagem 2D personalizado direto no portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setWardrobeOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <Shirt className="w-4 h-4 text-brand-accent-text dark:text-slate-300" />
            <span>Meu Personagem 2D</span>
          </button>

          {myRoomId && (
            <button
              type="button"
              onClick={() => joinRoom(myRoomId, "video")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Minha Sala</span>
              {myRoomInfo && myRoomInfo.participantCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20">
                  {myRoomInfo.participantCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => createInstantRoom("avatar")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Sala Avatar</span>
          </button>

          <button
            type="button"
            onClick={() => createInstantRoom("video")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground shadow-xs transition-colors cursor-pointer"
          >
            <Video className="w-4 h-4" />
            <span>Nova Sala</span>
          </button>
        </div>
      </div>

      {/* Notice toast */}
      {callNotice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-200 text-sm">
          <span>{callNotice}</span>
          <button
            type="button"
            onClick={clearCallNotice}
            className="p-1 rounded-lg hover:bg-amber-200/50 dark:hover:bg-amber-900/40 cursor-pointer"
            aria-label="Fechar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Automatic call recording (Option 1 default) + optional full-screen capture */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
          preAuthScreenReady
            ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60"
            : "bg-white dark:bg-[#111726] border-slate-200 dark:border-slate-800"
        }`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              preAuthScreenReady
                ? "bg-emerald-500 text-white"
                : "bg-indigo-100 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300"
            }`}
          >
            {preAuthScreenReady ? <MonitorCheck className="w-5 h-5" /> : <Disc className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Gravação automática da chamada
              </h2>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                  preAuthScreenReady
                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                    : "bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
                }`}
              >
                {preAuthScreenReady ? "Modo: Tela inteira (sem compartilhar)" : "Modo: Somente chamada (padrão)"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Toda chamada já grava automaticamente áudio e vídeo da sala sem pedir popup. Se precisar registrar a <strong>tela inteira do computador</strong> (apenas na sua gravação, sem compartilhar com os colegas), libere abaixo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {preAuthScreenReady ? (
            <button
              type="button"
              onClick={disablePreAuthScreenRecording}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
            >
              <MonitorOff className="w-3.5 h-3.5" />
              <span>Voltar para só chamada</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void enablePreAuthScreenRecording()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Disc className="w-3.5 h-3.5" />
              <span>Gravar tela inteira</span>
            </button>
          )}
        </div>
      </div>

      {/* Last recording result */}
      {lastRecording && (
        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/60 dark:bg-indigo-950/20 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Última gravação: {lastRecording.filename}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Modo: {lastRecording.mode === "fullscreen" ? "Tela inteira" : "Somente chamada"} · Duração: {lastRecording.durationSec}s · Tamanho: {(lastRecording.sizeBytes / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewRecording((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{previewRecording ? "Ocultar vídeo" : "Pré-visualizar"}</span>
              </button>
              <a
                href={lastRecording.url}
                download={lastRecording.filename}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar WebM</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setPreviewRecording(false);
                  clearLastRecording();
                }}
                title="Descartar gravação"
                className="p-1.5 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {previewRecording && (
            <video
              src={lastRecording.url}
              controls
              className="w-full max-h-[360px] rounded-xl bg-black border border-slate-700"
            />
          )}
        </div>
      )}

      {/* Top Grid: My Avatar Card + Join Room Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-6 shadow-xs">
          <div className="shrink-0 rounded-2xl overflow-hidden ring-2 ring-slate-200 dark:ring-slate-700 shadow-sm">
            <Character2D config={myAvatar} size={136} />
          </div>
          <div className="flex-1 text-center sm:text-left min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-accent-text dark:text-slate-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Seu visual nas chamadas</span>
            </span>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1 truncate">
              {user?.name || "Colaborador"}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Quando a câmera estiver desligada ou no modo avatar, a equipe verá este personagem 2D reagindo à sua voz.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <button
                type="button"
                onClick={() => setWardrobeOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Shirt className="w-3.5 h-3.5" />
                <span>Personalizar no Armário</span>
              </button>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleJoinByCode}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-xs"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <LogIn className="w-4 h-4 text-brand-accent-text dark:text-slate-300" />
              <span>Entrar por código</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Recebeu um código de sala? Cole abaixo para entrar imediatamente.
            </p>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              placeholder="ex: abc-def-ghi"
              className="mt-4 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-focus-ring"
            />
          </div>
          <button
            type="submit"
            disabled={!roomCode.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-brand-accent hover:bg-brand-accent-hover disabled:opacity-40 disabled:cursor-not-allowed text-brand-accent-foreground transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Entrar na sala</span>
          </button>
        </form>
      </div>

      {/* Open / Active Simultaneous Rooms (always visible) */}
      <section className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/15 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                activeRooms.length > 0 ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
              }`}
            />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Salas abertas ({activeRooms.length})
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Cada membro pode conduzir um atendimento separado ao mesmo tempo
          </span>
        </div>

        {activeRooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-emerald-200 dark:border-emerald-800/50 bg-white/70 dark:bg-[#111726]/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nenhuma sala aberta no momento. Abra sua sala ou entre na sala de um colega abaixo.
            </p>
            {myRoomId && (
              <button
                type="button"
                onClick={() => joinRoom(myRoomId, "video")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 transition-colors cursor-pointer self-start sm:self-auto"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Abrir minha sala</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {activeRooms.map((room) => (
              <div
                key={room.roomId}
                className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-[#111726] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {getRoomDisplayName(room)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {room.participantCount}{" "}
                    {room.participantCount === 1 ? "participante" : "participantes"}:{" "}
                    {room.peers.map((p) => p.name.split(" ")[0]).join(", ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => joinRoom(room.roomId, "video")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Entrar</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Team Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-slate-500 dark:text-slate-400" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Equipe ({filteredUsers.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar colega..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-focus-ring"
              />
            </div>
            <button
              type="button"
              onClick={refreshUsers}
              title="Atualizar lista"
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingUsers ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {isLoadingUsers && filteredUsers.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] p-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Carregando equipe...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] p-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum colega encontrado.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredUsers.map((member) => {
              const isOnline = onlineSet.has(member.id);
              const memberRoomId = getMemberRoomId(member.id);
              const memberRoom = activeRoomsById.get(memberRoomId);
              const inMemberRoomCount = memberRoom?.participantCount ?? 0;
              return (
                <div
                  key={member.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111726] p-4 flex flex-col gap-4 shadow-xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700">
                        <Character2D
                          config={member.avatarConfig || DEFAULT_AVATAR_CONFIG}
                          size={56}
                        />
                      </div>
                      <span
                        title={isOnline ? "Online" : "Offline"}
                        className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#111726] ${
                          isOnline ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {member.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {member.email}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                            isOnline
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-400"
                          }`}
                        >
                          {isOnline ? "Online" : "Offline"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            inMemberRoomCount > 0
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {inMemberRoomCount > 0
                            ? `Em atendimento (${inMemberRoomCount})`
                            : "Sala livre"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => inviteUser(member, "video")}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground transition-colors cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Ligar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => inviteUser(member, "avatar")}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Avatar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => joinRoom(memberRoomId, "video")}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Entrar na sala de {member.name.split(" ")[0]}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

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
