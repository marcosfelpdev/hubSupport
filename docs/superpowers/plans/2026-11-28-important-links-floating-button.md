# Important Links Floating Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar um botão flutuante circular no canto inferior direito das rotas autenticadas que exibe links importantes da equipe ao passar o cursor (abrindo em nova guia) e permite gerenciá-los de forma compartilhada em Configurações.

**Architecture:** Persistência compartilhada no PostgreSQL via model `ImportantLink` no Prisma e rotas REST autenticadas em `/api/important-links`. No frontend React, um `ImportantLinksProvider` dentro do `DashboardLayout` mantém sincronização imediata entre o componente global `FloatingLinksButton` e a nova aba **Links Importantes** em `SettingsPage`.

**Tech Stack:** TypeScript, React 19, React Router DOM 7, Tailwind CSS v4, Lucide React, Node.js, Express 5, Prisma ORM 5 (PostgreSQL), `tsx` + `node:assert/strict` para testes.

**Spec:** `docs/superpowers/specs/2026-11-28-important-links-floating-button-design.md`

## Global Constraints

- Todas as rotas REST em `src/server/routes/importantLinks.routes.ts` devem aplicar o middleware `authenticateToken` (sem restrição a `ADMIN`).
- O frontend deve consumir o backend exclusivamente por métodos tipados em `src/services/api.ts`.
- Alterações em `prisma/schema.prisma` devem ser compatíveis com PostgreSQL e sincronizadas com `npx prisma generate` (e `npx prisma db push` quando `.env`/PostgreSQL local estiver configurado).
- Botão flutuante renderizado em `DashboardLayout` (`fixed bottom-6 right-6 z-40`), abaixo de modais, toasts e `Sidebar` (`z-50`), ausente da tela `/login`.
- O gatilho do botão flutuante deve ser um botão circular compacto exibindo especificamente o ícone de link (`Link2` do `lucide-react`), usando os tokens `brand-accent` e `brand-accent-foreground` de `src/styles/globals.css`.
- Cada link renderizado exibe seu `title` como `<a href={url} target="_blank" rel="noopener noreferrer">`.
- Apenas URLs `http://` ou `https://` são aceitas e renderizadas; `javascript:`, `data:` e strings vazias/malformadas devem ser rejeitadas.

## Review Focus

1. **URLs inseguras ou malformadas (`javascript:alert(1)`, `ftp://x`, protocolo ausente ou título só com espaços):** Devem ser rejeitadas na validação compartilhada e retornar HTTP `400` no backend (`POST`/`PUT`), nunca sendo renderizadas como `href` clicável. (Pinado na Task 1 e Task 2)
2. **Requisições sem autenticação em `/api/important-links`:** Devem retornar HTTP `401` imediatamente via `authenticateToken`, sem vazar nem alterar links da equipe. (Pinado na Task 2)
3. **ID inexistente ou já removido em `PUT`/`DELETE`:** Deve retornar HTTP `404` tratado, evitando erro `500` do Prisma. (Pinado na Task 2)
4. **Lacuna de hover / dispositivos sem hover / teclado:** O contêiner do botão e do popover deve manter área contínua de hover (sem fechar ao mover o mouse para os links), alternar via clique em telas de toque e fechar com `Escape` ou clique fora. (Pinado na Task 4)
5. **Estado vazio e sobreposição visual (`z-index`):** Quando não há links, o botão permanece visível exibindo aviso + atalho para `/dashboard/configuracoes?tab=links`; quando há links, o `href` é sanitizado e o contêiner permanece em `z-40` abaixo de modais (`z-50`). (Pinado na Task 4 e Task 5)

---

### Task 1: Model `ImportantLink` no Prisma e Validação Compartilhada de Links

**Files:**
- Modify: `prisma/schema.prisma:176-184`
- Create: `src/lib/importantLinks.ts`
- Test: `scripts/test-important-links-validation.ts`

