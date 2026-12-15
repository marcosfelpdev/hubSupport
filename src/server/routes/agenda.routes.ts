import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import fsSync from "fs";
import { prisma } from "../../lib/prisma";
import { authenticateToken } from "../auth";
import { uploadFileFromDisk } from "../services/r2Storage";

const router = Router();

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function toMinutes(hhmm: string): number | null {
  const match = HHMM_REGEX.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

const TEMP_DIR = path.join(process.cwd(), "storage", "temp");
if (!fsSync.existsSync(TEMP_DIR)) {
  fsSync.mkdirSync(TEMP_DIR, { recursive: true });
}

// Configuração do Multer com armazenamento temporário em disco para evitar OOM
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, TEMP_DIR);
  },
  filename: (_req, file, cb) => {
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `${Date.now()}-${cleanName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 1024 * 1024 * 1024, // Limite de 1GB
  },
});

// GET /api/agenda - Lista todos os compromissos compartilhados
router.get("/", authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const events = await prisma.agendaEvent.findMany({
      orderBy: [
        { date: "asc" },
        { time: "asc" },
      ],
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        client: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.json(events);
  } catch (error) {
    console.error("[Agenda] Erro ao listar eventos da agenda:", error);
    res.status(500).json({ error: "Erro ao buscar eventos da agenda." });
  }
});

// POST /api/agenda - Criação de novo compromisso na agenda compartilhada
router.post("/", authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, date, time, endTime, category, employeeId, clientId, notes } = req.body;

    if (!title || typeof title !== "string" || !title.trim()) {
      res.status(400).json({ error: "O título do compromisso é obrigatório." });
      return;
    }

    if (!date || typeof date !== "string" || !date.trim()) {
      res.status(400).json({ error: "A data do compromisso é obrigatória." });
      return;
    }

    if (!time || typeof time !== "string" || !time.trim()) {
      res.status(400).json({ error: "O horário do compromisso é obrigatório." });
      return;
    }

    const startMinutes = toMinutes(time);
    if (startMinutes === null) {
      res.status(400).json({ error: "Horário de início inválido (use HH:mm)." });
      return;
    }

    let cleanEndTime: string | null = null;
    if (endTime !== undefined && endTime !== null && String(endTime).trim() !== "") {
      if (typeof endTime !== "string") {
        res.status(400).json({ error: "Horário de término inválido (use HH:mm)." });
        return;
      }
      const endMinutes = toMinutes(endTime);
      if (endMinutes === null) {
        res.status(400).json({ error: "Horário de término inválido (use HH:mm)." });
        return;
      }
      if (endMinutes <= startMinutes) {
        res.status(400).json({ error: "O horário de término deve ser maior que o horário de início." });
        return;
      }
      cleanEndTime = endTime.trim();
    }

    if (!category || typeof category !== "string" || !category.trim()) {
      res.status(400).json({ error: "A categoria do compromisso é obrigatória." });
      return;
    }

    if (!employeeId || typeof employeeId !== "string" || !employeeId.trim()) {
      res.status(400).json({ error: "O colaborador responsável é obrigatório." });
      return;
    }

    if (!clientId || typeof clientId !== "string" || !clientId.trim()) {
      res.status(400).json({ error: "O cliente é obrigatório." });
      return;
    }

    const cleanEmployeeId = employeeId.trim();
    const cleanClientId = clientId.trim();

    const [employeeExists, clientExists] = await Promise.all([
      prisma.user.findUnique({ where: { id: cleanEmployeeId }, select: { id: true } }),
      prisma.client.findUnique({ where: { id: cleanClientId }, select: { id: true } }),
    ]);

    if (!employeeExists) {
      res.status(400).json({ error: "O colaborador selecionado não foi encontrado." });
      return;
    }

    if (!clientExists) {
      res.status(400).json({ error: "O cliente selecionado não foi encontrado." });
      return;
    }

    const user = req.user!;

    // Cria o evento na agenda com todos os campos obrigatórios vinculados
    const newEvent = await prisma.agendaEvent.create({
      data: {
        title: title.trim(),
        date: date.trim(),
        time: time.trim(),
        endTime: cleanEndTime,
        category: category.trim(),
        notes: typeof notes === "string" && notes.trim() ? notes.trim() : null,
        completed: false,
        employeeId: cleanEmployeeId,
        createdById: user.id,
        clientId: cleanClientId,
        notificationSent: false,
      },
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        client: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.status(201).json({ success: true, event: newEvent });
  } catch (error) {
    console.error("[Agenda] Erro ao criar compromisso:", error);
    res.status(500).json({ error: "Erro ao salvar compromisso na agenda." });
  }
});

// PATCH /api/agenda/:id - Atualização de status (concluído) ou dados do evento
router.patch("/:id", authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { completed, title, date, time, endTime, category, employeeId, clientId, notes, media, completedAt } = req.body;

    const existingEvent = await prisma.agendaEvent.findUnique({
      where: { id },
      select: { date: true, time: true, endTime: true, employeeId: true },
    });

    if (!existingEvent) {
      res.status(404).json({ error: "Compromisso não encontrado na agenda." });
      return;
    }

    const dataToUpdate: Record<string, unknown> = {};

    if (typeof completed === "boolean") {
      dataToUpdate.completed = completed;
      if (completed && completedAt === undefined) {
        dataToUpdate.completedAt = new Date();
      } else if (!completed && completedAt === undefined) {
        dataToUpdate.completedAt = null;
      }
    }

    if (completedAt !== undefined) {
      dataToUpdate.completedAt = completedAt ? new Date(completedAt) : null;
    }

    if (notes !== undefined) {
      dataToUpdate.notes = typeof notes === "string" ? notes.trim() : null;
    }

    if (media !== undefined) {
      dataToUpdate.media = typeof media === "string" ? media : JSON.stringify(media);
    }

    if (title && typeof title === "string" && title.trim()) {
      dataToUpdate.title = title.trim();
    }

    if (date && typeof date === "string" && date.trim()) {
      const nextDate = date.trim();
      dataToUpdate.date = nextDate;
      if (nextDate !== existingEvent.date) {
        dataToUpdate.notificationSent = false;
      }
    }

    if (time && typeof time === "string" && time.trim()) {
      const nextTime = time.trim();
      if (toMinutes(nextTime) === null) {
        res.status(400).json({ error: "Horário de início inválido (use HH:mm)." });
        return;
      }
      dataToUpdate.time = nextTime;
      if (nextTime !== existingEvent.time) {
        dataToUpdate.notificationSent = false;
      }
    }

    if (endTime !== undefined) {
      if (endTime === null || String(endTime).trim() === "") {
        dataToUpdate.endTime = null;
      } else if (typeof endTime === "string") {
        const nextEnd = endTime.trim();
        const endMinutes = toMinutes(nextEnd);
        const effectiveStart = (dataToUpdate.time as string | undefined) ?? existingEvent.time;
        const startMinutes = toMinutes(effectiveStart);
        if (endMinutes === null) {
          res.status(400).json({ error: "Horário de término inválido (use HH:mm)." });
          return;
        }
        if (startMinutes !== null && endMinutes <= startMinutes) {
          res.status(400).json({ error: "O horário de término deve ser maior que o horário de início." });
          return;
        }
        dataToUpdate.endTime = nextEnd;
      }
    }

    if (category && typeof category === "string" && category.trim()) {
      dataToUpdate.category = category.trim();
    }

    if (employeeId !== undefined) {
      const nextEmployeeId =
        employeeId && typeof employeeId === "string" && employeeId.trim() ? employeeId.trim() : null;
      dataToUpdate.employeeId = nextEmployeeId;
      if (nextEmployeeId !== existingEvent.employeeId) {
        dataToUpdate.notificationSent = false;
      }
    }

    if (clientId !== undefined) {
      dataToUpdate.clientId = clientId && typeof clientId === "string" && clientId.trim() ? clientId.trim() : null;
    }

    const updatedEvent = await prisma.agendaEvent.update({
      where: { id },
      data: dataToUpdate,
      include: {
        employee: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        client: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    res.json({ success: true, event: updatedEvent });
  } catch (error) {
    console.error("[Agenda] Erro ao atualizar compromisso:", error);
    res.status(500).json({ error: "Erro ao atualizar compromisso." });
  }
});

// POST /api/agenda/:id/complete - Registra ata/notas e mídias de conclusão da reunião
router.post(
  "/:id/complete",
  authenticateToken,
  upload.array("media", 10),
  async (req: Request, res: Response): Promise<void> => {
    const files = req.files as Express.Multer.File[] | undefined;
    const tempFilesToClean: string[] = [];

    if (files) {
      for (const file of files) {
        if (file.path) tempFilesToClean.push(file.path);
      }
    }

    try {
      const id = req.params.id as string;
      const { notes } = req.body;

      const existingEvent = await prisma.agendaEvent.findUnique({
        where: { id },
      });

      if (!existingEvent) {
        res.status(404).json({ error: "Compromisso não encontrado na agenda." });
        return;
      }

      // Processar mídias existentes
      const mediaPaths: string[] = [];
      if (existingEvent.media) {
        try {
          const parsed = JSON.parse(existingEvent.media);
          if (Array.isArray(parsed)) {
            mediaPaths.push(...parsed);
          }
        } catch {
          // ignore
        }
      }

      // Upload de novos arquivos via streaming para o R2 / disco
      if (files && files.length > 0) {
        for (const file of files) {
          const cleanName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
          const key = `uploads/agenda/${Date.now()}-${cleanName}`;
          await uploadFileFromDisk(file.path, key, file.mimetype || "application/octet-stream");
          mediaPaths.push(`/${key}`);
        }
      }

      const updatedEvent = await prisma.agendaEvent.update({
        where: { id },
        data: {
          completed: true,
          completedAt: new Date(),
          notes: notes && typeof notes === "string" ? notes.trim() : (existingEvent.notes || null),
          media: JSON.stringify(mediaPaths),
        },
        include: {
          employee: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              name: true,
            },
          },
          client: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      });

      res.json({ success: true, event: updatedEvent });
    } catch (error) {
      console.error("[Agenda] Erro ao concluir compromisso com ata:", error);
      res.status(500).json({ error: "Erro ao registrar ata e concluir reunião." });
    } finally {
      // Limpeza de arquivos temporários do Multer
      for (const tempPath of tempFilesToClean) {
        try {
          if (fsSync.existsSync(tempPath)) {
            fsSync.unlinkSync(tempPath);
          }
        } catch (cleanupErr) {
          console.warn(`[Agenda] Falha ao limpar arquivo temporário ${tempPath}:`, cleanupErr);
        }
      }
    }
  }
);

// DELETE /api/agenda/:id - Remoção de compromisso
router.delete("/:id", authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;

    await prisma.agendaEvent.delete({
      where: { id },
    });

    res.json({ success: true, message: "Compromisso removido com sucesso." });
  } catch (error) {
    console.error("[Agenda] Erro ao excluir compromisso:", error);
    res.status(500).json({ error: "Erro ao excluir compromisso." });
  }
});

export default router;

