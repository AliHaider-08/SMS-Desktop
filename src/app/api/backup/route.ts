import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { recordAudit, requireAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const dbPath = path.resolve(process.cwd(), "db", "custom.db");
    const buffer = await fs.readFile(dbPath);
    const today = new Date().toISOString().slice(0, 10);

    await recordAudit({
      userId: auth.user.id,
      username: auth.user.username,
      action: "DOWNLOAD_BACKUP",
      entity: "Database",
      details: `Downloaded custom.db (${buffer.byteLength} bytes)`,
    });

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="school-backup-${today}.db"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Database file not found" }, { status: 404 });
  }
}
