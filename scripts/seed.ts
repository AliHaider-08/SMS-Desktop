// Seed demo data for School Manager
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

function monthStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

async function main() {
  // clean (keep license settings)
  await db.examResult.deleteMany();
  await db.exam.deleteMany();
  await db.attendance.deleteMany();
  await db.salaryPayment.deleteMany();
  await db.feePayment.deleteMany();
  await db.student.deleteMany();
  await db.classSection.updateMany({ data: { teacherId: null } });
  await db.teacher.deleteMany();
  await db.classSection.deleteMany();
  await db.expense.deleteMany();

  // classes
  const cNursery = await db.classSection.create({ data: { name: "Class 1 - A", roomNo: "101" } });
  const cTwo = await db.classSection.create({ data: { name: "Class 2 - A", roomNo: "102" } });
  const cFive = await db.classSection.create({ data: { name: "Class 5 - A", roomNo: "105" } });

  // teachers
  const teachers = await Promise.all([
    db.teacher.create({ data: { empNo: "T-01", name: "Ayesha Khan", subject: "Mathematics", phone: "0301-1111111", salary: 45000 } }),
    db.teacher.create({ data: { empNo: "T-02", name: "Imran Ali", subject: "English", phone: "0302-2222222", salary: 40000 } }),
    db.teacher.create({ data: { empNo: "T-03", name: "Fatima Noor", subject: "Science", phone: "0303-3333333", salary: 48000 } }),
    db.teacher.create({ data: { empNo: "T-04", name: "Bilal Ahmed", subject: "Urdu", phone: "0304-4444444", salary: 35000 } }),
  ]);

  // students
  const names: Array<[string, string, string, string, number]> = [
    ["101", "Ali Raza", "Muhammad Raza", cNursery.id, 3000],
    ["102", "Ahmed Khan", "Rashid Khan", cNursery.id, 3000],
    ["103", "Sana Malik", "Tariq Malik", cNursery.id, 3000],
    ["104", "Hina Tariq", "Tariq Javed", cTwo.id, 3500],
    ["105", "Usman Ghani", "Ghani Rahman", cTwo.id, 3500],
    ["106", "Areeba Aslam", "Aslam Pervaiz", cTwo.id, 3500],
    ["107", "Hamza Yousaf", "Yousaf Ali", cFive.id, 5000],
    ["108", "Maryam Fatima", "Owais Butt", cFive.id, 5000],
    ["109", "Zain Abbas", "Abbas Zaidi", cFive.id, 5000],
    ["110", "Noor Hassan", "Hassan Raza", cFive.id, 5000],
  ];
  const students = await Promise.all(
    names.map(([rollNo, name, fatherName, classId, fee]) =>
      db.student.create({
        data: { rollNo, name, fatherName, classId, monthlyFee: fee, phone: `03${rollNo}000000` },
      })
    )
  );

  // fees for current month (mostly paid, some pending)
  const month = monthStr();
  for (let i = 0; i < students.length; i++) {
    const s = students[i];
    const amount = s.monthlyFee;
    const pay = i < 7 ? amount : i === 7 ? amount / 2 : 0;
    await db.feePayment.create({
      data: {
        studentId: s.id,
        month,
        amount,
        paidAmount: pay,
        status: pay >= amount ? "PAID" : pay > 0 ? "PARTIAL" : "UNPAID",
        paidAt: pay > 0 ? new Date() : null,
        method: pay > 0 ? "Cash" : null,
      },
    });
  }

  // salaries for current month (2 paid)
  for (let i = 0; i < teachers.length; i++) {
    const t = teachers[i];
    await db.salaryPayment.create({
      data: {
        teacherId: t.id,
        month,
        baseSalary: t.salary,
        bonus: i === 0 ? 2000 : 0,
        deduction: 0,
        netPaid: i < 2 ? t.salary + (i === 0 ? 2000 : 0) : 0,
        status: i < 2 ? "PAID" : "UNPAID",
        paidAt: i < 2 ? new Date() : null,
        method: i < 2 ? "Bank Transfer" : null,
      },
    });
  }

  // attendance today
  const today = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < students.length; i++) {
    await db.attendance.create({
      data: { personType: "STUDENT", personId: students[i].id, date: today, status: i === 5 ? "ABSENT" : "PRESENT" },
    });
  }
  for (let i = 0; i < teachers.length; i++) {
    await db.attendance.create({
      data: { personType: "TEACHER", personId: teachers[i].id, date: today, status: "PRESENT" },
    });
  }

  // exams: per class, multiple subjects under one exam title -> full class result
  const gradeOf = (p: number) =>
    p >= 80 ? "A+" : p >= 70 ? "A" : p >= 60 ? "B" : p >= 50 ? "C" : p >= 40 ? "D" : "F";

  const examPlan: Array<{ classId: string; title: string; term: string; subjects: Array<{ subject: string; maxMarks: number }> }> = [
    {
      classId: cFive.id, title: "Mid Term 2026", term: "Mid Term",
      subjects: [
        { subject: "Mathematics", maxMarks: 100 },
        { subject: "English", maxMarks: 100 },
        { subject: "Science", maxMarks: 100 },
        { subject: "Urdu", maxMarks: 100 },
      ],
    },
    {
      classId: cNursery.id, title: "Mid Term 2026", term: "Mid Term",
      subjects: [
        { subject: "English", maxMarks: 50 },
        { subject: "Mathematics", maxMarks: 50 },
        { subject: "Urdu", maxMarks: 50 },
      ],
    },
  ];

  const roster: Record<string, Array<{ id: string }>> = {
    [cFive.id]: students.filter((s) => s.classId === cFive.id),
    [cNursery.id]: students.filter((s) => s.classId === cNursery.id),
  };

  for (const plan of examPlan) {
    const classStudents = roster[plan.classId] || [];
    for (const subj of plan.subjects) {
      const exam = await db.exam.create({
        data: {
          title: plan.title,
          term: plan.term,
          classId: plan.classId,
          subject: subj.subject,
          maxMarks: subj.maxMarks,
          examDate: new Date(),
        },
      });
      for (let si = 0; si < classStudents.length; si++) {
        // varied deterministic marks between ~45% and ~95% of max
        const pctv = 45 + ((si * 19 + subj.subject.length * 7) % 51);
        const m = Math.round((pctv / 100) * subj.maxMarks);
        const p = (m / subj.maxMarks) * 100;
        await db.examResult.create({
          data: { examId: exam.id, studentId: classStudents[si].id, marksObtained: m, grade: gradeOf(p) },
        });
      }
    }
  }

  // expenses
  const expenses: Array<[string, string, number]> = [
    ["Electricity bill — current month", "Electricity", 18500],
    ["Monthly rent", "Rent", 60000],
    ["Stationery and supplies", "Supplies", 7500],
    ["Water pump repair", "Maintenance", 3200],
  ];
  for (const [title, category, amount] of expenses) {
    await db.expense.create({ data: { title, category, amount } });
  }

  // product keys (extra keys besides master)
  const existing = await db.productKey.count();
  if (existing === 0) {
    await db.productKey.createMany({
      data: [
        { key: "SCHOOL-2026-1001", label: "1-year license", durationDays: 365 },
        { key: "SCHOOL-2026-1002", label: "1-year license", durationDays: 365 },
        { key: "SCHOOL-2026-1003", label: "6-month license", durationDays: 180 },
      ],
    });
  }

  console.log("Seed complete:", { students: students.length, teachers: teachers.length, month });
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
