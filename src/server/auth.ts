import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";

export const JWT_SECRET =
  process.env.JWT_SECRET ||
  process.env.NEXTAUTH_SECRET ||
  process.env.AUTH_SECRET ||
  "hub-support-super-secret-key-change-in-production-32chars";

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  console.warn("[Auth] AVISO: Variável JWT_SECRET não configurada no ambiente. Usando chave de contingência.");
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  location?: string | null;
  birthDate?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function generateToken(user: { id: string; name: string; email: string; role: string }): string {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export async function verifySessionToken(token: string): Promise<AuthenticatedUser | null> {
  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      email: string;
      role: string;
    };

    if (!decoded?.id) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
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
      },
    });

    if (!user || !user.active) {
      return null;
    }

    return user;
  } catch {
    return null;
  }
}

export async function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let token: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    } else if (req.query && req.query.token) {
      token = Array.isArray(req.query.token) ? String(req.query.token[0]) : String(req.query.token);
    }

    if (!token) {
      res.status(401).json({ error: "Não autorizado. Token de sessão não fornecido." });
      return;
    }

    jwt.verify(token, JWT_SECRET);

    const user = await verifySessionToken(token);

    if (!user) {
      res.status(401).json({ error: "Sessão inválida ou usuário inativo." });
      return;
    }

    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ error: "Token inválido ou expirado. Faça login novamente." });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== "ADMIN") {
    res.status(403).json({ error: "Acesso negado. Apenas administradores podem executar esta ação." });
    return;
  }
  next();
}

export function requireTechnicianOrAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || (req.user.role !== "TECHNICIAN" && req.user.role !== "ADMIN")) {
    res.status(403).json({ error: "Acesso restrito à equipe técnica ou administradores." });
    return;
  }
  next();
}


export function requireTechnicianManagerOrAdmin(req: Request, res: Response, next: NextFunction): void {
  const role = req.user?.role?.toUpperCase();
  if (role !== "TECHNICIAN" && role !== "MANAGER" && role !== "ADMIN") {
    res.status(403).json({ error: "Acesso restrito a administradores, gestores e técnicos." });
    return;
  }
  next();
}
