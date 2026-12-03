/* WinGram backend adapter.
 * Requires Supabase JS v2 UMD, backend-config.js, and the SQL in supabase/schema.sql.
 * The adapter is inert until real public project settings are configured.
 */
(() => {
  const config = window.WINGRAM_CONFIG || {};
  const configured =
    typeof config.supabaseUrl === "string" &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.supabaseUrl) &&
    typeof config.supabaseAnonKey === "string" &&
    config.supabaseAnonKey.length > 20 &&
    !config.supabaseAnonKey.includes("YOUR_");

  let client = null;
  if (configured && window.supabase?.createClient) {
    client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  const requireClient = () => {
    if (!client) throw new Error("Сервер WinGram ещё не настроен. Это пока локальное демо.");
    return client;
  };

  window.WinGramBackend = Object.freeze({
    isConfigured: () => Boolean(client),
    async signUp(email, password, displayName) {
      const db = requireClient();
      if (!email || !password || password.length < 10) {
        throw new Error("Укажи email и пароль длиной не менее 10 символов.");
      }
      const { data, error } = await db.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: String(displayName || "WinGram user").trim().slice(0, 60) } }
      });
      if (error) throw error;
      return data;
    },
    async signIn(email, password) {
      const { data, error } = await requireClient().auth.signInWithPassword({
        email: email.trim(), password
      });
      if (error) throw error;
      return data;
    },
    async signOut() {
      const { error } = await requireClient().auth.signOut();
      if (error) throw error;
    },
    async getSession() {
      const { data, error } = await requireClient().auth.getSession();
      if (error) throw error;
      return data.session;
    },
    async updateProfile(changes) {
      const allowed = {};
      if (typeof changes.display_name === "string") allowed.display_name = changes.display_name.trim().slice(0, 60);
      if (typeof changes.username === "string") allowed.username = changes.username.trim();
      const { data, error } = await requireClient()
        .from("profiles").update(allowed).select().single();
      if (error) throw error;
      return data;
    },
    async findUsers(query) {
      const term = String(query || "").trim();
      if (term.length < 3) return [];
      const { data, error } = await requireClient()
        .from("profiles").select("id, username, display_name, avatar_url")
        .ilike("username", term.replace(/[\\%_]/g, "") + "%")
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    async createConversation({ kind = "direct", title = null, memberIds = [] } = {}) {
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const { data: conversation, error } = await db.from("conversations")
        .insert({ kind, title, created_by: auth.user.id }).select().single();
      if (error) throw error;
      const ids = [...new Set([auth.user.id, ...memberIds])];
      const { error: membersError } = await db.from("conversation_members").insert(
        ids.map((user_id) => ({
          conversation_id: conversation.id,
          user_id,
          role: user_id === auth.user.id ? "owner" : "member"
        }))
      );
      if (membersError) throw membersError;
      return conversation;
    },
    async listConversations() {
      const { data, error } = await requireClient().from("conversation_members")
        .select("role, conversations(id, kind, title, created_by, created_at, updated_at)")
        .order("joined_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    async listMessages(conversationId, limit = 50) {
      const { data, error } = await requireClient().from("messages")
        .select("id, conversation_id, sender_id, body, created_at, edited_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(Math.min(Math.max(Number(limit) || 50, 1), 100));
      if (error) throw error;
      return data || [];
    },
    async sendMessage(conversationId, body) {
      const text = String(body || "").trim();
      if (!text || text.length > 4000) throw new Error("Сообщение должно содержать от 1 до 4000 символов.");
      const { data: auth, error: authError } = await requireClient().auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const { data, error } = await requireClient().from("messages")
        .insert({ conversation_id: conversationId, sender_id: auth.user.id, body: text })
        .select().single();
      if (error) throw error;
      return data;
    },
    subscribeToMessages(conversationId, onMessage) {
      const db = requireClient();
      return db.channel("wingram-messages-" + conversationId)
        .on("postgres_changes", {
          event: "INSERT", schema: "public", table: "messages",
          filter: "conversation_id=eq." + conversationId
        }, (payload) => onMessage(payload.new))
        .subscribe();
    },
    async unsubscribe(channel) {
      if (client && channel) await client.removeChannel(channel);
    }
  });
})();