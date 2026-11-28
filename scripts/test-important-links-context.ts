import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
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
  {
    id: "2",
    title: "B",
    url: "https://b.com",
    order: 2,
    createdAt: "2026-01-02T00:00:00Z",
    updatedAt: "2026-01-02T00:00:00Z",
  },
  {
    id: "1",
    title: "A",
    url: "https://a.com",
    order: 1,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
]);
assert.deepEqual(
  sorted.map((item) => item.id),
  ["1", "2"]
);

const updated = upsertImportantLink(sorted, {
  id: "1",
  title: "A Updated",
  url: "https://a.com/v2",
  order: 3,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-03T00:00:00Z",
});
assert.deepEqual(
  updated.map((item) => item.id),
  ["2", "1"]
);
assert.equal(updated[1].title, "A Updated");

const ctxSource = fs.readFileSync(
  path.join(process.cwd(), "src/contexts/ImportantLinksContext.tsx"),
  "utf-8"
);
const setErrorMatches = ctxSource.match(/setError\(null\)/g) ?? [];
assert.ok(
  setErrorMatches.length >= 4,
  "refreshLinks, createLink, updateLink, and deleteLink must all clear stale error state"
);

console.log("[Test] PASS: important links client & context helpers");
