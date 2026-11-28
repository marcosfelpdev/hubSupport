# Especificação de Design: Botão Flutuante de Links Importantes

**Data:** 28 de Novembro de 2026  
**Status:** Aprovado  
**Escopo:** Funcionalidade média (Schema Prisma + API REST + Contexto React + UI Global e Configurações)

---

## 1. Intenção e Contexto (Why)

No dia a dia de atendimento e suporte no **HubSupport**, a equipe precisa acessar rapidamente ferramentas externas, painéis, documentações e portais corporativos frequentemente. Hoje não existe um ponto de acesso rápido compartilhado dentro da plataforma para esses endereços.

O objetivo desta funcionalidade é disponibilizar um **botão flutuante discreto no canto inferior direito** de toda a área logada da plataforma que, ao passar o cursor, exibe a lista de links importantes da equipe — com cada título atuando como hiperlink para sua URL e abrindo em uma nova guia do navegador — e permitir que qualquer integrante da equipe gerencie esses links na página de **Configurações**.

---

## 2. Metas, Não-Metas e Anti-Metas

### Metas (Goals)
1. **Acesso Global na Área Autenticada:** Exibir o botão flutuante no canto inferior direito em todas as rotas protegidas pelo `DashboardLayout` (sem aparecer na tela de `/login`).
2. **Abertura por Hover (com Fallback para Toque/Teclado):** Ao passar o cursor sobre o botão flutuante, revelar o painel com os links importantes; em telas de toque (sem hover) ou navegação por teclado, permitir abrir/fechar via clique/foco (`Esc` ou clique fora fecha).
3. **Título como Hiperlink em Nova Guia:** Cada item exibe seu **título** como link (`<a href={url} target="_blank" rel="noopener noreferrer">`), abrindo o destino em uma nova guia de forma segura.
4. **Gestão Compartilhada pela Equipe:** Todos os usuários autenticados visualizam os mesmos links e podem criar, editar e excluir links em uma nova aba na página de **Configurações** (`SettingsPage`).
5. **Sincronização Imediata na Sessão:** Alterações feitas em Configurações atualizam o botão flutuante instantaneamente sem recarregar a página, usando um `ImportantLinksContext` compartilhado.
6. **Persistência Relacional e Segurança de URL:** Armazenar os links no PostgreSQL via Prisma e validar no backend e frontend que as URLs utilizam protocolo seguro (`http://` ou `https://`).

### Não-Metas (Non-Goals)
- Não suportar links pessoais por usuário nem controle granular por cargo (`ADMIN`-only); o recurso é compartilhado e aberto a toda a equipe autenticada, seguindo o mesmo padrão de **Tags**.
- Não incluir campos extras complexos nesta versão (como ícones customizados por link, descrições longas, categorias ou contagem de cliques).
- Não exibir o botão flutuante na tela pública de login.

### Anti-Metas (Anti-Goals)
- O menu flutuante não deve fechar abruptamente enquanto o usuário move o cursor do botão até os links (evitar vão sem área de hover entre o botão e o popover).
- O botão flutuante não deve sobrepor modais abertos, a barra lateral ou toasts de notificação (`z-index` deve ficar abaixo de `z-50`).
- Links malformados ou protocolos inseguros (`javascript:`, `data:`) nunca devem ser salvos ou renderizados como `href` clicável.

---

## 3. Restrições e Convenções do Projeto

- **Autenticação obrigatória:** Todas as rotas REST em `src/server/routes/importantLinks.routes.ts` devem aplicar o middleware `authenticateToken`, conforme as regras de `GEMINI.md`.
- **Camada HTTP centralizada:** O frontend deve consumir a API exclusivamente por meio de métodos tipados em `src/services/api.ts`.
- **Banco de dados:** Alterações em `prisma/schema.prisma` devem ser compatíveis com PostgreSQL e sincronizadas com `npx prisma db push`.
- **Camadas visuais e tema:** Modais e `Sidebar` usam `z-50`; portanto o botão flutuante e seu popover devem usar `z-40`. A estilização deve usar os tokens de tema de `src/styles/globals.css` (`brand-accent`, `brand-accent-foreground`, superfícies `dark:bg-[#111726]`).

---

## 4. Abordagens Consideradas

### Abordagem 1: Modelo `ImportantLink` no Prisma + API REST + `ImportantLinksContext` no `DashboardLayout` (ESCOLHIDA)
- **Descrição:** Novo model `ImportantLink` no Prisma, rotas CRUD em `/api/important-links`, cliente em `src/services/api.ts`, provider `ImportantLinksProvider` dentro do `DashboardLayout`, componente `FloatingLinksButton` e nova aba **Links Importantes** em `SettingsPage.tsx`.
- **Prós:** Segue o mesmo padrão arquitetural de contextos já existentes no projeto (`AuthContext`, `ThemeContext`, `ScreenRecordingContext`); mantém o botão flutuante sincronizado em tempo real quando um link é editado em Configurações.
- **Trade-off:** Adiciona um arquivo de contexto extra e requer `npx prisma db push`.

### Abordagem 2: Mesmo backend Prisma/Express sem Contexto React
- **Descrição:** Busca independente no botão flutuante e na `SettingsPage`, sincronizando por evento customizado no `window` ou re-fetch ao trocar de rota.
- **Prós:** Um arquivo a menos no frontend.
- **Trade-off:** Menos idiomático no projeto e exige sincronização manual para refletir edições enquanto o usuário permanece em Configurações.

