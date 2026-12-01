// Full school seed: Nursery -> Class 8, 30 students/class, 8 subjects,
// 24 subject teachers (each subject -> 3 groups of 3 classes), exams + marks.
// Wipes previous demo data first.
import crypto from "node:crypto";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

const CLASSES = ["Nursery", "Class 1", "Class 2", "Class 3", "Class 4", "Class 5", "Class 6", "Class 7", "Class 8"];
const SUBJECTS = ["English", "Urdu", "Mathematics", "Science", "Islamiat", "Social Studies", "Computer", "Arts & Crafts"];

const FIRST_M = ["Ahmed", "Hamza", "Ali", "Usman", "Bilal", "Zain", "Hassan", "Umar", "Talha", "Saad", "Faizan", "Ibrahim", "Noman", "Shahzaib", "Abdullah"];
const FIRST_F = ["Ayesha", "Maryam", "Fatima", "Hira", "Zainab", "Amna", "Iqra", "Laiba", "Eman", "Hafsa", "Noor", "Aliza", "Rimsha", "Areeba"];
const LAST = ["Khan", "Ahmed", "Hussain", "Butt", "Sheikh", "Malik", "Chaudhry", "Qureshi", "Farooq", "Siddiqui", "Baig", "Raza", "Iqbal", "Javed", "Mehmood"];

const TEACHER_NAMES = [
  "Abdul Rehman", "Shahid Iqbal", "Naveed Anjum", "Tariq Mehmood", "Rashid Ali", "Khalid Hussain",
  "Zubair Ahmed", "Faisal Raza", "Asad Nawaz", "Imran Haider", "Shabbir Ali", "Yasir Bashir",
  "Nadia Aslam", "Saima Khalid", "Rabia Noor", "Shazia Parveen", "Madiha Tariq", "Farah Deeba",
  "Rukhsana Bibi", "Tahira Shaheen", "Samina Kauser", "Bushra Jabeen", "Afshan Rani", "Kausar Perveen",
];

// deterministic pseudo-random
let seed = 42;
function rnd(n: number): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed % n;
}

function phone(i: number): string {
  const pfx = ["300", "301", "302", "303", "304", "305", "306", "307", "308", "309", "310", "311", "312", "313", "314", "315", "316", "320", "321", "322", "323", "332", "333", "334"];
  return `0${pfx[i % pfx.length]}${String(2000000 + i * 811).padStart(7, "0")}`;
}

