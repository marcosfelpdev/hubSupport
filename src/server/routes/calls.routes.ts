import { Router, Request, Response } from "express";
import { prisma } from "../../lib/prisma";
import { authenticateToken } from "../auth";
import {
  isMissingAvatarColumnError,
  parseAvatarConfig,
  sanitizeAvatarConfig,
} from "../calls/avatarValidation";
import { broadcastUserAvatarUpdated } from "../calls/socketServer";

const router = Router();

let missingColumnWarned = false;

function warnMissingColumn(): void {
  if (!missingColumnWarned) {
    missingColumnWarned = true;
    console.warn(
      "[Calls] Coluna User.avatarConfig ainda não existe no banco Postgres. Execute `npx prisma db push` para persistir avatares."
    );
  }
}

// GET /api/calls/users - Lista usuários ativos para chamadas (sem senha)
router.get(
  "/users",
  authenticateToken,
  async (_req: Request, res: Response): Promise<void> => {
    try {
      const users = await prisma.user.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          avatarUrl: true,
          avatarConfig: true,
        },
      });

      res.json(
        users.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          avatarUrl: u.avatarUrl,
          avatarConfig: parseAvatarConfig(u.avatarConfig),
        }))
      );
    } catch (err) {
      if (isMissingAvatarColumnError(err)) {
        warnMissingColumn();
        try {
          const users = await prisma.user.findMany({
            where: { active: true },
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              avatarUrl: true,
            },
          });

          res.json(
            users.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              role: u.role,
              avatarUrl: u.avatarUrl,
              avatarConfig: null,
            }))
          );
          return;
        } catch (fallbackErr) {
          console.error(
            "[Calls] Erro no fallback ao listar usuários:",
            fallbackErr
          );
        }
      }

      console.error("[Calls] Erro ao listar usuários:", err);
      res.status(500).json({ error: "Erro ao listar usuários para chamadas." });
    }
  }
);

// GET /api/calls/avatar - Retorna avatarConfig do usuário autenticado
router.get(
  "/avatar",
  authenticateToken,
  async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;

    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { avatarConfig: true },
      });

      if (!user) {
        res.status(404).json({ error: "Usuário não encontrado." });
        return;
      }

      res.json({ avatarConfig: parseAvatarConfig(user.avatarConfig) });
    } catch (err) {
      if (isMissingAvatarColumnError(err)) {
        warnMissingColumn();
        res.json({ avatarConfig: null });
        return;
      }

      console.error("[Calls] Erro ao buscar avatarConfig:", err);
      res.status(500).json({ error: "Erro ao carregar configuração de avatar." });
    }
  }
);

// PUT /api/calls/avatar - Valida, salva e transmite avatarConfig do usuário autenticado
router.put(
  "/avatar",
  authenticateToken,
  async (req: Request, res: Response): Promise<void> => {
    const userId = req.user!.id;
    const rawBody =
      req.body &&
      typeof req.body === "object" &&
      "avatarConfig" in req.body &&
      req.body.avatarConfig !== undefined
        ? req.body.avatarConfig
        : req.body;

    const sanitized = sanitizeAvatarConfig(rawBody);

    try {
      await prisma.user.update({
        where: { id: userId },
        data: { avatarConfig: JSON.stringify(sanitized) },
        select: { id: true },
      });

      broadcastUserAvatarUpdated(userId, sanitized);
      res.json({ avatarConfig: sanitized });
    } catch (err) {
      if (isMissingAvatarColumnError(err)) {
        warnMissingColumn();
        broadcastUserAvatarUpdated(userId, sanitized);
        res.status(200).json({
          avatarConfig: sanitized,
          warning:
            "Coluna avatarConfig ainda não existe no banco. Execute prisma db push para persistência.",
        });
        return;
      }

      console.error("[Calls] Erro ao salvar avatarConfig:", err);
      res.status(500).json({ error: "Erro ao salvar configuração de avatar." });
    }
  }
);

export default router;