**Interfaces:**
- Produces (`src/lib/importantLinks.ts`):
  - `export const IMPORTANT_LINK_TITLE_MAX_LENGTH = 120`
  - `export const IMPORTANT_LINK_URL_MAX_LENGTH = 2048`
  - `export interface ImportantLinkInput { title: unknown; url: unknown; order?: unknown }`
  - `export interface ValidatedImportantLink { title: string; url: string; order?: number }`
  - `export type ImportantLinkValidationResult = { ok: true; data: ValidatedImportantLink } | { ok: false; error: string }`
  - `export function isSafeHttpUrl(rawUrl: string): boolean`
  - `export function validateImportantLinkInput(input: ImportantLinkInput): ImportantLinkValidationResult`
- Produces (`prisma/schema.prisma`):
  - `model ImportantLink` com `id`, `title`, `url`, `order`, `createdAt`, `updatedAt`.

- [ ] **Step 1: Write the failing test**

Criar `scripts/test-important-links-validation.ts` testando `isSafeHttpUrl` e `validateImportantLinkInput`:
```ts
import assert from "node:assert/strict";
import {
  isSafeHttpUrl,
  validateImportantLinkInput,
} from "../src/lib/importantLinks";

assert.equal(isSafeHttpUrl("https://suporte.empresa.com/docs"), true);
assert.equal(isSafeHttpUrl("http://localhost:3000/painel"), true);
assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
assert.equal(isSafeHttpUrl("data:text/html,<h1>x</h1>"), false);
assert.equal(isSafeHttpUrl("ftp://files.empresa.com"), false);
assert.equal(isSafeHttpUrl("empresa.com"), false);

const valid = validateImportantLinkInput({
  title: "  Manual de Atendimento  ",
  url: "  https://docs.hubsupport.com/manual  ",
  order: 2,
});
assert.deepEqual(valid, {
  ok: true,
  data: {
    title: "Manual de Atendimento",
    url: "https://docs.hubsupport.com/manual",
    order: 2,
  },
});

const emptyTitle = validateImportantLinkInput({ title: "   ", url: "https://a.com" });
assert.equal(emptyTitle.ok, false);

const unsafeUrl = validateImportantLinkInput({ title: "XSS", url: "javascript:alert(1)" });
assert.equal(unsafeUrl.ok, false);

const badOrder = validateImportantLinkInput({ title: "Doc", url: "https://a.com", order: "abc" });
assert.equal(badOrder.ok, false);

console.log("[Test] PASS: important links validation");
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/test-important-links-validation.ts`
Expected: FAIL com erro de módulo não encontrado (`Cannot find module '../src/lib/importantLinks'`).

- [ ] **Step 3: Add `ImportantLink` to `prisma/schema.prisma` and implement `src/lib/importantLinks.ts`**

1. Adicionar ao final de `prisma/schema.prisma`:
```prisma
model ImportantLink {
  id        String   @id @default(cuid())
  title     String
  url       String   @db.Text
  order     Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```
2. Implementar `src/lib/importantLinks.ts` exportando `IMPORTANT_LINK_TITLE_MAX_LENGTH`, `IMPORTANT_LINK_URL_MAX_LENGTH`, `isSafeHttpUrl(rawUrl: string): boolean` (usando `new URL(rawUrl)` e aceitando apenas `url.protocol === "http:" || url.protocol === "https:"`) e `validateImportantLinkInput(input: ImportantLinkInput): ImportantLinkValidationResult` (normalizando `trim()`, rejeitando título vazio/maior que 120 chars, URL inválida/não-http(s)/maior que 2048 chars e `order` não inteiro quando informado).

- [ ] **Step 4: Run Prisma generate and test to verify it passes**

Run: `npx prisma generate` and `npx tsx scripts/test-important-links-validation.ts`
Expected: `Generated Prisma Client` e `[Test] PASS: important links validation`.

- [ ] **Step 5: Commit**

```bash
git add prisma/schema.prisma src/lib/importantLinks.ts scripts/test-important-links-validation.ts
git commit -m "feat: add ImportantLink model and shared URL validation"
```

---

### Task 2: Rotas REST `/api/important-links` e Montagem no Express

