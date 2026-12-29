import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const APP_BASE_URL = Deno.env.get("APP_BASE_URL") ?? "https://leloganator-gaming.github.io/StreamLoganator/";
const CALLBACK_URL = Deno.env.get("OAUTH_CALLBACK_URL") ?? `${PROJECT_URL}/functions/v1/platform-oauth/callback`;
const CORS = {
  "Access-Control-Allow-Origin": new URL(APP_BASE_URL).origin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Content-Type": "application/json",
};

type Provider = "youtube" | "twitch" | "kick" | "facebook";
const providerConfig: Record<Provider, {
  clientIdEnv: string; clientSecretEnv: string; authorize: string; token: string;
  scopes: string[]; identity: string;
}> = {
  youtube: {
    clientIdEnv: "GOOGLE_CLIENT_ID", clientSecretEnv: "GOOGLE_CLIENT_SECRET",
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scopes: ["openid", "profile", "https://www.googleapis.com/auth/youtube.readonly"],
    identity: "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
  },
  twitch: {
    clientIdEnv: "TWITCH_CLIENT_ID", clientSecretEnv: "TWITCH_CLIENT_SECRET",
    authorize: "https://id.twitch.tv/oauth2/authorize",
    token: "https://id.twitch.tv/oauth2/token",
    scopes: [],
    identity: "https://api.twitch.tv/helix/users",
  },
  kick: {
    clientIdEnv: "KICK_CLIENT_ID", clientSecretEnv: "KICK_CLIENT_SECRET",
    authorize: "https://id.kick.com/oauth/authorize",
    token: "https://id.kick.com/oauth/token",
    scopes: ["user:read"],
    identity: "https://api.kick.com/public/v1/users",
  },
  facebook: {
    clientIdEnv: "META_APP_ID", clientSecretEnv: "META_APP_SECRET",
    authorize: `https://www.facebook.com/${Deno.env.get("META_GRAPH_VERSION") ?? "v25.0"}/dialog/oauth`,
    token: `https://graph.facebook.com/${Deno.env.get("META_GRAPH_VERSION") ?? "v25.0"}/oauth/access_token`,
    scopes: ["public_profile"],
    identity: `https://graph.facebook.com/${Deno.env.get("META_GRAPH_VERSION") ?? "v25.0"}/me?fields=id,name`,
  },
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: CORS });
}
function randomHex(bytes = 32) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return [...b].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function b64url(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function pkceChallenge(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}
function encryptionKey() {
  const raw = Deno.env.get("OAUTH_ENCRYPTION_KEY");
  if (!raw) throw new Error("OAUTH_ENCRYPTION_KEY is missing");
  const bytes = Uint8Array.from(atob(raw), c => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error("OAUTH_ENCRYPTION_KEY must be base64 for 32 random bytes");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function encrypt(value: string) {
  const key = await encryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key, new TextEncoder().encode(value));
  return `${b64url(iv)}.${b64url(new Uint8Array(cipher))}`;
}
async function decrypt(value: string) {
  const [ivPart, dataPart] = value.split(".");
  const decode = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(ivPart) }, await encryptionKey(), decode(dataPart));
  return new TextDecoder().decode(plain);
}
function getAdmin() {
  const secretMap = Deno.env.get("SUPABASE_SECRET_KEYS");
  const key = secretMap ? JSON.parse(secretMap).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!key) throw new Error("Supabase server secret key is unavailable");
  return createClient(PROJECT_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function getUser(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const secretMap = Deno.env.get("SUPABASE_SECRET_KEYS");
  const key = secretMap ? JSON.parse(secretMap).default : Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const client = createClient(PROJECT_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user;
}
function providerName(value: unknown): Provider | null {
  return ["youtube", "twitch", "kick", "facebook"].includes(String(value)) ? value as Provider : null;
}
async function start(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  const provider = providerName(body.provider);
  if (!provider) return json({ error: "unsupported_provider" }, 400);
  const cfg = providerConfig[provider];
  const clientId = Deno.env.get(cfg.clientIdEnv);
  const clientSecret = Deno.env.get(cfg.clientSecretEnv);
  if (!clientId || !clientSecret) return json({ error: "provider_not_configured", provider, missing: [!clientId ? cfg.clientIdEnv : null, !clientSecret ? cfg.clientSecretEnv : null].filter(Boolean) }, 409);

  const state = randomHex(32);
  const verifier = randomHex(48);
  const challenge = await pkceChallenge(verifier);
  const admin = getAdmin();
  // Remove expired one-time state records before creating a new authorization attempt.
  await admin.from("platform_oauth_states").delete().lt("expires_at", new Date().toISOString());
  const { error } = await admin.from("platform_oauth_states").insert({
    state_hash: await sha256(state), user_id: user.id, provider,
    pkce_verifier_ciphertext: await encrypt(verifier), redirect_uri: CALLBACK_URL,
    expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
  });
  if (error) return json({ error: "state_storage_failed" }, 500);

  const url = new URL(cfg.authorize);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", CALLBACK_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", state);
  if (cfg.scopes.length) url.searchParams.set("scope", cfg.scopes.join(" "));
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  if (provider === "youtube") url.searchParams.set("access_type", "offline");
  if (provider === "youtube") url.searchParams.set("prompt", "consent");
  return json({ authorization_url: url.toString() });
}

async function connectionStatus(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const admin = getAdmin();
  const { data, error } = await admin.from("platform_connections")
    .select("provider,provider_username,updated_at").eq("user_id", user.id);
  if (error) return json({ error: "status_unavailable" }, 500);
  return json({ connections: data ?? [] });
}
async function disconnectProvider(req: Request) {
  const user = await getUser(req);
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  const provider = providerName(body.provider);
  if (!provider) return json({ error: "unsupported_provider" }, 400);
  const { error } = await getAdmin().from("platform_connections")
    .delete().eq("user_id", user.id).eq("provider", provider);
  if (error) return json({ error: "disconnect_failed" }, 500);
  return json({ success: true });
}

async function callback(req: Request) {
  const incoming = new URL(req.url);
  const state = incoming.searchParams.get("state");
  const code = incoming.searchParams.get("code");
  const providerError = incoming.searchParams.get("error");
  const fail = (reason: string) => Response.redirect(new URL(`?oauth=${encodeURIComponent(reason)}`, APP_BASE_URL), 303);
  if (providerError || !state || !code) return fail("cancelled_or_invalid");
  const admin = getAdmin();
  const stateHash = await sha256(state);
  const { data: row, error: lookupError } = await admin.from("platform_oauth_states").select("*").eq("state_hash", stateHash).maybeSingle();
  if (lookupError || !row || new Date(row.expires_at).getTime() < Date.now()) return fail("state_expired");
  const { data: consumed, error: consumeError } = await admin.from("platform_oauth_states").delete().eq("state_hash", stateHash).select("state_hash").maybeSingle();
  if (consumeError || !consumed) return fail("state_invalid");
  const provider = providerName(row.provider);
  if (!provider) return fail("provider_invalid");
  const cfg = providerConfig[provider];
  const clientId = Deno.env.get(cfg.clientIdEnv)!;
  const clientSecret = Deno.env.get(cfg.clientSecretEnv)!;
  const verifier = await decrypt(row.pkce_verifier_ciphertext);
  const form = new URLSearchParams({
    client_id: clientId, client_secret: clientSecret, code,
    grant_type: "authorization_code", redirect_uri: row.redirect_uri,
    code_verifier: verifier,
  });
  // Meta's OAuth access-token endpoint expects the authorization-code
  // exchange as query parameters; the other providers accept form-encoded POST.
  const tokenUrl = new URL(cfg.token);
  const tokenResponse = provider === "facebook"
    ? await fetch((() => {
        for (const [key, value] of form.entries()) tokenUrl.searchParams.set(key, value);
        return tokenUrl.toString();
      })(), { method: "GET", headers: { "Accept": "application/json" } })
    : await fetch(cfg.token, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" },
        body: form,
      });
  const tokenData = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokenData.access_token) return fail("token_exchange_failed");
  const headers: Record<string, string> = { Authorization: `Bearer ${tokenData.access_token}` };
  if (provider === "twitch") headers["Client-Id"] = clientId;
  const identityResponse = await fetch(cfg.identity, { headers });
  const identityData = await identityResponse.json().catch(() => ({}));
  if (!identityResponse.ok) return fail("identity_lookup_failed");
  let identity: any = identityData;
  if (provider === "youtube") identity = identityData.items?.[0];
  if (provider === "twitch") identity = identityData.data?.[0];
  if (provider === "kick") identity = identityData.data?.[0];
  if (!identity?.id && !identity?.sub && !identity?.user_id) return fail("identity_missing");
  const providerUserId = String(identity.id ?? identity.sub ?? identity.user_id);
  const username = identity.snippet?.title ?? identity.display_name ?? identity.name ?? identity.username ?? identity.login ?? null;
  const expiresAt = tokenData.expires_in ? new Date(Date.now() + Number(tokenData.expires_in) * 1000).toISOString() : null;
  const { error: saveError } = await admin.from("platform_connections").upsert({
    user_id: row.user_id, provider, provider_user_id: providerUserId,
    provider_username: username, encrypted_access_token: await encrypt(tokenData.access_token),
    encrypted_refresh_token: tokenData.refresh_token ? await encrypt(tokenData.refresh_token) : null,
    scopes: tokenData.scope ? (Array.isArray(tokenData.scope) ? tokenData.scope : String(tokenData.scope).split(/[ ,]+/).filter(Boolean)) : cfg.scopes,
    expires_at: expiresAt, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,provider" });
  if (saveError) return fail("connection_save_failed");
  return Response.redirect(new URL(`?oauth=connected&provider=${provider}`, APP_BASE_URL), 303);
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (req.method === "POST") {
      const body = await req.clone().json().catch(() => ({}));
      if (body.action === "start") return await start(req);
      if (body.action === "status") return await connectionStatus(req);
      if (body.action === "disconnect") return await disconnectProvider(req);
      return json({ error: "invalid_action" }, 400);
    }
    if (req.method === "GET") return await callback(req);
    return json({ error: "method_not_allowed" }, 405);
  } catch (_error) {
    return json({ error: "internal_error" }, 500);
  }
});