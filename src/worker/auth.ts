import type { D1Database } from "@cloudflare/workers-types";
import type { AuthUser, Role } from "../shared/types";

const SESSION_COOKIE = "toolbox_session";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 100_000;

export interface AuthEnv {
  DB: D1Database;
  TOOLBOX_DEV_TOOLS?: string;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function derivePbkdf2(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations,
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

/**
 * 服务端使用 PBKDF2-HMAC-SHA256 对密码进行随机盐哈希，输出格式：pbkdf2$100000$<saltHex>$<hashHex>。
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const derived = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(derived)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number.parseInt(parts[1], 10);
  const salt = fromHex(parts[2]);
  const expected = fromHex(parts[3]);
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 1_000_000 || !salt || !expected) {
    return false;
  }
  const actual = await derivePbkdf2(password, salt, iterations);
  return constantTimeEqual(actual, expected);
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(new Uint8Array(digest));
}

function readCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${name}=`)) {
      return trimmed.slice(name.length + 1);
    }
  }
  return null;
}

export function buildSessionCookie(request: Request, token: string, maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000)): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${secure}`;
}

export function buildClearSessionCookie(request: Request): string {
  return buildSessionCookie(request, "", 0);
}

export async function createSession(
  db: D1Database,
  request: Request,
  userId: string
): Promise<{ cookie: string; tokenHash: string }> {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  await db
    .prepare("INSERT INTO sessions (token_hash, user_id, role_override, expires_at, created_at) VALUES (?, ?, NULL, ?, ?)")
    .bind(tokenHash, userId, now + SESSION_TTL_MS, now)
    .run();
  return { cookie: buildSessionCookie(request, token), tokenHash };
}

type SessionJoinRow = {
  token_hash: string;
  user_id: string;
  account: string;
  receipt_email: string | null;
  role: Role;
  role_override: Role | null;
  expires_at: number;
};

export async function readSessionUser(
  env: AuthEnv,
  request: Request
): Promise<{ user: AuthUser; tokenHash: string } | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const now = Date.now();
  const row = await env.DB
    .prepare(
      `SELECT s.token_hash, s.user_id, u.account, u.receipt_email, u.role, s.role_override, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?
       LIMIT 1`
    )
    .bind(tokenHash, now)
    .first<SessionJoinRow>();

  if (!row) return null;
  const devEnabled = env.TOOLBOX_DEV_TOOLS === "1";
  const effectiveRole: Role = devEnabled && (row.role_override === "admin" || row.role_override === "user")
    ? row.role_override
    : row.role;
  return {
    tokenHash: row.token_hash,
    user: {
      id: row.user_id,
      account: row.account,
      receiptEmail: row.receipt_email,
      role: effectiveRole,
      baseRole: row.role,
    },
  };
}

export async function setSessionRoleOverride(db: D1Database, tokenHash: string, role: Role): Promise<void> {
  await db
    .prepare("UPDATE sessions SET role_override = ? WHERE token_hash = ?")
    .bind(role, tokenHash)
    .run();
}

export async function deleteSession(db: D1Database, request: Request): Promise<void> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) return;
  const tokenHash = await sha256Hex(token);
  await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
}
