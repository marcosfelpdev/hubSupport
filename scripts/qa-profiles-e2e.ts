import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { chromium } from "playwright";
import { prisma } from "../src/lib/prisma";

const BASE_URL = "http://localhost:3000";
const API_URL = "http://localhost:4000";

const PNG_1X1_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function main() {
  const ts = Date.now();
  const passwordPlain = "QaTest@2026";
  const passwordHash = await bcrypt.hash(passwordPlain, 10);

  let techUserId: string | null = null;
  let adminUserId: string | null = null;
  let clientId: string | null = null;
  let workLogId: string | null = null;
  let agendaEventId: string | null = null;
  const tempFiles: string[] = [];
  const uploadedPathsToClean: string[] = [];

  const tmpDir = path.join(process.cwd(), "storage", "temp");
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }
  const avatarTmp = path.join(tmpDir, `qa-avatar-${ts}.png`);
  const bannerTmp = path.join(tmpDir, `qa-banner-${ts}.png`);
  fs.writeFileSync(avatarTmp, Buffer.from(PNG_1X1_BASE64, "base64"));
  fs.writeFileSync(bannerTmp, Buffer.from(PNG_1X1_BASE64, "base64"));
  tempFiles.push(avatarTmp, bannerTmp);

  const browser = await chromium.launch({ headless: true, channel: "chrome" });

  try {
    // Pré-check dos servidores locais
    const healthRes = await fetch(`${API_URL}/api/health`);
    assert.equal(healthRes.status, 200, "Backend deve estar ativo em localhost:4000");

    // Seed isolado de QA
    const techUser = await prisma.user.create({
      data: {
        name: `QA Tecnico ${ts}`,
        email: `qa.tech.${ts}@hubsupport.test`,
        password: passwordHash,
        role: "TECHNICIAN",
        location: "Campinas, SP",
        birthDate: "1995-07-20",
      },
    });
    techUserId = techUser.id;

    const adminUser = await prisma.user.create({
      data: {
        name: `QA Admin ${ts}`,
        email: `qa.admin.${ts}@hubsupport.test`,
        password: passwordHash,
        role: "ADMIN",
      },
    });
    adminUserId = adminUser.id;

    const client = await prisma.client.create({
      data: {
        name: `Cliente QA ${ts}`,
        managerId: techUser.id,
      },
    });
    clientId = client.id;

    const workLog = await prisma.workLog.create({
      data: {
        title: `Chamado QA ${ts}`,
        requester: "Mariana QA",
        clientOrOffice: client.name,
        clientId: client.id,
        reportedProblem: "Validação de fluxo QA",
        actionTaken: "Testado",
        status: "Solucionado",
        userId: techUser.id,
        assignedToId: techUser.id,
      },
    });
    workLogId = workLog.id;

    await prisma.workLogStatusHistory.create({
      data: {
        workLogId: workLog.id,
        fromStatus: "Em progresso",
        toStatus: "Finalizadas",
        changedById: techUser.id,
      },
    });

    const agendaEvt = await prisma.agendaEvent.create({
      data: {
        date: "2026-12-14",
        time: "14:00",
        endTime: "15:00",
        title: `Reunião QA ${ts}`,
        category: "Reunião",
        completed: true,
        completedAt: new Date(),
        employeeId: techUser.id,
        createdById: techUser.id,
        clientId: client.id,
      },
    });
    agendaEventId = agendaEvt.id;

    // =========================================================================
    // VALIDAÇÃO QA 1: PERFIL DE USUÁRIO (UI + Estatísticas + Personalização)
    // =========================================================================
    console.log("\n=== VALIDAÇÃO QA 1: Perfil de Usuário ===");
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    // Login como Técnico
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page.fill('input[type="email"]', techUser.email);
    await page.fill('input[type="password"]', passwordPlain);
    await Promise.all([
      page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 }),
      page.click('button[type="submit"]'),
    ]);

    // Navega para /dashboard/perfil
    await page.goto(`${BASE_URL}/dashboard/perfil`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: techUser.name }).waitFor({ timeout: 15000 });

    const bodyText1 = await page.locator("main").innerText();
    assert.ok(bodyText1.includes("Técnico"), "Deve exibir o cargo na plataforma (Técnico)");
    assert.ok(bodyText1.includes("Campinas, SP"), "Deve exibir a localização");
    assert.ok(bodyText1.includes("20/07/1995") || bodyText1.includes("20 de jul"), "Deve exibir a data de aniversário");
    assert.ok(bodyText1.includes(client.name), "Deve exibir o cliente sob gestão pessoal");
    assert.ok(!/Skills|Position type/i.test(bodyText1), "Não deve exibir Skills ou Position type");
    assert.ok(bodyText1.includes("Atendimentos"), "Deve exibir estatística de Atendimentos");
    assert.ok(bodyText1.includes("Mov. no Kanban"), "Deve exibir estatística de Kanban");
    assert.ok(bodyText1.includes("Reuniões Feitas"), "Deve exibir estatística de Reuniões");

    // Personalizar perfil via modal UI (nome, localização, aniversário, avatar e banner)
    await page.getByRole("button", { name: /Personalizar perfil/i }).click();
    await page.getByRole("heading", { name: /Personalizar Perfil/i }).waitFor();

    const updatedUserName = `QA Tecnico Editado ${ts}`;
    await page.fill("#profile-name-input", updatedUserName);
    await page.fill("#profile-location-input", "Belo Horizonte, MG");
    await page.fill("#profile-birthdate-input", "1996-03-10");

    const fileInputs = page.locator('div[role="dialog"] input[type="file"]');
    await fileInputs.nth(0).setInputFiles(bannerTmp);
    await fileInputs.nth(1).setInputFiles(avatarTmp);

    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/profile/me") && res.request().method() === "PATCH"
      ),
      page.getByRole("button", { name: /Salvar alterações/i }).click(),
    ]);

    await page.getByRole("heading", { name: updatedUserName }).waitFor({ timeout: 10000 });

    // Reload para confirmar persistência real no banco e carregamento de imagem
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: updatedUserName }).waitFor({ timeout: 10000 });
    const persistedText1 = await page.locator("main").innerText();
    assert.ok(persistedText1.includes("Belo Horizonte, MG"), "Localização atualizada deve persistir após reload");

    const userAfter = await prisma.user.findUnique({ where: { id: techUser.id } });
    assert.ok(userAfter?.avatarUrl, "avatarUrl deve estar salvo no banco");
    assert.ok(userAfter?.bannerUrl, "bannerUrl deve estar salvo no banco");
    if (userAfter?.avatarUrl) uploadedPathsToClean.push(userAfter.avatarUrl);
    if (userAfter?.bannerUrl) uploadedPathsToClean.push(userAfter.bannerUrl);

    // Verifica que as imagens carregam no browser sem erro
    const bannerImgLoaded = await page.locator('img[alt="Banner do perfil"]').evaluate(
      (el: HTMLImageElement) => el.complete && el.naturalWidth > 0
    );
    assert.equal(bannerImgLoaded, true, "Banner do usuário deve carregar com naturalWidth > 0");

    console.log("  [PASS] Validação QA 1 concluída com sucesso.");

    // =========================================================================
    // VALIDAÇÃO QA 2: PERFIL DE CLIENTE + PERSONALIZAÇÃO + RBAC ADMIN-ONLY
    // =========================================================================
    console.log("\n=== VALIDAÇÃO QA 2: Perfil de Cliente & Regra Admin-only ===");

    // 2A. Usuário não-ADMIN não vê botões de edição nem consegue editar via API
    await page.goto(`${BASE_URL}/dashboard/clientes/${client.id}`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: client.name }).waitFor({ timeout: 10000 });

    const editBtnCountNonAdmin = await page.getByRole("button", { name: /Editar Cliente/i }).count();
    assert.equal(editBtnCountNonAdmin, 0, "Não-ADMIN não pode ver o botão 'Editar Cliente'");
    const personalizeBtnCountNonAdmin = await page
      .locator('button[title="Personalizar banner do cliente"], button[title="Personalizar foto do cliente"]')
      .count();
    assert.equal(personalizeBtnCountNonAdmin, 0, "Não-ADMIN não pode ver overlays clicáveis de personalizar banner/foto");

    const apiForbiddenStatus = await page.evaluate(async (cid: string) => {
      const token = localStorage.getItem("hubsupport_jwt_token");
      const res = await fetch(`/api/clients/${cid}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name: "Tentativa Indevida" }),
      });
      return res.status;
    }, client.id);
    assert.equal(apiForbiddenStatus, 403, "API deve bloquear edição de cliente por não-ADMIN (403)");

    // 2B. Troca sessão para ADMIN e personaliza o cliente via UI
    await page.click("#btn-sidebar-logout");
    await page.waitForURL((url) => url.pathname.includes("/login"), { timeout: 15000 });

    await page.fill('input[type="email"]', adminUser.email);
    await page.fill('input[type="password"]', passwordPlain);
    await Promise.all([
      page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 15000 }),
      page.click('button[type="submit"]'),
    ]);

    await page.goto(`${BASE_URL}/dashboard/clientes/${client.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Editar Cliente/i }).waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: /Editar Cliente/i }).click();

    await page.getByRole("heading", { name: /Editar e Personalizar Cliente/i }).waitFor();

    const updatedClientName = `Cliente QA Personalizado ${ts}`;
    await page.fill("#edit-profile-client-name", updatedClientName);
    await page.fill("#edit-profile-client-location", "Florianópolis, SC");

    const clientFileInputs = page.locator('form input[type="file"]');
    await clientFileInputs.nth(0).setInputFiles(bannerTmp);
    await clientFileInputs.nth(1).setInputFiles(avatarTmp);

    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes(`/api/clients/${client.id}`) && res.request().method() === "PUT"
      ),
      page.getByRole("button", { name: /Salvar Alterações/i }).click(),
    ]);

    await page.getByRole("heading", { name: updatedClientName }).waitFor({ timeout: 10000 });
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("heading", { name: updatedClientName }).waitFor({ timeout: 10000 });

    const persistedClientText = await page.locator("main").innerText();
    assert.ok(persistedClientText.includes("Florianópolis, SC"), "Localização do cliente deve persistir após reload");

    const clientAfter = await prisma.client.findUnique({ where: { id: client.id } });
    assert.ok(clientAfter?.avatarUrl, "avatarUrl do cliente deve estar salvo");
    assert.ok(clientAfter?.bannerUrl, "bannerUrl do cliente deve estar salvo");
    if (clientAfter?.avatarUrl) uploadedPathsToClean.push(clientAfter.avatarUrl);
    if (clientAfter?.bannerUrl) uploadedPathsToClean.push(clientAfter.bannerUrl);

    const clientBannerLoaded = await page
      .locator(`img[alt="Banner de ${updatedClientName}"]`)
      .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);
    assert.equal(clientBannerLoaded, true, "Banner do cliente deve carregar com naturalWidth > 0");

    console.log("  [PASS] Validação QA 2 concluída com sucesso.");
    await context.close();
  } finally {
    await browser.close();
    if (agendaEventId) {
      await prisma.agendaEvent.delete({ where: { id: agendaEventId } }).catch(() => {});
    }
    if (workLogId) {
      await prisma.workLogStatusHistory.deleteMany({ where: { workLogId } }).catch(() => {});
      await prisma.workLog.delete({ where: { id: workLogId } }).catch(() => {});
    }
    if (clientId) {
      await prisma.client.delete({ where: { id: clientId } }).catch(() => {});
    }
    if (techUserId) {
      await prisma.user.delete({ where: { id: techUserId } }).catch(() => {});
    }
    if (adminUserId) {
      await prisma.user.delete({ where: { id: adminUserId } }).catch(() => {});
    }
    for (const f of tempFiles) {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    for (const rel of uploadedPathsToClean) {
      const full = path.join(process.cwd(), rel.replace(/^\/+/, ""));
      if (fs.existsSync(full)) fs.unlinkSync(full);
    }
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("QA FALHOU:", err);
  process.exit(1);
});
