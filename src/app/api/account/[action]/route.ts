import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

/**
 * NK accounts, stored in a PRIVATE GitHub repo through the Contents API.
 *
 *  - one file per user: users/<HMAC(username)>.json  (username is not in the file name)
 *  - password: scrypt hash with per-user salt
 *  - user data (+ username): AES-256-GCM encrypted with a key derived from NK_SECRET
 *  - session: HMAC-signed, httpOnly cookie
 *
 * Env: NK_SECRET (long random string), GITHUB_DATA_TOKEN (fine-grained PAT, contents:write on the
 * data repo), GITHUB_DATA_REPO ("owner/private-repo"), GITHUB_DATA_BRANCH (default "main").
 * Nothing here ever reaches the browser.
 */
export const runtime = "nodejs";

const SECRET = process.env.NK_SECRET ?? "";
const TOKEN = process.env.GITHUB_DATA_TOKEN ?? "";
const REPO = process.env.GITHUB_DATA_REPO ?? "";
const BRANCH = process.env.GITHUB_DATA_BRANCH ?? "main";
const COOKIE = "nk_session";
const MAX_AGE = 60 * 60 * 24 * 30;

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
const fail = (error: string, status: number, code = "ERROR") => json({ error, code }, status);

const configured = () => SECRET.length >= 24 && TOKEN && /^[\w.-]+\/[\w.-]+$/.test(REPO);

/* ── crypto ── */
const hmac = (s: string) => crypto.createHmac("sha256", SECRET).update(s).digest("hex");
const userKey = (username: string) => hmac("user:" + username.toLowerCase()).slice(0, 40);
let encKeyCache: Buffer | null = null;
const encKey = () => (encKeyCache ??= crypto.scryptSync(SECRET, "nk-data-v1", 32));

