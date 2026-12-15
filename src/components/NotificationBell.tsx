import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useScreenRecording } from "@/contexts/ScreenRecordingContext";
import { api, NotificationItem } from "@/services/api";

function formatRelativeTime(date: Date | string) {
  const now = new Date();
  const past = new Date(date);
  const diffInMs = now.getTime() - past.getTime();
  const diffInMinutes = Math.floor(diffInMs / 60000);

  if (diffInMinutes < 1) return "agora mesmo";
  if (diffInMinutes < 60) return `há ${diffInMinutes}min`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `há ${diffInHours}h`;
  const diffInDays = Math.floor(diffInHours / 24);
  return `há ${diffInDays}d`;
}

const ALERTED_MEETINGS_STORAGE_KEY = "hubsupport:alerted_meeting_notifications";
let sharedAudioContext: AudioContext | null = null;

function isAgendaNotification(item: NotificationItem): boolean {
  const title = item.title.toLowerCase();
  return title.includes("reunião") || title.includes("agenda") || title.includes("lembrete");
}

function getSharedAudioContext(): AudioContext | null {
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new AudioContextClass();
  }
  return sharedAudioContext;
}

function unlockAudioContext(): void {
  const ctx = getSharedAudioContext();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  peakGain: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const startTime = ctx.currentTime + startOffset;

  osc.type = "sine";
  osc.frequency.setValueAtTime(frequency, startTime);

  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration);
}

// Reproduz som de notificação (para reuniões usa alerta duplo de 3 tons harmônicos)
async function playNotificationSound(isMeeting = false) {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      await ctx.resume();
    }

    if (isMeeting) {
      // Alerta sonoro mais evidente para reuniões (E5 -> A5 -> C#6, repetido 2x)
      const notes = [
        { freq: 659.25, offset: 0, dur: 0.25 },
        { freq: 880, offset: 0.12, dur: 0.28 },
        { freq: 1108.73, offset: 0.24, dur: 0.36 },
        { freq: 659.25, offset: 0.65, dur: 0.25 },
        { freq: 880, offset: 0.77, dur: 0.28 },
        { freq: 1108.73, offset: 0.89, dur: 0.45 },
      ];
      for (const note of notes) {
        playTone(ctx, note.freq, note.offset, note.dur, 0.35);
      }
      return;
    }

    playTone(ctx, 659.25, 0, 0.28, 0.25);
    playTone(ctx, 880, 0.08, 0.42, 0.3);
  } catch (err) {
    console.warn("Não foi possível reproduzir som de notificação:", err);
  }
}

function loadAlertedMeetingIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(ALERTED_MEETINGS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((id) => typeof id === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function saveAlertedMeetingIds(ids: Set<string>): void {
  try {
    sessionStorage.setItem(ALERTED_MEETINGS_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-50)));
  } catch {
    // ignore storage errors
  }
}

