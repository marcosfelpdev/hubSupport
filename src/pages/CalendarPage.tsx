import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Check,
  Trash2,
  Search,
  Building2,
  RotateCw,
  X,
  AlertCircle,
  Pencil,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { api, AgendaEventItem, EmployeeItem, ClientItem } from "@/services/api";
import { ClientCombobox } from "@/components/ClientCombobox";
import { MeetingCompletionModal } from "@/components/dashboard/MeetingCompletionModal";

const MONTHS_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const WEEKDAYS_FULL = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const CATEGORIES = ["Reunião", "Atendimento", "Técnico", "Lembrete"] as const;

const CATEGORY_STYLE: Record<
  string,
  {
    bar: string;
    dot: string;
    borderLeft: string;
    pillBg: string;
    pillText: string;
  }
> = {
  Reunião: {
    bar: "bg-sky-500",
    dot: "bg-sky-500",
    borderLeft: "border-l-sky-500",
    pillBg: "bg-sky-50 dark:bg-sky-950/50",
    pillText: "text-sky-700 dark:text-sky-300",
  },
  Atendimento: {
    bar: "bg-violet-500",
    dot: "bg-violet-500",
    borderLeft: "border-l-violet-500",
    pillBg: "bg-violet-50 dark:bg-violet-950/50",
    pillText: "text-violet-700 dark:text-violet-300",
  },
  Técnico: {
    bar: "bg-amber-500",
    dot: "bg-amber-500",
    borderLeft: "border-l-amber-500",
    pillBg: "bg-amber-50 dark:bg-amber-950/50",
    pillText: "text-amber-700 dark:text-amber-300",
  },
  Lembrete: {
    bar: "bg-emerald-500",
    dot: "bg-emerald-500",
    borderLeft: "border-l-emerald-500",
    pillBg: "bg-emerald-50 dark:bg-emerald-950/50",
    pillText: "text-emerald-700 dark:text-emerald-300",
  },
};

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseYMD(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function timeToMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function minutesToTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, "0");
  const m = String(clamped % 60).padStart(2, "0");
  return `${h}:${m}`;
}

function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  const mins = timeToMinutes(hhmm);
  if (mins === null) return "10:00";
  return minutesToTime(mins + deltaMinutes);
}

function formatDuration(start: string, end?: string | null): string | null {
  if (!end) return null;
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  if (s === null || e === null || e <= s) return null;
  const diff = e - s;
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return hours === 1 ? "1 hora" : `${hours} horas`;
  return `${hours}h ${mins}min`;
}

