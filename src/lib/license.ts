import crypto from "node:crypto";
import os from "node:os";
import { db } from "@/lib/db";

export type LicenseState = "none" | "trial" | "activated" | "locked";

export const TRIAL_DAYS = 3;

const LICENSE_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAR8jBVxxPDUb7LtCFCL9613RP5rbxQfNwBQ5a2QC0ukk=
-----END PUBLIC KEY-----`;

export function getMachineId(): string {
  const ifaces = os.networkInterfaces();
  const macs: string[] = [];
  for (const list of Object.values(ifaces)) {
    for (const item of list || []) {
      if (!item.internal && item.mac && item.mac !== "00:00:00:00:00:00") {
        macs.push(item.mac.toLowerCase());
      }
    }
  }
  macs.sort();

  const fingerprint = [
    os.platform(),
    os.arch(),
    os.hostname(),
    os.cpus()[0]?.model || "",
    macs[0] || "",
  ].join("|");

  const hex = crypto.createHash("sha256").update(fingerprint).digest("hex").slice(0, 16).toUpperCase();
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;
}

type SignedLicensePayload = {
  m: string; // Machine ID
  s?: string; // School name
  exp: string; // ISO date or "PERMANENT"
  iat: string;
};

export function verifySignedLicense(
  rawKey: string,
  expectedMachineId = getMachineId()
): { ok: true; payload: SignedLicensePayload } | { ok: false; error: string } {
  const trimmed = rawKey.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== "SMS1") {
    return { ok: false, error: "Invalid signed license format." };
  }

  const [, dataB64, sigB64] = parts;
  try {
    const valid = crypto.verify(
      null,
      Buffer.from(dataB64),
      LICENSE_PUBLIC_KEY,
      Buffer.from(sigB64, "base64url")
    );
    if (!valid) {
      return { ok: false, error: "License signature is invalid." };
    }

    const payload = JSON.parse(Buffer.from(dataB64, "base64url").toString("utf8")) as SignedLicensePayload;
    if (!payload?.m || !payload?.exp) {
      return { ok: false, error: "License payload is incomplete." };
    }

    if (payload.m.toUpperCase() !== expectedMachineId.toUpperCase()) {
      return {
        ok: false,
        error: `This license key is bound to another PC (${payload.m}). Current PC: ${expectedMachineId}.`,
      };
    }

    if (payload.exp !== "PERMANENT") {
      const expMs = new Date(payload.exp).getTime();
      if (Number.isNaN(expMs) || Date.now() > expMs) {
        return { ok: false, error: "This license key has expired." };
      }
    }

    return { ok: true, payload };
  } catch {
    return { ok: false, error: "Could not verify license key." };
  }
}

export async function getLicenseStatus() {
  const machineId = getMachineId();
  const settings = await db.appSetting.findMany({
    where: { key: { in: ["license_state", "trial_started_at", "activated_key", "activated_at", "activated_expires"] } },
  });
  const map: Record<string, string> = {};
  for (const s of settings) map[s.key] = s.value;

  const state = (map["license_state"] as LicenseState) || "none";
  let trialDaysLeft: number | null = null;

  if (state === "trial" && map["trial_started_at"]) {
    const started = new Date(map["trial_started_at"]).getTime();
    const elapsedDays = (Date.now() - started) / (1000 * 60 * 60 * 24);
    trialDaysLeft = Math.max(0, Math.ceil(TRIAL_DAYS - elapsedDays));
    if (trialDaysLeft === 0) {
      await setSetting("license_state", "locked");
      return { state: "locked" as LicenseState, trialDaysLeft: 0, expiresAt: null, machineId };
    }
  }

  if (state === "activated") {
    const activeKey = map["activated_key"] || "";
    if (activeKey.startsWith("SMS1.")) {
      const check = verifySignedLicense(activeKey, machineId);
      if (!check.ok) {
        await setSetting("license_state", "locked");
        return { state: "locked" as LicenseState, trialDaysLeft: null, expiresAt: null, machineId };
      }
      return { state, trialDaysLeft, expiresAt: check.payload.exp, machineId };
    }

    if (map["activated_expires"] && map["activated_expires"] !== "PERMANENT") {
      const expires = new Date(map["activated_expires"]).getTime();
      if (Date.now() > expires) {
        await setSetting("license_state", "locked");
        return { state: "locked" as LicenseState, trialDaysLeft: null, expiresAt: null, machineId };
      }
    }
    return { state, trialDaysLeft, expiresAt: map["activated_expires"] || null, machineId };
  }

  return { state, trialDaysLeft, expiresAt: map["activated_expires"] || null, machineId };
}

export async function setSetting(key: string, value: string) {
  await db.appSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function activateWithKey(rawKey: string) {
  const trimmed = rawKey.trim();
  if (!trimmed) return { ok: false, error: "Please enter a product key." };

  // 1. Machine-bound Ed25519 signed license key
  if (trimmed.startsWith("SMS1.")) {
    const check = verifySignedLicense(trimmed);
    if (!check.ok) return { ok: false, error: check.error };

    await setSetting("license_state", "activated");
    await setSetting("activated_key", trimmed);
    await setSetting("activated_at", new Date().toISOString());
    await setSetting("activated_expires", check.payload.exp);
    if (check.payload.s) {
      await setSetting("SCHOOL_NAME", check.payload.s);
    }

    const expLabel =
      check.payload.exp === "PERMANENT"
        ? "Permanent license"
        : `Valid until ${new Date(check.payload.exp).toDateString()}`;
    return { ok: true, message: `Activated for this PC. ${expLabel}.` };
  }

  // 2. Legacy database ProductKey fallback
  const upper = trimmed.toUpperCase();
  const pk = await db.productKey.findUnique({ where: { key: upper } });
  if (!pk) return { ok: false, error: "Invalid product key. Please check and try again." };

  if (pk.isUsed && pk.expiresAt && new Date(pk.expiresAt).getTime() < Date.now()) {
    return { ok: false, error: "This key has expired." };
  }

  const expiresAt = new Date(Date.now() + pk.durationDays * 24 * 60 * 60 * 1000);
  await db.productKey.update({
    where: { id: pk.id },
    data: { isUsed: true, usedAt: new Date(), expiresAt },
  });
  await setSetting("license_state", "activated");
  await setSetting("activated_key", upper);
  await setSetting("activated_at", new Date().toISOString());
  await setSetting("activated_expires", expiresAt.toISOString());
  return { ok: true, message: `Activated successfully. Valid until ${expiresAt.toDateString()}.` };
}
