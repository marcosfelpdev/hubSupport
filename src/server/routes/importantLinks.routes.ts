import { Router, Request, Response, RequestHandler } from "express";
import { prisma } from "../../lib/prisma";
import { validateImportantLinkInput } from "../../lib/importantLinks";
import { authenticateToken } from "../auth";

export interface ImportantLinkRecord {
  id: string;
  title: string;
  url: string;
  order: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ImportantLinkRepository {
  findAll(): Promise<ImportantLinkRecord[]>;
  findById(id: string): Promise<ImportantLinkRecord | null>;
  getNextOrder(): Promise<number>;
  create(data: { title: string; url: string; order: number }): Promise<ImportantLinkRecord>;
  update(
    id: string,
    data: { title: string; url: string; order?: number }
  ): Promise<ImportantLinkRecord>;
  delete(id: string): Promise<void>;
}

/**
 * Builds the Prisma-backed repository for important links.
 */
export function createPrismaImportantLinkRepository(
  client: typeof prisma = prisma
): ImportantLinkRepository {
  return {
    async findAll() {
      return client.importantLink.findMany({
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      });
    },
    async findById(id: string) {
      return client.importantLink.findUnique({ where: { id } });
    },
    async getNextOrder() {
      const result = await client.importantLink.aggregate({
        _max: { order: true },
      });
      return (result._max.order ?? 0) + 1;
    },
    async create(data) {
      return client.importantLink.create({ data });
    },
    async update(id, data) {
      return client.importantLink.update({
        where: { id },
        data,
      });
    },
    async delete(id) {
      await client.importantLink.delete({ where: { id } });
    },
  };
}

const prismaImportantLinkRepository: ImportantLinkRepository =
  createPrismaImportantLinkRepository();

/**
 * Builds the Express router for shared workspace important links.
 */
export function createImportantLinksRouter(
  repo: ImportantLinkRepository = prismaImportantLinkRepository,
  authMiddleware: RequestHandler = authenticateToken
): Router {
  const router = Router();

  router.get("/", authMiddleware, async (_req: Request, res: Response): Promise<void> => {
    try {
      const links = await repo.findAll();
      res.json(links);
    } catch (error) {
      console.error("[ImportantLinks] Erro ao listar links:", error);
      res.status(500).json({ error: "Erro ao buscar links importantes." });
    }
  });

  router.post("/", authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
      const validation = validateImportantLinkInput({
        title: req.body?.title,
        url: req.body?.url,
        order: req.body?.order,
      });

      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const order =
        validation.data.order !== undefined
          ? validation.data.order
          : await repo.getNextOrder();

      const link = await repo.create({
        title: validation.data.title,
        url: validation.data.url,
        order,
      });

      res.status(201).json({ success: true, link });
    } catch (error) {
      console.error("[ImportantLinks] Erro ao criar link:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Erro interno ao cadastrar link.",
      });
    }
  });

  router.put("/:id", authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
      const id = String(req.params.id || "");
      const existing = await repo.findById(id);
      if (!existing) {
        res.status(404).json({ error: "Link importante não encontrado." });
        return;
      }

      const validation = validateImportantLinkInput({
        title: req.body?.title,
        url: req.body?.url,
        order: req.body?.order,
      });

      if (!validation.ok) {
        res.status(400).json({ error: validation.error });
        return;
      }

      const link = await repo.update(id, {
        title: validation.data.title,
        url: validation.data.url,
        ...(validation.data.order !== undefined ? { order: validation.data.order } : {}),
      });

      res.json({ success: true, link });
    } catch (error) {
      console.error("[ImportantLinks] Erro ao atualizar link:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Erro interno ao atualizar link.",
      });
    }
  });

  router.delete("/:id", authMiddleware, async (req: Request, res: Response): Promise<void> => {
    try {
      const id = String(req.params.id || "");
      const existing = await repo.findById(id);
      if (!existing) {
        res.status(404).json({ error: "Link importante não encontrado." });
        return;
      }

      await repo.delete(id);
      res.json({ success: true });
    } catch (error) {
      console.error("[ImportantLinks] Erro ao excluir link:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Erro interno ao excluir link.",
      });
    }
  });

  return router;
}

export default createImportantLinksRouter();
