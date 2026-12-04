import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const backend = readFileSync(new URL("../backend.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261204220000_wingram_broadcast_channels.sql", import.meta.url), "utf8");
const managementMigration = readFileSync(new URL("../supabase/migrations/20261204223000_wingram_channel_management.sql", import.meta.url), "utf8");
const capacityMigration = readFileSync(new URL("../supabase/migrations/20261204224000_wingram_channel_capacity_lock.sql", import.meta.url), "utf8");

test("channels can be created from the menu and filtered separately", () => {
  assert.match(html, /data-menu-action="newchannel"/);
  assert.match(html, /data-filter="channels"/);
  assert.ok(app.includes('openGroupModal("channel-create")'));
  assert.ok(app.includes("backend.createChannel(title, selected)"));
  assert.ok(backend.includes('"create_channel"'));
  assert.ok(backend.includes('"rename_channel"'));
  assert.ok(backend.includes('"add_channel_subscribers"'));
  assert.ok(backend.includes('"remove_channel_subscriber"'));
  assert.ok(backend.includes('"leave_channel"'));
  assert.ok(backend.includes('"delete_channel"'));
  assert.ok(app.includes('openGroupModal("channel-add",chat)'));
  assert.ok(app.includes('const isRoom=row.kind==="group"||row.kind==="channel"'));
  assert.ok(app.includes('(filter==="channels"&&Boolean(chat.channel))'));
  assert.ok(app.includes('chat.channel?"Канал вещания"'));
  assert.ok(app.includes("navigator.share({title:\"WinGram\""));
  assert.ok(app.includes('filter="archived"'));
});

test("only channel owners can publish", () => {
  assert.ok(app.includes('chat.channel&&chat.myRole!=="owner"'));
  assert.match(migration, /wingram_can_send_message/);
  assert.match(migration, /c.kind <> 'channel' or cm.role = 'owner'/);
  assert.match(migration, /create policy "Members send as themselves"/);
  assert.match(managementMigration, /create or replace function private\.wingram_add_channel_subscribers/);
  assert.match(capacityMigration, /for update/);
});
