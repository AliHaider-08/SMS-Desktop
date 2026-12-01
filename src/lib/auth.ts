import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLicenseStatus } from "@/lib/license";

export type UserRole = "ADMIN" | "ACCOUNTANT" | "TEACHER";

export type SessionUser = {
  id: string;
  username: string;
  name: string;
  role: UserRole;
};

const COOKIE_NAME = "sms_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

const globalForSecret = globalThis as unknown as { __smsAuthSecret?: string };

async function getSessionSecret(): Promise<string> {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (globalForSecret.__smsAuthSecret) return globalForSecret.__smsAuthSecret;

  const existing = await db.appSetting.findUnique({ where: { key: "AUTH_SECRET" } });
  if (existing?.value) {
    globalForSecret.__smsAuthSecret = existing.value;
    return existing.value;
  }

  const generated = crypto.randomBytes(32).toString("hex");
  await db.appSetting.upsert({
    where: { key: "AUTH_SECRET" },
    update: { value: generated },
    create: { key: "AUTH_SECRET", value: generated },
  });
  globalForSecret.__smsAuthSecret = generated;
  return generated;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  const secret = await getSessionSecret();
  const payload = {
    uid: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;

  const secret = await getSessionSecret();
  const expectedSig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (!parsed?.uid || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      id: String(parsed.uid),
      username: String(parsed.username),
      name: String(parsed.name),
      role: parsed.role as UserRole,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SEC,
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const dbUser = await db.user.findUnique({
    where: { id: session.id },
    select: { id: true, username: true, name: true, role: true, isActive: true },
  });
  if (!dbUser || !dbUser.isActive) return null;

  return {
    id: dbUser.id,
    username: dbUser.username,
    name: dbUser.name,
    role: dbUser.role as UserRole,
  };
}

export async function requireAuth(
  allowedRoles?: UserRole[]
): Promise<{ user: SessionUser; error?: never } | { user?: never; error: NextResponse }> {
  const license = await getLicenseStatus();
  if (license.state !== "trial" && license.state !== "activated") {
    return { error: NextResponse.json({ error: "License inactive or expired" }, { status: 403 }) };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { error: NextResponse.json({ error: "Forbidden for your role" }, { status: 403 }) };
  }

  return { user };
}

export async function recordAudit(entry: {
  userId?: string | null;
  username?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  details?: string | null;
}) {
  try {
    await db.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        username: entry.username ?? null,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        details: entry.details ?? null,
      },
    });
  } catch {
    // Audit logging must not break primary operations
  }
}
