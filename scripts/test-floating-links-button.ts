import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import FloatingLinksButton, {
  FloatingLinksPanel,
  shouldHandleHoverPointer,
} from "../src/components/FloatingLinksButton";

const rootDir = path.resolve(process.cwd());

function renderWithRouter(element: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(MemoryRouter, null, element)
  );
}

// 1. Pointer hover guard: touch/pen must NOT open via hover; only real mouse hover
assert.equal(shouldHandleHoverPointer("mouse"), true);
assert.equal(shouldHandleHoverPointer("touch"), false);
assert.equal(shouldHandleHoverPointer("pen"), false);
assert.equal(shouldHandleHoverPointer(undefined), false);

// 2. Trigger button markup: bottom-right, z-40, circular custom link image trigger
const triggerHtml = renderWithRouter(React.createElement(FloatingLinksButton));
assert.ok(triggerHtml.includes("fixed"), "Button container must use fixed positioning");
assert.ok(triggerHtml.includes("bottom-6"), "Button container must use bottom-6");
assert.ok(triggerHtml.includes("right-6"), "Button container must use right-6");
assert.ok(triggerHtml.includes("z-40"), "Button container must use z-40");
assert.ok(!triggerHtml.includes("z-50"), "Button container must stay below z-50 modals");
assert.ok(triggerHtml.includes('aria-label="Links Importantes"'));
assert.ok(triggerHtml.includes("w-24"), "Trigger button must have double width (w-24)");
assert.ok(triggerHtml.includes("h-24"), "Trigger button must have double height (h-24)");
assert.ok(
  triggerHtml.includes('src="/floating-links-icon.webp"'),
  "Trigger must render the uploaded floating-links-icon.webp image"
);
assert.ok(
  fs.existsSync(path.join(rootDir, "public/floating-links-icon.webp")),
  "public/floating-links-icon.webp must exist"
);

// 3. Popover panel with valid + unsafe URLs
const populatedHtml = renderWithRouter(
  React.createElement(FloatingLinksPanel, {
    isOpen: true,
    links: [
      {
        id: "1",
        title: "Documentação Oficial",
        url: "https://docs.empresa.com",
        order: 1,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
      {
        id: "2",
        title: "Link Malicioso",
        url: "javascript:alert(1)",
        order: 2,
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-01T00:00:00Z",
      },
    ],
  })
);
assert.ok(populatedHtml.includes('href="https://docs.empresa.com"'));
assert.ok(populatedHtml.includes('target="_blank"'));
assert.ok(populatedHtml.includes('rel="noopener noreferrer"'));
assert.ok(populatedHtml.includes("Documentação Oficial"));
assert.ok(!populatedHtml.includes("javascript:alert(1)"));

// 4. Error state must NOT show misleading empty state and MUST expose retry button
const errorHtml = renderWithRouter(
  React.createElement(FloatingLinksPanel, {
    isOpen: true,
    links: [],
    error: "Erro de rede",
    onRetry: () => {},
  })
);
assert.ok(errorHtml.includes("Não foi possível carregar os links"));
assert.ok(errorHtml.includes("Tentar novamente"));
assert.ok(!errorHtml.includes("Nenhum link importante cadastrado"));

// 5. Empty state renders message + shortcut to Settings tab
const emptyHtml = renderWithRouter(
  React.createElement(FloatingLinksPanel, {
    isOpen: true,
    links: [],
  })
);
assert.ok(emptyHtml.includes("/dashboard/configuracoes?tab=links"));

// 6. DOM Tab order (button BEFORE panel) + pointer/touch & Escape focus restoration
const buttonSource = fs.readFileSync(
  path.join(rootDir, "src/components/FloatingLinksButton.tsx"),
  "utf-8"
);
assert.ok(buttonSource.includes("onPointerEnter"));
assert.ok(buttonSource.includes("onPointerLeave"));
assert.ok(!buttonSource.includes("onMouseEnter"));
assert.ok(buttonSource.includes('"pointerdown"'));
assert.ok(buttonSource.includes("triggerRef"));
assert.ok(buttonSource.includes("Escape"));
assert.ok(buttonSource.includes("pb-3"), "Popover wrapper must include hover bridge padding");

const triggerIdx = buttonSource.indexOf("<button");
const panelUsageIdx = buttonSource.indexOf("<FloatingLinksPanel", triggerIdx > -1 ? 0 : 0);
assert.ok(
  triggerIdx !== -1 && panelUsageIdx !== -1 && triggerIdx < panelUsageIdx,
  "Trigger <button> must precede <FloatingLinksPanel /> in DOM order for forward Tab navigation"
);

const layoutSource = fs.readFileSync(
  path.join(rootDir, "src/layouts/DashboardLayout.tsx"),
  "utf-8"
);
assert.ok(layoutSource.includes("<FloatingLinksButton"));

const loginSource = fs.readFileSync(
  path.join(rootDir, "src/pages/LoginPage.tsx"),
  "utf-8"
);
assert.ok(!loginSource.includes("FloatingLinksButton"));

console.log("[Test] PASS: FloatingLinksButton UI and safety");