export default function NotificationBell() {
  const { isRecording } = useScreenRecording();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeMeetingAlert, setActiveMeetingAlert] = useState<NotificationItem | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const alertedMeetingIdsRef = useRef<Set<string>>(loadAlertedMeetingIds());
  const isInitialLoadRef = useRef(true);
  const navigate = useNavigate();

  // Desbloqueia o AudioContext na primeira interação do usuário para evitar bloqueio de autoplay
  useEffect(() => {
    const handleGesture = () => unlockAudioContext();
    window.addEventListener("pointerdown", handleGesture, { passive: true });
    window.addEventListener("keydown", handleGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleGesture);
      window.removeEventListener("keydown", handleGesture);
    };
  }, []);

  async function fetchNotifications(isFirst = false) {
    try {
      const data = await api.notifications.getAll();
      if (data) {
        const count = data.unreadCount;
        const list = data.notifications;

        if (isFirst || isInitialLoadRef.current) {
          list.forEach((n) => seenIdsRef.current.add(n.id));
          const pendingMeeting = list.find(
            (n) => !n.read && isAgendaNotification(n) && !alertedMeetingIdsRef.current.has(n.id)
          );
          if (pendingMeeting) {
            alertedMeetingIdsRef.current.add(pendingMeeting.id);
            saveAlertedMeetingIds(alertedMeetingIdsRef.current);
            setActiveMeetingAlert(pendingMeeting);
            void playNotificationSound(true);
          }
        } else {
          const newUnread = list.filter((n) => !n.read && !seenIdsRef.current.has(n.id));
          list.forEach((n) => seenIdsRef.current.add(n.id));

          if (newUnread.length > 0) {
            const newMeeting = newUnread.find(
              (n) => isAgendaNotification(n) && !alertedMeetingIdsRef.current.has(n.id)
            );
            if (newMeeting) {
              alertedMeetingIdsRef.current.add(newMeeting.id);
              saveAlertedMeetingIds(alertedMeetingIdsRef.current);
              setActiveMeetingAlert(newMeeting);
              void playNotificationSound(true);
            } else {
              void playNotificationSound(false);
            }
          }
        }

        setNotifications(list);
        setUnreadCount(count);
        isInitialLoadRef.current = false;
      }
    } catch (err) {
      console.error("Erro ao carregar notificações:", err);
    }
  }

  // Polling a cada 10 segundos para atualização em tempo real
  useEffect(() => {
    fetchNotifications(true);
    const interval = setInterval(() => {
      fetchNotifications(false);
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Fechar ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleNotificationClick(item: NotificationItem) {
    if (isRecording) {
      alert("Uma gravação de tela está em andamento. Finalize a gravação antes de navegar.");
      return;
    }

    if (!item.read) {
      await api.notifications.markAsRead(item.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
    setIsOpen(false);

    if (item.workLogId) {
      navigate(`/dashboard/tecnico?id=${item.workLogId}`);
    } else if (isAgendaNotification(item)) {
      navigate(`/dashboard/calendario`);
    } else {
      navigate(`/dashboard`);
    }
  }

  async function handleMarkAllAsRead() {
    setLoading(true);
    await api.notifications.markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    setLoading(false);
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Botão de Sino */}
      <button
        id="btn-notifications-bell"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notificações"
        className={`relative w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
          isOpen
            ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700"
            : "bg-white dark:bg-slate-900/60 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 shadow-2xs"
        }`}
      >
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>

        {/* Badge contador */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0b0f19] shadow-xs animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown de Notificações */}
      {isOpen && (
        <div className="animate-fade-in absolute top-[calc(100%+8px)] right-0 w-88 max-h-[480px] bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 flex flex-col overflow-hidden">
          {/* Header do Dropdown */}
          <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-[#161f33]/80">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                Notificações
              </span>
              {unreadCount > 0 && (
                <span className="bg-brand-highlight-bg dark:bg-indigo-950/60 text-brand-highlight-text dark:text-indigo-300 text-[11px] font-semibold px-2 py-0.5 rounded-full border border-brand-highlight-border/60 dark:border-indigo-800/60">
                  {unreadCount} nova{unreadCount > 1 ? "s" : ""}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Testar som de notificação"
                onClick={(e) => {
                  e.stopPropagation();
                  playNotificationSound();
                }}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-xs flex items-center gap-1 px-1.5 py-0.5 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <svg
                  className="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
                <span>Som</span>
              </button>

              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  disabled={loading}
                  className="text-xs font-medium text-brand-highlight-dot dark:text-indigo-400 hover:text-brand-highlight-text dark:hover:text-indigo-300 px-1.5 py-0.5 rounded-md hover:bg-brand-highlight-bg dark:hover:bg-indigo-950/50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Marcar lidas
                </button>
              )}
            </div>
          </div>

          {/* Lista de Notificações */}
          <div className="overflow-y-auto max-h-[380px] p-2 flex flex-col gap-1.5">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center text-slate-400 dark:text-slate-500 text-xs">
                <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800/60 flex items-center justify-center mx-auto mb-2 text-slate-400 dark:text-slate-500">
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </div>
                Nenhuma notificação no momento
              </div>
            ) : (
              notifications.map((item) => {
                const isAgendaReminder = isAgendaNotification(item);

                return (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    className={`p-3 rounded-xl cursor-pointer transition-all flex gap-3 items-start border ${
                      item.read
                        ? "bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50 border-transparent text-slate-600 dark:text-slate-400"
                        : "bg-brand-highlight-bg-soft dark:bg-indigo-950/30 hover:bg-brand-highlight-bg dark:hover:bg-indigo-950/50 border-brand-highlight-border/40 dark:border-indigo-900/50 text-slate-900 dark:text-white"
                    }`}
                  >
                    {/* Ícone de status */}
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isAgendaReminder
                          ? "bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300"
                          : item.workLog?.technicalAction
                          ? "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                          : "bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300"
                      }`}
                    >
                      {isAgendaReminder ? (
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                          <line x1="16" y1="2" x2="16" y2="6" />
                          <line x1="8" y1="2" x2="8" y2="6" />
                          <line x1="3" y1="10" x2="21" y2="10" />
                        </svg>
                      ) : item.workLog?.technicalAction ? (
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="3" />
                          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                      ) : (
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="9" y1="18" x2="15" y2="18" />
                          <line x1="10" y1="22" x2="14" y2="22" />
                          <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
                        </svg>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs truncate leading-snug ${
                            item.read ? "font-medium text-slate-700 dark:text-slate-300" : "font-semibold text-slate-900 dark:text-white"
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>

                      {item.workLog && (
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-medium">
                            {item.workLog.clientOrOffice}
                          </span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                              item.workLog.status === "Solucionado"
                                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50"
                                : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50"
                            }`}
                          >
                            {item.workLog.status}
                          </span>
                        </div>
                      )}
                    </div>

                    {!item.read && (
                      <span className="w-2 h-2 rounded-full bg-brand-highlight-dot dark:bg-indigo-600 shrink-0 mt-1" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Aviso flutuante para notificação de reunião junto do alerta sonoro */}
      {activeMeetingAlert && (
        <div
          role="alert"
          className="fixed top-16 right-6 z-50 w-96 max-w-[calc(100vw-2rem)] bg-white dark:bg-[#111726] border border-purple-300 dark:border-purple-700/70 rounded-2xl shadow-2xl p-4 flex items-start gap-3 animate-fade-in"
        >
          <div className="w-9 h-9 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
              {activeMeetingAlert.title}
            </p>
            <p className="text-sm text-slate-700 dark:text-slate-200 mt-1 leading-snug">
              {activeMeetingAlert.message}
            </p>
            <div className="flex items-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => {
                  const alertItem = activeMeetingAlert;
                  setActiveMeetingAlert(null);
                  void handleNotificationClick(alertItem);
                }}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white transition-colors cursor-pointer"
              >
                Abrir Agenda
              </button>
              <button
                type="button"
                onClick={() => setActiveMeetingAlert(null)}
                className="text-xs font-medium px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Dispensar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