function getInitials(name?: string | null): string {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

export default function CalendarPage() {
  const { user } = useAuth();
  const todayStr = useMemo(() => formatDateYMD(new Date()), []);

  const [currentMonth, setCurrentMonth] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [searchQuery, setSearchQuery] = useState("");

  const [events, setEvents] = useState<AgendaEventItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Modal de criação/edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AgendaEventItem | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDate, setFormDate] = useState(todayStr);
  const [formCategory, setFormCategory] = useState<string>("Reunião");
  const [formStartTime, setFormStartTime] = useState("09:00");
  const [formEndTime, setFormEndTime] = useState("10:00");
  const [endTimeTouched, setEndTimeTouched] = useState(false);
  const [formEmployeeId, setFormEmployeeId] = useState("");
  const [formClient, setFormClient] = useState<ClientItem | null>(null);
  const [formNotes, setFormNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Modal de conclusão / ata
  const [completingEvent, setCompletingEvent] = useState<AgendaEventItem | null>(null);

  const fetchAgenda = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      else setIsRefreshing(true);
      const data = await api.agenda.getAll();
      setEvents(data);
    } catch (err) {
      console.error("[CalendarPage] Erro ao carregar agenda:", err);
    } finally {
      if (!silent) setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAgenda();
    api.employees
      .getAll()
      .then((data) => setEmployees(data.filter((emp) => emp.active !== false)))
      .catch((err) => console.error("[CalendarPage] Erro ao carregar funcionários:", err));
    api.clients
      .getAll()
      .then(setClients)
      .catch((err) => console.error("[CalendarPage] Erro ao carregar clientes:", err));

    const intervalId = setInterval(() => {
      fetchAgenda(true);
    }, 20000);
    return () => clearInterval(intervalId);
  }, [fetchAgenda]);

  // Filtra eventos pelo termo de busca (título, cliente, responsável ou nota)
  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return events;
    return events.filter((evt) => {
      return (
        evt.title.toLowerCase().includes(q) ||
        (evt.client?.name || "").toLowerCase().includes(q) ||
        (evt.employee?.name || "").toLowerCase().includes(q) ||
        (evt.notes || "").toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q)
      );
    });
  }, [events, searchQuery]);

  // Agrupa eventos por YYYY-MM-DD ordenados por horário
  const eventsByDate = useMemo(() => {
    const map = new Map<string, AgendaEventItem[]>();
    for (const evt of filteredEvents) {
      const list = map.get(evt.date) || [];
      list.push(evt);
      map.set(evt.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.time.localeCompare(b.time));
    }
    return map;
  }, [filteredEvents]);

  const selectedDayEvents = useMemo(() => {
    return eventsByDate.get(selectedDate) || [];
  }, [eventsByDate, selectedDate]);

  // Grade mensal de 6 semanas (42 dias)
  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();

    const days: { dateStr: string; dayNum: number; isCurrentMonth: boolean }[] = [];

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthLastDay - i;
      days.push({
        dateStr: formatDateYMD(new Date(year, month - 1, dayNum)),
        dayNum,
        isCurrentMonth: false,
      });
    }

    for (let i = 1; i <= lastDayOfMonth; i++) {
      days.push({
        dateStr: formatDateYMD(new Date(year, month, i)),
        dayNum: i,
        isCurrentMonth: true,
      });
    }

    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        dateStr: formatDateYMD(new Date(year, month + 1, i)),
        dayNum: i,
        isCurrentMonth: false,
      });
    }

    return days;
  }, [currentMonth]);

  const yearOptions = useMemo(() => {
    const baseYear = new Date().getFullYear();
    return Array.from({ length: 7 }, (_, i) => baseYear - 2 + i);
  }, []);

  const selectedDateFormatted = useMemo(() => {
    return parseYMD(selectedDate).toLocaleDateString("pt-BR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [selectedDate]);

  const stepMonth = (delta: number) => {
    setCurrentMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  const stepDay = (delta: number) => {
    const cur = parseYMD(selectedDate);
    cur.setDate(cur.getDate() + delta);
    const nextStr = formatDateYMD(cur);
    setSelectedDate(nextStr);
    setCurrentMonth(new Date(cur.getFullYear(), cur.getMonth(), 1));
  };

  const goToToday = () => {
    const now = new Date();
    setSelectedDate(formatDateYMD(now));
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const openCreateModal = (dateOverride?: string) => {
    const targetDate = dateOverride || selectedDate;
    setEditingEvent(null);
    setFormTitle("");
    setFormDate(targetDate);
    setFormCategory("Reunião");
    setFormStartTime("09:00");
    setFormEndTime("10:00");
    setEndTimeTouched(false);
    setFormEmployeeId(user?.id && employees.some((e) => e.id === user.id) ? user.id : "");
    setFormClient(null);
    setFormNotes("");
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (evt: AgendaEventItem) => {
    setEditingEvent(evt);
    setFormTitle(evt.title);
    setFormDate(evt.date);
    setFormCategory(evt.category || "Reunião");
    setFormStartTime(evt.time || "09:00");
    setFormEndTime(evt.endTime || addMinutesToTime(evt.time || "09:00", 60));
    setEndTimeTouched(Boolean(evt.endTime));
    setFormEmployeeId(evt.employeeId || "");
    const matchedClient =
      clients.find((c) => c.id === evt.clientId) ||
      (evt.client ? { id: evt.client.id, name: evt.client.name, createdAt: "" } : null);
    setFormClient(matchedClient);
    setFormNotes(evt.notes || "");
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleStartTimeChange = (nextStart: string) => {
    setFormStartTime(nextStart);
    if (!endTimeTouched && timeToMinutes(nextStart) !== null) {
      setFormEndTime(addMinutesToTime(nextStart, 60));
    }
  };

  const stepFormTime = (field: "start" | "end", deltaMinutes: number) => {
    if (field === "start") {
      const next = addMinutesToTime(formStartTime, deltaMinutes);
      handleStartTimeChange(next);
    } else {
      setEndTimeTouched(true);
      setFormEndTime((prev) => addMinutesToTime(prev, deltaMinutes));
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const cleanTitle = formTitle.trim();
    const cleanDate = formDate.trim();
    const cleanStart = formStartTime.trim();
    const cleanEnd = formEndTime.trim();
    const cleanEmployeeId = formEmployeeId.trim();
    const cleanClientId = formClient?.id?.trim() || "";

    if (!cleanTitle) {
      setFormError("Informe o título da reunião ou compromisso.");
      return;
    }
    if (!cleanClientId) {
      setFormError("Selecione o cliente ou escritório atendido.");
      return;
    }
    if (!cleanEmployeeId) {
      setFormError("Selecione o funcionário responsável pela reunião.");
      return;
    }
    if (!cleanDate) {
      setFormError("Informe a data do compromisso.");
      return;
    }

    const startMins = timeToMinutes(cleanStart);
    const endMins = timeToMinutes(cleanEnd);
    if (startMins === null || endMins === null) {
      setFormError("Informe horários válidos no formato HH:mm.");
      return;
    }
    if (endMins <= startMins) {
      setFormError("O horário de término deve ser posterior ao horário de início.");
      return;
    }

    try {
      setIsSaving(true);
      setFormError(null);

      if (editingEvent) {
        const res = await api.agenda.update(editingEvent.id, {
          title: cleanTitle,
          date: cleanDate,
          time: cleanStart,
          endTime: cleanEnd,
          category: formCategory,
          employeeId: cleanEmployeeId,
          clientId: cleanClientId,
          notes: formNotes.trim() || null,
        });
        if (res?.event) {
          setEvents((prev) => prev.map((ev) => (ev.id === res.event.id ? res.event : ev)));
        } else {
          await fetchAgenda(true);
        }
      } else {
        const res = await api.agenda.create({
          title: cleanTitle,
          date: cleanDate,
          time: cleanStart,
          endTime: cleanEnd,
          category: formCategory,
          employeeId: cleanEmployeeId,
          clientId: cleanClientId,
          notes: formNotes.trim() || null,
        });
        if (res?.event) {
          setEvents((prev) => [...prev, res.event]);
        } else {
          await fetchAgenda(true);
        }
      }

      setSelectedDate(cleanDate);
      const parsed = parseYMD(cleanDate);
      setCurrentMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      setIsModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Erro ao salvar compromisso na agenda."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleComplete = async (evt: AgendaEventItem) => {
    if (!evt.completed) {
      setCompletingEvent(evt);
      return;
    }
    try {
      setEvents((prev) =>
        prev.map((item) => (item.id === evt.id ? { ...item, completed: false } : item))
      );
      await api.agenda.update(evt.id, { completed: false });
    } catch (err) {
      console.error("[CalendarPage] Erro ao reabrir evento:", err);
      fetchAgenda(true);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    if (!window.confirm("Deseja remover este compromisso da agenda?")) return;
    try {
      setEvents((prev) => prev.filter((item) => item.id !== id));
      await api.agenda.delete(id);
      if (editingEvent?.id === id) {
        setIsModalOpen(false);
      }
    } catch (err) {
      console.error("[CalendarPage] Erro ao excluir evento:", err);
      fetchAgenda(true);
    }
  };

  const firstName = user?.name?.split(" ")[0] || "Equipe";

  return (
    <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex flex-col gap-5 animate-fade-in">
      {/* Cabeçalho superior (saudação + busca + botão Novo Compromisso) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {getGreeting()}, {firstName}!
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Aqui está o que está agendado no calendário da equipe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Busca de compromissos */}
          <div className="relative flex-1 sm:flex-initial min-w-[240px]">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar reuniões, clientes..."
              className="w-full sm:w-64 pl-9 pr-8 py-2 text-xs rounded-full bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-focus-border dark:focus:border-slate-500 shadow-2xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(selectedDate)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-brand-accent dark:bg-sky-600 hover:bg-brand-accent-hover dark:hover:bg-sky-500 text-brand-accent-foreground dark:text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>Novo Compromisso</span>
          </button>
        </div>
      </div>

      {/* Área Principal: Grade Mensal à Esquerda + Painel "Agendados" à Direita */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-stretch">
        {/* Coluna Esquerda: Calendário Mensal Amplo */}
        <section className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col overflow-hidden">
          {/* Barra de controles do Mês / Ano */}
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                aria-label="Selecionar mês"
                value={currentMonth.getMonth()}
                onChange={(e) =>
                  setCurrentMonth(
                    new Date(currentMonth.getFullYear(), Number(e.target.value), 1)
                  )
                }
                className="px-3 py-1.5 text-base font-semibold bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-xl text-slate-900 dark:text-white border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:outline-none cursor-pointer transition-colors"
              >
                {MONTHS_PT.map((label, idx) => (
                  <option
                    key={label}
                    value={idx}
                    className="bg-white dark:bg-[#111726] text-slate-900 dark:text-white"
                  >
                    {label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Selecionar ano"
                value={currentMonth.getFullYear()}
                onChange={(e) =>
                  setCurrentMonth(
                    new Date(Number(e.target.value), currentMonth.getMonth(), 1)
                  )
                }
                className="px-3 py-1.5 text-base font-semibold bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-xl text-slate-500 dark:text-slate-300 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:outline-none cursor-pointer transition-colors"
              >
                {yearOptions.map((yr) => (
                  <option
                    key={yr}
                    value={yr}
                    className="bg-white dark:bg-[#111726] text-slate-900 dark:text-white"
                  >
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={goToToday}
                className="px-3 py-1.5 text-xs font-semibold rounded-full bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Hoje
              </button>

              <button
                type="button"
                onClick={() => fetchAgenda(true)}
                title="Atualizar compromissos"
                className="w-8 h-8 rounded-full flex items-center justify-center border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCw size={14} className={isRefreshing ? "animate-spin" : ""} />
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="Mês anterior"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  aria-label="Próximo mês"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Cabeçalho dos dias da semana */}
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b0f19]/50">
            {WEEKDAYS_FULL.map((day, idx) => (
              <div
                key={day}
                className="py-2.5 px-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider"
              >
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{WEEKDAYS_SHORT[idx]}</span>
              </div>
            ))}
          </div>

          {/* Grade 6x7 dos dias */}
          <div className="grid grid-cols-7 gap-2 p-3 flex-1 bg-slate-50/40 dark:bg-[#0b0f19]/30">
            {calendarDays.map((day) => {
              const dayEvents = eventsByDate.get(day.dateStr) || [];
              const isToday = day.dateStr === todayStr;
              const isSelected = day.dateStr === selectedDate;
              const visibleEvents = dayEvents.slice(0, 3);
              const extraCount = dayEvents.length - visibleEvents.length;

              return (
                <div
                  key={day.dateStr}
                  onClick={() => setSelectedDate(day.dateStr)}
                  onDoubleClick={() => openCreateModal(day.dateStr)}
                  className={`group relative min-h-[96px] sm:min-h-[116px] rounded-xl p-2 flex flex-col justify-between transition-all cursor-pointer border ${
                    isToday
                      ? "bg-gradient-to-b from-sky-500/15 via-sky-500/5 to-white dark:from-sky-500/25 dark:via-sky-500/10 dark:to-[#161f33] border-sky-400/70 dark:border-sky-500/60 shadow-xs"
                      : isSelected
                      ? "bg-white dark:bg-[#161f33] border-dashed border-2 border-brand-action-sky dark:border-sky-400 shadow-xs"
                      : day.isCurrentMonth
                      ? "bg-white dark:bg-[#161f33]/70 border-slate-200/80 dark:border-slate-800/90 hover:border-slate-300 dark:hover:border-slate-700"
                      : "bg-slate-100/50 dark:bg-[#0e1422]/60 border-slate-200/40 dark:border-slate-800/40 opacity-55 hover:opacity-80"
                  }`}
                >
                  {/* Número do dia + botão rápido + */}
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`text-sm font-semibold leading-none px-1.5 py-0.5 rounded-md ${
                        isToday
                          ? "bg-sky-600 text-white"
                          : isSelected
                          ? "text-sky-600 dark:text-sky-300"
                          : day.isCurrentMonth
                          ? "text-slate-800 dark:text-slate-100"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      {day.dayNum}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDate(day.dateStr);
                        openCreateModal(day.dateStr);
                      }}
                      title={`Agendar em ${day.dateStr}`}
                      className="opacity-0 group-hover:opacity-100 w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 flex items-center justify-center transition-all cursor-pointer"
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  {/* Eventos inline dentro da célula */}
                  <div className="flex flex-col gap-1 mt-auto overflow-hidden">
                    {visibleEvents.map((evt) => {
                      const catStyle = CATEGORY_STYLE[evt.category] || CATEGORY_STYLE.Reunião;
                      return (
                        <button
                          key={evt.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDate(day.dateStr);
                            openEditModal(evt);
                          }}
                          title={`${evt.time}${evt.endTime ? ` - ${evt.endTime}` : ""} • ${evt.title}`}
                          className={`w-full text-left border-l-2 ${catStyle.borderLeft} pl-1.5 pr-1 py-0.5 rounded-r text-[10px] sm:text-[11px] leading-tight truncate transition-colors cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/80 ${
                            evt.completed
                              ? "line-through text-slate-400 dark:text-slate-500"
                              : "text-slate-700 dark:text-slate-200 font-medium"
                          }`}
                        >
                          <span className="opacity-70 mr-1">{evt.time}</span>
                          {evt.title}
                        </button>
                      );
                    })}

                    {extraCount > 0 && (
                      <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 pl-1">
                        +{extraCount} mais
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Coluna Direita: Painel "Agendados" do Dia Selecionado */}
        <aside className="bg-white dark:bg-[#111726] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col overflow-hidden min-h-[540px] max-h-[calc(100vh-160px)]">
          {/* Header do painel lateral */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-[#0b0f19]/40">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                Agendados
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize truncate mt-0.5">
                {selectedDateFormatted}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={goToToday}
                title="Ir para hoje"
                className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f33] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <CalendarIcon size={13} />
              </button>
              <button
                type="button"
                onClick={() => stepDay(-1)}
                aria-label="Dia anterior"
                className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f33] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => stepDay(1)}
                aria-label="Próximo dia"
                className="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161f33] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Lista Cronológica de Cards do Dia */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {loading && events.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                <RotateCw size={18} className="animate-spin" />
                <span>Carregando compromissos...</span>
              </div>
            ) : selectedDayEvents.length === 0 ? (
              <div className="py-16 px-4 text-center flex flex-col items-center justify-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800/70 text-slate-400 flex items-center justify-center">
                  <CalendarIcon size={20} />
                </div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Agenda livre neste dia
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Nenhum compromisso encontrado para {selectedDateFormatted}.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDate)}
                  className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-brand-accent dark:bg-sky-600 hover:bg-brand-accent-hover dark:hover:bg-sky-500 text-brand-accent-foreground dark:text-white transition-colors cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Agendar compromisso</span>
                </button>
              </div>
            ) : (
              selectedDayEvents.map((evt) => {
                const catStyle = CATEGORY_STYLE[evt.category] || CATEGORY_STYLE.Reunião;
                const duration = formatDuration(evt.time, evt.endTime);

                return (
                  <div key={evt.id} className="space-y-1.5">
                    {/* Marcador de horário tipo timeline */}
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                        {evt.time}
                      </span>
                      <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800" />
                    </div>

                    {/* Cartão do evento */}
                    <div
                      className={`rounded-xl border p-3.5 transition-all ${
                        evt.completed
                          ? "bg-slate-50/70 dark:bg-[#0b0f19]/60 border-slate-200/80 dark:border-slate-800/70 opacity-75"
                          : "bg-slate-50/70 dark:bg-[#161f33]/90 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs"
                      }`}
                    >
                      {/* Barra colorida superior da categoria */}
                      <div
                        className={`h-1 w-full rounded-full mb-3 ${
                          evt.completed ? "bg-emerald-500" : catStyle.bar
                        }`}
                      />

                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`text-sm font-bold leading-snug ${
                              evt.completed
                                ? "line-through text-slate-500 dark:text-slate-400"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {evt.title}
                          </h3>

                          {evt.client?.name && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1 truncate">
                              <Building2 size={12} className="shrink-0" />
                              <span className="truncate">{evt.client.name}</span>
                            </p>
                          )}
                        </div>

                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${catStyle.pillBg} ${catStyle.pillText}`}
                        >
                          {evt.category}
                        </span>
                      </div>

                      {evt.notes && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 bg-white/70 dark:bg-[#0b0f19]/50 rounded-lg px-2.5 py-1.5 border border-slate-200/60 dark:border-slate-800/80">
                          {evt.notes}
                        </p>
                      )}

                      {/* Horário início - fim e duração */}
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/80">
                        <span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
                          <Clock size={13} className="text-slate-400" />
                          {evt.time}
                          {evt.endTime ? ` – ${evt.endTime}` : ""}
                        </span>
                        {duration && (
                          <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                            {duration}
                          </span>
                        )}
                      </div>

                      {/* Rodapé: responsável + ações */}
                      <div className="flex items-center justify-between gap-2 mt-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-full bg-sky-100 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                            {getInitials(evt.employee?.name)}
                          </div>
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                            {evt.employee?.name || "Sem responsável"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleComplete(evt)}
                            title={evt.completed ? "Reabrir" : "Concluir e registrar ata"}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                              evt.completed
                                ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                : "hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300"
                            }`}
                          >
                            <Check size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(evt)}
                            title="Editar compromisso"
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Pencil size={13} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(evt.id)}
                            title="Excluir compromisso"
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {/* Modal Centralizado de Criação / Edição de Compromisso */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 dark:bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setIsModalOpen(false)}
        >
          <form
            onSubmit={handleSaveEvent}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#161f33] border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Topo do modal: Título do compromisso */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Título da reunião ou compromisso *"
                autoFocus
                className="flex-1 bg-transparent text-base font-bold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Fechar modal"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Campos estruturados em linhas (Data, Categoria, Horário Início-Fim, Cliente, Responsável, Nota) */}
            <div className="p-5 space-y-4 text-xs">
              {formError && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Data */}
              <div className="grid grid-cols-[96px_1fr] items-center gap-3">
                <label className="font-semibold text-slate-500 dark:text-slate-400">
                  Data *
                </label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  required
                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-brand-focus-border dark:focus:border-sky-500"
                />
              </div>

              {/* Tipo / Categoria */}
              <div className="grid grid-cols-[96px_1fr] items-center gap-3">
                <label className="font-semibold text-slate-500 dark:text-slate-400">
                  Categoria *
                </label>
                <div className="relative flex items-center">
                  <span
                    className={`absolute left-3 w-2.5 h-2.5 rounded-full pointer-events-none ${
                      (CATEGORY_STYLE[formCategory] || CATEGORY_STYLE.Reunião).dot
                    }`}
                  />
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-brand-focus-border dark:focus:border-sky-500 cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Horário (Início e Término com controles < > e edição direta) */}
              <div className="grid grid-cols-[96px_1fr] items-center gap-3">
                <label className="font-semibold text-slate-500 dark:text-slate-400">
                  Horário *
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Início */}
                  <div className="flex items-center rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 px-1 py-1">
                    <button
                      type="button"
                      onClick={() => stepFormTime("start", -15)}
                      title="-15 min"
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <input
                      type="time"
                      value={formStartTime}
                      onChange={(e) => handleStartTimeChange(e.target.value)}
                      required
                      aria-label="Horário de início"
                      className="bg-transparent text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none w-[68px] text-center"
                    />
                    <button
                      type="button"
                      onClick={() => stepFormTime("start", 15)}
                      title="+15 min"
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>

                  <span className="text-slate-400 font-medium">até</span>

                  {/* Término */}
                  <div className="flex items-center rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 px-1 py-1">
                    <button
                      type="button"
                      onClick={() => stepFormTime("end", -15)}
                      title="-15 min"
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <input
                      type="time"
                      value={formEndTime}
                      onChange={(e) => {
                        setEndTimeTouched(true);
                        setFormEndTime(e.target.value);
                      }}
                      required
                      aria-label="Horário de término"
                      className="bg-transparent text-slate-900 dark:text-white font-semibold tabular-nums focus:outline-none w-[68px] text-center"
                    />
                    <button
                      type="button"
                      onClick={() => stepFormTime("end", 15)}
                      title="+15 min"
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Cliente / Escritório (obrigatório) */}
              <div className="grid grid-cols-[96px_1fr] items-start gap-3">
                <label className="font-semibold text-slate-500 dark:text-slate-400 pt-2">
                  Cliente *
                </label>
                <ClientCombobox
                  clients={clients}
                  selectedClient={formClient}
                  onSelectClient={setFormClient}
                  placeholder="Selecionar cliente/escritório..."
                  required
                  id="calendar-client-combobox"
                />
              </div>

              {/* Responsável / Funcionário (obrigatório) */}
              <div className="grid grid-cols-[96px_1fr] items-center gap-3">
                <label className="font-semibold text-slate-500 dark:text-slate-400">
                  Responsável *
                </label>
                <div className="flex items-center gap-2">
                  {formEmployeeId && (
                    <div className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-950/70 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-bold flex items-center justify-center shrink-0">
                      {getInitials(
                        employees.find((emp) => emp.id === formEmployeeId)?.name
                      )}
                    </div>
                  )}
                  <select
                    value={formEmployeeId}
                    onChange={(e) => setFormEmployeeId(e.target.value)}
                    required
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-brand-focus-border dark:focus:border-sky-500 cursor-pointer"
                  >
                    <option value="">Selecionar funcionário *</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Nota / Observação */}
              <div className="grid grid-cols-[96px_1fr] items-start gap-3">
                <label className="font-semibold text-slate-500 dark:text-slate-400 pt-2">
                  Nota
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Adicionar pauta ou observação..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b0f19] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-focus-border dark:focus:border-sky-500 resize-none"
                />
              </div>
            </div>

            {/* Rodapé do Modal */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b0f19]/50 flex items-center justify-between gap-2">
              {editingEvent ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDeleteEvent(editingEvent.id)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    Excluir
                  </button>
                  {!editingEvent.completed && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        setCompletingEvent(editingEvent);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-xl text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                    >
                      Concluir / Ata
                    </button>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">* Campos obrigatórios</span>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-brand-accent dark:bg-sky-600 hover:bg-brand-accent-hover dark:hover:bg-sky-500 text-brand-accent-foreground dark:text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSaving && <RotateCw size={12} className="animate-spin" />}
                  <span>{isSaving ? "Salvando..." : "Salvar"}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal de Conclusão de Reunião / Ata */}
      <MeetingCompletionModal
        event={completingEvent}
        isOpen={Boolean(completingEvent)}
        onClose={() => setCompletingEvent(null)}
        onCompleted={(updatedEvent) => {
          setEvents((prev) =>
            prev.map((item) => (item.id === updatedEvent.id ? updatedEvent : item))
          );
          setCompletingEvent(null);
        }}
      />
    </main>
  );
}
