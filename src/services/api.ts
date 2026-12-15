export interface WorkLogStatusHistoryItem {
  id: string;
  workLogId: string;
  fromStatus: string;
  toStatus: string;
  changedById: string;
  changedBy: {
    id: string;
    name: string;
    role?: string | null;
  };
  createdAt: string;
}

// Serviços de comunicação HTTP com o Backend REST

const TOKEN_KEY = "hubsupport_jwt_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function removeToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  location?: string | null;
  birthDate?: string | null;
  createdAt?: string;
}

export interface ManagedClientSummary {
  id: string;
  name: string;
  avatarUrl?: string | null;
  createdAt: string;
  _count: {
    workLogs: number;
    events: number;
  };
}

export interface ProfileWorkLogSummary {
  id: string;
  title: string;
  requester: string;
  clientOrOffice: string;
  status: string;
  userId: string;
  assignedToId?: string | null;
  clientId?: string | null;
  createdAt: string;
  category?: {
    name: string;
    color: string;
  } | null;
}

export interface ProfileKanbanMoveSummary {
  id: string;
  workLogId: string;
  fromStatus: string;
  toStatus: string;
  createdAt: string;
  workLog: {
    id: string;
    title: string;
    clientOrOffice: string;
    requester: string;
  };
}

export interface ProfileMeetingSummary {
  id: string;
  title: string;
  date: string;
  time: string;
  endTime?: string | null;
  category: string;
  completed: boolean;
  completedAt?: string | null;
  employeeId?: string | null;
  createdById?: string | null;
  client?: {
    id: string;
    name: string;
  } | null;
}

export interface UserProfilePageData {
  user: UserProfile;
  isOwnProfile: boolean;
  managedClients: ManagedClientSummary[];
  overview: {
    totalActions: number;
    completionScore: number;
    workLogResolutionRate: number;
    meetingCompletionRate: number;
  };
  workLogs: {
    stats: {
      total: number;
      createdByUser: number;
      assignedToUser: number;
      solved: number;
      realizado: number;
      inProgress: number;
      waiting: number;
      other: number;
    };
    recent: ProfileWorkLogSummary[];
  };
  kanbanMoves: {
    stats: {
      total: number;
      backlog: number;
      pendencias: number;
      emProgresso: number;
      validacao: number;
      finalizadas: number;
    };
    recent: ProfileKanbanMoveSummary[];
  };
  meetings: {
    stats: {
      total: number;
      completed: number;
      upcoming: number;
      asResponsible: number;
      createdBy: number;
    };
    recent: ProfileMeetingSummary[];
  };
}

export interface TagItem {
  id: string;
  name: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    workLogs: number;
  };
}

export interface ImportantLinkItem {
  id: string;
  title: string;
  url: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface ImportantLinkPayload {
  title: string;
  url: string;
  order?: number;
}

export interface WorkLogCategoryItem {
  id: string;
  slug: string;
  name: string;
  subtitle?: string | null;
  icon: string;
  color: string;
  notifyRole?: string | null;
  targetKanban: boolean;
  lockStatus: boolean;
  targetStatus?: string | null;
  active: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    workLogs: number;
  };
}

export interface WorkLogNoteItem {
  id: string;
  workLogId: string;
  userId: string;
  content: string;
  type: "general" | "rejection";
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    name: string;
    email?: string;
    role?: string;
  };
}

export interface WorkLogItem {
  id: string;
  title?: string;
  requester: string;
  clientOrOffice: string;
  reportedProblem: string;
  actionTaken?: string;
  status: string;
  categoryId?: string | null;
  category?: WorkLogCategoryItem | null;
  technicalAction: boolean;
  implementation: boolean;
  isPrompt?: boolean;
  isIdea?: boolean;
  hasValidationRejection?: boolean;
  validationStartedAt?: string | null;
  isArchived?: boolean;
  archivedAt?: string | null;
  notes?: WorkLogNoteItem[];
  media: string;
  userId: string;
  tagId?: string | null;
  tag?: TagItem | null;
  createdAt: string;
  updatedAt: string;
  user: {
    name: string;
    email: string;
    role?: string;
  };
  statusHistory?: WorkLogStatusHistoryItem[];
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    email: string;
    role?: string | null;
  } | null;
  clientId?: string | null;
  client?: {
    id: string;
    name: string;
  } | null;
  aiReport?: {
    id: string;
    status: string;
    errorMessage?: string | null;
    pdfPath?: string | null;
    videoPath?: string | null;
    structuredData?: string | null;
    completedAt?: string | null;
    startedAt?: string | null;
  } | null;
}

