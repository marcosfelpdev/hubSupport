import assert from "node:assert/strict";
import http from "node:http";
import express, { Request, Response, NextFunction } from "express";
import { app } from "../src/server/app";
import {
  createImportantLinksRouter,
  createPrismaImportantLinkRepository,
  ImportantLinkRecord,
  ImportantLinkRepository,
} from "../src/server/routes/importantLinks.routes";

function createInMemoryRepo(initial: ImportantLinkRecord[] = []): ImportantLinkRepository {
  const rows = [...initial];
  let seq = initial.length;

  return {
    async findAll() {
      return [...rows].sort((a, b) => a.order - b.order);
    },
    async findById(id: string) {
      return rows.find((item) => item.id === id) ?? null;
    },
    async getNextOrder() {
      const maxOrder = rows.reduce((max, item) => Math.max(max, item.order), 0);
      return maxOrder + 1;
    },
    async create(data) {
      seq += 1;
      const now = new Date().toISOString();
      const record: ImportantLinkRecord = {
        id: `link-${seq}`,
        title: data.title,
        url: data.url,
        order: data.order,
        createdAt: now,
        updatedAt: now,
      };
      rows.push(record);
      return record;
    },
    async update(id, data) {
      const index = rows.findIndex((item) => item.id === id);
      if (index === -1) {
        throw new Error("Not found");
      }
      const current = rows[index];
      const updated: ImportantLinkRecord = {
        ...current,
        title: data.title,
        url: data.url,
        order: data.order ?? current.order,
        updatedAt: new Date().toISOString(),
      };
      rows[index] = updated;
      return updated;
    },
    async delete(id) {
      const index = rows.findIndex((item) => item.id === id);
      if (index !== -1) {
        rows.splice(index, 1);
      }
    },
  };
}

async function startServer(serverApp: express.Express) {
  const server = http.createServer(serverApp);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  assert(addr && typeof addr === "object");
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

async function runTests() {
  // 1. Real app must reject unauthenticated requests with 401
  const realSrv = await startServer(app);
  try {
    const unauthRes = await fetch(`${realSrv.baseUrl}/api/important-links`);
    assert.equal(unauthRes.status, 401, "Expected 401 for unauthenticated GET /api/important-links");
  } finally {
    await realSrv.close();
  }

  // 2. Authenticated CRUD & validation tests via injected repository
  const testApp = express();
  testApp.use(express.json());
  const mockAuth = (req: Request, _res: Response, next: NextFunction) => {
    req.user = { id: "u-1", name: "Tester", email: "t@example.com", role: "USER", active: true };
    next();
  };
  const repo = createInMemoryRepo([
    {
      id: "link-existing",
      title: "Portal Secundário",
      url: "https://portal.example.com",
      order: 2,
      createdAt: "2026-01-02T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    },
  ]);
  testApp.use("/api/important-links", createImportantLinksRouter(repo, mockAuth));

  const testSrv = await startServer(testApp);
  try {
    // Validation errors on POST
    const emptyTitleRes = await fetch(`${testSrv.baseUrl}/api/important-links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "   ", url: "https://a.com" }),
    });
    assert.equal(emptyTitleRes.status, 400);

    const xssUrlRes = await fetch(`${testSrv.baseUrl}/api/important-links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "XSS", url: "javascript:alert(1)" }),
    });
    assert.equal(xssUrlRes.status, 400);

    // Create valid link (auto order = 3)
    const createRes = await fetch(`${testSrv.baseUrl}/api/important-links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "  Documentação Interna  ", url: "https://docs.example.com" }),
    });
    assert.equal(createRes.status, 201);
    const createdBody = (await createRes.json()) as { success: boolean; link: ImportantLinkRecord };
    assert.equal(createdBody.success, true);
    assert.equal(createdBody.link.title, "Documentação Interna");
    assert.equal(createdBody.link.order, 3);

    // List ordered ascending
    const listRes = await fetch(`${testSrv.baseUrl}/api/important-links`);
    assert.equal(listRes.status, 200);
    const list = (await listRes.json()) as ImportantLinkRecord[];
    assert.deepEqual(list.map((l) => l.id), ["link-existing", createdBody.link.id]);

    // Update non-existent -> 404
    const missingPutRes = await fetch(`${testSrv.baseUrl}/api/important-links/missing`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "X", url: "https://x.com" }),
    });
    assert.equal(missingPutRes.status, 404);

    // Update invalid URL -> 400
    const badPutRes = await fetch(`${testSrv.baseUrl}/api/important-links/${createdBody.link.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Docs", url: "ftp://bad.example.com" }),
    });
    assert.equal(badPutRes.status, 400);

    // Update valid -> 200
    const okPutRes = await fetch(`${testSrv.baseUrl}/api/important-links/${createdBody.link.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Docs v2", url: "https://docs.example.com/v2", order: 1 }),
    });
    assert.equal(okPutRes.status, 200);
    const updatedBody = (await okPutRes.json()) as { success: boolean; link: ImportantLinkRecord };
    assert.equal(updatedBody.link.title, "Docs v2");
    assert.equal(updatedBody.link.order, 1);

    // Delete non-existent -> 404
    const missingDelRes = await fetch(`${testSrv.baseUrl}/api/important-links/missing`, {
      method: "DELETE",
    });
    assert.equal(missingDelRes.status, 404);

    // Delete valid -> 200 and removed from list
    const okDelRes = await fetch(`${testSrv.baseUrl}/api/important-links/${createdBody.link.id}`, {
      method: "DELETE",
    });
    assert.equal(okDelRes.status, 200);
    const afterDelList = (await (await fetch(`${testSrv.baseUrl}/api/important-links`)).json()) as ImportantLinkRecord[];
    assert.deepEqual(afterDelList.map((l) => l.id), ["link-existing"]);
  } finally {
    await testSrv.close();
  }

  // 3. Prisma repository adapter contract verification
  const calls: Array<{ op: string; arg: unknown }> = [];
  const fakePrisma = {
    importantLink: {
      async findMany(arg: unknown) {
        calls.push({ op: "findMany", arg });
        return [];
      },
      async findUnique(arg: unknown) {
        calls.push({ op: "findUnique", arg });
        return null;
      },
      async aggregate(arg: unknown) {
        calls.push({ op: "aggregate", arg });
        return { _max: { order: 4 } };
      },
      async create(arg: unknown) {
        calls.push({ op: "create", arg });
        return {
          id: "p-1",
          title: "T",
          url: "https://t.com",
          order: 5,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
      async update(arg: unknown) {
        calls.push({ op: "update", arg });
        return {
          id: "p-1",
          title: "T2",
          url: "https://t.com",
          order: 5,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
      async delete(arg: unknown) {
        calls.push({ op: "delete", arg });
        return {};
      },
    },
  };
  const prismaRepo = createPrismaImportantLinkRepository(fakePrisma as never);
  await prismaRepo.findAll();
  await prismaRepo.findById("p-1");
  const nextOrd = await prismaRepo.getNextOrder();
  assert.equal(nextOrd, 5);
  await prismaRepo.create({ title: "T", url: "https://t.com", order: 5 });
  await prismaRepo.update("p-1", { title: "T2", url: "https://t.com" });
  await prismaRepo.delete("p-1");
  assert.deepEqual(calls[0], {
    op: "findMany",
    arg: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
  });
  assert.deepEqual(calls[2], {
    op: "aggregate",
    arg: { _max: { order: true } },
  });

  console.log("[Test] PASS: important links API routes");
}

runTests().catch((err) => {
  console.error("[Test] FAIL:", err);
  process.exit(1);
});
