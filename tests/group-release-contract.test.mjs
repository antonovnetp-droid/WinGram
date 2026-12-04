import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const backend = readFileSync(new URL("../backend.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const groupMigration = readFileSync(new URL("../supabase/migrations/20261204150000_wingram_groups.sql", import.meta.url), "utf8");
const hardeningMigration = readFileSync(new URL("../supabase/migrations/20261204152000_wingram_group_rpc_hardening.sql", import.meta.url), "utf8");
const tableWriteMigration = readFileSync(new URL("../supabase/migrations/20261204154000_wingram_group_table_write_hardening.sql", import.meta.url), "utf8");
const roleMigration = readFileSync(new URL("../supabase/migrations/20261204160000_wingram_group_roles.sql", import.meta.url), "utf8");
const deleteMigration = readFileSync(new URL("../supabase/migrations/20261204170000_wingram_group_owner_delete.sql", import.meta.url), "utf8");
const avatarMigration = readFileSync(new URL("../supabase/migrations/20261204133000_wingram_profile_avatars.sql", import.meta.url), "utf8");

test("group creation and management controls are wired", () => {
  assert.match(html, /data-menu-action="newgroup"/);
  for (const id of ["groupModal", "groupModalForm", "groupFriendPicker", "groupAddMembersButton", "groupLeaveButton", "groupDeleteButton"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  for (const method of ["createGroupConversation", "addGroupMembers", "removeGroupMember", "leaveGroup", "deleteGroupConversation", "renameGroup", "setGroupMemberRole"]) {
    assert.ok(backend.includes(method), "missing backend method " + method);
  }
  assert.ok(app.includes('openGroupModal("create")'));
  assert.ok(app.includes("backend.createGroupConversation(title, selected)"));
});

test("group creation validates friendship and membership cap server-side", () => {
  assert.match(groupMigration, /fr.status\s*=\s*'accepted'/);
  assert.match(groupMigration, /не более 100 участников/);
  assert.match(hardeningMigration, /security definer/);
  assert.match(hardeningMigration, /private\.wingram_has_admin_role/);
});

test("browser clients cannot directly mutate conversation membership or metadata", () => {
  assert.match(tableWriteMigration, /revoke insert, update, delete on table public\.conversation_members from anon, authenticated/);
  assert.match(tableWriteMigration, /revoke insert, update, delete on table public\.conversations from anon, authenticated/);
});

test("group role changes and deletion are owner-controlled", () => {
  assert.match(roleMigration, /v_actor_role<>'owner'/);
  assert.match(deleteMigration, /v_role is distinct from 'owner'/);
  assert.match(deleteMigration, /delete from public\.conversations/);
});

test("avatar storage is restricted to user-owned folders", () => {
  assert.match(avatarMigration, /storage\.objects/);
  assert.match(avatarMigration, /storage\.foldername\(name\)/);
});