export interface DashboardSummaryData {
  recentLogs: WorkLogItem[];
  solvedLogs: WorkLogItem[];
  stats: {
    total: number;
    solved: number;
    today: number;
    technical: number;
    inProgress: number;
  };
}

export interface NotificationItem {
  id: string;
  userId: string;
  workLogId?: string | null;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  workLog?: {
    id: string;
    requester: string;
    clientOrOffice: string;
    technicalAction: boolean;
    implementation: boolean;
    isPrompt?: boolean;
    isIdea?: boolean;
    status: string;
  } | null;
}

export interface AgendaEventItem {
  id: string;
  date: string;
  time: string;
  endTime?: string | null;
  title: string;
  category: "Reunião" | "Atendimento" | "Técnico" | "Lembrete" | string;
  completed: boolean;
  employeeId?: string | null;
  employee?: {
    id: string;
    name: string;
    email: string;
    role?: string;
  } | null;
  createdById?: string | null;
  createdBy?: {
    id: string;
    name: string;
  } | null;
  clientId?: string | null;
  client?: {
    id: string;
    name: string;
  } | null;
  notes?: string | null;
  media?: string | null;
  completedAt?: string | null;
  notificationSent?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EmployeeItem {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt: string;
  _count?: {
    workLogs: number;
  };
}

export interface ClientItem {
  id: string;
  name: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  location?: string | null;
  createdAt: string;
  updatedAt?: string;
  managerId?: string | null;
  manager?: {
    id: string;
    name: string;
    email: string;
    role?: string;
    avatarUrl?: string | null;
  } | null;
  _count?: {
    workLogs: number;
    events: number;
  };
}

export interface ClientProfileData {
  client: ClientItem;
  events: AgendaEventItem[];
  workLogs: WorkLogItem[];
  stats: {
    totalWorkLogs: number;
    totalEvents: number;
    solvedWorkLogs: number;
    pendingWorkLogs: number;
  };
}

export type PhonePresenceStatus = "unpaired" | "online" | "offline";

export interface PhoneBatteryInfo {
  level: number;
  isCharging: boolean;
  updatedAt: string;
}

export interface PhoneCardItem {
  id: string;
  name: string;
  description: string | null;
  pairedDeviceId: string | null;
  hasPushToken: boolean;
  createdAt: string;
  updatedAt: string;
  status: PhonePresenceStatus;
  battery: PhoneBatteryInfo | null;
  appVersionCode: number | null;
  appVersionName: string | null;
}

export interface PhonePairingCodeResponse {
  cardId: string;
  code: string;
  expiresAt: string;
}

export interface PhoneCommandFeedback {
  cardId: string;
  commandId: string;
  status: "success" | "timeout" | "error";
  message: string;
}

export interface PhoneDeviceStatusEvent {
  cardId: string;
  status: PhonePresenceStatus;
  deviceId?: string | null;
  hasPushToken?: boolean;
  appVersionCode?: number | null;
  appVersionName?: string | null;
}

export interface PhoneCardBatteryEvent {
  cardId: string;
  deviceId: string;
  level: number;
  isCharging: boolean;
  updatedAt: string;
}

const DEFAULT_PROD_API = "https://hubsupport-api.onrender.com";
const isLocal =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".local"));

const API_BASE =
  ((import.meta as any).env?.VITE_API_URL as string)?.replace(/\/+$/, "") ||
  (isLocal ? "" : DEFAULT_PROD_API);

export function resolveApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return API_BASE ? `${API_BASE}${path}` : path;
}

export function getSocketBaseUrl(): string {
  return API_BASE || (typeof window !== "undefined" ? window.location.origin : "");
}

async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  // Não define Content-Type se for FormData (o browser define com boundary)
  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const fullUrl = resolveApiUrl(url);
  const response = await fetch(fullUrl, {
    ...options,
    headers,
    credentials: "include", // Garante cookies de sessão
  });

  if (response.status === 401) {
    removeToken();
    if (window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }

  let data: any = {};
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    if (response.status === 502 || response.status === 503 || response.status === 504) {
      throw new Error("O servidor backend está offline ou reiniciando. Verifique a conexão.");
    }
    throw new Error(data?.error || `Erro na requisição (${response.status}): ${response.statusText || "Falha na comunicação"}`);
  }

  return data as T;
}