function encrypt(obj: unknown): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", encKey(), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
function decrypt<T>(b64: string): T {
  const buf = Buffer.from(b64, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", encKey(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8"));
}
const hashPw = (pw: string, salt: string) => crypto.scryptSync(pw, salt, 64).toString("hex");
const safeEq = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function sign(key: string) {
  const payload = Buffer.from(JSON.stringify({ k: key, exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  return `${payload}.${hmac("session:" + payload)}`;
}
function session(req: NextRequest): string | null {
  const raw = req.cookies.get(COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig || !safeEq(sig, hmac("session:" + payload))) return null;
  try {
    const { k, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return exp > Date.now() && typeof k === "string" ? k : null;
  } catch {
    return null;
  }
}
function withSession(res: NextResponse, key: string | null) {
  res.cookies.set({
    name: COOKIE,
    value: key ? sign(key) : "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: key ? MAX_AGE : 0,
  });
  return res;
}

/* ── GitHub storage ── */
interface UserDoc {
  v: 1;
  salt: string;
  hash: string;
  blob: string; // encrypted { username, data, updatedAt }
}
interface Blob_ {
  username: string;
  data: unknown;
  updatedAt: number;
}
const api = (path: string, init: RequestInit = {}) =>
  fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${TOKEN}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "content-type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });

async function readUser(key: string): Promise<{ sha: string; doc: UserDoc } | null> {
  const res = await api(`users/${key}.json?ref=${encodeURIComponent(BRANCH)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("GitHub read " + res.status);
  const j = await res.json();
  return { sha: j.sha, doc: JSON.parse(Buffer.from(j.content, "base64").toString("utf8")) };
}
async function writeUser(key: string, doc: UserDoc, sha?: string) {
  const res = await api(`users/${key}.json`, {
    method: "PUT",
    body: JSON.stringify({ message: "nk: update user", branch: BRANCH, sha, content: Buffer.from(JSON.stringify(doc)).toString("base64") }),
  });
  if (res.status === 409 || res.status === 422) return false;
  if (!res.ok) throw new Error("GitHub write " + res.status);
  return true;
}

/* ── tiny in-memory throttle for auth attempts ── */
const attempts = new Map<string, { n: number; at: number }>();
function throttled(id: string) {
  const a = attempts.get(id);
  if (!a || Date.now() - a.at > 15 * 60_000) {
    attempts.set(id, { n: 1, at: Date.now() });
    return false;
  }
  a.n++;
  return a.n > 12;
}

const USERNAME = /^[a-zA-Z0-9_.-]{3,24}$/;

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action === "logout") return withSession(json({ ok: true }), null);
  if (!configured()) return fail("Accounts aren't configured on this server (NK_SECRET / GITHUB_DATA_*).", 503, "NOT_CONFIGURED");
  if (action !== "register" && action !== "login") return fail("Not found", 404);

  let body: { username?: string; password?: string; data?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request", 400);
  }
  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");
  if (!USERNAME.test(username)) return fail("Username must be 3–24 characters: letters, numbers, . _ -", 400);
  if (password.length < 8 || password.length > 128) return fail("Password must be 8–128 characters.", 400);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  if (throttled(`${ip}:${username.toLowerCase()}`)) return fail("Too many attempts. Try again in a few minutes.", 429, "RATE_LIMIT");

  const key = userKey(username);
  try {
    const existing = await readUser(key);
    if (action === "register") {
      if (existing) return fail("That username is taken.", 409, "TAKEN");
      const salt = crypto.randomBytes(16).toString("hex");
      const blob: Blob_ = { username, data: body.data ?? null, updatedAt: Date.now() };
      await writeUser(key, { v: 1, salt, hash: hashPw(password, salt), blob: encrypt(blob) });
      return withSession(json({ username, data: null, updatedAt: blob.updatedAt }), key);
    }
    // login — same message for unknown user and bad password
    if (!existing || !safeEq(hashPw(password, existing.doc.salt), existing.doc.hash)) return fail("Wrong username or password.", 401, "BAD_LOGIN");
    const blob = decrypt<Blob_>(existing.doc.blob);
    return withSession(json({ username: blob.username, data: blob.data, updatedAt: blob.updatedAt }), key);
  } catch (e) {
    console.error("[account]", e);
    return fail("Storage is unavailable right now.", 502, "UPSTREAM");
  }
}

export async function GET(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== "me" && action !== "sync") return fail("Not found", 404);
  if (!configured()) return fail("Accounts aren't configured.", 503, "NOT_CONFIGURED");
  const key = session(req);
  if (!key) return fail("Not signed in", 401, "NO_SESSION");
  try {
    const u = await readUser(key);
    if (!u) return withSession(fail("Account not found", 401, "NO_SESSION"), null);
    const blob = decrypt<Blob_>(u.doc.blob);
    return json(action === "me" ? { username: blob.username } : { data: blob.data, updatedAt: blob.updatedAt });
  } catch (e) {
    console.error("[account]", e);
    return fail("Storage is unavailable right now.", 502, "UPSTREAM");
  }
}

export async function PUT(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== "sync") return fail("Not found", 404);
  if (!configured()) return fail("Accounts aren't configured.", 503, "NOT_CONFIGURED");
  const key = session(req);
  if (!key) return fail("Not signed in", 401, "NO_SESSION");
  const text = await req.text();
  if (text.length > 900_000) return fail("Data too large to sync.", 413);
  let data: unknown;
  try {
    data = JSON.parse(text).data;
  } catch {
    return fail("Invalid request", 400);
  }
  try {
    for (let i = 0; i < 2; i++) {
      const u = await readUser(key);
      if (!u) return fail("Account not found", 401, "NO_SESSION");
      const blob = decrypt<Blob_>(u.doc.blob);
      const next: Blob_ = { username: blob.username, data, updatedAt: Date.now() };
      if (await writeUser(key, { ...u.doc, blob: encrypt(next) }, u.sha)) return json({ updatedAt: next.updatedAt });
    }
    return fail("Sync conflict, try again.", 409, "CONFLICT");
  } catch (e) {
    console.error("[account]", e);
    return fail("Storage is unavailable right now.", 502, "UPSTREAM");
  }
}
