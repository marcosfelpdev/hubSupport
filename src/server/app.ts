import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import fs from "fs";
import multer from "multer";

import authRoutes from "./routes/auth.routes";
import worklogsRoutes from "./routes/worklogs.routes";
import reportsRoutes from "./routes/reports.routes";
import notificationsRoutes from "./routes/notifications.routes";
import employeesRoutes from "./routes/employees.routes";
import tagsRoutes from "./routes/tags.routes";
import agendaRoutes from "./routes/agenda.routes";
import clientsRoutes from "./routes/clients.routes";
import categoriesRoutes from "./routes/categories.routes";
import cardsRoutes from "./routes/cards.routes";
import importantLinksRoutes from "./routes/importantLinks.routes";
import profileRoutes from "./routes/profile.routes";
import callsRoutes from "./routes/calls.routes";
import { getFileStream } from "./services/r2Storage";
import { getLatestApkVersion } from "./phoneFinder/apkVersionService";

export const app = express();

// Middlewares essenciais
app.use(
  cors({
    origin: true, // Permite chamadas do client com credenciais
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Servir uploads (Cloudflare R2 com fallback para disco local)
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const EXT_MIME_MAP: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

app.get("/uploads/:filename", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filename = String(req.params.filename);
    const key = `uploads/${filename}`;
    const fileInfo = await getFileStream(key);
    const ext = path.extname(filename).toLowerCase();
    res.setHeader(
      "Content-Type",
      fileInfo.contentType || EXT_MIME_MAP[ext] || "application/octet-stream"
    );
    if (fileInfo.contentLength) {
      res.setHeader("Content-Length", fileInfo.contentLength);
    }
    fileInfo.stream.pipe(res);
  } catch {
    next();
  }
});

app.use("/uploads", express.static(UPLOAD_DIR));

// Health check
app.get("/api/health", (req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Download público do APK Android do Phone Finder (via QR Code no painel)
app.get("/api/phone-finder/apk", async (req: Request, res: Response) => {
  try {
    const fileInfo = await getFileStream("phone-finder/hubsupport-phone-finder.apk");
    res.setHeader("Content-Type", "application/vnd.android.package-archive");
    res.setHeader("Content-Disposition", 'attachment; filename="hubsupport-phone-finder.apk"');
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    if (fileInfo.contentLength) {
      res.setHeader("Content-Length", String(fileInfo.contentLength));
    }
    fileInfo.stream.on("error", (streamErr) => {
      console.error("[PhoneFinder] Erro ao transmitir APK:", streamErr);
      if (!res.headersSent) {
        res.status(500).json({ error: "Erro ao transmitir o arquivo APK." });
      } else {
        res.end();
      }
    });
    fileInfo.stream.pipe(res);
  } catch (err) {
    console.error("[PhoneFinder] APK indisponível para download:", err);
    res.status(404).json({
      error: "APK do Phone Finder ainda não foi publicado no servidor.",
    });
  }
});

// Metadados públicos da versão atual do APK Android do Phone Finder
app.get("/api/phone-finder/version", async (req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  const bypassCache = req.query.fresh === "1";

  try {
    const versionInfo = await getLatestApkVersion({ bypassCache });
    if (!versionInfo) {
      res.status(404).json({
        error: "Metadados de versão ainda não publicados.",
      });
      return;
    }

    res.status(200).json(versionInfo);
  } catch (err) {
    console.error("[PhoneFinder] Erro ao consultar metadados de versão do APK:", err);
    res.status(404).json({
      error: "Metadados de versão ainda não publicados.",
    });
  }
});

// Rotas da API REST
app.use("/api/auth", authRoutes);
app.use("/api/worklogs", worklogsRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/employees", employeesRoutes);
app.use("/api/tags", tagsRoutes);
app.use("/api/agenda", agendaRoutes);
app.use("/api/clients", clientsRoutes);
app.use("/api/categories", categoriesRoutes);
app.use("/api/cards", cardsRoutes);
app.use("/api/important-links", importantLinksRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/calls", callsRoutes);

// Servir frontend SPA compilado se existir (Modo Produção ou Build Estática)
const DIST_DIR = path.join(process.cwd(), "dist");
if (!fs.existsSync(DIST_DIR)) {
  // ok
} else {
  app.use(express.static(DIST_DIR));
  app.use((req: Request, res: Response, next: NextFunction) => {
    // Se a rota começar com /api ou /socket.io, não serve o index.html
    if (req.path.startsWith("/api") || req.path.startsWith("/socket.io")) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

// Handler de rotas não encontradas para API
app.use("/api", (req: Request, res: Response) => {
  res.status(404).json({ error: "Endpoint de API não encontrado." });
});

// Handler central de erros
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        error: "O arquivo enviado é muito grande. O limite máximo permitido é de 1GB por arquivo.",
        code: "LIMIT_FILE_SIZE",
      });
      return;
    }
    res.status(400).json({
      error: `Erro no upload do arquivo: ${err.message}`,
      code: err.code,
    });
    return;
  }

  console.error("[ServerError]", err);
  const message = err instanceof Error ? err.message : "Erro interno no servidor.";
  res.status(500).json({ error: message });
});