const PHONE_COMMAND_FEEDBACK_STATUSES = new Set([200, 408, 409, 502, 503]);

function getPhoneCommandFallbackStatus(
  httpStatus: number
): PhoneCommandFeedback["status"] {
  if (httpStatus === 200) return "success";
  if (httpStatus === 408) return "timeout";
  return "error";
}

function getPhoneCommandFallbackMessage(httpStatus: number): string {
  switch (httpStatus) {
    case 200:
      return "Comando confirmado pelo dispositivo.";
    case 408:
      return "Tempo limite excedido aguardando confirmação do dispositivo.";
    case 409:
      return "Já existe um comando em andamento para este dispositivo.";
    case 502:
      return "O dispositivo reportou erro ao executar o comando.";
    case 503:
      return "Dispositivo indisponível para receber o comando.";
    default:
      return "Não foi possível processar o comando.";
  }
}

async function requestPhoneCommand(
  cardId: string,
  action: "locate" | "vibrate"
): Promise<PhoneCommandFeedback> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const fullUrl = resolveApiUrl(`/api/cards/${cardId}/${action}`);
  const response = await fetch(fullUrl, {
    method: "POST",
    headers,
    credentials: "include",
  });

  if (response.status === 401) {
    removeToken();
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
  }

  let data: any = {};
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = {};
    }
  }

  if (PHONE_COMMAND_FEEDBACK_STATUSES.has(response.status)) {
    const parsedStatus: PhoneCommandFeedback["status"] =
      data?.status === "success" ||
      data?.status === "timeout" ||
      data?.status === "error"
        ? data.status
        : getPhoneCommandFallbackStatus(response.status);

    const parsedMessage =
      typeof data?.message === "string" && data.message.trim().length > 0
        ? data.message
        : typeof data?.error === "string" && data.error.trim().length > 0
          ? data.error
          : getPhoneCommandFallbackMessage(response.status);

    return {
      cardId: typeof data?.cardId === "string" ? data.cardId : cardId,
      commandId: typeof data?.commandId === "string" ? data.commandId : "",
      status: parsedStatus,
      message: parsedMessage,
    };
  }

  throw new Error(
    data?.message ||
      data?.error ||
      `Erro na requisição (${response.status}): ${response.statusText || "Falha na comunicação"}`
  );
}

