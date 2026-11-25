import { db } from "@/lib/db";

// Master key that unlocks the app forever
export const MASTER_KEY = "SMS-2026-PRO-9999";

export type LicenseState = "none" | "trial" | "activated" | "locked";

export const TRIAL_DAYS = 3;

export async function getLicenseStatus() {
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
      // trial expired -> lock
      await setSetting("license_state", "locked");
      return { state: "locked" as LicenseState, trialDaysLeft: 0, expiresAt: null };
    }
  }

  if (state === "activated" && map["activated_expires"]) {
    const expires = new Date(map["activated_expires"]).getTime();
    if (Date.now() > expires) {
      await setSetting("license_state", "locked");
      return { state: "locked" as LicenseState, trialDaysLeft: null, expiresAt: null };
    }
    return { state, trialDaysLeft, expiresAt: map["activated_expires"] };
  }

  return { state, trialDaysLeft, expiresAt: map["activated_expires"] || null };
}

export async function setSetting(key: string, value: string) {
  await db.appSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function activateWithKey(rawKey: string) {
  const key = rawKey.trim().toUpperCase();
  if (!key) return { ok: false, error: "Please enter a product key." };

  // Master key -> permanent license
  if (key === MASTER_KEY) {
    await setSetting("license_state", "activated");
    await setSetting("activated_key", key);
    await setSetting("activated_at", new Date().toISOString());
    await setSetting("activated_expires", "PERMANENT");
    return { ok: true, message: "Activated with master key — license permanent." };
  }

  const pk = await db.productKey.findUnique({ where: { key } });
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
  await setSetting("activated_key", key);
  await setSetting("activated_at", new Date().toISOString());
  await setSetting("activated_expires", expiresAt.toISOString());
  return { ok: true, message: `Activated successfully. Valid until ${expiresAt.toDateString()}.` };
}
