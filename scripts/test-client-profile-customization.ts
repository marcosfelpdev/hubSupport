import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Server } from "node:http";
import { app } from "../src/server/app";
import { prisma } from "../src/lib/prisma";
import { generateToken } from "../src/server/auth";

async function main() {
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 4000;
  const baseUrl = `http://127.0.0.1:${port}`;
  const ts = Date.now();

  let adminId: string | null = null;
  let userId: string | null = null;
  let clientId: string | null = null;
  const createdUploadKeys: string[] = [];

  try {
    const admin = await prisma.user.create({
      data: {
        name: `Admin Client Profile ${ts}`,
        email: `admin.cprof.${ts}@hubsupport.test`,
        password: "hash",
        role: "ADMIN",
      },
    });
    adminId = admin.id;

    const regularUser = await prisma.user.create({
      data: {
        name: `User Client Profile ${ts}`,
        email: `user.cprof.${ts}@hubsupport.test`,
        password: "hash",
        role: "TECHNICIAN",
        avatarUrl: `/uploads/test-mgr-${ts}.png`,
      },
    });
    userId = regularUser.id;

    const client = await prisma.client.create({
      data: { name: `Cliente Profile QA ${ts}` },
    });
    clientId = client.id;

    const adminToken = generateToken({
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
    });
    const userToken = generateToken({
      id: regularUser.id,
      name: regularUser.name,
      email: regularUser.email,
      role: regularUser.role,
    });

    // 1. Não-admin deve receber 403 ao tentar editar cliente
    const forbiddenRes = await fetch(`${baseUrl}/api/clients/${client.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ name: `Hack ${ts}`, location: "Recife" }),
    });
    assert.equal(forbiddenRes.status, 403, "Não-admin deve ser bloqueado com 403");

    // 2. Admin consegue atualizar dados + avatar + banner via multipart/form-data
    const pngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64"
    );
    const fd = new FormData();
    fd.append("name", `Cliente Profile Atualizado ${ts}`);
    fd.append("location", "Curitiba, PR");
    fd.append("managerId", regularUser.id);
    fd.append("avatar", new Blob([pngBytes], { type: "image/png" }), "logo.png");
    fd.append("banner", new Blob([pngBytes], { type: "image/png" }), "banner.png");

    const adminRes = await fetch(`${baseUrl}/api/clients/${client.id}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
      body: fd,
    });
    assert.equal(adminRes.status, 200, "Admin deve conseguir editar e personalizar o cliente");
    const adminJson = (await adminRes.json()) as {
      success: boolean;
      client: {
        name: string;
        location: string | null;
        avatarUrl: string | null;
        bannerUrl: string | null;
        managerId: string | null;
      };
    };

    assert.equal(adminJson.success, true);
    assert.equal(adminJson.client.name, `Cliente Profile Atualizado ${ts}`);
    assert.equal(adminJson.client.location, "Curitiba, PR");
    assert.equal(adminJson.client.managerId, regularUser.id);
    assert.ok(adminJson.client.avatarUrl?.startsWith("/uploads/client-avatar-"));
    assert.ok(adminJson.client.bannerUrl?.startsWith("/uploads/client-banner-"));

    if (adminJson.client.avatarUrl) createdUploadKeys.push(adminJson.client.avatarUrl);
    if (adminJson.client.bannerUrl) createdUploadKeys.push(adminJson.client.bannerUrl);

    // 3. GET /api/clients/:id e GET /api/clients devem retornar os campos personalizados e avatarUrl do gestor
    const getRes = await fetch(`${baseUrl}/api/clients/${client.id}`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(getRes.status, 200);
    const getJson = (await getRes.json()) as {
      client: {
        avatarUrl: string | null;
        bannerUrl: string | null;
        location: string | null;
        manager?: { avatarUrl?: string | null } | null;
      };
    };
    assert.equal(getJson.client.avatarUrl, adminJson.client.avatarUrl);
    assert.equal(getJson.client.bannerUrl, adminJson.client.bannerUrl);
    assert.equal(getJson.client.location, "Curitiba, PR");
    assert.equal(getJson.client.manager?.avatarUrl, `/uploads/test-mgr-${ts}.png`);

    const listRes = await fetch(`${baseUrl}/api/clients`, {
      headers: { Authorization: `Bearer ${userToken}` },
    });
    assert.equal(listRes.status, 200);
    const listJson = (await listRes.json()) as Array<{
      id: string;
      manager?: { avatarUrl?: string | null } | null;
    }>;
    const listedClient = listJson.find((c) => c.id === client.id);
    assert.equal(listedClient?.manager?.avatarUrl, `/uploads/test-mgr-${ts}.png`);

    console.log("✔ Todos os testes de personalização e RBAC de perfil de cliente passaram.");
  } finally {
    if (clientId) {
      await prisma.client.delete({ where: { id: clientId } }).catch(() => {});
    }
    if (userId) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => {});
    }
    if (adminId) {
      await prisma.user.delete({ where: { id: adminId } }).catch(() => {});
    }
    for (const rel of createdUploadKeys) {
      const fullPath = path.join(process.cwd(), rel.replace(/^\/+/, ""));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
