import React, { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  api,
  UserProfilePageData,
  resolveApiUrl,
} from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import {
  User,
  MapPin,
  Cake,
  Building2,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Pencil,
  MessageSquare,
  Kanban,
  Calendar,
  Activity,
  CheckCircle2,
  Clock,
  ArrowRight,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";

const ROLE_META: Record<
  string,
  { label: string; badgeClass: string; avatarGradient: string }
> = {
  ADMIN: {
    label: "Administrador",
    badgeClass:
      "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60",
    avatarGradient: "from-amber-500 to-amber-600",
  },
  MANAGER: {
    label: "Gestor",
    badgeClass:
      "bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/60",
    avatarGradient: "from-purple-500 to-purple-600",
  },
  TECHNICIAN: {
    label: "Técnico",
    badgeClass:
      "bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/60",
    avatarGradient: "from-sky-500 to-sky-600",
  },
  SUPPORT: {
    label: "Suporte",
    badgeClass:
      "bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border-cyan-200/80 dark:border-cyan-800/60",
    avatarGradient: "from-cyan-500 to-cyan-600",
  },
  USER: {
    label: "Colaborador",
    badgeClass:
      "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    avatarGradient: "from-indigo-500 to-indigo-600",
  },
};

function getRoleMeta(role?: string | null) {
  return ROLE_META[role || "USER"] || ROLE_META.USER;
}

function getInitials(name?: string | null) {
  if (!name?.trim()) return "U";
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatBirthDate(birthDate?: string | null): string {
  if (!birthDate) return "Não informado";
  const parts = birthDate.split("-");
  if (parts.length !== 3) return birthDate;
  const [year, month, day] = parts.map(Number);
  if (!year || !month || !day) return birthDate;
  const date = new Date(year, month - 1, day);
  if (isNaN(date.getTime())) return birthDate;
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatShortDate(dateValue?: string | null): string {
  if (!dateValue) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    const [y, m, d] = dateValue.split("-");
    return `${d}/${m}/${y}`;
  }
  const d = new Date(dateValue);
  if (isNaN(d.getTime())) return dateValue;
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizeText(s?: string | null): string {
  return (s || "").toLowerCase().trim();
}

function matchesWorkLogBucket(status: string, bucket: string): boolean {
  if (bucket === "all") return true;
  const n = normalizeText(status);
  if (bucket === "solved") {
    return (
      n === "solucionado" ||
      n === "finalizadas" ||
      n === "finalizado" ||
      n === "concluído" ||
      n === "concluido"
    );
  }
  if (bucket === "realizado") return n === "realizado";
  if (bucket === "inProgress") return n === "em andamento" || n === "em progresso";
  if (bucket === "waiting") {
    return (
      n === "aguardando reunião" ||
      n === "aguardando reuniao" ||
      n === "backlog" ||
      n === "pendências" ||
      n === "pendencias" ||
      n === "validação" ||
      n === "validacao" ||
      n === "em validação" ||
      n === "em validacao"
    );
  }
  return true;
}

function matchesKanbanBucket(toStatus: string, bucket: string): boolean {
  if (bucket === "all") return true;
  const n = normalizeText(toStatus);
  if (bucket === "finalizadas") {
    return (
      n === "solucionado" ||
      n === "finalizadas" ||
      n === "finalizado" ||
      n === "concluído" ||
      n === "concluido"
    );
  }
  if (bucket === "validacao") {
    return (
      n === "validação" ||
      n === "validacao" ||
      n === "em validação" ||
      n === "em validacao"
    );
  }
  if (bucket === "emProgresso") return n === "em progresso" || n === "em andamento";
  if (bucket === "pendencias") {
    return (
      n === "pendências" ||
      n === "pendencias" ||
      n === "aguardando reunião" ||
      n === "aguardando reuniao"
    );
  }
  if (bucket === "backlog") {
    return (
      !matchesKanbanBucket(toStatus, "finalizadas") &&
      !matchesKanbanBucket(toStatus, "validacao") &&
      !matchesKanbanBucket(toStatus, "emProgresso") &&
      !matchesKanbanBucket(toStatus, "pendencias")
    );
  }
  return true;
}

interface SegmentedStage {
  key: string;
  label: string;
  count: number;
}

interface SegmentedStatStripProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  stages: SegmentedStage[];
  activeKey: string;
  onSelect: (key: string) => void;
  expanded: boolean;
  onToggleExpand: () => void;
  hasItems: boolean;
  children?: React.ReactNode;
}

function SegmentedStatStrip({
  title,
  subtitle,
  icon,
  stages,
  activeKey,
  onSelect,
  expanded,
  onToggleExpand,
  hasItems,
  children,
}: SegmentedStatStripProps) {
  const maxStage = Math.max(...stages.map((s) => s.count), 1);

  return (
    <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs transition-colors">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-brand-highlight-bg dark:bg-slate-800/90 border border-brand-highlight-border/40 dark:border-slate-700 text-brand-highlight-text dark:text-indigo-300 flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                {title}
              </h3>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {subtitle}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          disabled={!hasItems}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-highlight-text dark:text-indigo-400 hover:opacity-80 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer"
        >
          <span>{expanded ? "Ocultar histórico" : "Ver recentes"}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Faixa segmentada inspirada na referência */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-none md:auto-cols-fr md:grid-flow-col rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/70 dark:bg-[#0b0f19]/60 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-slate-800">
        {stages.map((stage) => {
          const isActive = activeKey === stage.key;
          const barWidth =
            stage.count === 0 ? 0 : Math.max(14, Math.round((stage.count / maxStage) * 100));

          return (
            <button
              key={stage.key}
              type="button"
              onClick={() => onSelect(stage.key)}
              className={`relative text-left p-3 sm:p-3.5 transition-all cursor-pointer flex flex-col justify-between min-h-[78px] ${
                isActive
                  ? "bg-brand-highlight-bg dark:bg-indigo-950/40"
                  : "hover:bg-white/80 dark:hover:bg-[#161f33]/80"
              }`}
            >
              <div>
                <p
                  className={`text-xl font-bold tracking-tight tabular-nums leading-none ${
                    stage.count > 0 || isActive
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-400 dark:text-slate-600"
                  }`}
                >
                  {stage.count}
                </p>
                <p
                  className={`text-[11px] font-medium mt-1.5 truncate ${
                    isActive
                      ? "text-brand-highlight-text dark:text-indigo-300 font-semibold"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {stage.label}
                </p>
              </div>

              {/* Barra inferior de destaque */}
              <div className="w-full h-1 rounded-full bg-slate-200/80 dark:bg-slate-800 mt-3 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isActive
                      ? "bg-brand-highlight-dot dark:bg-indigo-400"
                      : stage.count > 0
                      ? "bg-slate-400 dark:bg-slate-500"
                      : "bg-transparent"
                  }`}
                  style={{ width: isActive ? "100%" : `${barWidth}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Histórico recente expansível */}
      {expanded && children && (
        <div className="mt-3.5 pt-3.5 border-t border-slate-100 dark:border-slate-800/80 animate-fade-in">
          {children}
        </div>
      )}
    </div>
  );
}

export default function UserProfilePage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user: authUser, updateUser } = useAuth();
  const { theme } = useTheme();

  const [data, setData] = useState<UserProfilePageData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Expansão da lista de clientes geridos
  const [showAllClients, setShowAllClients] = useState(false);

  // Filtros e expansão das faixas de histórico
  const [workLogFilter, setWorkLogFilter] = useState<string>("all");
  const [kanbanFilter, setKanbanFilter] = useState<string>("all");
  const [meetingFilter, setMeetingFilter] = useState<string>("all");

  const [expandedWorkLogs, setExpandedWorkLogs] = useState<boolean>(true);
  const [expandedKanban, setExpandedKanban] = useState<boolean>(false);
  const [expandedMeetings, setExpandedMeetings] = useState<boolean>(false);

  // Modal de edição de perfil
  const [isEditOpen, setIsEditOpen] = useState<boolean>(false);
  const [editName, setEditName] = useState<string>("");
  const [editLocation, setEditLocation] = useState<string>("");
  const [editBirthDate, setEditBirthDate] = useState<string>("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState<boolean>(false);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [removeBanner, setRemoveBanner] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = id ? await api.profile.getById(id) : await api.profile.getMe();
      setData(res);
    } catch (err) {
      console.error("[UserProfilePage] Erro ao carregar perfil:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os dados do perfil."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Limpa object URLs ao fechar modal ou trocar arquivos
  useEffect(() => {
    return () => {
      if (avatarPreview && avatarPreview.startsWith("blob:")) {
        URL.revokeObjectURL(avatarPreview);
      }
    };
  }, [avatarPreview]);

  useEffect(() => {
    return () => {
      if (bannerPreview && bannerPreview.startsWith("blob:")) {
        URL.revokeObjectURL(bannerPreview);
      }
    };
  }, [bannerPreview]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const openEditModal = () => {
    if (!data) return;
    setEditName(data.user.name || "");
    setEditLocation(data.user.location || "");
    setEditBirthDate(data.user.birthDate || "");
    setAvatarFile(null);
    setAvatarPreview(data.user.avatarUrl ? resolveApiUrl(data.user.avatarUrl) : null);
    setRemoveAvatar(false);
    setBannerFile(null);
    setBannerPreview(data.user.bannerUrl ? resolveApiUrl(data.user.bannerUrl) : null);
    setRemoveBanner(false);
    setSaveError(null);
    setIsEditOpen(true);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveError("Selecione uma imagem válida (JPG, PNG, WEBP ou GIF) para a foto de perfil.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSaveError("A foto de perfil deve ter no máximo 10MB.");
      return;
    }
    setSaveError(null);
    setAvatarFile(file);
    setRemoveAvatar(false);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveError("Selecione uma imagem válida (JPG, PNG, WEBP ou GIF) para o banner.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSaveError("O banner de perfil deve ter no máximo 10MB.");
      return;
    }
    setSaveError(null);
    setBannerFile(file);
    setRemoveBanner(false);
    setBannerPreview(URL.createObjectURL(file));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) {
      setSaveError("O nome é obrigatório.");
      return;
    }

    try {
      setSaving(true);
      setSaveError(null);

      const formData = new FormData();
      formData.append("name", editName.trim());
      formData.append("location", editLocation.trim());
      formData.append("birthDate", editBirthDate.trim());
      if (avatarFile) {
        formData.append("avatar", avatarFile);
      } else if (removeAvatar) {
        formData.append("removeAvatar", "true");
      }
      if (bannerFile) {
        formData.append("banner", bannerFile);
      } else if (removeBanner) {
        formData.append("removeBanner", "true");
      }

      const res = await api.profile.updateMe(formData);
      if (res.user) {
        updateUser({
          name: res.user.name,
          avatarUrl: res.user.avatarUrl,
          bannerUrl: res.user.bannerUrl,
          location: res.user.location,
          birthDate: res.user.birthDate,
        });
        setData((prev) =>
          prev
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  ...res.user,
                },
              }
            : prev
        );
      }
      setIsEditOpen(false);
      showToast("Perfil atualizado com sucesso.");
    } catch (err) {
      console.error("[UserProfilePage] Erro ao salvar perfil:", err);
      setSaveError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar as alterações do perfil."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full animate-fade-in">
        <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-16 text-center flex flex-col items-center justify-center gap-3 shadow-xs">
          <Loader2 className="w-8 h-8 text-brand-highlight-dot dark:text-indigo-400 animate-spin" />
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Carregando perfil e estatísticas...
          </span>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full animate-fade-in">
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 rounded-2xl p-6 text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-rose-600 shrink-0" />
            <div>
              <h3 className="font-semibold text-rose-900 dark:text-rose-200 text-base">
                Falha ao carregar perfil
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">
                {error || "Usuário não encontrado."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Voltar ao Dashboard
            </button>
            <button
              type="button"
              onClick={fetchProfile}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tentar novamente</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  const { user, isOwnProfile, managedClients, overview, workLogs, kanbanMoves, meetings } = data;
  const roleMeta = getRoleMeta(user.role);
  const canEdit = isOwnProfile || (authUser && authUser.id === user.id);

  // Clientes exibidos no card esquerdo
  const MAX_INITIAL_CLIENTS = 4;
  const visibleClients = showAllClients
    ? managedClients
    : managedClients.slice(0, MAX_INITIAL_CLIENTS);
  const hiddenClientsCount = Math.max(0, managedClients.length - MAX_INITIAL_CLIENTS);

  // Cálculo do arco semicircular (SVG) para o Índice de Conclusão
  const gaugeRadius = 62;
  const gaugeCircumference = Math.PI * gaugeRadius;
  const clampedScore = Math.max(0, Math.min(100, overview.completionScore));
  const gaugeOffset = gaugeCircumference * (1 - clampedScore / 100);

  // Distribuição de ações para barras horizontais
  const actionBars = [
    {
      label: "Atendimentos",
      count: workLogs.stats.total,
      share:
        overview.totalActions > 0
          ? Math.round((workLogs.stats.total / overview.totalActions) * 100)
          : 0,
      barClass: "bg-brand-highlight-dot dark:bg-indigo-400",
    },
    {
      label: "Movimentações no Kanban",
      count: kanbanMoves.stats.total,
      share:
        overview.totalActions > 0
          ? Math.round((kanbanMoves.stats.total / overview.totalActions) * 100)
          : 0,
      barClass: "bg-sky-500 dark:bg-sky-400",
    },
    {
      label: "Reuniões feitas",
      count: meetings.stats.completed,
      share:
        overview.totalActions > 0
          ? Math.round((meetings.stats.completed / overview.totalActions) * 100)
          : 0,
      barClass: "bg-emerald-500 dark:bg-emerald-400",
    },
  ];

  // Itens filtrados nas listas recentes
  const filteredWorkLogs = workLogs.recent.filter((log) =>
    matchesWorkLogBucket(log.status, workLogFilter)
  );
  const filteredKanbanMoves = kanbanMoves.recent.filter((move) =>
    matchesKanbanBucket(move.toStatus, kanbanFilter)
  );
  const filteredMeetings = meetings.recent.filter((m) => {
    if (meetingFilter === "completed") return m.completed;
    if (meetingFilter === "upcoming") return !m.completed;
    if (meetingFilter === "responsible") return m.employeeId === user.id;
    return true;
  });

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full animate-fade-in">
      {/* Toast de feedback */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 toast-dark animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Breadcrumb superior (inspirado na referência) */}
      <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
        <div className="flex items-center gap-2 text-xs sm:text-sm">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
            <User className="w-4 h-4 text-brand-highlight-dot dark:text-indigo-400" />
            <span>Perfil</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
          <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-xs shadow-2xs">
            {user.name}
          </span>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 transition-colors shadow-xs cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Editar perfil</span>
          </button>
        )}
      </div>

      {/* Layout Principal em 2 Colunas (Card de Perfil à esquerda | Estatísticas à direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ================= COLUNA ESQUERDA: CARD DE PERFIL ================= */}
        <aside className="lg:col-span-4 xl:col-span-4 bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
          {/* Banner superior dentro do card (com padding sutil igual à referência) */}
          <div className="p-3 pb-0">
            <div className="relative h-32 rounded-xl overflow-hidden border border-slate-200/70 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              {user.bannerUrl ? (
                <img
                  src={resolveApiUrl(user.bannerUrl)}
                  alt="Banner do perfil"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full relative"
                  style={{
                    background:
                      theme === "dark"
                        ? "linear-gradient(135deg, #1e293b 0%, #312e81 55%, #0f172a 100%)"
                        : "linear-gradient(135deg, var(--brand-highlight-dot) 0%, var(--brand-accent) 65%, var(--brand-accent-hover) 100%)",
                  }}
                >
                  {/* Grafismo geométrico sutil no banner padrão */}
                  <svg
                    className="absolute inset-0 w-full h-full opacity-20"
                    viewBox="0 0 400 140"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <circle cx="340" cy="20" r="90" stroke="white" strokeWidth="1.5" />
                    <circle cx="340" cy="20" r="55" stroke="white" strokeWidth="1" />
                    <path d="M-20 120 L160 10 L260 150" stroke="white" strokeWidth="1.5" />
                  </svg>
                </div>
              )}

              {/* Banner com edição direta no hover */}
              {canEdit && (
                <button
                  type="button"
                  onClick={openEditModal}
                  title="Personalizar banner"
                  aria-label="Personalizar banner"
                  className="group absolute inset-0 w-full h-full bg-black/0 hover:bg-black/40 transition-colors flex items-center justify-center cursor-pointer"
                >
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity w-9 h-9 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center shadow-sm">
                    <Pencil className="w-4 h-4" />
                  </span>
                </button>
              )}

              {/* Pill de status */}
              {user.active && (
                <span className="pointer-events-none absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#0b0f19]/85 backdrop-blur-xs text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shadow-xs border border-white/60 dark:border-slate-700/80">
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  <span>Ativo</span>
                </span>
              )}
            </div>
          </div>

          {/* Conteúdo do Card de Perfil */}
          <div className="px-5 pb-5">
            {/* Avatar sobreposto ao banner */}
            <div className="relative -mt-10 mb-3.5 inline-block">
              {canEdit ? (
                <button
                  type="button"
                  onClick={openEditModal}
                  title="Personalizar foto de perfil"
                  aria-label="Personalizar foto de perfil"
                  className={`group relative w-20 h-20 rounded-2xl border-4 border-white dark:border-[#111726] shadow-md overflow-hidden flex items-center justify-center text-xl font-bold text-white cursor-pointer ${
                    user.avatarUrl
                      ? "bg-slate-200 dark:bg-slate-800"
                      : `bg-gradient-to-br ${roleMeta.avatarGradient}`
                  }`}
                >
                  {user.avatarUrl ? (
                    <img
                      src={resolveApiUrl(user.avatarUrl)}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(user.name)
                  )}
                  <span className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                    <Pencil className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                  </span>
                </button>
              ) : (
                <div
                  className={`w-20 h-20 rounded-2xl border-4 border-white dark:border-[#111726] shadow-md overflow-hidden flex items-center justify-center text-xl font-bold text-white ${
                    user.avatarUrl
                      ? "bg-slate-200 dark:bg-slate-800"
                      : `bg-gradient-to-br ${roleMeta.avatarGradient}`
                  }`}
                >
                  {user.avatarUrl ? (
                    <img
                      src={resolveApiUrl(user.avatarUrl)}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(user.name)
                  )}
                </div>
              )}
            </div>

            {/* Nome + Cargo na plataforma (substituindo "Developer") */}
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {user.name}
              </h1>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${roleMeta.badgeClass}`}
              >
                {roleMeta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              {user.email}
            </p>

            {/* Caixas de Localização e Data de Aniversário (sem Skills / Position Type) */}
            <div className="grid grid-cols-2 gap-2.5 mt-5">
              <div className="rounded-xl bg-slate-50 dark:bg-[#161f33]/90 border border-slate-200/80 dark:border-slate-800 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-1">
                  <MapPin className="w-3.5 h-3.5 text-brand-highlight-dot dark:text-indigo-400 shrink-0" />
                  <span>Localização</span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {user.location || "Não informada"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-[#161f33]/90 border border-slate-200/80 dark:border-slate-800 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-1">
                  <Cake className="w-3.5 h-3.5 text-brand-highlight-dot dark:text-indigo-400 shrink-0" />
                  <span>Aniversário</span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {formatBirthDate(user.birthDate)}
                </p>
              </div>
            </div>

            {/* Divisor */}
            <div className="h-px bg-slate-200/80 dark:bg-slate-800 my-5" />

            {/* Clientes sob Gestão (substituindo Job Applications / Experience) */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Clientes sob Gestão
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-highlight-bg dark:bg-slate-800 text-brand-highlight-text dark:text-slate-300 border border-brand-highlight-border/40 dark:border-slate-700">
                  {managedClients.length}
                </span>
              </div>

              {managedClients.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b0f19]/50 p-4 text-center">
                  <Building2 className="w-5 h-5 text-slate-400 dark:text-slate-500 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Nenhum cliente vinculado como gestor pessoal.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleClients.map((client) => (
                    <Link
                      key={client.id}
                      to={`/dashboard/clientes/${client.id}`}
                      className="group flex items-center gap-3 p-2.5 -mx-1 rounded-xl hover:bg-slate-50 dark:hover:bg-[#161f33] border border-transparent hover:border-slate-200/80 dark:hover:border-slate-800 transition-all"
                    >
                      <div className="w-10 h-10 rounded-xl bg-brand-highlight-bg dark:bg-slate-800 border border-brand-highlight-border/40 dark:border-slate-700 text-brand-highlight-text dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                        {client.avatarUrl ? (
                          <img
                            src={resolveApiUrl(client.avatarUrl)}
                            alt={client.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(client.name)
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-brand-highlight-text dark:group-hover:text-indigo-300 transition-colors">
                          {client.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {client._count.workLogs}{" "}
                          {client._count.workLogs === 1 ? "atendimento" : "atendimentos"} •{" "}
                          {client._count.events}{" "}
                          {client._count.events === 1 ? "reunião" : "reuniões"}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition-colors shrink-0" />
                    </Link>
                  ))}

                  {hiddenClientsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllClients((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-highlight-text dark:text-indigo-400 hover:opacity-80 pt-1 cursor-pointer"
                    >
                      <span>
                        {showAllClients
                          ? "Mostrar menos"
                          : `Ver mais ${hiddenClientsCount} ${
                              hiddenClientsCount === 1 ? "cliente" : "clientes"
                            }`}
                      </span>
                      {showAllClients ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Botão inferior no card para editar próprio perfil */}
            {canEdit && (
              <button
                type="button"
                onClick={openEditModal}
                className="w-full mt-5 py-2.5 px-4 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-[#161f33] dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-brand-highlight-dot dark:text-indigo-400" />
                <span>Personalizar perfil</span>
              </button>
            )}
          </div>
        </aside>

        {/* ================= COLUNA DIREITA: ESTATÍSTICAS & HISTÓRICO DE AÇÕES ================= */}
        <section className="lg:col-span-8 xl:col-span-8 space-y-5 min-w-0">
          {/* 1. Linha superior de KPIs compactos (inspirada nos cards superiores da referência) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {workLogs.stats.total}
                </span>
                <div className="w-8 h-8 rounded-xl bg-brand-highlight-bg dark:bg-indigo-950/50 text-brand-highlight-dot dark:text-indigo-400 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Atendimentos
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                {workLogs.stats.solved + workLogs.stats.realizado} concluídos
              </p>
            </div>

            <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {kanbanMoves.stats.total}
                </span>
                <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Kanban className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Mov. no Kanban
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                {kanbanMoves.stats.finalizadas} finalizações
              </p>
            </div>

            <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {meetings.stats.completed}
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Reuniões Feitas
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                de {meetings.stats.total} na agenda
              </p>
            </div>

            <div className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {overview.totalActions}
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ações Registradas
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                {managedClients.length}{" "}
                {managedClients.length === 1 ? "cliente gerido" : "clientes geridos"}
              </p>
            </div>
          </div>

          {/* 2. Linha intermediária: Gauge de Índice de Conclusão + Distribuição de Ações */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Semicircular Gauge (inspirado em "Aspect Score") */}
            <div className="md:col-span-5 bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Índice de Conclusão
                </h2>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-brand-highlight-bg dark:bg-slate-800 text-brand-highlight-text dark:text-indigo-300">
                  Geral
                </span>
              </div>

              <div className="flex flex-col items-center justify-center my-2">
                <svg
                  viewBox="0 0 160 96"
                  className="w-44 h-28 overflow-visible"
                  role="img"
                  aria-label={`Índice de conclusão de ${clampedScore}%`}
                >
                  {/* Trilha de fundo */}
                  <path
                    d="M 18 82 A 62 62 0 0 1 142 82"
                    fill="none"
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  {/* Arco ativo temático */}
                  <path
                    d="M 18 82 A 62 62 0 0 1 142 82"
                    fill="none"
                    stroke={theme === "dark" ? "#818cf8" : "var(--brand-highlight-dot)"}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={gaugeCircumference}
                    strokeDashoffset={gaugeOffset}
                    className="transition-all duration-700 ease-out"
                  />
                  <text
                    x="80"
                    y="76"
                    textAnchor="middle"
                    className="fill-slate-900 dark:fill-white font-bold text-[28px]"
                  >
                    {clampedScore}%
                  </text>
                </svg>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    {overview.workLogResolutionRate}%
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Atendimentos
                  </p>
                </div>
                <div className="border-l border-slate-100 dark:border-slate-800">
                  <p className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                    {overview.meetingCompletionRate}%
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Reuniões
                  </p>
                </div>
              </div>
            </div>

            {/* Distribuição de Ações (inspirado em "Hiring History" / barras comparativas) */}
            <div className="md:col-span-7 bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Distribuição de Atividades
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Proporção das ações realizadas na plataforma
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {overview.totalActions} total
                </span>
              </div>

              <div className="space-y-4">
                {actionBars.map((bar) => (
                  <div key={bar.label}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {bar.label}
                      </span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {bar.count}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 w-9 text-right">
                          {bar.share}%
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${bar.barClass}`}
                        style={{ width: `${bar.count > 0 ? Math.max(4, bar.share) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 3. Faixas segmentadas + Histórico Recente (Atendimentos, Kanban e Reuniões) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Histórico de Ações
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Clique em uma etapa para filtrar os registros recentes
              </span>
            </div>

            {/* Faixa 1: Atendimentos */}
            <SegmentedStatStrip
              title="Atendimentos"
              subtitle={`${workLogs.stats.createdByUser} registrados · ${workLogs.stats.assignedToUser} atribuídos`}
              icon={<MessageSquare className="w-4 h-4" />}
              activeKey={workLogFilter}
              onSelect={(k) => {
                setWorkLogFilter(k);
                setExpandedWorkLogs(true);
              }}
              expanded={expandedWorkLogs}
              onToggleExpand={() => setExpandedWorkLogs((v) => !v)}
              hasItems={workLogs.recent.length > 0}
              stages={[
                { key: "all", label: "Todos", count: workLogs.stats.total },
                { key: "solved", label: "Solucionados", count: workLogs.stats.solved },
                { key: "realizado", label: "Realizados", count: workLogs.stats.realizado },
                { key: "inProgress", label: "Em andamento", count: workLogs.stats.inProgress },
                { key: "waiting", label: "Pendentes", count: workLogs.stats.waiting },
              ]}
            >
              {filteredWorkLogs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                  Nenhum atendimento recente nesta etapa.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredWorkLogs.map((log) => (
                    <div
                      key={log.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {log.title || log.clientOrOffice}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {log.clientOrOffice} • Solicitante: {log.requester}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                          {log.status}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline tabular-nums">
                          {formatShortDate(log.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SegmentedStatStrip>

            {/* Faixa 2: Movimentações no Kanban */}
            <SegmentedStatStrip
              title="Movimentações no Kanban"
              subtitle="Mudanças de etapa registradas por este perfil"
              icon={<Kanban className="w-4 h-4" />}
              activeKey={kanbanFilter}
              onSelect={(k) => {
                setKanbanFilter(k);
                setExpandedKanban(true);
              }}
              expanded={expandedKanban}
              onToggleExpand={() => setExpandedKanban((v) => !v)}
              hasItems={kanbanMoves.recent.length > 0}
              stages={[
                { key: "all", label: "Todas", count: kanbanMoves.stats.total },
                { key: "backlog", label: "Backlog", count: kanbanMoves.stats.backlog },
                { key: "pendencias", label: "Pendências", count: kanbanMoves.stats.pendencias },
                { key: "emProgresso", label: "Em progresso", count: kanbanMoves.stats.emProgresso },
                { key: "validacao", label: "Validação", count: kanbanMoves.stats.validacao },
                { key: "finalizadas", label: "Finalizadas", count: kanbanMoves.stats.finalizadas },
              ]}
            >
              {filteredKanbanMoves.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                  Nenhuma movimentação recente para esta coluna.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredKanbanMoves.map((move) => (
                    <div
                      key={move.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs flex-wrap sm:flex-nowrap"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {move.workLog.title || move.workLog.clientOrOffice}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {move.fromStatus}
                          </span>
                          <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="px-1.5 py-0.5 rounded bg-brand-highlight-bg dark:bg-indigo-950/60 text-brand-highlight-text dark:text-indigo-300 font-semibold">
                            {move.toStatus}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                        {formatShortDate(move.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SegmentedStatStrip>

            {/* Faixa 3: Reuniões */}
            <SegmentedStatStrip
              title="Reuniões"
              subtitle="Compromissos e reuniões vinculadas na agenda"
              icon={<Calendar className="w-4 h-4" />}
              activeKey={meetingFilter}
              onSelect={(k) => {
                setMeetingFilter(k);
                setExpandedMeetings(true);
              }}
              expanded={expandedMeetings}
              onToggleExpand={() => setExpandedMeetings((v) => !v)}
              hasItems={meetings.recent.length > 0}
              stages={[
                { key: "all", label: "Todas", count: meetings.stats.total },
                { key: "completed", label: "Feitas", count: meetings.stats.completed },
                { key: "upcoming", label: "Agendadas", count: meetings.stats.upcoming },
                { key: "responsible", label: "Responsável", count: meetings.stats.asResponsible },
              ]}
            >
              {filteredMeetings.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                  Nenhuma reunião recente neste filtro.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredMeetings.map((meeting) => (
                    <div
                      key={meeting.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {meeting.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {meeting.client ? `${meeting.client.name} • ` : ""}
                          {formatShortDate(meeting.date)} às {meeting.time}
                          {meeting.endTime ? ` – ${meeting.endTime}` : ""}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 border ${
                          meeting.completed
                            ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60"
                            : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60"
                        }`}
                      >
                        {meeting.completed ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>{meeting.completed ? "Feita" : "Agendada"}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SegmentedStatStrip>
          </div>
        </section>
      </div>

      {/* ================= MODAL DE PERSONALIZAÇÃO DO PERFIL ================= */}
      {isEditOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-modal-title"
          >
            <div className="w-full max-w-lg bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
              {/* Header do Modal */}
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h2
                    id="edit-profile-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-white"
                  >
                    Personalizar Perfil
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Atualize sua foto, banner, nome, localização e aniversário
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !saving && setIsEditOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveProfile} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
                {saveError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{saveError}</span>
                  </div>
                )}

                {/* Pré-visualização interativa de Banner + Avatar */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 block">
                    Banner e Foto de Perfil
                  </label>
                  <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-[#0b0f19] pb-4">
                    {/* Banner Preview clicável */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => bannerInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          bannerInputRef.current?.click();
                        }
                      }}
                      title="Clique para alterar o banner"
                      className="group relative h-28 w-full overflow-hidden cursor-pointer"
                    >
                      {bannerPreview && !removeBanner ? (
                        <img
                          src={bannerPreview}
                          alt="Prévia do banner"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full"
                          style={{
                            background:
                              theme === "dark"
                                ? "linear-gradient(135deg, #1e293b 0%, #312e81 55%, #0f172a 100%)"
                                : "linear-gradient(135deg, var(--brand-highlight-dot) 0%, var(--brand-accent) 65%, var(--brand-accent-hover) 100%)",
                          }}
                        />
                      )}

                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                        <span className="opacity-0 group-hover:opacity-100 transition-opacity w-9 h-9 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center shadow-sm">
                          <Pencil className="w-4 h-4" />
                        </span>
                      </div>

                      {bannerPreview && !removeBanner && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBannerFile(null);
                            setBannerPreview(null);
                            setRemoveBanner(true);
                          }}
                          title="Remover banner"
                          className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-black/55 hover:bg-rose-600 text-white backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <input
                        ref={bannerInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleBannerChange}
                        className="hidden"
                      />
                    </div>

                    {/* Avatar Preview clicável */}
                    <div className="px-4 flex items-end gap-2.5 -mt-9 relative z-10">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        title="Clique para alterar a foto"
                        className={`group relative w-18 h-18 rounded-2xl border-4 border-white dark:border-[#111726] shadow-md overflow-hidden flex items-center justify-center text-lg font-bold text-white shrink-0 cursor-pointer ${
                          avatarPreview && !removeAvatar
                            ? "bg-slate-200 dark:bg-slate-800"
                            : `bg-gradient-to-br ${roleMeta.avatarGradient}`
                        }`}
                      >
                        {avatarPreview && !removeAvatar ? (
                          <img
                            src={avatarPreview}
                            alt="Prévia do avatar"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(editName || user.name)
                        )}
                        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-colors flex items-center justify-center">
                          <Pencil className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                        </span>
                      </button>
                      {avatarPreview && !removeAvatar && (
                        <button
                          type="button"
                          onClick={() => {
                            setAvatarFile(null);
                            setAvatarPreview(null);
                            setRemoveAvatar(true);
                          }}
                          title="Remover foto"
                          className="mb-1 p-1.5 rounded-lg bg-white dark:bg-[#161f33] border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>

                {/* Nome */}
                <div>
                  <label
                    htmlFor="profile-name-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Nome completo *
                  </label>
                  <input
                    id="profile-name-input"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={120}
                    required
                    placeholder="Seu nome na plataforma"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-focus-border dark:focus:border-indigo-400 transition-colors"
                  />
                </div>

                {/* Data de Aniversário & Localização */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="profile-birthdate-input"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Data de aniversário
                    </label>
                    <input
                      id="profile-birthdate-input"
                      type="date"
                      value={editBirthDate}
                      onChange={(e) => setEditBirthDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-focus-border dark:focus:border-indigo-400 transition-colors"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-location-input"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Localização
                    </label>
                    <input
                      id="profile-location-input"
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      maxLength={120}
                      placeholder="Ex: São Paulo, SP"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-brand-focus-border dark:focus:border-indigo-400 transition-colors"
                    />
                  </div>
                </div>

                {/* Ações do Modal */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsEditOpen(false)}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 transition-colors shadow-xs cursor-pointer disabled:opacity-60"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{saving ? "Salvando..." : "Salvar alterações"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </main>
  );
}
