/* WinGram Supabase client adapter. Only the publishable key belongs here. */
(() => {
  const config = window.WINGRAM_CONFIG || {};
  const configured = typeof config.supabaseUrl === "string" &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.supabaseUrl) &&
    typeof config.supabaseAnonKey === "string" &&
    config.supabaseAnonKey.length > 20 &&
    !config.supabaseAnonKey.includes("YOUR_");
  const ACCOUNT_INDEX_KEY = "wingram-account-index-v1";
  const ACTIVE_ACCOUNT_KEY = "wingram-active-storage-key";
  const DEFAULT_STORAGE_KEY = "sb-" + (config.supabaseUrl ? new URL(config.supabaseUrl).hostname.split(".")[0] : "wingram") + "-auth-token";
  const readAccountIndex = () => { try { const rows=JSON.parse(localStorage.getItem(ACCOUNT_INDEX_KEY)||"[]"); return Array.isArray(rows)?rows:[]; } catch { return []; } };
  const writeAccountIndex = rows => { try { localStorage.setItem(ACCOUNT_INDEX_KEY,JSON.stringify(rows)); } catch {} };
  let activeStorageKey = (()=>{try{return localStorage.getItem(ACTIVE_ACCOUNT_KEY)||DEFAULT_STORAGE_KEY}catch{return DEFAULT_STORAGE_KEY}})();
  const accountClients = new Map();
  let client=null,authCallback=null,authSubscription=null;
  const fetchWithTimeout = (input, init = {}) => {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
    const forwardAbort = () => controller.abort(init.signal?.reason);
    if (init.signal?.aborted) forwardAbort();
    else init.signal?.addEventListener("abort", forwardAbort, { once: true });
    return fetch(input, { ...init, signal: controller.signal }).catch(error => {
      if (timedOut) throw new Error("Сервер не ответил за 15 секунд. Проверь интернет и доступность Supabase.");
      throw error;
    }).finally(() => {
      clearTimeout(timeout);
      init.signal?.removeEventListener("abort", forwardAbort);
    });
  };
  const makeClient = storageKey => {
    if(!configured||!window.supabase?.createClient)return null;
    if(!accountClients.has(storageKey))accountClients.set(storageKey,window.supabase.createClient(
      config.supabaseUrl,config.supabaseAnonKey,
      {auth:{storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},global:{fetch:fetchWithTimeout}}
    ));
    return accountClients.get(storageKey);
  };
  if(configured&&window.supabase?.createClient)client=makeClient(activeStorageKey);
  const attachAuthListener=()=>{
    if(authSubscription){try{authSubscription.unsubscribe()}catch{}authSubscription=null}
    if(client&&authCallback){const result=client.auth.onAuthStateChange(authCallback);authSubscription=result.data?.subscription||null}
  };
  const requireClient=()=>{if(!client)throw new Error("Supabase не настроен. Доступен только демонстрационный режим.");return client};
  const normalizeVirtualNumber=value=>{
    const normalized=String(value||"").replace(/[\s().-]/g,"");
    if(!/^\+[1-9]\d{7,14}$/.test(normalized))throw new Error("Введи виртуальный номер в международном формате, например +31612345678.");
    return normalized;
  };
  const virtualLoginEmail=async value=>{
    const number=normalizeVirtualNumber(value);
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(number));
    const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("").slice(0,48);
    return "wg-"+hash+"@login.wingram.invalid";
  };
  const invokePasswordAuth=async body=>{
    const {data,error}=await requireClient().functions.invoke("wingram-password-auth",{body});
    if(error){
      let message=error.message||"Не удалось выполнить запрос авторизации.";
      try{const response=error.context;if(response?.json){const payload=await response.json();if(payload?.error)message=payload.error;}}catch{}
      throw new Error(message);
    }
    if(data?.error)throw new Error(data.error);
    return data;
  };
  const storeAccount=(user,profile=null,storageKey=activeStorageKey)=>{
    if(!user?.id)return;
    const rows=readAccountIndex(),meta=user.user_metadata||{};
    const item={id:user.id,storageKey,name:String(profile?.display_name||meta.display_name||"WinGram").slice(0,60),username:profile?.username||meta.username||"",avatarUrl:profile?.avatar_url||"",virtualNumber:profile?.virtual_number||""};
    writeAccountIndex([item,...rows.filter(row=>row.storageKey!==storageKey)]);
  };
  window.WinGramBackend = Object.freeze({
    isConfigured: () => Boolean(client),
    onAuthStateChange(callback) {
      authCallback=callback;attachAuthListener();
      return {data:{subscription:{unsubscribe(){if(authSubscription)authSubscription.unsubscribe();authSubscription=null}}}};
    },
    listAccounts(){return readAccountIndex();},
    rememberAccount(user,profile){storeAccount(user,profile);},
    async addAdditionalAnonymousAccount(displayName){
      const name=String(displayName||"").trim().slice(0,60);if(!name)throw new Error("Укажи имя нового аккаунта.");
      const storageKey="wingram-auth-"+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
      const nextClient=makeClient(storageKey);if(!nextClient)throw new Error("Supabase не настроен.");
      const {data,error}=await nextClient.auth.signInAnonymously({options:{data:{display_name:name}}});if(error)throw error;
      if(!data.user?.is_anonymous||!data.session)throw new Error("Не удалось создать дополнительный аккаунт.");
      client=nextClient;activeStorageKey=storageKey;try{localStorage.setItem(ACTIVE_ACCOUNT_KEY,storageKey)}catch{}
      storeAccount(data.user,{display_name:name});attachAuthListener();return data;
    },
    async addAdditionalPasswordAccount(number,password,displayName,username){
      const normalized=normalizeVirtualNumber(number);
      const name=String(displayName||"").trim().slice(0,60);
      const handle=String(username||"").trim().replace(/^@/,"").toLowerCase();
      if(!name)throw new Error("Укажи имя нового аккаунта.");
      if(!/^[A-Za-z0-9_]{3,24}$/.test(handle))throw new Error("Username должен содержать 3–24 символа: латинские буквы, цифры или _.");
      if(String(password||"").length<10)throw new Error("Пароль должен содержать не менее 10 символов.");
      const storageKey="wingram-auth-"+(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
      const nextClient=makeClient(storageKey);if(!nextClient)throw new Error("Supabase не настроен.");
      const {data:result,error:invokeError}=await nextClient.functions.invoke("wingram-password-auth",{
        body:{action:"register",number:normalized,password:String(password),display_name:name,username:handle}
      });
      if(invokeError){
        let message=invokeError.message||"Не удалось зарегистрировать дополнительный аккаунт.";
        try{const response=invokeError.context;if(response?.json){const payload=await response.json();if(payload?.error)message=payload.error;}}catch{}
        throw new Error(message);
      }
      if(result?.error)throw new Error(result.error);
      if(!result?.session?.access_token||!result?.session?.refresh_token)throw new Error("Сервер не вернул сессию нового аккаунта.");
      const {data,error}=await nextClient.auth.setSession({access_token:result.session.access_token,refresh_token:result.session.refresh_token});
      if(error)throw error;
      storeAccount(data.user,{display_name:name,username:handle,virtual_number:normalized},storageKey);
      return {user:data.user,session:data.session,storageKey};
    },
    async switchAccount(storageKey){
      if(!readAccountIndex().some(row=>row.storageKey===storageKey))throw new Error("Этот аккаунт не найден в списке устройства.");
      const nextClient=makeClient(storageKey);if(!nextClient)throw new Error("Supabase не настроен.");
      client=nextClient;activeStorageKey=storageKey;try{localStorage.setItem(ACTIVE_ACCOUNT_KEY,storageKey)}catch{}
      attachAuthListener();const {data,error}=await client.auth.getSession();if(error)throw error;
      if(!data.session)throw new Error("Сессия аккаунта истекла. Войди снова.");return data.session;
    },
    async createAnonymousAccount(displayName) {
      const cleanName = String(displayName || "").trim().slice(0, 60);
      if (!cleanName) throw new Error("Укажи имя для профиля WinGram.");
      const { data, error } = await requireClient().auth.signInAnonymously({
        options: { data: { display_name: cleanName } }
      });
      if (error) {
        if (/anonymous.*(disabled|not enabled)|anonymous sign.?ins.*disabled|anonymous_provider_disabled/i.test(error.message || error.code || "")) {
          throw new Error("Анонимная регистрация отключена в Supabase. Включи Anonymous Sign-Ins в Authentication → Sign In / Providers.");
        }
        throw error;
      }
      if (!data.user?.is_anonymous || !data.session) {
        throw new Error("Supabase не создал анонимную сессию.");
      }
      return data;
    },
    async sendPhoneOtp(phone, shouldCreateUser, displayName, username) {
      const normalized = String(phone || "").replace(/[\s().-]/g, "");
      if (!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error("Введи номер в международном формате, например +31612345678.");
      const options = { shouldCreateUser: Boolean(shouldCreateUser) };
      if (shouldCreateUser) {
        const cleanUsername = String(username || "").trim();
        if (!/^[A-Za-z0-9_]{3,24}$/.test(cleanUsername)) throw new Error("Username: 3–24 символа, только латинские буквы, цифры и _.");
        options.data = {
          display_name: String(displayName || "WinGram user").trim().slice(0, 60),
          username: cleanUsername
        };
      }
      const { data, error } = await requireClient().auth.signInWithOtp({ phone: normalized, options });
      if (error) {
        const message = String(error.message || "");
        if (/sms.*(provider|configured|not configured)|provider.*(sms|message)|twilio|vonage/i.test(message)) {
          throw new Error("Supabase не настроил отправку SMS. Владелец проекта должен включить Phone provider и подключить SMS-провайдера в Authentication → Providers → Phone.");
        }
        if (/phone.*(disabled|not enabled)|phone provider/i.test(message)) {
          throw new Error("В Supabase отключён вход по телефону. Включи Phone provider в Authentication → Sign In / Providers.");
        }
        throw error;
      }
      return { ...data, phone: normalized };
    },
    async verifyPhoneOtp(phone, token) {
      const normalized = String(phone || "").replace(/[\s().-]/g, "");
      const code = String(token || "").trim();
      if (!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error("Неверный формат номера телефона.");
      if (!/^\d{6}$/.test(code)) throw new Error("Введи шестизначный код из SMS.");
      const { data, error } = await requireClient().auth.verifyOtp({ phone: normalized, token: code, type: "sms" });
      if (error) throw error;
      return data;
    },
    async signInPassword(number, password) {
      const normalized=normalizeVirtualNumber(number);
      if(!password)throw new Error("Укажи пароль.");
      const email=await virtualLoginEmail(normalized);
      const {data,error}=await requireClient().auth.signInWithPassword({email,password});
      if(error){
        if(/invalid login credentials/i.test(error.message||""))throw new Error("Номер или пароль неверен. Если аккаунт новый, нажми «Создать аккаунт».");
        throw error;
      }
      return data;
    },
    async signInPasswordByUsername(username, password) {
      const cleanUsername=String(username||"").trim().replace(/^@/,"").toLowerCase();
      if(!/^[a-z0-9_]{3,24}$/.test(cleanUsername))throw new Error("Введи корректный username.");
      if(!password)throw new Error("Укажи пароль.");
      const result=await invokePasswordAuth({action:"login_username",username:cleanUsername,password:String(password)});
      if(!result?.session?.access_token||!result?.session?.refresh_token)throw new Error("Сервер не вернул сессию. Попробуй войти ещё раз.");
      const {data,error}=await requireClient().auth.setSession({
        access_token:result.session.access_token,
        refresh_token:result.session.refresh_token
      });
      if(error)throw error;
      return data;
    },
    async registerPasswordAccount(number,password,displayName,username) {
      const normalized=normalizeVirtualNumber(number);
      if(String(password||"").length<10)throw new Error("Пароль должен содержать не менее 10 символов.");
      const result=await invokePasswordAuth({action:"register",number:normalized,password:String(password),display_name:String(displayName||""),username:String(username||"")});
      if(!result?.session?.access_token||!result?.session?.refresh_token)throw new Error("Сервер не вернул сессию. Попробуй войти с тем же номером и паролем.");
      const {data,error}=await requireClient().auth.setSession({
        access_token:result.session.access_token,
        refresh_token:result.session.refresh_token
      });
      if(error)throw error;
      return data;
    },
    async setAnonymousPassword(password) {
      if(String(password||"").length<10)throw new Error("Пароль должен содержать не менее 10 символов.");
      return invokePasswordAuth({action:"upgrade",password:String(password)});
    },
    async updatePassword(password) {
      const value=String(password||"");
      if(value.length<10)throw new Error("Пароль должен содержать не менее 10 символов.");
      const {data,error}=await requireClient().auth.updateUser({password:value});
      if(error)throw error;
      return data;
    },
    async getPreferences() {
      const {data,error}=await requireClient().rpc("wingram_get_preferences");
      if(error)throw error;
      return data||{};
    },
    async savePreferences(settings) {
      const {data,error}=await requireClient().rpc("wingram_save_preferences",{p_settings:settings});
      if(error)throw error;
      return data||{};
    },
    async isAdmin() {
      const {data,error}=await requireClient().rpc("wingram_is_admin");
      if(error)throw error;
      return data===true;
    },
    async getAdminRole() {
      const {data,error}=await requireClient().rpc("wingram_admin_role");
      if(error)throw error;
      return data||null;
    },
    async adminCreateAccount(number,password,displayName,username) {
      if(!(await this.isAdmin()))throw new Error("Нет доступа к административной консоли.");
      const role=await this.getAdminRole();
      const creator=await this.isCreator();
      if(!creator&&role!=="admin")throw new Error("Создавать аккаунты может только Creator или Admin.");
      const result=await invokePasswordAuth({action:"admin_create",number:String(number||""),password:String(password||""),display_name:String(displayName||""),username:String(username||"")});
      return result?.user||result;
    },
    async adminCommand(command) {
      if(!(await this.isAdmin()))throw new Error("Нет доступа к административной консоли.");
      const {data,error}=await requireClient().rpc("wingram_admin_command",{p_command:String(command||"").slice(0,300)});
      if(error)throw error;
      return data||{ok:false,message:"Сервер не вернул результат."};
    },
    async adminPasswordRecoveryInfo(username) {
      if(!(await this.isAdmin()))throw new Error("Нет доступа к административной консоли.");
      const identifier=String(username||"").trim().replace(/^@/,"").toLowerCase();
      if(!/^[a-z0-9_]{3,24}$/.test(identifier))throw new Error("Укажи корректный @username.");
      const {data,error}=await requireClient().rpc("wingram_admin_password_recovery_info",{p_identifier:identifier});
      if(error)throw error;
      return data||{ok:false,message:"Не удалось проверить восстановление доступа."};
    },
    async adminSearchUsers(term="") {
      const query=String(term||"").trim();
      const result=await this.adminCommand("/users"+(query?" "+query:""));
      return Array.isArray(result.data)?result.data:[];
    },
    async signOut() {
      const { error } = await requireClient().auth.signOut();if(error)throw error;
      writeAccountIndex(readAccountIndex().filter(row=>row.storageKey!==activeStorageKey));
      try{localStorage.removeItem(activeStorageKey)}catch{}
    },
    async getSession() {
      const { data, error } = await requireClient().auth.getSession();
      if (error) throw error;
      return data.session;
    },
    async isCreator() {
      const {data,error}=await requireClient().rpc("wingram_is_creator");if(error)throw error;return data===true;
    },
    async creatorStats(){const {data,error}=await requireClient().rpc("wingram_creator_stats");if(error)throw error;return data||{};},
    async creatorSearchUsers(term=""){
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const db=requireClient(),value=String(term||"").trim().replace(/^@/,"");
      let query=db.from("profiles").select("id, username, display_name, virtual_number, verified").order("created_at",{ascending:false}).limit(30);
      if(value){if(/^\+888[0-9]{3,10}$/.test(value))query=query.ilike("virtual_number",value+"%");else query=query.ilike("username",value.replace(/[%_\\\\]/g,ch=>"\\"+ch)+"%")}
      const {data,error}=await query;if(error)throw error;return data||[];
    },
    async setUserVerified(userId,verified){
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const {data,error}=await requireClient().rpc("wingram_creator_set_verified",{target_user_id:userId,make_verified:Boolean(verified)});
      if(error)throw error;return data===true;
    },
    async getMyDemoBalance(){
      const {data,error}=await requireClient().rpc("wingram_get_my_demo_balance");
      if(error)throw error;return data||{stars:0,ton:0,history:[]};
    },
    async creatorGetDemoBalance(userId){
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const {data,error}=await requireClient().rpc("wingram_creator_get_demo_balance",{target_user_id:userId});
      if(error)throw error;return data||{stars:0,ton:0,history:[]};
    },
    async creatorAdjustDemoBalance(userId,currency,amount,operation,note=""){
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const {data,error}=await requireClient().rpc("wingram_creator_adjust_demo_balance",{
        target_user_id:userId,currency,amount:Number(amount),operation,note:String(note||"").slice(0,160)
      });
      if(error)throw error;return data;
    },
    async getProfile(userId) {
      const { data, error } = await requireClient().from("profiles")
        .select("id, username, display_name, avatar_url, virtual_number, verified").eq("id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
    async findUsers(query) {
      const term = String(query || "").trim().replace(/^@/, "");
      const db = requireClient();
      let request = db.from("profiles")
        .select("id, username, display_name, avatar_url, virtual_number, verified");
      if (/^\+888\d{3,10}$/.test(term)) {
        request = request.ilike("virtual_number", term + "%");
      } else {
        if (!/^[A-Za-z0-9_]{3,24}$/.test(term) || term.length < 3) return [];
        const pattern = term.replace(/[_%\\]/g, character => "\\" + character) + "%";
        request = request.ilike("username", pattern);
      }
      const { data, error } = await request.limit(15);
      if (error) throw error;
      return data || [];
    },
    async updateProfile(changes) {
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const allowed = {};
      if (typeof changes.display_name === "string") {
        const name = changes.display_name.trim();
        if (!name || name.length > 60) throw new Error("Имя должно содержать от 1 до 60 символов.");
        allowed.display_name = name;
      }
      if (typeof changes.username === "string") {
        const username = changes.username.trim().replace(/^@/, "").toLowerCase();
        if (!/^[a-z0-9_]{3,24}$/.test(username)) throw new Error("Username: 3–24 символа, только латинские буквы, цифры и _.");
        allowed.username = username;
      }
      if (typeof changes.avatar_url === "string") allowed.avatar_url = changes.avatar_url;
      if (!Object.keys(allowed).length) throw new Error("Нет изменений для сохранения.");
      const { data, error } = await db.from("profiles").update(allowed)
        .eq("id", auth.user.id).select().single();
      if (error) throw error;
      return data;
    },
    async uploadProfileAvatar(file) {
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      if (!(file instanceof File)) throw new Error("Выбери изображение.");
      const allowed = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
      const extension = allowed[file.type];
      if (!extension) throw new Error("Поддерживаются JPG, PNG, WebP, GIF и AVIF.");
      if (file.size < 1 || file.size > 5 * 1024 * 1024) throw new Error("Аватар должен быть не больше 5 МБ.");
      const path = auth.user.id + "/" + crypto.randomUUID() + "." + extension;
      const { error: uploadError } = await db.storage.from("wingram-avatars").upload(path, file, { contentType: file.type, upsert: false, cacheControl: "3600" });
      if (uploadError) throw uploadError;
      const { data } = db.storage.from("wingram-avatars").getPublicUrl(path);
      if (!data?.publicUrl) throw new Error("Не удалось получить ссылку на аватар.");
      return data.publicUrl;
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
        ids.map(user_id => ({ conversation_id: conversation.id, user_id, role: user_id === auth.user.id ? "owner" : "member" }))
      );
      if (membersError) throw membersError;
      return conversation;
    },
    async createGroupConversation(title, memberIds = []) {
      const value = String(title || "").trim();
      if (!value || value.length > 80) throw new Error("Название группы должно содержать от 1 до 80 символов.");
      const { data, error } = await requireClient().rpc("create_group_conversation", {
        p_title: value,
        p_member_ids: [...new Set(memberIds)]
      });
      if (error) throw error;
      return data;
    },
    async createChannel(title, memberIds = []) {
      const value = String(title || "").trim();
      if (!value || value.length > 80) throw new Error("Название канала должно содержать от 1 до 80 символов.");
      const { data, error } = await requireClient().rpc("create_channel", {
        p_title: value,
        p_member_ids: [...new Set(memberIds)]
      });
      if (error) throw error;
      return data;
    },
    async renameChannel(conversationId, title) {
      const value = String(title || "").trim();
      if (!value || value.length > 80) throw new Error("Название канала должно содержать от 1 до 80 символов.");
      const { data, error } = await requireClient().rpc("rename_channel", {
        p_conversation_id: conversationId,
        p_title: value
      });
      if (error) throw error;
      return data === true;
    },
    async addChannelSubscribers(conversationId, memberIds = []) {
      const { data, error } = await requireClient().rpc("add_channel_subscribers", {
        p_conversation_id: conversationId,
        p_member_ids: [...new Set(memberIds)]
      });
      if (error) throw error;
      return Number(data) || 0;
    },
    async removeChannelSubscriber(conversationId, memberId) {
      const { data, error } = await requireClient().rpc("remove_channel_subscriber", {
        p_conversation_id: conversationId,
        p_member_id: memberId
      });
      if (error) throw error;
      return data === true;
    },
    async leaveChannel(conversationId) {
      const { data, error } = await requireClient().rpc("leave_channel", { p_conversation_id: conversationId });
      if (error) throw error;
      return data === true;
    },
    async deleteChannel(conversationId) {
      const { data, error } = await requireClient().rpc("delete_channel", { p_conversation_id: conversationId });
      if (error) throw error;
      return data === true;
    },
    async addGroupMembers(conversationId, memberIds = []) {
      const { data, error } = await requireClient().rpc("add_group_members", {
        p_conversation_id: conversationId,
        p_member_ids: [...new Set(memberIds)]
      });
      if (error) throw error;
      return Number(data) || 0;
    },
    async removeGroupMember(conversationId, memberId) {
      const { data, error } = await requireClient().rpc("remove_group_member", {
        p_conversation_id: conversationId,
        p_member_id: memberId
      });
      if (error) throw error;
      return data === true;
    },
    async leaveGroup(conversationId) {
      const { data, error } = await requireClient().rpc("leave_group_conversation", {
        p_conversation_id: conversationId
      });
      if (error) throw error;
      return data === true;
    },
    async deleteGroupConversation(conversationId) {
      const { data, error } = await requireClient().rpc("delete_group_conversation", {
        p_conversation_id: conversationId
      });
      if (error) throw error;
      return data === true;
    },
    async renameGroup(conversationId, title) {
      const value = String(title || "").trim();
      if (!value || value.length > 80) throw new Error("Название группы должно содержать от 1 до 80 символов.");
      const { data, error } = await requireClient().rpc("rename_group_conversation", {
        p_conversation_id: conversationId,
        p_title: value
      });
      if (error) throw error;
      return data === true;
    },
    async setGroupMemberRole(conversationId, memberId, role) {
      if (!["member", "admin", "owner"].includes(role)) throw new Error("Недопустимая роль участника.");
      const { data, error } = await requireClient().rpc("set_group_member_role", {
        p_conversation_id: conversationId,
        p_member_id: memberId,
        p_role: role
      });
      if (error) throw error;
      return data === true;
    },
    async listConversations() {
      const db = requireClient();
      const { data: memberships, error } = await db.from("conversation_members")
        .select("conversation_id, role, joined_at, conversations(id, kind, title, created_by, created_at, updated_at)")
        .order("joined_at", { ascending: false });
      if (error) throw error;
      const rows = (memberships || []).filter(row => row.conversations);
      if (!rows.length) return [];
      const ids = [...new Set(rows.map(row => row.conversation_id))];
      const { data: members, error: memberError } = await db.from("conversation_members")
        .select("conversation_id, user_id, role").in("conversation_id", ids);
      if (memberError) throw memberError;
      const userIds = [...new Set((members || []).map(row => row.user_id))];
      const { data: profiles, error: profileError } = await db.from("profiles")
        .select("id, username, display_name, avatar_url, verified").in("id", userIds);
      if (profileError) throw profileError;
      const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
      const memberMap = new Map();
      (members || []).forEach(member => {
        if (!memberMap.has(member.conversation_id)) memberMap.set(member.conversation_id, []);
        memberMap.get(member.conversation_id).push({ ...member, profile: profileMap.get(member.user_id) || null });
      });
      const latestByConversation = new Map();
      for (let offset = 0; offset < rows.length; offset += 10) {
        const batch = rows.slice(offset, offset + 10);
        await Promise.all(batch.map(async row => {
          const { data: lastMessage, error: messageError } = await db.from("messages")
            .select("id, conversation_id, sender_id, body, created_at, edited_at")
            .eq("conversation_id", row.conversation_id)
            .order("created_at", { ascending: false }).limit(1).maybeSingle();
          if (messageError) throw messageError;
          latestByConversation.set(row.conversation_id, lastMessage || null);
        }));
      }
      const conversations = rows.map(row => ({
        ...row.conversations,
        myRole: row.role,
        members: memberMap.get(row.conversation_id) || [],
        lastMessage: latestByConversation.get(row.conversation_id) || null
      }));
      return conversations;
    },
    async listMessages(conversationId, limit = 100) {
      const db = requireClient();
      const { data, error } = await db.from("messages")
        .select("id, conversation_id, sender_id, body, created_at, edited_at")
        .eq("conversation_id", conversationId).order("created_at", { ascending: true })
        .limit(Math.min(Math.max(Number(limit) || 100, 1), 200));
      if (error) throw error;
      const rows = data || [];
      const senderIds = [...new Set(rows.map(row => row.sender_id).filter(Boolean))];
      if (!senderIds.length) return rows;
      const { data: profiles, error: profileError } = await db.from("profiles")
        .select("id, display_name, username").in("id", senderIds);
      if (profileError) throw profileError;
      const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
      return rows.map(row => {
        const profile = profileMap.get(row.sender_id);
        return { ...row, sender_name: profile?.display_name || (profile?.username ? "@" + profile.username : "Участник") };
      });
    },
    async sendMessage(conversationId, body) {
      const text = String(body || "").trim();
      if (!text || text.length > 4000) throw new Error("Сообщение должно содержать от 1 до 4000 символов.");
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const { data, error } = await db.from("messages")
        .insert({ conversation_id: conversationId, sender_id: auth.user.id, body: text })
        .select().single();
      if (error) throw error;
      return data;
    },

    async getOrCreateSupportThread() {
      const db=requireClient();
      const {data:auth,error:authError}=await db.auth.getUser();
      if(authError)throw authError;
      if(!auth.user)throw new Error("Сначала войди в аккаунт.");
      const {data:existing,error:readError}=await db.from("support_threads").select("id,status").eq("user_id",auth.user.id).maybeSingle();
      if(readError)throw readError;
      if(existing)return existing;
      const {data:created,error:createError}=await db.from("support_threads").insert({user_id:auth.user.id}).select("id,status").single();
      if(!createError)return created;
      const {data:raced,error:racedError}=await db.from("support_threads").select("id,status").eq("user_id",auth.user.id).maybeSingle();
      if(racedError||!raced)throw createError;
      return raced;
    },
    async listSupportMessages(threadId) {
      const {data,error}=await requireClient().from("support_messages")
        .select("id,thread_id,user_id,sender_id,sender_role,body,is_spam,created_at,reply_to_message_id")
        .eq("thread_id",threadId).order("created_at",{ascending:true}).limit(150);
      if(error)throw error;
      return data||[];
    },
    async sendSupportMessage(threadId,body) {
      const text=String(body||"").trim();
      if(!text||text.length>4000)throw new Error("Сообщение должно содержать от 1 до 4000 символов.");
      const db=requireClient();
      const {data:auth,error:authError}=await db.auth.getUser();
      if(authError)throw authError;
      if(!auth.user)throw new Error("Сначала войди в аккаунт.");
      const {data:message,error:insertError}=await db.from("support_messages").insert({
        thread_id:threadId,user_id:auth.user.id,sender_id:auth.user.id,sender_role:"user",body:text
      }).select().single();
      if(insertError)throw insertError;
      const {data,error}=await db.functions.invoke("wingram-support-ai",{body:{thread_id:threadId,message_id:message.id}});
      return {message,reply:data?.reply||null,spamBlocked:Boolean(data?.spam_blocked),aiError:error?(data?.error||error.message):(data?.error||"")};
    },
    async creatorListSupportThreads() {
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const db=requireClient();
      const {data,error}=await db.from("support_threads").select("id,user_id,status,created_at,updated_at").order("updated_at",{ascending:false}).limit(100);
      if(error)throw error;
      const rows=data||[],ids=rows.map(row=>row.user_id);
      let profiles=[];
      if(ids.length){const result=await db.from("profiles").select("id,display_name,username,virtual_number").in("id",ids);if(result.error)throw result.error;profiles=result.data||[]}
      const byId=new Map(profiles.map(profile=>[profile.id,profile]));
      return rows.map(row=>({...row,profile:byId.get(row.user_id)||null}));
    },
    async creatorListSupportMessages(threadId) {
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const {data,error}=await requireClient().from("support_messages")
        .select("id,thread_id,user_id,sender_id,sender_role,body,is_spam,spam_reason,created_at")
        .eq("thread_id",threadId).order("created_at",{ascending:true}).limit(150);
      if(error)throw error;
      return data||[];
    },
    async creatorReplySupport(threadId,userId,body) {
      if(!(await this.isCreator()))throw new Error("Недостаточно прав Creator.");
      const text=String(body||"").trim();
      if(!text||text.length>4000)throw new Error("Ответ должен содержать от 1 до 4000 символов.");
      const db=requireClient();
      const {data:auth,error:authError}=await db.auth.getUser();
      if(authError)throw authError;
      if(!auth.user)throw new Error("Сначала войди в аккаунт.");
      const {data,error}=await db.from("support_messages").insert({
        thread_id:threadId,user_id:userId,sender_id:auth.user.id,sender_role:"developer",body:text
      }).select().single();
      if(error)throw error;
      return data;
    },

    async uploadMessageAttachment(conversationId, file) {
      const db=requireClient();
      const {data:auth,error:authError}=await db.auth.getUser();
      if(authError)throw authError;
      if(!auth.user)throw new Error("Сначала войди в аккаунт.");
      if(!(file instanceof File))throw new Error("Файл не выбран.");
      if(file.size<1||file.size>25*1024*1024)throw new Error("Размер файла должен быть до 25 МБ.");
      const allowed=/^(image\/(jpeg|png|webp|gif|avif)|application\/pdf|text\/plain|application\/zip|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|audio\/(mpeg|mp4|ogg)|video\/(mp4|webm))$/i;
      if(!allowed.test(file.type||""))throw new Error("Этот формат файла не поддерживается.");
      const safeName=String(file.name||"file").normalize("NFKC").replace(/[^A-Za-z0-9._-]+/g,"_").slice(-120)||"file";
      const path=conversationId+"/"+auth.user.id+"/"+crypto.randomUUID()+"-"+safeName;
      const {error:uploadError}=await db.storage.from("wingram-chat-files").upload(path,file,{contentType:file.type,upsert:false});
      if(uploadError)throw uploadError;
      let message;
      try{
        const {data:created,error:messageError}=await db.from("messages")
          .insert({conversation_id:conversationId,sender_id:auth.user.id,body:"📎 "+String(file.name||"Файл").slice(0,240)})
          .select().single();
        if(messageError)throw messageError;
        message=created;
        const {error:metaError}=await db.from("message_attachments").insert({
          message_id:created.id,conversation_id:conversationId,uploader_id:auth.user.id,
          storage_path:path,file_name:String(file.name||"file").slice(0,255),content_type:file.type||"application/octet-stream",file_size:file.size
        });
        if(metaError)throw metaError;
      }catch(error){
        await db.storage.from("wingram-chat-files").remove([path]);
        throw error;
      }
      const {data:signed,error:signedError}=await db.storage.from("wingram-chat-files").createSignedUrl(path,3600);
      if(signedError)throw signedError;
      return {...message,attachment:{id:null,storage_path:path,file_name:file.name,content_type:file.type,file_size:file.size,signed_url:signed.signedUrl}};
    },
    async enrichMessagesWithMedia(rows){
      if(!rows?.length)return [];
      const db=requireClient(),ids=rows.map(row=>row.id);
      const [{data:attachments,error:attachmentError},{data:reactions,error:reactionError}]=await Promise.all([
        db.from("message_attachments").select("id,message_id,storage_path,file_name,content_type,file_size").in("message_id",ids),
        db.from("message_reactions").select("id,message_id,user_id,emoji").in("message_id",ids)
      ]);
      if(attachmentError)throw attachmentError;
      if(reactionError)throw reactionError;
      const mediaByMessage=new Map();
      for(const item of attachments||[]){
        const {data:signed,error}=await db.storage.from("wingram-chat-files").createSignedUrl(item.storage_path,3600);
        if(error)throw error;
        mediaByMessage.set(item.message_id,{...item,signed_url:signed.signedUrl});
      }
      const reactionsByMessage=new Map();
      for(const item of reactions||[]){
        if(!reactionsByMessage.has(item.message_id))reactionsByMessage.set(item.message_id,[]);
        reactionsByMessage.get(item.message_id).push(item);
      }
      return rows.map(row=>({...row,attachment:mediaByMessage.get(row.id)||null,reactions:reactionsByMessage.get(row.id)||[]}));
    },
    async toggleMessageReaction(messageId,conversationId,emoji){
      const db=requireClient(),{data:auth,error:authError}=await db.auth.getUser();
      if(authError)throw authError;if(!auth.user)throw new Error("Сначала войди в аккаунт.");
      const {data:existing,error}=await db.from("message_reactions").select("id").eq("message_id",messageId).eq("user_id",auth.user.id).eq("emoji",emoji).maybeSingle();
      if(error)throw error;
      if(existing){const {error:removeError}=await db.from("message_reactions").delete().eq("id",existing.id);if(removeError)throw removeError;return false}
      const {error:addError}=await db.from("message_reactions").insert({message_id:messageId,conversation_id:conversationId,user_id:auth.user.id,emoji});
      if(addError)throw addError;return true;
    },
    async editMessage(messageId,body){
      const value=String(body||"").trim();if(!value||value.length>4000)throw new Error("Сообщение должно содержать от 1 до 4000 символов.");
      const {data,error}=await requireClient().from("messages").update({body:value,edited_at:new Date().toISOString()}).eq("id",messageId).select().single();
      if(error)throw error;return data;
    },
    async deleteMessage(messageId){
      const {error}=await requireClient().from("messages").delete().eq("id",messageId);
      if(error)throw error;return true;
    },
    async sendGift(targetUserId, giftCode, note = "") {
      const { data, error } = await requireClient().rpc("wingram_send_gift", {
        target_user_id: targetUserId,
        gift_code: giftCode,
        gift_note: String(note || "").slice(0, 120)
      });
      if (error) throw error;
      return data;
    },
    async listMyGifts() {
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const { data, error } = await db.from("wingram_gifts")
        .select("id, sender_id, recipient_id, gift_code, note, created_at")
        .eq("recipient_id", auth.user.id)
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      const senderIds = [...new Set((data || []).map(row => row.sender_id))];
      let profiles = [];
      if (senderIds.length) {
        const result = await db.from("profiles")
          .select("id, username, display_name, verified").in("id", senderIds);
        if (result.error) throw result.error;
        profiles = result.data || [];
      }
      const map = new Map(profiles.map(row => [row.id, row]));
      return (data || []).map(row => ({ ...row, sender: map.get(row.sender_id) || null }));
    },
    async listFriendData() {
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const uid = auth.user.id;
      const { data: rows, error } = await db.from("friend_requests")
        .select("id, sender_id, receiver_id, status, created_at")
        .or("sender_id.eq." + uid + ",receiver_id.eq." + uid)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const requests = rows || [];
      const relatedIds = [...new Set(requests.map(row => row.sender_id === uid ? row.receiver_id : row.sender_id))];
      let profiles = [];
      if (relatedIds.length) {
        const result = await db.from("profiles")
          .select("id, username, display_name, avatar_url, virtual_number, verified")
          .in("id", relatedIds);
        if (result.error) throw result.error;
        profiles = result.data || [];
      }
      const profileMap = new Map(profiles.map(item => [item.id, item]));
      const attach = row => ({
        ...row,
        profile: profileMap.get(row.sender_id === uid ? row.receiver_id : row.sender_id) || null
      });
      return {
        friends: requests.filter(row => row.status === "accepted").map(attach),
        incoming: requests.filter(row => row.status === "pending" && row.receiver_id === uid).map(attach),
        outgoing: requests.filter(row => row.status === "pending" && row.sender_id === uid).map(attach)
      };
    },
    async sendFriendRequest(receiverId) {
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      if (!receiverId || receiverId === auth.user.id) throw new Error("Нельзя добавить этот аккаунт.");
      const { data: existing, error: lookupError } = await db.from("friend_requests")
        .select("id, status, sender_id, receiver_id")
        .or("and(sender_id.eq." + auth.user.id + ",receiver_id.eq." + receiverId + "),and(sender_id.eq." + receiverId + ",receiver_id.eq." + auth.user.id + ")");
      if (lookupError) throw lookupError;
      if ((existing || []).some(row => row.status === "accepted")) throw new Error("Вы уже друзья.");
      if ((existing || []).some(row => row.status === "pending")) throw new Error("Заявка уже отправлена или ожидает твоего ответа.");
      const { data, error } = await db.from("friend_requests")
        .insert({ sender_id: auth.user.id, receiver_id: receiverId, status: "pending" })
        .select("id, sender_id, receiver_id, status, created_at").single();
      if (error) throw error;
      return data;
    },
    async respondFriendRequest(requestId, status) {
      if (!["accepted", "declined"].includes(status)) throw new Error("Недопустимый ответ на заявку.");
      const db = requireClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) throw new Error("Сначала войди в аккаунт.");
      const { data, error } = await db.from("friend_requests")
        .update({ status }).eq("id", requestId)
        .eq("receiver_id", auth.user.id).eq("status", "pending")
        .select("id, sender_id, receiver_id, status").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Заявка уже обработана или недоступна.");
      return data;
    },
    async createDirectConversation(targetUserId) {
      const { data, error } = await requireClient().rpc("create_direct_conversation", {
        target_user_id: targetUserId
      });
      if (error) throw error;
      return data;
    },
    subscribeToFriendRequests(onChange) {
      return requireClient().channel("wingram-friend-requests")
        .on("postgres_changes", {
          event: "*", schema: "public", table: "friend_requests"
        }, payload => onChange(payload))
        .subscribe();
    },
    subscribeToMessages(conversationId, onMessage) {
      return requireClient().channel("wingram-messages-" + conversationId)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "messages",
          filter: "conversation_id=eq." + conversationId
        }, payload => onMessage(payload.new || payload.old, payload.eventType))
        .subscribe();
    },
    subscribeToGroupMembership(onChange) {
      return requireClient().channel("wingram-group-members")
        .on("postgres_changes", {
          event: "*", schema: "public", table: "conversation_members"
        }, payload => onChange(payload))
        .subscribe();
    },
    subscribeToSupportMessages(threadId, onMessage) {
      return requireClient().channel("wingram-support-" + threadId)
        .on("postgres_changes", {
          event: "INSERT", schema: "public", table: "support_messages",
          filter: "thread_id=eq." + threadId
        }, payload => onMessage(payload.new))
        .subscribe();
    },
    subscribeToReactions(conversationId, onChange) {
      return requireClient().channel("wingram-reactions-" + conversationId)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "message_reactions",
          filter: "conversation_id=eq." + conversationId
        }, payload => onChange(payload))
        .subscribe();
    },
    async unsubscribe(channel) {
      if (client && channel) await client.removeChannel(channel);
    }
  });
})();