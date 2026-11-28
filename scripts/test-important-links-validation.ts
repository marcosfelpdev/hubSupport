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
