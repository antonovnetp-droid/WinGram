import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getKeys() {
  let publishable = {};
  let secrets = {};
  try { publishable = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"); } catch {}
  try { secrets = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"); } catch {}
  return {
    url: Deno.env.get("SUPABASE_URL") || "",
    anon: Deno.env.get("SUPABASE_ANON_KEY") || publishable.default || "",
    service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || secrets.default || "",
  };
}

function normalizeNumber(value) {
  const number = String(value || "").replace(/[\s().-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(number)) throw new Error("Номер должен быть в международном формате.");
  return number;
}

async function loginEmail(number) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalizeNumber(number)));
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").slice(0, 48);
  return "wg-" + hash + "@login.wingram.invalid";
}

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(value)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const keys = getKeys();
    if (!keys.url || !keys.anon || !keys.service) return json({ error: "Auth service is not configured." }, 500);

    const admin = createClient(keys.url, keys.service, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const body = await req.json();
    const action = String(body?.action || "");
    const password = String(body?.password || "");
    if (password.length < 10 || password.length > 72) {
      return json({ error: "Пароль должен содержать от 10 до 72 символов." }, 400);
    }

    if (action === "admin_create") {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.replace(/^Bearer\s+/i, "");
      if (!token || token === keys.anon) return json({ error: "Войди в аккаунт администратора." }, 401);
      const { data: authData, error: authError } = await admin.auth.getUser(token);
      const actor = authData?.user;
      if (authError || !actor) return json({ error: "Сессия администратора недействительна." }, 401);
      const { data: allowed, error: permissionError } = await admin.rpc(
        "wingram_admin_can_create_account",
        { actor_id: actor.id },
      );
      if (permissionError || allowed !== true) return json({ error: "Создавать аккаунты может только Creator или Admin." }, 403);

      const number = normalizeNumber(body?.number);
      const displayName = String(body?.display_name || "").trim().slice(0, 60);
      const username = String(body?.username || "").trim().replace(/^@/, "").toLowerCase();
      if (!displayName) return json({ error: "Укажи имя нового аккаунта." }, 400);
      if (!/^[a-z0-9_]{3,24}$/.test(username)) return json({ error: "Укажи username: 3–24 символа, латинские буквы, цифры и _." }, 400);
      const email = await loginEmail(number);
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { virtual_number: number, display_name: displayName, username },
      });
      if (createError) {
        const message = String(createError.message || "");
        if (/already|duplicate|unique|registered/i.test(message)) return json({ error: "Этот виртуальный номер уже занят." }, 409);
        console.error("Admin account creation failed:", message);
        return json({ error: "Не удалось создать аккаунт." }, 400);
      }
      return json({ user: { id: created.user.id, display_name: displayName, virtual_number: number } });
    }

    if (action === "login_username") {
      const login = String(body?.username || "").trim().replace(/^@/, "");
      let number = "";
      if (login.startsWith("+")) {
        // Compatibility for accounts created before username login was introduced.
        number = normalizeNumber(login);
      } else {
        const username = login.toLowerCase();
        if (!/^[a-z0-9_]{3,24}$/.test(username)) return json({ error: "Введи корректный username." }, 400);
        const { data: profile, error: profileError } = await admin
          .from("profiles")
          .select("virtual_number")
          .eq("username", username)
          .maybeSingle();
        if (profileError || !profile?.virtual_number) return json({ error: "Username или пароль неверен." }, 401);
        number = profile.virtual_number;
      }
      const email = await loginEmail(number);
      const publicClient = createClient(keys.url, keys.anon, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: signedIn, error: signInError } = await publicClient.auth.signInWithPassword({ email, password });
      if (signInError || !signedIn.session) return json({ error: "Username или пароль неверен." }, 401);
      return json({ user: signedIn.user, session: signedIn.session });
    }

    if (action === "register") {
      const forwardedFor = req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || "unknown";
      const ip = forwardedFor.split(",")[0].trim();
      const { data: signupAllowed, error: limitError } = await admin.rpc(
        "wingram_consume_password_signup_limit",
        { p_ip_hash: await sha256(ip) },
      );
      if (limitError) {
        console.error("Password signup rate limit failed:", limitError.message);
        return json({ error: "Регистрация временно недоступна. Попробуй позже." }, 503);
      }
      if (signupAllowed !== true) return json({ error: "Слишком много попыток регистрации. Попробуй через час." }, 429);

      const number = normalizeNumber(body?.number);
      const username = String(body?.username || "").trim().replace(/^@/, "").toLowerCase();
      const displayName = String(body?.display_name || "").trim().slice(0, 60);
      if (!/^[a-z0-9_]{3,24}$/.test(username)) return json({ error: "Укажи username: 3–24 символа, латинские буквы, цифры и _." }, 400);
      if (!displayName) return json({ error: "Укажи имя профиля." }, 400);
      const email = await loginEmail(number);
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { virtual_number: number, display_name: displayName, username },
      });
      if (createError) {
        const message = String(createError.message || "");
        if (/already|duplicate|unique|registered/i.test(message)) {
          return json({ error: "Этот виртуальный номер уже занят. Переключись на «Войти»." }, 409);
        }
        console.error("Password account creation failed:", message);
        return json({ error: "Не удалось создать аккаунт. Проверь номер и попробуй ещё раз." }, 400);
      }

      const publicClient = createClient(keys.url, keys.anon, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data: signedIn, error: signInError } = await publicClient.auth.signInWithPassword({ email, password });
      if (signInError || !signedIn.session) {
        console.error("New account sign-in failed:", signInError?.message || "session missing");
        if (created.user?.id) await admin.auth.admin.deleteUser(created.user.id);
        return json({ error: "Аккаунт создан, но вход не завершился. Попробуй войти с тем же номером и паролем." }, 502);
      }
      return json({ user: signedIn.user, session: signedIn.session });
    }

    if (action === "upgrade") {
      const authorization = req.headers.get("Authorization") || "";
      const token = authorization.replace(/^Bearer\s+/i, "");
      if (!token || token === keys.anon) return json({ error: "Сначала войди в существующий аккаунт." }, 401);

      const { data: authData, error: authError } = await admin.auth.getUser(token);
      const currentUser = authData?.user;
      if (authError || !currentUser) return json({ error: "Сессия недействительна. Войди снова." }, 401);
      if (!currentUser.is_anonymous) return json({ error: "Для этого аккаунта пароль можно изменить в настройках." }, 400);

      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("virtual_number")
        .eq("id", currentUser.id)
        .single();
      if (profileError || !profile?.virtual_number) return json({ error: "Не найден виртуальный номер аккаунта." }, 400);

      const email = await loginEmail(profile.virtual_number);
      const { error: updateError } = await admin.auth.admin.updateUserById(currentUser.id, {
        email,
        email_confirm: true,
        password,
      });
      if (updateError) {
        console.error("Anonymous account password setup failed:", updateError.message);
        return json({ error: "Не удалось установить пароль для этого аккаунта." }, 400);
      }
      return json({ ok: true, number: profile.virtual_number });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected auth error.";
    return json({ error: message }, 400);
  }
});
