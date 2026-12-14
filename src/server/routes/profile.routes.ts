import { Router, Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { authenticateToken } from "../auth";
import { uploadFileFromDisk, deleteFile } from "../services/r2Storage";
import {
  optionalProfileImageUpload,
  getImageExtension,
  cleanupTempFiles,
} from "../middlewares/imageUpload";

const router = Router();

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function normalizeStatus(status: string | null | undefined): string {
  return (status || "").toLowerCase().trim();
}

export function classifyWorkLogStatus(
  status: string
): "solved" | "realizado" | "inProgress" | "waiting" | "other" {
  const n = normalizeStatus(status);
  if (
    n === "solucionado" ||
    n === "finalizadas" ||
    n === "finalizado" ||
    n === "concluído" ||
    n === "concluido"
  ) {
    return "solved";
  }
  if (n === "realizado") {
    return "realizado";
  }
  if (n === "em andamento" || n === "em progresso") {
    return "inProgress";
  }
  if (
    n === "aguardando reunião" ||
    n === "aguardando reuniao" ||
    n === "backlog" ||
    n === "pendências" ||
    n === "pendencias" ||
    n === "validação" ||
    n === "validacao" ||
    n === "em validação" ||
    n === "em validacao"
  ) {
    return "waiting";
  }
  return "other";
}

export function classifyKanbanStage(
  status: string
): "backlog" | "pendencias" | "emProgresso" | "validacao" | "finalizadas" {
  const n = normalizeStatus(status);
  if (
    n === "solucionado" ||
    n === "finalizadas" ||
    n === "finalizado" ||
    n === "concluído" ||
    n === "concluido"
  ) {
    return "finalizadas";
  }
  if (
    n === "validação" ||
    n === "validacao" ||
    n === "em validação" ||
    n === "em validacao"
  ) {
    return "validacao";
  }
  if (n === "em progresso" || n === "em andamento") {
    return "emProgresso";
  }
  if (
    n === "pendências" ||
    n === "pendencias" ||
    n === "aguardando reunião" ||
    n === "aguardando reuniao"
  ) {
    return "pendencias";
  }
  return "backlog";
}

async function buildProfilePayload(targetUserId: string, viewerId: string) {
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      avatarUrl: true,
      bannerUrl: true,
      location: true,
      birthDate: true,
      createdAt: true,
    },
  });

  if (!user) {
    return null;
  }

  const [managedClientsRaw, workLogs, statusHistory, agendaEvents] = await Promise.all([
    prisma.client.findMany({
      where: { managerId: targetUserId },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        createdAt: true,
      },
    }),
    prisma.workLog.findMany({
      where: {
        OR: [{ userId: targetUserId }, { assignedToId: targetUserId }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        requester: true,
        clientOrOffice: true,
        status: true,
        userId: true,
        assignedToId: true,
        clientId: true,
        createdAt: true,
        category: {
          select: {
            name: true,
            color: true,
          },
        },
      },
    }),
    prisma.workLogStatusHistory.findMany({
      where: { changedById: targetUserId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        workLogId: true,
        fromStatus: true,
        toStatus: true,
        createdAt: true,
        workLog: {
          select: {
            id: true,
            title: true,
            clientOrOffice: true,
            requester: true,
          },
        },
      },
    }),
    prisma.agendaEvent.findMany({
      where: {
        OR: [{ employeeId: targetUserId }, { createdById: targetUserId }],
      },
      orderBy: [{ date: "desc" }, { time: "desc" }],
      select: {
        id: true,
        title: true,
        date: true,
        time: true,
        endTime: true,
        category: true,
        completed: true,
        completedAt: true,
        employeeId: true,
        createdById: true,
        client: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
  ]);

  // Enriquece contagem de atendimentos e reuniões dos clientes sob gestão (mesma lógica da aba Clientes)
  const managedClients = await Promise.all(
    managedClientsRaw.map(async (client) => {
      const [workLogsCount, eventsCount] = await Promise.all([
        prisma.workLog.count({
          where: {
            OR: [
              { clientId: client.id },
              { clientOrOffice: { equals: client.name, mode: "insensitive" } },
            ],
          },
        }),
        prisma.agendaEvent.count({
          where: {
            OR: [
              { clientId: client.id },
              { title: { contains: client.name, mode: "insensitive" } },
            ],
          },
        }),
      ]);

      return {
        id: client.id,
        name: client.name,
        avatarUrl: client.avatarUrl,
        createdAt: client.createdAt,
        _count: {
          workLogs: workLogsCount,
          events: eventsCount,
        },
      };
    })
  );

  // Estatísticas de Atendimentos
  const workLogStats = {
    total: workLogs.length,
    createdByUser: 0,
    assignedToUser: 0,
    solved: 0,
    realizado: 0,
    inProgress: 0,
    waiting: 0,
    other: 0,
  };

  for (const log of workLogs) {
    if (log.userId === targetUserId) workLogStats.createdByUser += 1;
    if (log.assignedToId === targetUserId) workLogStats.assignedToUser += 1;
    const bucket = classifyWorkLogStatus(log.status);
    workLogStats[bucket] += 1;
  }

  const workLogResolutionRate =
    workLogStats.total > 0
      ? Math.round(((workLogStats.solved + workLogStats.realizado) / workLogStats.total) * 100)
      : 0;

  // Estatísticas de Movimentações no Kanban
  const kanbanStats = {
    total: statusHistory.length,
    backlog: 0,
    pendencias: 0,
    emProgresso: 0,
    validacao: 0,
    finalizadas: 0,
  };

  for (const move of statusHistory) {
    const stage = classifyKanbanStage(move.toStatus);
    kanbanStats[stage] += 1;
  }

  // Estatísticas de Reuniões / Agenda
  const meetingStats = {
    total: agendaEvents.length,
    completed: 0,
    upcoming: 0,
    asResponsible: 0,
    createdBy: 0,
  };

  for (const evt of agendaEvents) {
    if (evt.completed) {
      meetingStats.completed += 1;
    } else {
      meetingStats.upcoming += 1;
    }
    if (evt.employeeId === targetUserId) meetingStats.asResponsible += 1;
    if (evt.createdById === targetUserId) meetingStats.createdBy += 1;
  }

  const meetingCompletionRate =
    meetingStats.total > 0
      ? Math.round((meetingStats.completed / meetingStats.total) * 100)
      : 0;

  const totalActions = workLogStats.total + kanbanStats.total + meetingStats.completed;
  const completionDenominator = workLogStats.total + meetingStats.total;
  const completionScore =
    completionDenominator > 0
      ? Math.round(
          ((workLogStats.solved + workLogStats.realizado + meetingStats.completed) /
            completionDenominator) *
            100
        )
      : 0;

  return {
    user,
    isOwnProfile: targetUserId === viewerId,
    managedClients,
    overview: {
      totalActions,
      completionScore,
      workLogResolutionRate,
      meetingCompletionRate,
    },
    workLogs: {
      stats: workLogStats,
      recent: workLogs.slice(0, 8),
    },
    kanbanMoves: {
      stats: kanbanStats,
      recent: statusHistory.slice(0, 10),
    },
    meetings: {
      stats: meetingStats,
      recent: agendaEvents.slice(0, 8),
    },
  };
}

// GET /api/profile/me - Perfil e estatísticas do usuário autenticado
router.get("/me", authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const viewerId = req.user!.id;
    const payload = await buildProfilePayload(viewerId, viewerId);
    if (!payload) {
      res.status(404).json({ error: "Perfil de usuário não encontrado." });
      return;
    }
    res.json(payload);
  } catch (error) {
    console.error("[Profile] Erro ao carregar perfil próprio:", error);
    res.status(500).json({ error: "Erro ao carregar dados do perfil." });
  }
});