**Files:**
- Create: `src/server/routes/importantLinks.routes.ts`
- Modify: `src/server/app.ts:8-20,112-123`
- Test: `scripts/test-important-links-api.ts`

**Interfaces:**
- Consumes: `validateImportantLinkInput` de `src/lib/importantLinks.ts`, `authenticateToken` de `src/server/auth.ts`, `prisma` de `src/lib/prisma.ts`.
- Produces (`src/server/routes/importantLinks.routes.ts`):
  - `export interface ImportantLinkRecord { id: string; title: string; url: string; order: number; createdAt: Date | string; updatedAt: Date | string }`
  - `export interface ImportantLinkRepository { findAll(): Promise<ImportantLinkRecord[]>; findById(id: string): Promise<ImportantLinkRecord | null>; getNextOrder(): Promise<number>; create(data: { title: string; url: string; order: number }): Promise<ImportantLinkRecord>; update(id: string, data: { title: string; url: string; order?: number }): Promise<ImportantLinkRecord>; delete(id: string): Promise<void> }`
  - `export function createImportantLinksRouter(repo?: ImportantLinkRepository, authMiddleware?: RequestHandler): Router`
  - `export default createImportantLinksRouter()`

- [ ] **Step 1: Write the failing test**

Criar `scripts/test-important-links-api.ts` usando `http.createServer` com `app` (para testar `401` real sem token) e com `express()` + `createImportantLinksRouter(inMemoryRepo, mockAuth)` para testar `GET` (ordenado por `order` ascendente), `POST` (`201` com cálculo automático de `order` e `400` para URL `javascript:` / título vazio), `PUT` (`200`, `400` para URL inválida, `404` para ID inexistente) e `DELETE` (`200` e `404` para ID inexistente):
```ts
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { app } from "../src/server/app";
import {
  createImportantLinksRouter,
  ImportantLinkRecord,
  ImportantLinkRepository,
} from "../src/server/routes/importantLinks.routes";
```
Asserções obrigatórias no teste:
- `GET /api/important-links` no `app` real sem header `Authorization` retorna `401`.
- `POST /api/important-links` com `{ title: "   ", url: "https://a.com" }` retorna `400`.
- `POST /api/important-links` com `{ title: "Bad", url: "javascript:alert(1)" }` retorna `400`.
- `POST /api/important-links` com `{ title: "Docs", url: "https://docs.example.com" }` retorna `201` com `{ success: true, link }` e `order === 1`.
- `GET /api/important-links` retorna array ordenado por `order` ascendente.
- `PUT /api/important-links/missing` retorna `404`.
- `PUT /api/important-links/:id` com `{ title: "Docs v2", url: "https://docs.example.com/v2" }` retorna `200` com `{ success: true, link }`.
- `DELETE /api/important-links/missing` retorna `404`.
- `DELETE /api/important-links/:id` retorna `200` com `{ success: true }`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/test-important-links-api.ts`
Expected: FAIL com `Cannot find module '../src/server/routes/importantLinks.routes'`.

- [ ] **Step 3: Implement `src/server/routes/importantLinks.routes.ts` and mount in `src/server/app.ts`**

1. Criar `src/server/routes/importantLinks.routes.ts`:
   - Repositório padrão Prisma consultando `prisma.importantLink` ordenado por `[{ order: "asc" }, { createdAt: "asc" }]` e calculando `getNextOrder()` via `aggregate({ _max: { order: true } })` (`(_max.order ?? 0) + 1`).
   - `createImportantLinksRouter(repo = prismaRepo, authMiddleware = authenticateToken)` aplicando `authMiddleware` em `GET /`, `POST /`, `PUT /:id` e `DELETE /:id`.
   - `POST /`: valida com `validateImportantLinkInput`, calcula `order` se omitido e retorna `201` `{ success: true, link }`.
   - `PUT /:id`: valida com `validateImportantLinkInput`, checa `findById(id)` (`404` se ausente), atualiza e retorna `200` `{ success: true, link }`.
   - `DELETE /:id`: checa `findById(id)` (`404` se ausente), remove e retorna `200` `{ success: true }`.
2. Em `src/server/app.ts`: importar `importantLinksRoutes` e registrar `app.use("/api/important-links", importantLinksRoutes);`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx scripts/test-important-links-api.ts`
Expected: PASS com todas as asserções HTTP (`401`, `400`, `201`, `200`, `404`).

