import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Phone, PhoneOff, Sparkles, Video } from "lucide-react";
import { useCalls } from "../../contexts/CallsContext";
import { Character2D } from "./avatar/Character2D";
import { DEFAULT_AVATAR_CONFIG } from "./avatar/types";

function getModeLabel(mode: "video" | "avatar" | "audio"): string {
  switch (mode) {
    case "avatar":
      return "Chamada com Avatar 2D";
    case "audio":
      return "Chamada de voz";
    default:
      return "Chamada de vídeo";
  }
}

export default function IncomingCallNotification(): React.JSX.Element | null {
  const {
    incomingCall,
    acceptIncomingCall,
    declineIncomingCall,
    setIncomingCallHeight,
  } = useCalls();
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!incomingCall || !el) {
      setIncomingCallHeight(0);
      return;
    }

    const updateHeight = () => {
      setIncomingCallHeight(Math.ceil(el.getBoundingClientRect().height));
    };

    updateHeight();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, [incomingCall, setIncomingCallHeight]);

  if (!incomingCall) return null;

  const handleAccept = async () => {
    await acceptIncomingCall();
    navigate("/dashboard/chamadas");
  };

  return (
    <div
      ref={cardRef}
      role="alertdialog"
      aria-live="assertive"
      aria-label={`Chamada recebida de ${incomingCall.fromName}`}
      className="fixed bottom-6 right-6 z-50 w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-[#111726]/95 backdrop-blur-md shadow-2xl p-4 animate-fade-in"
    >
      {/* Pulse accent bar */}
      <div className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-gradient-to-r from-emerald-400 via-brand-accent to-emerald-400 animate-pulse" />

      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <span className="absolute inset-0 rounded-full ring-4 ring-emerald-500/30 animate-ping pointer-events-none" />
          <div className="relative w-14 h-14 rounded-full overflow-hidden ring-2 ring-emerald-500/60 shadow-sm">
            <Character2D
              config={incomingCall.fromAvatarConfig || DEFAULT_AVATAR_CONFIG}
              size={56}
              speaking
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            {incomingCall.mode === "avatar" ? (
              <Sparkles className="w-3 h-3" />
            ) : incomingCall.mode === "audio" ? (
              <Phone className="w-3 h-3" />
            ) : (
              <Video className="w-3 h-3" />
            )}
            <span>{getModeLabel(incomingCall.mode)}</span>
          </p>
          <p className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
            {incomingCall.fromName}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            Chamando você agora...
          </p>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => declineIncomingCall()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-800/70 transition-colors cursor-pointer"
        >
          <PhoneOff className="w-3.5 h-3.5" />
          <span>Recusar</span>
        </button>

        <button
          type="button"
          onClick={handleAccept}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Aceitar</span>
        </button>
      </div>
    </div>
  );
}