### Alternativas Descartadas
- **`localStorage`:** Não compartilha links entre membros da equipe.
- **Campo JSON único:** Piora concorrência em edições simultâneas por integrantes diferentes.
- **Speed-dial de bolinhas individuais:** Não acomoda bem títulos de tamanho variado nem listas maiores.

---

## 5. Arquitetura e Comportamento Decididos

### 5.1 Modelo de Dados (`prisma/schema.prisma`)
Novo model `ImportantLink`:
- `id`: `String @id @default(cuid())`
- `title`: `String` (obrigatório, texto exibido como hiperlink)
- `url`: `String @db.Text` (obrigatório, validado para `http://` ou `https://`)
- `order`: `Int @default(0)` (critério principal de ordenação, seguido de `createdAt` ascendente)
- `createdAt`: `DateTime @default(now())`
- `updatedAt`: `DateTime @updatedAt`

### 5.2 Backend REST (`src/server/routes/importantLinks.routes.ts` e `src/server/app.ts`)
Montado em `/api/important-links` com `authenticateToken` em todas as rotas:
- `GET /api/important-links`: lista todos os links ordenados por `order` ascendente e `createdAt` ascendente.
- `POST /api/important-links`: cria um link validando `title` não vazio e `url` válida (`http:`/`https:`), atribuindo `order` automaticamente ao final se não informado.
- `PUT /api/important-links/:id`: atualiza `title`, `url` e opcionalmente `order`, validando existência (`404`) e formato de URL (`400`).
- `DELETE /api/important-links/:id`: remove o link (`404` se não existir).

### 5.3 Camada de Serviços e Estado (`src/services/api.ts` e `src/contexts/ImportantLinksContext.tsx`)
- Interface `ImportantLinkItem` e namespace `api.importantLinks` (`getAll`, `create`, `update`, `delete`) em `src/services/api.ts`.
- `ImportantLinksProvider` montado no `DashboardLayout` carrega os links uma vez para o usuário autenticado e expõe `links`, `isLoading`, `error`, `refreshLinks`, `createLink`, `updateLink` e `deleteLink`, atualizando o estado local imediatamente após mutações.

### 5.4 Botão Flutuante Global (`src/components/FloatingLinksButton.tsx`)
- Renderizado no `DashboardLayout` em posição fixa no canto inferior direito (`fixed bottom-6 right-6 z-40`).
- **Aparência do Botão:** Botão flutuante circular compacto exibindo especificamente a imagem de ícone de link (`public/floating-links-icon.webp`), com `aria-label="Links Importantes"` e `title="Links Importantes"`.
- **Hover e Ponte de Interação:** O contêiner externo engloba tanto o botão quanto o painel popover posicionado logo acima (usando padding/margem interna sem lacuna morta + pequeno atraso de fechamento ao sair com o cursor, se necessário), evitando fechamento acidental durante a transição do mouse.
- **Dispositivos de Toque e Teclado:** Clique/toque no botão alterna a abertura; `Escape` ou clique fora fecha o painel.
- **Conteúdo do Popover:**
  - Cabeçalho compacto identificando "Links Importantes" e atalho discreto para `/dashboard/configuracoes?tab=links` (ou abrindo Configurações).
  - Lista rolável (`max-h-72 overflow-y-auto`) de links onde cada **título** é o `<a href={link.url} target="_blank" rel="noopener noreferrer">` estilizado com ícone discreto de link externo.
  - **Estado vazio:** Quando não houver links cadastrados, o botão continua acessível e ao passar o cursor/clicar exibe mensagem informando que nenhum link foi cadastrado ainda com atalho direto para cadastrar em Configurações.

### 5.5 Gerenciamento em Configurações (`src/pages/SettingsPage.tsx` e `src/components/settings/ImportantLinksSettingsSection.tsx`)
- Nova aba **"Links Importantes"** na barra de abas de `SettingsPage.tsx`, acessível a todos os cargos (assim como **Aparência** e **Formato de Formulário / Tags**), com suporte opcional ao query param `?tab=links` para navegação direta a partir do botão flutuante.
- Seguindo o padrão visual da aba de Tags:
  - Card de cabeçalho com contagem de links configurados e botão **"Novo Link"**.
  - Lista dos links cadastrados exibindo título (com preview clicável em nova guia ou exibição da URL abaixo) e ações de editar e excluir (com modal de criação/edição e confirmação de exclusão via `createPortal`, mantendo padrão `z-50` da página).
  - Normalização/validação amigável no formulário (ex.: exigir `http://` ou `https://` ou orientar caso falte protocolo, além de validar URL com `new URL(...)`).

---

## 6. Decisões em Aberto para a Etapa de Implementação (Left to the Builder)

- Escolha exata dos ícones `lucide-react` secundários (cabeçalho da aba em Configurações e indicador de nova guia nos itens, como `ExternalLink`).
- Definição de limites de caracteres razoáveis para `title` e `url`, além de detalhes finos de animação CSS (`transition`, `backdrop-blur`) alinhados aos temas de `ThemeContext`.
- Estratégia de reordenação na UI de Configurações (se será incluída setinha subir/descer nesta entrega ou apenas ordem de criação inicialmente, mantendo o campo `order` já preparado no banco).
- Estrutura dos testes automatizados (scripts de verificação da API/validação de URL e build com `npm run build`).
