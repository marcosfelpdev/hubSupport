import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ImportantLinksSettingsSection, {
  DeleteImportantLinkModalContent,
} from "../src/components/settings/ImportantLinksSettingsSection";

const rootDir = path.resolve(process.cwd());

const html = renderToStaticMarkup(
  React.createElement(ImportantLinksSettingsSection)
);
assert.ok(html.includes("Links Importantes"), "Section header must include Links Importantes");
assert.ok(html.includes("Novo Link"), "Section must expose Novo Link button");
assert.ok(
  html.includes("Nenhum link cadastrado ainda"),
  "Empty state must be rendered when no links exist"
);

// Delete modal must render inline error inside the modal when deletion fails
const deleteModalHtml = renderToStaticMarkup(
  React.createElement(DeleteImportantLinkModalContent, {
    linkTitle: "Painel Externo",
    error: "Falha ao excluir link.",
    isDeleting: false,
    onCancel: () => {},
    onConfirm: () => {},
  })
);
assert.ok(deleteModalHtml.includes("Falha ao excluir link."));
assert.ok(deleteModalHtml.includes("Painel Externo"));

const sectionSource = fs.readFileSync(
  path.join(rootDir, "src/components/settings/ImportantLinksSettingsSection.tsx"),
  "utf-8"
);
assert.ok(sectionSource.includes("createPortal"));
assert.ok(sectionSource.includes("validateImportantLinkInput"));
assert.ok(sectionSource.includes("deleteError"));
assert.ok(sectionSource.includes("Tentar novamente"));
assert.ok(sectionSource.includes('target="_blank"'));
assert.ok(sectionSource.includes('rel="noopener noreferrer"'));
assert.ok(sectionSource.includes("z-50"));

const settingsSource = fs.readFileSync(
  path.join(rootDir, "src/pages/SettingsPage.tsx"),
  "utf-8"
);
assert.ok(settingsSource.includes("useSearchParams"));
assert.ok(settingsSource.includes('"links"'));
assert.ok(settingsSource.includes("Links Importantes"));
assert.ok(settingsSource.includes("<ImportantLinksSettingsSection"));

console.log("[Test] PASS: ImportantLinksSettingsSection and SettingsPage integration");