export const api = {
  // Autenticação
  auth: {
    async login(email: string, password: string): Promise<{ success: boolean; token: string; user: UserProfile }> {
      const res = await request<{ success: boolean; token: string; user: UserProfile }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (res.token) {
        setToken(res.token);
      }
      return res;
    },
    async me(): Promise<{ user: UserProfile }> {
      return request<{ user: UserProfile }>("/api/auth/me");
    },
    async logout(): Promise<{ success: boolean }> {
      try {
        await request<{ success: boolean }>("/api/auth/logout", { method: "POST" });
      } finally {
        removeToken();
      }
      return { success: true };
    },
  },

  // Atendimentos (WorkLogs)
  worklogs: {
    async getDaily(): Promise<WorkLogItem[]> {
      return request<WorkLogItem[]>("/api/worklogs");
    },
    async getAll(params?: { startDate?: string; endDate?: string }): Promise<WorkLogItem[]> {
      const query = new URLSearchParams();
      if (params?.startDate) query.set("startDate", params.startDate);
      if (params?.endDate) query.set("endDate", params.endDate);
      const qs = query.toString();
      return request<WorkLogItem[]>(`/api/worklogs${qs ? `?${qs}` : ""}`);
    },
    async getRecent(limit = 25): Promise<WorkLogItem[]> {
      return request<WorkLogItem[]>(`/api/worklogs?type=recent&limit=${limit}`);
    },
    async getSolved(limit = 25): Promise<WorkLogItem[]> {
      return request<WorkLogItem[]>(`/api/worklogs?type=solved&limit=${limit}`);
    },
    async getDashboardSummary(): Promise<DashboardSummaryData> {
      return request<DashboardSummaryData>("/api/worklogs/dashboard-summary");
    },
    async getTechnical(): Promise<WorkLogItem[]> {
      return request<WorkLogItem[]>("/api/worklogs?type=technical");
    },
    async getKanban(): Promise<WorkLogItem[]> {
      return request<WorkLogItem[]>("/api/worklogs/kanban");
    },
    async getArchived(): Promise<WorkLogItem[]> {
      return request<WorkLogItem[]>("/api/worklogs/archived");
    },
    async archive(id: string): Promise<{ success: boolean; workLog: WorkLogItem }> {
      return request<{ success: boolean; workLog: WorkLogItem }>(`/api/worklogs/${id}/archive`, {
        method: "PATCH",
      });
    },
    async unarchive(id: string): Promise<{ success: boolean; workLog: WorkLogItem }> {
      return request<{ success: boolean; workLog: WorkLogItem }>(`/api/worklogs/${id}/unarchive`, {
        method: "PATCH",
      });
    },
    async create(formData: FormData): Promise<{ success: boolean; logId: string }> {
      return request<{ success: boolean; logId: string }>("/api/worklogs", {
        method: "POST",
        body: formData,
      });
    },
    async resolve(id: string): Promise<{ success: boolean; status: string; history?: WorkLogStatusHistoryItem[]; error?: string }> {
      return request<{ success: boolean; status: string; error?: string }>(`/api/worklogs/${id}/resolve`, {
        method: "PATCH",
      });
    },
    async assign(
      id: string,
      assignedToId: string | null
    ): Promise<{ success: boolean; assignedTo?: { id: string; name: string; email: string; role?: string | null } | null; error?: string }> {
      return request<{ success: boolean; assignedTo?: { id: string; name: string; email: string; role?: string | null } | null; error?: string }>(
        `/api/worklogs/${id}/assign`,
        {
          method: "PATCH",
          body: JSON.stringify({ assignedToId }),
        }
      );
    },
    async update(
      id: string,
      data: Partial<{
        title: string;
        requester: string;
        clientOrOffice: string;
        reportedProblem: string;
        actionTaken: string;
        tagId: string | null;
        categoryId: string | null;
      }>
    ): Promise<{ success: boolean; workLog: WorkLogItem }> {
      return request<{ success: boolean; workLog: WorkLogItem }>(`/api/worklogs/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    async getNotes(id: string): Promise<WorkLogNoteItem[]> {
      return request<WorkLogNoteItem[]>(`/api/worklogs/${id}/notes`);
    },
    async addNote(
      id: string,
      content: string,
      type: "general" | "rejection" = "general"
    ): Promise<WorkLogNoteItem> {
      return request<WorkLogNoteItem>(`/api/worklogs/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ content, type }),
      });
    },
    async updateStatus(
      id: string,
      status: string,
      rejectionReason?: string
    ): Promise<{
      success: boolean;
      status: string;
      history?: WorkLogStatusHistoryItem[];
      notes?: WorkLogNoteItem[];
      hasValidationRejection?: boolean;
      error?: string;
    }> {
      return request<{
        success: boolean;
        status: string;
        history?: WorkLogStatusHistoryItem[];
        notes?: WorkLogNoteItem[];
        hasValidationRejection?: boolean;
        error?: string;
      }>(`/api/worklogs/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, rejectionReason }),
      });
    },
    async retryAi(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/worklogs/${id}/retry-ai`, {
        method: "POST",
      });
    },
    async generateAiReport(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/worklogs/${id}/generate-ai-report`, {
        method: "POST",
      });
    },
    async getAiStatus(id: string): Promise<WorkLogItem["aiReport"]> {
      return request<WorkLogItem["aiReport"]>(`/api/worklogs/${id}/ai-status`);
    },
    getDownloadReportUrl(id: string): string {
      const token = getToken();
      return resolveApiUrl(`/api/reports/${id}/download${token ? `?token=${encodeURIComponent(token)}` : ""}`);
    },
    getViewReportUrl(id: string): string {
      const token = getToken();
      return resolveApiUrl(`/api/reports/${id}/download?view=inline${token ? `&token=${encodeURIComponent(token)}` : ""}`);
    },
    getDownloadRecordingUrl(id: string): string {
      const token = getToken();
      return resolveApiUrl(`/api/reports/${id}/recording${token ? `?token=${encodeURIComponent(token)}` : ""}`);
    },
    getViewRecordingUrl(id: string): string {
      const token = getToken();
      return resolveApiUrl(`/api/reports/${id}/recording?view=inline${token ? `&token=${encodeURIComponent(token)}` : ""}`);
    },
    async downloadFile(url: string, defaultFilename: string): Promise<void> {
      const token = getToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const fullUrl = resolveApiUrl(url + (token ? (url.includes("?") ? `&token=${encodeURIComponent(token)}` : `?token=${encodeURIComponent(token)}`) : ""));
      const res = await fetch(fullUrl, {
        headers,
        credentials: "include",
      });

      if (!res.ok) {
        let errorMsg = `Erro ${res.status} ao baixar arquivo.`;
        try {
          const json = await res.json();
          if (json.error) errorMsg = json.error;
        } catch {}
        throw new Error(errorMsg);
      }

      let filename = defaultFilename;
      const disposition = res.headers.get("content-disposition");
      if (disposition && disposition.includes("filename=")) {
        const match = disposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }

      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1000);
    },
    async downloadReport(id: string): Promise<void> {
      return this.downloadFile(`/api/reports/${id}/download`, `relatorio-${id.slice(0, 8)}.pdf`);
    },
    async downloadRecording(id: string): Promise<void> {
      return this.downloadFile(`/api/reports/${id}/recording`, `gravacao-${id.slice(0, 8)}.webm`);
    },
    async delete(id: string): Promise<{ success: boolean; message?: string }> {
      return request<{ success: boolean; message?: string }>(`/api/worklogs/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Tags Mestre / Categorias de Plataforma
  tags: {
    async getAll(): Promise<TagItem[]> {
      return request<TagItem[]>("/api/tags");
    },
    async create(data: { name: string; color?: string }): Promise<{ success: boolean; tag: TagItem }> {
      return request<{ success: boolean; tag: TagItem }>("/api/tags", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async update(id: string, data: { name: string; color?: string }): Promise<{ success: boolean; tag: TagItem }> {
      return request<{ success: boolean; tag: TagItem }>(`/api/tags/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    async delete(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/tags/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Links Importantes Compartilhados
  importantLinks: {
    async getAll(): Promise<ImportantLinkItem[]> {
      return request<ImportantLinkItem[]>("/api/important-links");
    },
    async create(
      data: ImportantLinkPayload
    ): Promise<{ success: boolean; link: ImportantLinkItem }> {
      return request<{ success: boolean; link: ImportantLinkItem }>("/api/important-links", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async update(
      id: string,
      data: ImportantLinkPayload
    ): Promise<{ success: boolean; link: ImportantLinkItem }> {
      return request<{ success: boolean; link: ImportantLinkItem }>(
        `/api/important-links/${id}`,
        {
          method: "PUT",
          body: JSON.stringify(data),
        }
      );
    },
    async delete(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/important-links/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Notificações
  notifications: {
    async getAll(): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
      return request<{ notifications: NotificationItem[]; unreadCount: number }>("/api/notifications");
    },
    async markAsRead(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/notifications/${id}/read`, {
        method: "PATCH",
      });
    },
    async markAllAsRead(): Promise<{ success: boolean }> {
      return request<{ success: boolean }>("/api/notifications/read-all", {
        method: "PATCH",
      });
    },
  },

  // Agenda Compartilhada
  agenda: {
    async getAll(): Promise<AgendaEventItem[]> {
      return request<AgendaEventItem[]>("/api/agenda");
    },
    async create(data: {
      title: string;
      date: string;
      time: string;
      endTime?: string | null;
      category: string;
      employeeId: string;
      clientId: string;
      notes?: string | null;
    }): Promise<{ success: boolean; event: AgendaEventItem }> {
      return request<{ success: boolean; event: AgendaEventItem }>("/api/agenda", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async update(
      id: string,
      data: Partial<{
        title: string;
        date: string;
        time: string;
        endTime: string | null;
        category: string;
        completed: boolean;
        employeeId: string | null;
        clientId: string | null;
        notes: string | null;
        media: string | null;
        completedAt: string | null;
      }>
    ): Promise<{ success: boolean; event: AgendaEventItem }> {
      return request<{ success: boolean; event: AgendaEventItem }>(`/api/agenda/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    async completeWithNotes(
      id: string,
      formData: FormData
    ): Promise<{ success: boolean; event: AgendaEventItem }> {
      return request<{ success: boolean; event: AgendaEventItem }>(`/api/agenda/${id}/complete`, {
        method: "POST",
        body: formData,
      });
    },
    async delete(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/agenda/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Gestão de Funcionários
  employees: {
    async list(): Promise<EmployeeItem[]> {
      return request<EmployeeItem[]>("/api/employees");
    },
    async getAll(): Promise<EmployeeItem[]> {
      return request<EmployeeItem[]>("/api/employees");
    },
    async create(data: { name: string; email: string; password: string; role?: string }): Promise<{ success: boolean; id: string }> {
      return request<{ success: boolean; id: string }>("/api/employees", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async update(id: string, data: { name: string; password?: string; role?: string; active: boolean }): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/employees/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    async delete(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/employees/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Gestão de Clientes
  clients: {
    async getAll(): Promise<ClientItem[]> {
      return request<ClientItem[]>("/api/clients");
    },
    async getById(id: string): Promise<ClientProfileData> {
      return request<ClientProfileData>(`/api/clients/${id}`);
    },
    async create(data: { name: string; managerId?: string | null }): Promise<{ success: boolean; client: ClientItem }> {
      return request<{ success: boolean; client: ClientItem }>("/api/clients", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async update(
      id: string,
      data: { name?: string; managerId?: string | null; location?: string | null } | FormData
    ): Promise<{ success: boolean; client: ClientItem }> {
      return request<{ success: boolean; client: ClientItem }>(`/api/clients/${id}`, {
        method: "PUT",
        body: data instanceof FormData ? data : JSON.stringify(data),
      });
    },
    async delete(id: string): Promise<{ success: boolean; message?: string }> {
      return request<{ success: boolean; message?: string }>(`/api/clients/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Gestão de Categorias de Atendimento
  categories: {
    async getAll(all = false): Promise<WorkLogCategoryItem[]> {
      const query = all ? "?all=true" : "";
      return request<WorkLogCategoryItem[]>(`/api/categories${query}`);
    },
    async getById(id: string): Promise<WorkLogCategoryItem> {
      return request<WorkLogCategoryItem>(`/api/categories/${id}`);
    },
    async create(data: {
      name: string;
      subtitle?: string | null;
      icon?: string;
      color?: string;
      notifyRole?: string | null;
      targetKanban?: boolean;
      lockStatus?: boolean;
      targetStatus?: string | null;
      active?: boolean;
      order?: number;
    }): Promise<WorkLogCategoryItem> {
      return request<WorkLogCategoryItem>("/api/categories", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    async update(
      id: string,
      data: {
        name?: string;
        subtitle?: string | null;
        icon?: string;
        color?: string;
        notifyRole?: string | null;
        targetKanban?: boolean;
        lockStatus?: boolean;
        targetStatus?: string | null;
        active?: boolean;
        order?: number;
      }
    ): Promise<WorkLogCategoryItem> {
      return request<WorkLogCategoryItem>(`/api/categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    async delete(id: string): Promise<{ message: string; id: string }> {
      return request<{ message: string; id: string }>(`/api/categories/${id}`, {
        method: "DELETE",
      });
    },
  },

  // Phone Finder
  phoneFinder: {
    async getCards(): Promise<PhoneCardItem[]> {
      return request<PhoneCardItem[]>("/api/cards");
    },
    async getCard(id: string): Promise<PhoneCardItem> {
      return request<PhoneCardItem>(`/api/cards/${id}`);
    },
    async createCard(payload: {
      name: string;
      description?: string;
    }): Promise<PhoneCardItem> {
      return request<PhoneCardItem>("/api/cards", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    async updateCard(
      id: string,
      payload: { name?: string; description?: string | null }
    ): Promise<PhoneCardItem> {
      return request<PhoneCardItem>(`/api/cards/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    },
    async deleteCard(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/cards/${id}`, {
        method: "DELETE",
      });
    },
    async generatePairingCode(id: string): Promise<PhonePairingCodeResponse> {
      return request<PhonePairingCodeResponse>(`/api/cards/${id}/pairing-code`, {
        method: "POST",
      });
    },
    async unpairCard(id: string): Promise<{ success: boolean }> {
      return request<{ success: boolean }>(`/api/cards/${id}/unpair`, {
        method: "POST",
      });
    },
    async locateCard(id: string): Promise<PhoneCommandFeedback> {
      return requestPhoneCommand(id, "locate");
    },
    async vibrateCard(id: string): Promise<PhoneCommandFeedback> {
      return requestPhoneCommand(id, "vibrate");
    },
  },

  // Perfil de Usuário
  profile: {
    async getMe(): Promise<UserProfilePageData> {
      return request<UserProfilePageData>("/api/profile/me");
    },
    async getById(id: string): Promise<UserProfilePageData> {
      return request<UserProfilePageData>(`/api/profile/${id}`);
    },
    async updateMe(formData: FormData): Promise<{ success: boolean; user: UserProfile }> {
      return request<{ success: boolean; user: UserProfile }>("/api/profile/me", {
        method: "PATCH",
        body: formData,
      });
    },
  },
};
