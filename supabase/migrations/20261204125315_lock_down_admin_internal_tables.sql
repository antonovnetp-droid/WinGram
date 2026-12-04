-- Private admin and preference tables are never directly accessible through the Data API.
revoke all on function private.wingram_current_admin_role() from public, anon, authenticated;
drop policy if exists "No direct access to WinGram admin accounts" on private.wingram_admin_accounts;
create policy "No direct access to WinGram admin accounts"
on private.wingram_admin_accounts for all to public using (false) with check (false);
drop policy if exists "No direct access to WinGram admin audit" on private.wingram_admin_audit_log;
create policy "No direct access to WinGram admin audit"
on private.wingram_admin_audit_log for all to public using (false) with check (false);
drop policy if exists "No direct access to WinGram user preferences" on private.wingram_user_preferences;
create policy "No direct access to WinGram user preferences"
on private.wingram_user_preferences for all to public using (false) with check (false);