// GET /api/profile/:id - Perfil e estatísticas de um usuário específico
router.get("/:id", authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const viewerId = req.user!.id;
    const targetId = req.params.id === "me" ? viewerId : String(req.params.id);
    const payload = await buildProfilePayload(targetId, viewerId);
    if (!payload) {
      res.status(404).json({ error: "Usuário não encontrado." });
      return;
    }
    res.json(payload);
  } catch (error) {
    console.error("[Profile] Erro ao carregar perfil do usuário:", error);
    res.status(500).json({ error: "Erro ao carregar dados do perfil." });
  }
});

// PATCH /api/profile/me - Atualiza dados e mídias (foto e banner) do perfil autenticado
router.patch(
  "/me",
  authenticateToken,
  optionalProfileImageUpload,
  async (req: Request, res: Response): Promise<void> => {
    const filesMap = (req.files || {}) as Record<string, Express.Multer.File[]>;
    const avatarFile = filesMap.avatar?.[0];
    const bannerFile = filesMap.banner?.[0];

    try {
      const userId = req.user!.id;
      const existingUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          bannerUrl: true,
          location: true,
          birthDate: true,
        },
      });

      if (!existingUser) {
        res.status(404).json({ error: "Usuário não encontrado." });
        return;
      }

      const { name, location, birthDate, removeAvatar, removeBanner } = req.body;

      const updateData: {
        name?: string;
        location?: string | null;
        birthDate?: string | null;
        avatarUrl?: string | null;
        bannerUrl?: string | null;
      } = {};

      if (name !== undefined) {
        const cleanName = String(name).trim();
        if (!cleanName) {
          res.status(400).json({ error: "O nome não pode ficar em branco." });
          return;
        }
        if (cleanName.length > 120) {
          res.status(400).json({ error: "O nome deve ter no máximo 120 caracteres." });
          return;
        }
        updateData.name = cleanName;
      }

      if (location !== undefined) {
        const cleanLocation = String(location).trim();
        if (cleanLocation.length > 120) {
          res.status(400).json({ error: "A localização deve ter no máximo 120 caracteres." });
          return;
        }
        updateData.location = cleanLocation || null;
      }

      if (birthDate !== undefined) {
        const cleanBirthDate = String(birthDate).trim();
        if (!cleanBirthDate) {
          updateData.birthDate = null;
        } else {
          if (!DATE_REGEX.test(cleanBirthDate)) {
            res.status(400).json({ error: "Data de aniversário inválida. Use o formato AAAA-MM-DD." });
            return;
          }
          const parsed = new Date(`${cleanBirthDate}T12:00:00Z`);
          if (isNaN(parsed.getTime())) {
            res.status(400).json({ error: "Data de aniversário inválida." });
            return;
          }
          updateData.birthDate = cleanBirthDate;
        }
      }

      const filesToDeleteAfterUpdate: string[] = [];

      if (avatarFile) {
        const ext = getImageExtension(avatarFile);
        const key = `uploads/avatar-${userId}-${Date.now()}${ext}`;
        await uploadFileFromDisk(avatarFile.path, key, avatarFile.mimetype);
        updateData.avatarUrl = `/${key}`;
        if (existingUser.avatarUrl && existingUser.avatarUrl.startsWith("/uploads/")) {
          filesToDeleteAfterUpdate.push(existingUser.avatarUrl.replace(/^\/+/, ""));
        }
      } else if (removeAvatar === "true" || removeAvatar === true) {
        updateData.avatarUrl = null;
        if (existingUser.avatarUrl && existingUser.avatarUrl.startsWith("/uploads/")) {
          filesToDeleteAfterUpdate.push(existingUser.avatarUrl.replace(/^\/+/, ""));
        }
      }

      if (bannerFile) {
        const ext = getImageExtension(bannerFile);
        const key = `uploads/banner-${userId}-${Date.now()}${ext}`;
        await uploadFileFromDisk(bannerFile.path, key, bannerFile.mimetype);
        updateData.bannerUrl = `/${key}`;
        if (existingUser.bannerUrl && existingUser.bannerUrl.startsWith("/uploads/")) {
          filesToDeleteAfterUpdate.push(existingUser.bannerUrl.replace(/^\/+/, ""));
        }
      } else if (removeBanner === "true" || removeBanner === true) {
        updateData.bannerUrl = null;
        if (existingUser.bannerUrl && existingUser.bannerUrl.startsWith("/uploads/")) {
          filesToDeleteAfterUpdate.push(existingUser.bannerUrl.replace(/^\/+/, ""));
        }
      }

      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          active: true,
          avatarUrl: true,
          bannerUrl: true,
          location: true,
          birthDate: true,
          createdAt: true,
        },
      });

      // Remove arquivos antigos após persistência bem-sucedida
      for (const oldKey of filesToDeleteAfterUpdate) {
        await deleteFile(oldKey);
      }

      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error("[Profile] Erro ao atualizar perfil:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Erro ao atualizar perfil.",
      });
    } finally {
      await cleanupTempFiles([avatarFile, bannerFile]);
    }
  }
);

export default router;
