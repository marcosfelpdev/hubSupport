import { Link } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import { useScreenRecording } from "@/contexts/ScreenRecordingContext";
import { resolveApiUrl } from "@/services/api";

interface User {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  avatarUrl?: string | null;
}

export default function TopBar({ user }: { user: User }) {
  const { isRecording } = useScreenRecording();

  const initials = user.name
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <header className="h-14 sticky top-0 z-30 bg-white/80 dark:bg-[#0b0f19]/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between px-6 shrink-0 transition-colors">
      {/* Esquerda / Centro: Indicadores e Busca rápida */}
      <div className="flex items-center gap-3">
        {/* Indicador discreto da equipe técnica */}
        {user.role === "TECHNICIAN" && (
          <span className="bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60 rounded-full px-2.5 py-1 text-xs font-medium flex items-center gap-1.5 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse" />
            Equipe Técnica Online
          </span>
        )}

        {/* Indicador de Gravação ativa */}
        {isRecording && (
          <span className="bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 rounded-full px-2.5 py-1 text-xs font-medium flex items-center gap-1.5 shadow-2xs animate-pulse">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            Gravação em andamento
          </span>
        )}
      </div>

      {/* Direita: Notificações e Perfil */}
      <div className="flex items-center gap-3">
        {/* Notificações do sistema acessível para todos os usuários */}
        <NotificationBell />

        {/* Separador sutil */}
        <div className="h-6 w-px bg-slate-200 dark:bg-slate-800" />

        {/* Perfil Mini (link para o perfil) */}
        <Link
          to={isRecording ? "#" : "/dashboard/perfil"}
          onClick={(e) => {
            if (isRecording) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          title={
            isRecording
              ? "Finalize a gravação de tela antes de acessar o perfil"
              : "Abrir meu perfil"
          }
          className={`flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl transition-colors ${
            isRecording
              ? "opacity-50 cursor-not-allowed"
              : "hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
          }`}
        >
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-2xs overflow-hidden shrink-0 ${
              user.avatarUrl
                ? "bg-slate-200 dark:bg-slate-800"
                : user.role === "ADMIN"
                ? "bg-gradient-to-br from-amber-500 to-amber-600"
                : user.role === "MANAGER"
                ? "bg-gradient-to-br from-purple-500 to-purple-600"
                : user.role === "TECHNICIAN"
                ? "bg-gradient-to-br from-sky-500 to-sky-600"
                : "bg-gradient-to-br from-indigo-500 to-indigo-600"
            }`}
          >
            {user.avatarUrl ? (
              <img
                src={resolveApiUrl(user.avatarUrl)}
                alt={user.name || "Avatar"}
                className="w-full h-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight truncate max-w-[120px]">
              {user.name || "Usuário"}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
              {user.role === "ADMIN"
                ? "Administrador"
                : user.role === "MANAGER"
                ? "Gestor"
                : user.role === "TECHNICIAN"
                ? "Técnico"
                : user.role === "SUPPORT"
                ? "Suporte"
                : "Colaborador"}
            </p>
          </div>
        </Link>
      </div>
    </header>
  );
}