- [ ] **Step 5: Commit**

```bash
git add src/server/routes/importantLinks.routes.ts src/server/app.ts scripts/test-important-links-api.ts
git commit -m "feat: add authenticated /api/important-links REST routes"
```

---

### Task 3: Cliente HTTP Tipado em `api.ts` e `ImportantLinksContext` no `DashboardLayout`

**Files:**
- Modify: `src/services/api.ts:42-72,695-720`
- Create: `src/contexts/ImportantLinksContext.tsx`
- Modify: `src/layouts/DashboardLayout.tsx:1-32`
- Test: `scripts/test-important-links-context.ts`

**Interfaces:**
- Consumes: endpoints `/api/important-links` da Task 2, `useAuth` de `src/contexts/AuthContext.tsx`.
- Produces (`src/services/api.ts`):
  - `export interface ImportantLinkItem { id: string; title: string; url: string; order: number; createdAt: string; updatedAt: string }`
  - `export interface ImportantLinkPayload { title: string; url: string; order?: number }`
  - `api.importantLinks`: `{ getAll(): Promise<ImportantLinkItem[]>; create(data: ImportantLinkPayload): Promise<{ success: boolean; link: ImportantLinkItem }>; update(id: string, data: ImportantLinkPayload): Promise<{ success: boolean; link: ImportantLinkItem }>; delete(id: string): Promise<{ success: boolean }> }`
- Produces (`src/contexts/ImportantLinksContext.tsx`):
  - `export function ImportantLinksProvider({ children }: { children: React.ReactNode }): React.JSX.Element`
  - `export function useImportantLinks(): ImportantLinksContextType` onde `ImportantLinksContextType` expõe `{ links: ImportantLinkItem[]; isLoading: boolean; error: string | null; refreshLinks: () => Promise<void>; createLink: (data: ImportantLinkPayload) => Promise<ImportantLinkItem>; updateLink: (id: string, data: ImportantLinkPayload) => Promise<ImportantLinkItem>; deleteLink: (id: string) => Promise<void> }`
  - Exportar helpers puros de ordenação/atualização de estado (`sortImportantLinks`, `upsertImportantLink`) para teste direto sem DOM.

- [ ] **Step 1: Write the failing test**

Criar `scripts/test-important-links-context.ts` importando `sortImportantLinks` e `upsertImportantLink` de `../src/contexts/ImportantLinksContext` e verificando o contrato de `api.importantLinks` em `../src/services/api`:
```ts
import assert from "node:assert/strict";
import { api } from "../src/services/api";
import {
  sortImportantLinks,
  upsertImportantLink,
} from "../src/contexts/ImportantLinksContext";

assert.equal(typeof api.importantLinks.getAll, "function");
assert.equal(typeof api.importantLinks.create, "function");
assert.equal(typeof api.importantLinks.update, "function");
assert.equal(typeof api.importantLinks.delete, "function");

const sorted = sortImportantLinks([
  { id: "2", title: "B", url: "https://b.com", order: 2, createdAt: "2026-01-02T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z" },
  { id: "1", title: "A", url: "https://a.com", order: 1, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" },
]);
assert.deepEqual(sorted.map((item) => item.id), ["1", "2"]);

const updated = upsertImportantLink(sorted, {
  id: "1",
  title: "A Updated",
  url: "https://a.com/v2",
  order: 3,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-03T00:00:00Z",
});
assert.deepEqual(updated.map((item) => item.id), ["2", "1"]);
assert.equal(updated[1].title, "A Updated");
console.log("[Test] PASS: important links client & context helpers");
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/test-important-links-context.ts`
Expected: FAIL com `Cannot find module '../src/contexts/ImportantLinksContext'`.

- [ ] **Step 3: Add `api.importantLinks`, create `ImportantLinksContext.tsx`, and wrap `DashboardLayout.tsx`**

