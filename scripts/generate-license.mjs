import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [, , machineIdArg, durationArg = "365", schoolNameArg = ""] = process.argv;

if (!machineIdArg) {
  console.log("Usage:");
  console.log('  node scripts/generate-license.mjs <MACHINE_ID> [DAYS|PERMANENT] ["School Name"]');
  console.log("");
  console.log("Examples:");
  console.log('  node scripts/generate-license.mjs A3F9-8B12-C4D1-9E02 365 "Al-Noor Public School"');
  console.log('  node scripts/generate-license.mjs A3F9-8B12-C4D1-9E02 PERMANENT "City Grammar"');
  process.exit(1);
}

const privateKeyPath = path.resolve(process.cwd(), "scripts", "vendor-private.pem");
if (!fs.existsSync(privateKeyPath)) {
  console.error("Missing scripts/vendor-private.pem. Keep this file only on your vendor machine.");
  process.exit(1);
}

const privateKey = fs.readFileSync(privateKeyPath, "utf8");
const machineId = machineIdArg.trim().toUpperCase();

let exp;
if (durationArg.toUpperCase() === "PERMANENT") {
  exp = "PERMANENT";
} else {
  const days = Number(durationArg);
  if (!Number.isFinite(days) || days <= 0) {
    console.error("Duration must be a positive number of days or PERMANENT.");
    process.exit(1);
  }
  exp = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

const payload = {
  m: machineId,
  ...(schoolNameArg.trim() ? { s: schoolNameArg.trim() } : {}),
  exp,
  iat: new Date().toISOString(),
};

const dataB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
const sigB64 = crypto.sign(null, Buffer.from(dataB64), privateKey).toString("base64url");
const licenseKey = `SMS1.${dataB64}.${sigB64}`;

console.log("\n=== GENERATED SCHOOL LICENSE KEY ===");
console.log("Machine ID :", machineId);
if (payload.s) console.log("School     :", payload.s);
console.log("Expires    :", exp);
console.log("\nLicense Key:\n");
console.log(licenseKey);
console.log("");
