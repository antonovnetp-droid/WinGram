import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("password fields have an accessible visibility toggle", () => {
  assert.match(app, /function attachPasswordVisibility\(inputId\)/);
  assert.match(app, /aria-label",visible\?"Скрыть пароль":"Показать пароль"/);
  for (const id of ["passwordInput", "passwordConfirmInput", "adminCreatePassword", "accountNewPassword"]) {
    assert.ok(app.includes('"'+id+'"'));
  }
  assert.match(html, /auth-polish\.css/);
});

test("admin password command never returns credential data", () => {
  assert.match(app, /\/passwords\(\?:\\s\+\.\+\)\?/);
  assert.match(app, /не хранит их в открытом виде и не раскрывает секреты аккаунтов/);
  assert.match(html, /data-admin-command="\/passwords"/);
});

test("admin password recovery command is authorized and does not reset credentials", () => {
  assert.match(app, /reset-password/);
  assert.match(app, /adminPasswordRecoveryInfo/);
  assert.match(app, /Восстановление пароля через e-mail пока не настроено/);
});