1. Em `src/services/api.ts`, adicionar `ImportantLinkItem`, `ImportantLinkPayload` e `importantLinks` no objeto `api`.
2. Criar `src/contexts/ImportantLinksContext.tsx` com `sortImportantLinks`, `upsertImportantLink`, `ImportantLinksProvider` (carregando `api.importantLinks.getAll()` quando `user` estiver autenticado e atualizando estado em `createLink`, `updateLink`, `deleteLink` imediatamente) e `useImportantLinks()`.
3. Em `src/layouts/DashboardLayout.tsx`, envolver o conteúdo autenticado com `<ImportantLinksProvider>`.

- [ ] **Step 4: Run test and typecheck to verify they pass**

Run: `npx tsx scripts/test-important-links-context.ts` and `npx tsc --noEmit`
Expected: `[Test] PASS: important links client & context helpers` e exit code `0` do `tsc`.

- [ ] **Step 5: Commit**

```bash
git add src/services/api.ts src/contexts/ImportantLinksContext.tsx src/layouts/DashboardLayout.tsx scripts/test-important-links-context.ts
git commit -m "feat: add ImportantLinks API client and shared context"
```

---

### Task 4: Botão Flutuante Global `FloatingLinksButton` no Canto Inferior Direito

**Files:**
- Create: `src/components/FloatingLinksButton.tsx`
- Modify: `src/layouts/DashboardLayout.tsx:1-35`
- Test: `scripts/test-floating-links-button.ts`

**Interfaces:**
- Consumes: `useImportantLinks` de `src/contexts/ImportantLinksContext.tsx`, `isSafeHttpUrl` de `src/lib/importantLinks.ts`, `Link2`, `ExternalLink`, `Settings` de `lucide-react`.
- Produces (`src/components/FloatingLinksButton.tsx`):
  - `export interface FloatingLinksPanelProps { links: ImportantLinkItem[]; isOpen: boolean; isLoading?: boolean }`
  - `export function FloatingLinksPanel({ links, isOpen, isLoading }: FloatingLinksPanelProps): React.JSX.Element | null` (renderizado para teste limpo e reutilizado dentro do botão flutuante)
  - `export default function FloatingLinksButton(): React.JSX.Element`

- [ ] **Step 1: Write the failing test**

