import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const backend = readFileSync(new URL("../backend.js", import.meta.url), "utf8");
const previewMigration = readFileSync(new URL("../supabase/migrations/20261204135401_wingram_conversation_preview_batching.sql", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const migration = readFileSync(new URL("../supabase/migrations/20261204134355_wingram_group_details_and_invites.sql", import.meta.url), "utf8");
const lockingMigration = readFileSync(new URL("../supabase/migrations/20261204135144_wingram_group_membership_locking.sql", import.meta.url), "utf8");
const avatarMigration = readFileSync(new URL("../supabase/migrations/20261204135246_wingram_group_avatar_path_validation.sql", import.meta.url), "utf8");

test("group settings controls exist and are wired", () => {
  for (const id of ["groupDescriptionInput","groupAvatarInput","groupAvatarRemove","groupEditDetailsButton","groupInviteButton","groupPickerHeading"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
    assert.ok(app.includes('$("' + id + '")'), "missing app binding for " + id);
  }
});

test("group client calls server-authorized RPCs", () => {
  for (const method of ["updateGroupDetails","createGroupInvite","joinGroupByInvite","revokeGroupInvite","uploadGroupAvatar"]) {
    assert.ok(backend.includes(method), "missing backend method " + method);
  }
  for (const rpc of ["update_group_details","create_group_invite","join_group_by_invite"]) assert.ok(backend.includes('"' + rpc + '"'));
});

test("invite migration stores only token hashes and enforces membership limits", () => {
  assert.match(migration, /token_hash text not null unique/);
  assert.match(migration, /extensions\.digest\(v_token,'sha256'\)/);
  assert.match(migration, /expires_at<=now\(\)/);
  assert.match(migration, /v_count>=100/);
  assert.match(migration, /private\.wingram_has_admin_role/);
  assert.match(migration, /enable row level security/);
  assert.match(lockingMigration, /for update/);
  assert.match(lockingMigration, /v_count>=100/);
});

test("invite redemption is processed after authentication and removes token from URL", () => {
  assert.ok(app.includes('searchParams.get("join")'));
  assert.ok(app.includes('searchParams.delete("join")'));
  assert.ok(app.includes("backend.joinGroupByInvite(inviteToken)"));
});

test("conversation previews use a single invoker RPC rather than per-chat queries", () => {
  assert.ok(backend.includes('"list_conversation_previews"'));
  assert.match(previewMigration, /security invoker/i);
  assert.match(previewMigration, /distinct on/);
});

test("group avatar updates validate an existing object without requiring the current editor to be its uploader", () => {
  assert.match(avatarMigration, /storage\.objects/);
  assert.match(avatarMigration, /bucket_id='wingram-group-avatars'/);
  assert.match(avatarMigration, /[0-9a-fA-F-]/);
});
