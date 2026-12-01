import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth";

// POST /api/timetable/generate -> build the whole school's weekly timetable
// using the principal's config (start, periods, break) and subject-teacher
// assignments. Guaranteed: a teacher is never in two classes in the same slot,
// and no class gets the same subject twice in one day.

const KEY = "timetable_config";
const DEFAULTS = { start: "08:00", periodMinutes: 40, periodsPerDay: 8, breakAfter: 4, breakMinutes: 20, days: 6 };

export async function POST() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.error) return auth.error;
  try {
    const row = await db.appSetting.findUnique({ where: { key: KEY } });
    const config = row ? { ...DEFAULTS, ...JSON.parse(row.value) } : DEFAULTS;

    const classes = await db.classSection.findMany({ orderBy: { createdAt: "asc" } });
    if (classes.length === 0) return NextResponse.json({ error: "No classes found" }, { status: 400 });

    const assignments = await db.subjectTeacher.findMany();
    if (assignments.length === 0) {
      return NextResponse.json(
        { error: "No subject-teacher assignments found. Teachers must be assigned to subjects of classes first." },
        { status: 400 }
      );
    }

    // subjects for each class (sorted for stable rotation)
    const subjByClass = new Map<string, string[]>();
    for (const a of assignments) {
      const arr = subjByClass.get(a.classId) || [];
      if (!arr.includes(a.subject)) arr.push(a.subject);
      subjByClass.set(a.classId, arr);
    }
    const teacherOf = new Map<string, string>(); // `${classId}::${subject}` -> teacherId
    for (const a of assignments) teacherOf.set(`${a.classId}::${a.subject}`, a.teacherId);

    // sorted global subject list -> rotation order
    const allSubjects = Array.from(new Set(assignments.map((a) => a.subject))).sort();
    const nSubjects = allSubjects.length;

    // --- generation with slot-based teacher conflict check ---
    const entries: Array<{ classId: string; day: number; period: number; subject: string; teacherId: string }> = [];
    // teacherBusy.get(`${day}:${period}:${teacherId}`)
    const teacherBusy = new Set<string>();
    // subjectSeen.get(`${classId}:${day}:${subject}`) to avoid same subject twice a day
    const subjectSeen = new Set<string>();
    let ci = 0;
    let skipped = 0;

    for (const cls of classes) {
      const subjects = subjByClass.get(cls.id) || [];
      const n = subjects.length;
      if (n === 0) continue;
      for (let d = 1; d <= config.days; d++) {
        subjectSeen.clear();
        for (let p = 1; p <= config.periodsPerDay; p++) {
          // rotation offset per class + day + period; every class cycles its subjects
          let placed = false;
          for (let k = 0; k < n && !placed; k++) {
            const subj = subjects[(ci + p + d + k) % n];
            if (subjectSeen.has(`${cls.id}:${d}:${subj}`)) continue;
            const teacherId = teacherOf.get(`${cls.id}::${subj}`);
            if (!teacherId) continue;
            const busyKey = `${d}:${p}:${teacherId}`;
            if (teacherBusy.has(busyKey)) continue;
            // place it
            entries.push({ classId: cls.id, day: d, period: p, subject: subj, teacherId });
            teacherBusy.add(busyKey);
            subjectSeen.add(`${cls.id}:${d}:${subj}`);
            placed = true;
          }
          if (!placed) skipped++;
        }
      }
      ci++;
    }

    await db.timetableEntry.deleteMany();
    await db.timetableEntry.createMany({ data: entries });

    return NextResponse.json({ ok: true, created: entries.length, skippedSlots: skipped, classes: classes.length });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Timetable generation failed" }, { status: 500 });
  }
}