Criar `scripts/test-floating-links-button.ts` renderizando `FloatingLinksButton` / `FloatingLinksPanel` via `react-dom/server` (`renderToStaticMarkup`) e verificando o código-fonte contra os requisitos da spec:
```ts
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FloatingLinksButton, {
  FloatingLinksPanel,
} from "../src/components/FloatingLinksButton";
```
Asserções obrigatórias:
- `renderToStaticMarkup(React.createElement(FloatingLinksButton))` contém `aria-label="Links Importantes"` e ícone SVG (`Link2`), além de classes `fixed`, `bottom-6`, `right-6`, `z-40` (sem `z-50`).
- `FloatingLinksPanel` com `isOpen: true` e lista contendo um link válido (`https://docs.empresa.com`) e um link inseguro (`javascript:alert(1)`) renderiza `<a ... href="https://docs.empresa.com" target="_blank" rel="noopener noreferrer">`, exibe o título do link e NÃO renderiza `javascript:alert(1)` como `href`.
- `FloatingLinksPanel` com `isOpen: true` e `links: []` renderiza mensagem de estado vazio e link/atalho apontando para `/dashboard/configuracoes?tab=links`.
- Verificação em `src/components/FloatingLinksButton.tsx` garante handlers `onMouseEnter`, `onMouseLeave`, `onClick`, fechamento via `Escape` / `mousedown` fora do ref, e ponte contínua (`pb-3` no wrapper do popover dentro do contêiner com hover).
- Verificação em `src/layouts/DashboardLayout.tsx` garante que `<FloatingLinksButton />` é renderizado dentro de `ImportantLinksProvider` (e ausente de `LoginPage.tsx`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/test-floating-links-button.ts`
Expected: FAIL com `Cannot find module '../src/components/FloatingLinksButton'`.

- [ ] **Step 3: Implement `src/components/FloatingLinksButton.tsx` and mount in `src/layouts/DashboardLayout.tsx`**

1. Implementar `src/components/FloatingLinksButton.tsx`:
   - Contêiner raiz `fixed bottom-6 right-6 z-40 flex flex-col items-end` com `ref`, `onMouseEnter` (limpa timer de saída e abre), `onMouseLeave` (pequeno delay de ~120ms antes de fechar para evitar jitter), listener de `Escape` e clique fora (`mousedown` fora do `ref`).
   - Quando aberto, `FloatingLinksPanel` é posicionado acima do botão com `pb-3` no wrapper posicionado (ponte contínua sem vão morto de hover!), card estilizado com `bg-white/95 dark:bg-[#111726]/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-72 sm:w-80`, cabeçalho **"Links Importantes"** com ícone de engrenagem/atalho `<Link to="/dashboard/configuracoes?tab=links">`, lista rolável (`max-h-72 overflow-y-auto`) filtrada por `isSafeHttpUrl(link.url)` exibindo cada título como `<a href={link.url} target="_blank" rel="noopener noreferrer">` + ícone `ExternalLink`, e estado vazio com botão/link para `/dashboard/configuracoes?tab=links`.
   - Gatilho: botão circular `w-12 h-12 rounded-full bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-foreground dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white shadow-lg flex items-center justify-center transition-transform` com `<Link2 className="w-5 h-5" />`, `aria-label="Links Importantes"`, `aria-expanded={isOpen}`, `title="Links Importantes"`, `onClick={() => setIsOpen((prev) => !prev)}`.
2. Montar `<FloatingLinksButton />` dentro do `<ImportantLinksProvider>` em `src/layouts/DashboardLayout.tsx`.

- [ ] **Step 4: Run test and build to verify they pass**

Run: `npx tsx scripts/test-floating-links-button.ts` and `npx vite build`
Expected: `[Test] PASS` e build sem erros.

- [ ] **Step 5: Commit**

```bash
git add src/components/FloatingLinksButton.tsx src/layouts/DashboardLayout.tsx scripts/test-floating-links-button.ts
git commit -m "feat: add global hover FloatingLinksButton in DashboardLayout"
```

---

### Task 5: Aba "Links Importantes" em Configurações (`SettingsPage`)

**Files:**
- Create: `src/components/settings/ImportantLinksSettingsSection.tsx`
- Modify: `src/pages/SettingsPage.tsx:1-55,84-96,308-385`
- Test: `scripts/test-important-links-settings-ui.ts`

**Interfaces:**
- Consumes: `useImportantLinks` de `src/contexts/ImportantLinksContext.tsx`, `validateImportantLinkInput` e `isSafeHttpUrl` de `src/lib/importantLinks.ts`.
- Produces (`src/components/settings/ImportantLinksSettingsSection.tsx`):
  - `export interface ImportantLinksSettingsSectionProps { onSuccess?: (message: string) => void; onError?: (message: string | null) => void }`
  - `export default function ImportantLinksSettingsSection({ onSuccess, onError }: ImportantLinksSettingsSectionProps): React.JSX.Element`

- [ ] **Step 1: Write the failing test**

Criar `scripts/test-important-links-settings-ui.ts` verificando `ImportantLinksSettingsSection` (renderização de estado vazio e renderização de lista de links via `renderToStaticMarkup` ou componente puro extraído + contrato de `SettingsPage.tsx`):
```ts
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ImportantLinksSettingsSection from "../src/components/settings/ImportantLinksSettingsSection";
```
Asserções obrigatórias:
- `ImportantLinksSettingsSection` renderiza cabeçalho com "Links Importantes" e botão "Novo Link".
- Quando sem provider populado, exibe o estado vazio amigável com botão para cadastrar o primeiro link.
- Verificação estrutural de `ImportantLinksSettingsSection.tsx`: usa `createPortal` para modal de criação/edição (`title` e `url`) e confirmação de exclusão (`z-50`), chama `validateImportantLinkInput` antes de enviar ao `createLink`/`updateLink`, e renderiza títulos como links `target="_blank" rel="noopener noreferrer"`.
- Verificação estrutural de `src/pages/SettingsPage.tsx`: inclui `"links"` em `activeTab`, lê `?tab=links` via `useSearchParams` (sem bloquear não-admins!), renderiza botão da aba **"Links Importantes"** e `<ImportantLinksSettingsSection onSuccess={...} onError={...} />`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx scripts/test-important-links-settings-ui.ts`
Expected: FAIL com `Cannot find module '../src/components/settings/ImportantLinksSettingsSection'`.

- [ ] **Step 3: Implement `ImportantLinksSettingsSection.tsx` and integrate into `SettingsPage.tsx`**

1. Criar `src/components/settings/ImportantLinksSettingsSection.tsx`:
   - Consome `useImportantLinks()` (`links`, `isLoading`, `createLink`, `updateLink`, `deleteLink`).
   - Banner explicativo + card principal no mesmo estilo da seção de Tags de `SettingsPage.tsx`.
   - Lista de links mostrando o título clicável (`target="_blank" rel="noopener noreferrer"` quando `isSafeHttpUrl(link.url)`), a URL em texto discreto abaixo, e botões de editar (`Pencil`) e excluir (`Trash2`).
   - Modais via `createPortal` (`z-50`) para criar/editar (`title` e `url`, validando com `validateImportantLinkInput`) e confirmar exclusão, disparando `onSuccess` / `onError`.
2. Em `src/pages/SettingsPage.tsx`:
   - Importar `useSearchParams` de `react-router-dom`, `Link2` de `lucide-react` e `ImportantLinksSettingsSection`.
   - Expandir o tipo de `activeTab` para `"appearance" | "tags" | "links" | "categories"`, inicializando e sincronizando com `searchParams.get("tab") === "links"` (sem restringir a `ADMIN` no `useEffect` de proteção da aba `categories`).
   - Adicionar botão de aba **"Links Importantes"** e renderizar `{activeTab === "links" && <ImportantLinksSettingsSection ... />}` passando feedback para `successMessage` e `error`.

- [ ] **Step 4: Run all tests, typecheck, and production build**

Run:
- `npx tsx scripts/test-important-links-validation.ts`
- `npx tsx scripts/test-important-links-api.ts`
- `npx tsx scripts/test-important-links-context.ts`
- `npx tsx scripts/test-floating-links-button.ts`
- `npx tsx scripts/test-important-links-settings-ui.ts`
- `npx tsc --noEmit`
- `npm run build`
Expected: Todos os 5 scripts de teste com `PASS`, `tsc --noEmit` com exit code `0`, e `npm run build` concluído sem erros.

- [ ] **Step 5: Commit**

```bash
git add src/components/settings/ImportantLinksSettingsSection.tsx src/pages/SettingsPage.tsx scripts/test-important-links-settings-ui.ts
git commit -m "feat: add Important Links management tab in SettingsPage"
```

---

## Self-Review

- **Spec coverage:** Cobertura completa de todas as seções da spec (5.1 `ImportantLink`, 5.2 `/api/important-links` com `authenticateToken`, 5.3 `api.importantLinks` + `ImportantLinksContext`, 5.4 `FloatingLinksButton` com ícone `Link2`, hover bridge, fallback toque/Esc, estado vazio, `z-40`, `target="_blank" rel="noopener noreferrer"`, 5.5 aba "Links Importantes" em `SettingsPage` com `?tab=links`).
- **Step scan:** Cada passo define arquivo exato, interface/assinatura e asserção objetiva sem placeholders (`TBD`, etc.).
- **Type consistency:** `ImportantLinkItem`, `ImportantLinkPayload`, `validateImportantLinkInput`, `isSafeHttpUrl`, `ImportantLinksProvider`, `useImportantLinks`, `FloatingLinksButton`, `FloatingLinksPanel`, `ImportantLinksSettingsSection` mantêm nomes idênticos entre todas as tasks.
- **Review Focus:** Todos os 5 riscos listados estão cobertos por asserções dedicadas nas Tasks 1, 2, 4 e 5.
