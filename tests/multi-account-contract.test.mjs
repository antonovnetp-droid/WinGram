import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const backend = readFileSync(new URL("../backend.js", import.meta.url), "utf8");

test("adding another account asks for its own virtual number and credentials", () => {
  assert.ok(app.includes('const number=window.prompt("Введи отдельный виртуальный номер'));
  assert.ok(app.includes("backend.addAdditionalPasswordAccount(number,password,displayName,username)"));
  assert.ok(backend.includes("async addAdditionalPasswordAccount(number,password,displayName,username)"));
  assert.ok(backend.includes('nextClient.functions.invoke("wingram-password-auth"'));
  assert.ok(backend.includes("storeAccount(data.user,{display_name:name,username:handle,virtual_number:normalized},storageKey)"));
  assert.ok(app.includes("Второй аккаунт добавлен. Первый аккаунт остался активным."));
  assert.ok(!app.includes("await clearAccountChannels();\n        await backend.addAdditionalPasswordAccount"));
  assert.ok(!app.includes("await applySession(data);"));
  assert.ok(backend.includes("normalizeVirtualNumber(number)"));
});