function main() {
  return (async () => {
    // ---- wipe old demo data ----
    await db.timetableEntry.deleteMany();
    await db.subjectTeacher.deleteMany();
    await db.examResult.deleteMany();
    await db.exam.deleteMany();
    await db.attendance.deleteMany();
    await db.feePayment.deleteMany();
    await db.salaryPayment.deleteMany();
    await db.student.deleteMany();
    await db.exam.deleteMany();
    await db.classSection.deleteMany();
    await db.teacher.deleteMany();
    await db.expense.deleteMany();

    // ---- classes ----
    const classes: { id: string; name: string }[] = [];
    for (let i = 0; i < CLASSES.length; i++) {
      const c = await db.classSection.create({ data: { name: `${CLASSES[i]} - A`, roomNo: String(100 + i) } });
      classes.push({ id: c.id, name: c.name });
    }

    // ---- teachers: 8 subjects x 3 groups (3 classes each) ----
    // group A = Nursery,1,2 ; B = 3,4,5 ; C = 6,7,8
    const groups = [classes.slice(0, 3), classes.slice(3, 6), classes.slice(6, 9)];
    const SALARY = [35000, 42000, 55000, 60000];
    let ti = 0;
    const subjectTeachers: { subject: string; classId: string; teacherId: string }[] = [];
    for (const subject of SUBJECTS) {
      for (const g of groups) {
        const t = await db.teacher.create({
          data: {
            empNo: `T-${String(ti + 1).padStart(3, "0")}`,
            name: `${TEACHER_NAMES[ti % TEACHER_NAMES.length]} (${subject.split(" ")[0]} ${String.fromCharCode(65 + groups.indexOf(g))})`,
            subject,
            phone: phone(500 + ti),
            salary: SALARY[rnd(SALARY.length)],
          },
        });
        for (const c of g) subjectTeachers.push({ subject, classId: c.id, teacherId: t.id });
        ti++;
      }
    }
    await db.subjectTeacher.createMany({ data: subjectTeachers });
    // class teacher (homeroom): first teacher group-A subject of each class's group... assign a simple homeroom
    for (let i = 0; i < classes.length; i++) {
      const st = subjectTeachers.find((s) => s.classId === classes[i].id && s.subject === "English");
      if (st) await db.classSection.update({ where: { id: classes[i].id }, data: { teacherId: st.teacherId } });
    }

    // ---- students: 30 per class ----
    const students: { id: string; classId: string; rollNo: string; name: string }[] = [];
    let si = 0;
    for (let ci = 0; ci < classes.length; ci++) {
      const prefix = CLASSES[ci] === "Nursery" ? "N" : String(ci);
      for (let n = 1; n <= 30; n++) {
        const isMale = rnd(2) === 0;
        const first = (isMale ? FIRST_M : FIRST_F)[rnd(isMale ? FIRST_M.length : FIRST_F.length)];
        const last = LAST[rnd(LAST.length)];
        const fee = [1500, 1800, 2000, 2200, 2500, 2800, 3000, 3500, 4000][ci];
        const st = await db.student.create({
          data: {
            rollNo: `${prefix}-${String(n).padStart(2, "0")}`,
            name: `${first} ${last}`,
            fatherName: `${FIRST_M[rnd(FIRST_M.length)]} ${last}`,
            phone: phone(si + 1),
            classId: classes[ci].id,
            monthlyFee: fee,
          },
        });
        students.push({ id: st.id, classId: st.classId as string, rollNo: st.rollNo, name: st.name });
        si++;
      }
    }

    // ---- exams + marks: "Mid Term 2026" for every class x subject ----
    const EXAM_TITLES = ["Mid Term 2026", "Final Term 2026"];
    for (const title of EXAM_TITLES) {
      const term = title.startsWith("Mid") ? "Mid Term" : "Final Term";
      for (let ci = 0; ci < classes.length; ci++) {
        for (let si2 = 0; si2 < SUBJECTS.length; si2++) {
          const maxMarks = title.startsWith("Mid") ? 100 : 75;
          const ex = await db.exam.create({
            data: {
              title,
              term,
              classId: classes[ci].id,
              subject: SUBJECTS[si2],
              maxMarks,
              examDate: new Date(title.startsWith("Mid") ? "2026-11-10T09:00:00Z" : "2026-06-05T09:00:00Z"),
            },
          });
          // marks for each student of this class
          const clsStudents = students.filter((s) => s.classId === classes[ci].id);
          const data = clsStudents.map((s) => {
            // spread: 35..99 weighted by class level
            const pct = 35 + rnd(65);
            const m = Math.round((pct / 100) * maxMarks);
            const p = (m / maxMarks) * 100;
            const grade = p >= 80 ? "A+" : p >= 70 ? "A" : p >= 60 ? "B" : p >= 50 ? "C" : p >= 40 ? "D" : "F";
            return { examId: ex.id, studentId: s.id, marksObtained: m, grade };
          });
          await db.examResult.createMany({ data });
        }
      }
    }

    // ---- fees: current + last month for every student ----
    const now = new Date();
    const months: string[] = [];
    for (let i = 0; i < 2; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    for (const m of months) {
      for (const s of students) {
        const st = await db.student.findUnique({ where: { id: s.id } });
        if (!st) continue;
        const status = rnd(10) < 7 ? "PAID" : rnd(4) === 0 ? "PARTIAL" : "UNPAID";
        const paid = status === "PAID" ? st.monthlyFee : status === "PARTIAL" ? Math.round(st.monthlyFee / 2) : 0;
        await db.feePayment.create({
          data: {
            studentId: st.id, month: m, amount: st.monthlyFee, paidAmount: paid, status,
            paidAt: paid > 0 ? new Date() : null, method: paid > 0 ? ["Cash", "Easypaisa", "JazzCash", "Bank"][rnd(4)] : null,
          },
        });
      }
    }

    // ---- salaries: last month paid for all teachers ----
    const teachers = await db.teacher.findMany();
    const salMonth = months[months.length - 1];
    for (const t of teachers) {
      await db.salaryPayment.create({
        data: { teacherId: t.id, month: salMonth, baseSalary: t.salary, netPaid: t.salary, status: "PAID", paidAt: new Date(), method: "Bank" },
      });
    }

    // ---- a few expenses ----
    const EXP = [
      { title: "Electricity Bill", category: "Electricity", amount: 18500 },
      { title: "Monthly Rent", category: "Rent", amount: 60000 },
      { title: "Stationery & Supplies", category: "Supplies", amount: 7500 },
      { title: "Water & Sui Gas", category: "Other", amount: 4200 },
      { title: "Lab Maintenance", category: "Maintenance", amount: 9500 },
    ];
    for (const e of EXP) await db.expense.create({ data: e });

    // ---- demo users for quick review (password: password123) ----
    if ((await db.user.count()) === 0) {
      const pw = hashPassword("password123");
      await db.user.createMany({
        data: [
          { username: "admin", name: "Principal Admin", passwordHash: pw, role: "ADMIN", isActive: true },
          { username: "accountant", name: "Sara Accountant", passwordHash: pw, role: "ACCOUNTANT", isActive: true },
          { username: "teacher", name: "Tariq Teacher", passwordHash: pw, role: "TEACHER", isActive: true },
        ],
      });
    }

    const c = await db.classSection.count();
    const s = await db.student.count();
    const t = await db.teacher.count();
    const e = await db.exam.count();
    const r = await db.examResult.count();
    const st = await db.subjectTeacher.count();
    console.log(`Classes: ${c}, Students: ${s}, Teachers: ${t}, Subject-teacher assignments: ${st}, Exams: ${e}, Results: ${r}`);
    console.log("Fees, salaries and expenses seeded too.");
  })();
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
