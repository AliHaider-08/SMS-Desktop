"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { ClipboardList, Plus, Trash2, Save, ArrowLeft, Printer, FileBarChart2, MessageCircle } from "lucide-react";
import { api, type ClassSection } from "@/lib/sms";

type Exam = {
  id: string;
  title: string;
  term?: string | null;
  subject: string;
  maxMarks: number;
  examDate?: string | null;
  classId: string;
  class?: ClassSection | null;
  _count?: { results: number };
};

type StudentLite = { id: string; rollNo: string; name: string; fatherName: string; phone?: string | null };
type ExamResultLite = { examId: string; studentId: string; marksObtained: number; grade?: string | null };

type ResultSheet = {
  class: ClassSection;
  title: string;
  exams: Array<{ id: string; subject: string; maxMarks: number }>;
  students: StudentLite[];
  results: ExamResultLite[];
};

const TERMS = ["Mid Term", "Final Term", "Monthly Test", "Quiz"];

// ---------- shared grade helpers ----------

function gradeOf(p: number): string {
  if (p >= 80) return "A+";
  if (p >= 70) return "A";
  if (p >= 60) return "B";
  if (p >= 50) return "C";
  if (p >= 40) return "D";
  return "F";
}

function gradeCls(g: string): string {
  if (g === "A+" || g === "A") return "bg-emerald-100 text-emerald-800 hover:bg-emerald-100";
  if (g === "B") return "bg-teal-100 text-teal-800 hover:bg-teal-100";
  if (g === "C") return "bg-amber-100 text-amber-800 hover:bg-amber-100";
  if (g === "D") return "bg-orange-100 text-orange-800 hover:bg-orange-100";
  return "bg-rose-100 text-rose-800 hover:bg-rose-100";
}

function statusCls(status: string): string {
  if (status === "PASS") return "bg-emerald-100 text-emerald-800 hover:bg-emerald-100";
  if (status === "FAIL") return "bg-rose-100 text-rose-800 hover:bg-rose-100";
  return "bg-muted text-muted-foreground hover:bg-muted";
}

const PASS_SUBJECT_PCT = 33; // pass requires at least 33% in every subject

// ---------- WhatsApp helpers ----------

// normalize local Pakistani numbers (03001234567 -> 923001234567) for wa.me links
function waNumber(phone: string): string | null {
  const digits = (phone || "").replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("92")) return digits;
  if (digits.startsWith("0")) return "92" + digits.slice(1);
  return digits;
}

function buildResultMessage(sheet: ResultSheet, r: Row): string {
  const lines: string[] = [];
  lines.push(`*${sheet.title} — Result*`);
  lines.push(`Name: ${r.student.name} (Roll ${r.student.rollNo})`);
  lines.push(`Class: ${sheet.class.name}`);
  lines.push("");
  sheet.exams.forEach((e, i) => {
    const m = r.marks[i];
    if (m === null) {
      lines.push(`${e.subject}: pending`);
    } else {
      const p = (m / e.maxMarks) * 100;
      lines.push(`${e.subject}: ${m}/${e.maxMarks} (${p.toFixed(0)}%) — ${gradeOf(p)}`);
    }
  });
  lines.push("");
  lines.push(`Total: ${r.total}/${r.maxTotal}`);
  lines.push(`Percentage: ${r.pct.toFixed(1)}%`);
  lines.push(`Grade: ${r.grade}`);
  if (r.position !== null) lines.push(`Position in class: #${r.position}`);
  lines.push(`Result: ${r.status}`);
  lines.push("");
  lines.push("— School Manager");
  return lines.join("\n");
}

function openWhatsApp(phone: string | null | undefined, text: string): boolean {
  const num = waNumber(phone || "");
  if (!num) return false;
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, "_blank");
  return true;
}

export default function ExamsModule() {
  const [tab, setTab] = useState<"exams" | "results">("exams");
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [exams, setExams] = useState<Exam[] | null>(null);
  const { toast } = useToast();

  const loadExams = useCallback(async () => {
    const [exs, cls] = await Promise.all([api<Exam[]>("/api/exams"), api<ClassSection[]>("/api/classes")]);
    setExams(exs);
    setClasses(cls);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [exs, cls] = await Promise.all([api<Exam[]>("/api/exams"), api<ClassSection[]>("/api/classes")]);
        if (active) { setExams(exs); setClasses(cls); }
      } catch {
        if (active) setExams([]);
      }
    })();
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-emerald-600" /> Exams & Results
          </h1>
          <p className="text-sm text-muted-foreground">
            Create class exams, enter marks and view complete class results with positions
          </p>
        </div>
        <Tabs value={tab} onValueChange={(v) => setTab(v as "exams" | "results")}>
          <TabsList>
            <TabsTrigger value="exams">Exams & Marks</TabsTrigger>
            <TabsTrigger value="results">
              <FileBarChart2 className="mr-1 h-4 w-4" /> Class Result
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {tab === "exams" ? <ExamsTab classes={classes} exams={exams} reload={loadExams} /> : <ResultsTab classes={classes} exams={exams} />}
    </div>
  );
}

// ================= EXAMS TAB =================

function ExamsTab({ classes, exams, reload }: { classes: ClassSection[]; exams: Exam[] | null; reload: () => Promise<void> }) {
  const [classFilter, setClassFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", term: "Mid Term", subject: "", classId: "", maxMarks: "100", examDate: "" });
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ exam: Exam; students: StudentLite[]; results: ExamResultLite[] } | null>(null);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const { toast } = useToast();

  async function createExam() {
    if (!form.title.trim() || !form.subject.trim() || !form.classId) {
      toast({ title: "Missing fields", description: "Exam title, class and subject are required.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      await api("/api/exams", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          term: form.term,
          subject: form.subject,
          classId: form.classId,
          maxMarks: Number(form.maxMarks) || 100,
          examDate: form.examDate || null,
        }),
      });
      toast({ title: "Exam created", description: "You can now enter marks for this exam." });
      setOpen(false);
      setForm({ title: "", term: "Mid Term", subject: "", classId: "", maxMarks: "100", examDate: "" });
      await reload();
    } catch (e: any) {
      toast({ title: "Creation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function removeExam(e: Exam) {
    if (!window.confirm(`Delete exam "${e.title} — ${e.subject}" for ${e.class?.name}? All its marks will be removed.`)) return;
    try {
      await api(`/api/exams?id=${e.id}`, { method: "DELETE" });
      toast({ title: "Exam deleted" });
      if (selected?.exam.id === e.id) setSelected(null);
      await reload();
    } catch (err: any) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    }
  }

  async function openMarks(e: Exam) {
    const r = await api<{ exam: Exam; students: StudentLite[]; results: ExamResultLite[] }>(`/api/exams/results?examId=${e.id}`);
    setSelected(r);
    const m: Record<string, string> = {};
    r.results.forEach((res) => (m[res.studentId] = String(res.marksObtained)));
    setMarks(m);
  }

  async function saveMarks() {
    if (!selected) return;
    // client-side validation: marks must not exceed max
    for (const [sid, val] of Object.entries(marks)) {
      const v = Number(val);
      if (val !== "" && (Number.isNaN(v) || v < 0)) {
        toast({ title: "Invalid marks", description: "Marks must be a positive number.", variant: "destructive" });
        return;
      }
      if (v > selected.exam.maxMarks) {
        toast({ title: "Marks too high", description: `Maximum allowed marks for this exam are ${selected.exam.maxMarks}.`, variant: "destructive" });
        return;
      }
    }
    const entries = selected.students.map((s) => ({ studentId: s.id, marksObtained: marks[s.id] }));
    setBusy(true);
    try {
      const r = await api<{ saved: number }>("/api/exams/results", {
        method: "POST",
        body: JSON.stringify({ examId: selected.exam.id, entries }),
      });
      toast({ title: "Marks saved", description: `${r.saved} result(s) recorded.` });
      await openMarks(selected.exam);
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  // ---- marks entry view ----
  if (selected) {
    const resMap: Record<string, ExamResultLite> = {};
    selected.results.forEach((r) => (resMap[r.studentId] = r));
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)} className="mb-1 -ml-2">
              <ArrowLeft className="mr-1 h-4 w-4" /> Back to exams
            </Button>
            <h2 className="text-xl font-bold tracking-tight">{selected.exam.title}</h2>
            <p className="text-sm text-muted-foreground">
              {selected.exam.subject} · {selected.exam.class?.name || "—"} · Max marks {selected.exam.maxMarks}
            </p>
          </div>
          <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={saveMarks}>
            <Save className="mr-2 h-4 w-4" /> {busy ? "Saving..." : "Save Marks"}
          </Button>
        </div>

        <Card>
          <CardContent className="p-0">
            {selected.students.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No active students in this class. Assign students to the class first.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Roll No</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Marks (out of {selected.exam.maxMarks})</TableHead>
                      <TableHead>%</TableHead>
                      <TableHead>Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selected.students.map((s) => {
                      const val = marks[s.id] ?? "";
                      const n = Number(val);
                      const pct = val !== "" && !Number.isNaN(n) ? (n / selected.exam.maxMarks) * 100 : null;
                      const liveGrade = pct !== null ? gradeOf(pct) : null;
                      return (
                        <TableRow key={s.id}>
                          <TableCell className="font-mono">{s.rollNo}</TableCell>
                          <TableCell className="font-medium">{s.name}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              max={selected.exam.maxMarks}
                              value={val}
                              onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })}
                              className={`w-28 ${n > selected.exam.maxMarks ? "border-destructive focus-visible:ring-destructive" : ""}`}
                              placeholder="—"
                            />
                          </TableCell>
                          <TableCell className="text-muted-foreground">{pct !== null ? `${pct.toFixed(0)}%` : "—"}</TableCell>
                          <TableCell>
                            {resMap[s.id]?.grade || liveGrade ? (
                              <Badge className={gradeCls((resMap[s.id]?.grade ?? liveGrade) as string)}>
                                {resMap[s.id]?.grade ?? liveGrade}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // ---- exam list view ----
  const list = (exams || []).filter((e) => classFilter === "all" || e.classId === classFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{exams ? `${list.length} exam(s)` : "Loading..."}</p>
        <div className="flex flex-wrap gap-3 items-center">
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> New Exam
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {!exams ? (
            <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : list.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No exams yet. Create your first exam.</div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Exam</TableHead>
                    <TableHead>Class</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead className="hidden md:table-cell">Max Marks</TableHead>
                    <TableHead className="hidden lg:table-cell">Date</TableHead>
                    <TableHead>Results</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">
                        {e.title}
                        {e.term && <Badge variant="secondary" className="ml-2">{e.term}</Badge>}
                      </TableCell>
                      <TableCell><Badge variant="secondary">{e.class?.name || "—"}</Badge></TableCell>
                      <TableCell>{e.subject}</TableCell>
                      <TableCell className="hidden md:table-cell">{e.maxMarks}</TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {e.examDate ? new Date(e.examDate).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell>{e._count?.results ?? 0} entered</TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => openMarks(e)}>
                          Enter Marks
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => removeExam(e)} aria-label="Delete exam">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Exam</DialogTitle>
            <DialogDescription>Create an exam for a specific class, then enter marks.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label>Exam Title *</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mid Term 2026" />
              <p className="text-xs text-muted-foreground">All subjects with the same title appear together in the class result.</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Term</Label>
                <Select value={form.term} onValueChange={(v) => setForm({ ...form, term: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TERMS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Class *</Label>
                <Select value={form.classId} onValueChange={(v) => setForm({ ...form, classId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select class" /></SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Subject *</Label>
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" />
              </div>
              <div className="space-y-1.5">
                <Label>Max Marks</Label>
                <Input type="number" min="1" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Exam Date</Label>
              <Input type="date" value={form.examDate} onChange={(e) => setForm({ ...form, examDate: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={createExam}>
              {busy ? "Creating..." : "Create Exam"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ================= CLASS RESULT TAB =================

type Row = {
  student: StudentLite;
  marks: Array<number | null>; // per subject (aligned with sheet.exams)
  total: number;
  maxTotal: number;
  pct: number;
  grade: string;
  status: "PASS" | "FAIL" | "INCOMPLETE";
  position: number | null;
};

function computeRows(sheet: ResultSheet): Row[] {
  const resultBy: Record<string, number> = {};
  sheet.results.forEach((r) => (resultBy[`${r.studentId}:${r.examId}`] = r.marksObtained));

  const maxTotal = sheet.exams.reduce((t, e) => t + e.maxMarks, 0);

  const rows: Row[] = sheet.students.map((st) => {
    const marks = sheet.exams.map((e) => {
      const m = resultBy[`${st.id}:${e.id}`];
      return m === undefined ? null : m;
    });
    const entered = marks.filter((m) => m !== null) as number[];
    const total = entered.reduce((a, b) => a + b, 0);
    const complete = marks.every((m) => m !== null);
    const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
    const failed = sheet.exams.some((e, i) => {
      const m = marks[i];
      if (m === null) return true; // missing subject -> incomplete/fail boundary
      return (m / e.maxMarks) * 100 < PASS_SUBJECT_PCT;
    });
    return {
      student: st,
      marks,
      total,
      maxTotal,
      pct,
      grade: gradeOf(pct),
      status: !complete ? "INCOMPLETE" : failed ? "FAIL" : "PASS",
      position: null,
    };
  });

  // positions among students with complete marks (competition ranking by total)
  const completeRows = rows.filter((r) => r.status !== "INCOMPLETE").sort((a, b) => b.total - a.total);
  let lastTotal: number | null = null;
  let lastPos = 0;
  completeRows.forEach((r, idx) => {
    if (lastTotal === null || r.total !== lastTotal) {
      lastPos = idx + 1;
      lastTotal = r.total;
    }
    r.position = lastPos;
  });
  return rows;
}

function ResultsTab({ classes, exams }: { classes: ClassSection[]; exams: Exam[] | null }) {
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [sheet, setSheet] = useState<ResultSheet | null>(null);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<Row | null>(null);
  const { toast } = useToast();

  function sendRow(r: Row) {
    if (!sheet) return;
    const ok = openWhatsApp(r.student.phone, buildResultMessage(sheet, r));
    if (!ok) {
      toast({
        title: "No phone number",
        description: `${r.student.name} ka phone number save nahi hai. Students section me number add karein, phir try karein.`,
        variant: "destructive",
      });
    }
  }

  // available exam titles for the selected class
  const titles = useMemo(() => {
    if (!exams || !classId) return [];
    return Array.from(new Set(exams.filter((e) => e.classId === classId).map((e) => e.title)));
  }, [exams, classId]);

  const loadSheet = useCallback(async (cid: string, t: string) => {
    setLoading(true);
    try {
      const r = await api<ResultSheet>(`/api/exams/resultsheet?classId=${cid}&title=${encodeURIComponent(t)}`);
      setSheet(r);
    } catch {
      setSheet(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (classId && title) loadSheet(classId, title);
    else setSheet(null);
  }, [classId, title, loadSheet]);

  // reset title when class changes
  function onClassChange(v: string) {
    setClassId(v);
    setTitle("");
    setSheet(null);
  }

  const rows = sheet ? computeRows(sheet) : [];
  const passCount = rows.filter((r) => r.status === "PASS").length;
  const failCount = rows.filter((r) => r.status === "FAIL").length;
  const incomplete = rows.filter((r) => r.status === "INCOMPLETE").length;
  const classAvg = rows.length ? rows.reduce((t, r) => t + r.pct, 0) / rows.length : 0;

  // subject-wise class averages (over entered marks)
  const subjectAvg = sheet
    ? sheet.exams.map((e, i) => {
        const vals = rows.map((r) => r.marks[i]).filter((m) => m !== null) as number[];
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
      })
    : [];

  if (classes.length === 0) {
    return (
      <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">
        No classes available. Create a class and enroll students first.
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-end">
          <div className="space-y-1.5">
            <Label>Class</Label>
            <Select value={classId} onValueChange={onClassChange}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Select class" /></SelectTrigger>
              <SelectContent>
                {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Exam</Label>
            <Select value={title} onValueChange={setTitle} disabled={!classId || titles.length === 0}>
              <SelectTrigger className="w-52">
                <SelectValue placeholder={classId ? (titles.length ? "Select exam" : "No exams for class") : "Select class first"} />
              </SelectTrigger>
              <SelectContent>
                {titles.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {sheet && (
            <Button variant="outline" className="ml-auto" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" /> Print Result Sheet
            </Button>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : !sheet ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">
          {classId
            ? titles.length === 0
              ? "No exams have been created for this class yet."
              : "Select an exam title to view the class result."
            : "Select a class and exam to view the complete class result."}
        </CardContent></Card>
      ) : sheet.exams.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">
          No exams found for this title.
        </CardContent></Card>
      ) : (
        <>
          {/* summary */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Students</p>
              <p className="text-xl font-bold">{rows.length}</p>
              <p className="text-xs text-muted-foreground">{sheet.exams.length} subjects · {sheet.title}</p>
            </CardContent></Card>
            <Card><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Class Average</p>
              <p className="text-xl font-bold">{classAvg.toFixed(1)}%</p>
              <p className="text-xs text-muted-foreground">grade {gradeOf(classAvg)}</p>
            </CardContent></Card>
            <Card><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Pass / Fail</p>
              <p className="text-xl font-bold">
                <span className="text-emerald-700">{passCount}</span>
                <span className="text-muted-foreground font-normal"> / </span>
                <span className="text-rose-700">{failCount}</span>
              </p>
              {incomplete > 0 && <p className="text-xs text-amber-700">{incomplete} result(s) incomplete</p>}
            </CardContent></Card>
            <Card><CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Marks</p>
              <p className="text-xl font-bold">{sheet.exams.reduce((t, e) => t + e.maxMarks, 0)}</p>
              <p className="text-xs text-muted-foreground">across all subjects</p>
            </CardContent></Card>
          </div>

          {/* result sheet (printable) */}
          <Card id={!report ? "print-area" : undefined}>
            <CardHeader className="pb-2">
              {/* print-only header */}
              <div className="hidden print:block text-center border-b pb-3 mb-3">
                <div className="flex items-center justify-center gap-2">
                  <Image
                    src="/ncs-logo.jpg"
                    alt="National College of Science logo"
                    width={28}
                    height={28}
                    className="h-7 w-7 object-contain"
                  />
                  <h2 className="text-xl font-bold">School Manager — The Educators</h2>
                </div>
                <p className="text-sm mt-1">Class Result Sheet — {sheet.class.name} — {sheet.title}</p>
                <p className="text-xs text-muted-foreground">Printed on {new Date().toLocaleDateString()}</p>
              </div>
              <CardTitle className="text-base flex flex-wrap items-center gap-2">
                Class Result — {sheet.class.name}
                <Badge variant="secondary">{sheet.title}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {rows.length === 0 ? (
                <div className="p-10 text-center text-sm text-muted-foreground">No active students in this class.</div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Roll</TableHead>
                        <TableHead>Student Name</TableHead>
                        {sheet.exams.map((e) => (
                          <TableHead key={e.id} className="text-center whitespace-nowrap">
                            {e.subject}
                            <span className="block text-[10px] font-normal text-muted-foreground">({e.maxMarks})</span>
                          </TableHead>
                        ))}
                        <TableHead className="text-center">Total</TableHead>
                        <TableHead className="text-center">%</TableHead>
                        <TableHead className="text-center">Grade</TableHead>
                        <TableHead className="text-center">Pos.</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-center print:hidden">WhatsApp</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((r) => (
                        <TableRow
                          key={r.student.id}
                          className="cursor-pointer hover:bg-muted/60"
                          onClick={() => setReport(r)}
                          title="Click to view report card"
                        >
                          <TableCell className="font-mono">{r.student.rollNo}</TableCell>
                          <TableCell className="font-medium">{r.student.name}</TableCell>
                          {r.marks.map((m, i) => (
                            <TableCell key={i} className={`text-center ${m !== null && (m / sheet.exams[i].maxMarks) * 100 < PASS_SUBJECT_PCT ? "text-rose-700 font-semibold" : ""}`}>
                              {m === null ? "—" : m}
                            </TableCell>
                          ))}
                          <TableCell className="text-center font-semibold whitespace-nowrap">{r.total}/{r.maxTotal}</TableCell>
                          <TableCell className="text-center">{r.pct.toFixed(1)}%</TableCell>
                          <TableCell className="text-center">
                            <Badge className={gradeCls(r.grade)}>{r.grade}</Badge>
                          </TableCell>
                          <TableCell className="text-center">{r.position !== null ? `#${r.position}` : "—"}</TableCell>
                          <TableCell className="text-center">
                            <Badge className={statusCls(r.status)}>{r.status}</Badge>
                          </TableCell>
                          <TableCell className="text-center print:hidden">
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap"
                              title={`Send ${r.student.name}'s result on WhatsApp`}
                              onClick={(e) => {
                                e.stopPropagation();
                                sendRow(r);
                              }}
                            >
                              <MessageCircle className="mr-1 h-4 w-4" /> Send
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={2} className="font-medium">Class Average</TableCell>
                        {subjectAvg.map((a, i) => (
                          <TableCell key={i} className="text-center text-muted-foreground">
                            {a === null ? "—" : a.toFixed(1)}
                          </TableCell>
                        ))}
                        <TableCell className="text-center text-muted-foreground" colSpan={6}>
                          {classAvg.toFixed(1)}% average · grade {gradeOf(classAvg)}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>
                </div>
              )}
              <p className="px-4 py-3 text-xs text-muted-foreground">
                Pass requires at least {PASS_SUBJECT_PCT}% in every subject. Click any student row to open their report card — use the WhatsApp button to send a parent their child's result directly.
              </p>
            </CardContent>
          </Card>
        </>
      )}

      {/* report card dialog (printable) */}
      <Dialog open={!!report} onOpenChange={(o) => !o && setReport(null)}>
        <DialogContent className="sm:max-w-2xl" id={report ? "print-area" : undefined}>
          {report && sheet && (
            <div className="space-y-4">
              <DialogHeader className="sr-only">
                <DialogTitle>Report Card — {report.student.name}</DialogTitle>
                <DialogDescription>Student report card</DialogDescription>
              </DialogHeader>

              {/* card header */}
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <div className="h-10 w-10 overflow-hidden rounded-xl bg-white">
                    <Image
                      src="/ncs-logo.jpg"
                      alt=""
                      width={40}
                      height={40}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <p className="font-bold leading-tight">School Manager</p>
                    <p className="text-xs text-muted-foreground">Student Report Card</p>
                  </div>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold">{sheet.title}</p>
                  <p className="text-xs text-muted-foreground">{sheet.class.name}</p>
                </div>
              </div>

              {/* student info */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div><span className="text-muted-foreground text-xs block">Roll No</span><span className="font-mono font-medium">{report.student.rollNo}</span></div>
                <div className="col-span-1"><span className="text-muted-foreground text-xs block">Name</span><span className="font-medium">{report.student.name}</span></div>
                <div><span className="text-muted-foreground text-xs block">Father</span><span className="font-medium">{report.student.fatherName}</span></div>
                <div><span className="text-muted-foreground text-xs block">Position in Class</span><span className="font-medium">{report.position !== null ? `#${report.position}` : "—"}</span></div>
              </div>

              {/* subject table */}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead className="text-center">Total Marks</TableHead>
                    <TableHead className="text-center">Obtained</TableHead>
                    <TableHead className="text-center">%</TableHead>
                    <TableHead className="text-center">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sheet.exams.map((e, i) => {
                    const m = report.marks[i];
                    const p = m !== null ? (m / e.maxMarks) * 100 : null;
                    return (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.subject}</TableCell>
                        <TableCell className="text-center">{e.maxMarks}</TableCell>
                        <TableCell className="text-center font-semibold">{m === null ? "—" : m}</TableCell>
                        <TableCell className="text-center">{p !== null ? `${p.toFixed(0)}%` : "—"}</TableCell>
                        <TableCell className="text-center">{p !== null ? <Badge className={gradeCls(gradeOf(p))}>{gradeOf(p)}</Badge> : "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-medium">Total</TableCell>
                    <TableCell className="text-center">{report.maxTotal}</TableCell>
                    <TableCell className="text-center font-bold">{report.total}</TableCell>
                    <TableCell className="text-center font-medium">{report.pct.toFixed(1)}%</TableCell>
                    <TableCell className="text-center"><Badge className={gradeCls(report.grade)}>{report.grade}</Badge></TableCell>
                  </TableRow>
                </TableFooter>
              </Table>

              {/* summary bar */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border bg-muted/40 px-4 py-3 text-center">
                  <p className="text-xs text-muted-foreground">Percentage</p>
                  <p className="font-bold">{report.pct.toFixed(1)}%</p>
                </div>
                <div className="rounded-lg border bg-muted/40 px-4 py-3 text-center">
                  <p className="text-xs text-muted-foreground">Overall Grade</p>
                  <p className="font-bold">{report.grade}</p>
                </div>
                <div className={`rounded-lg border px-4 py-3 text-center ${report.status === "PASS" ? "bg-emerald-50 border-emerald-200" : report.status === "FAIL" ? "bg-rose-50 border-rose-200" : "bg-muted/40"}`}>
                  <p className="text-xs text-muted-foreground">Result</p>
                  <p className={`font-bold ${report.status === "PASS" ? "text-emerald-700" : report.status === "FAIL" ? "text-rose-700" : ""}`}>{report.status}</p>
                </div>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2">
                <p className="text-xs text-muted-foreground">Issued on {new Date().toLocaleDateString()}</p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                    onClick={() => report && sendRow(report)}
                  >
                    <MessageCircle className="mr-2 h-4 w-4" /> Send on WhatsApp
                  </Button>
                  <Button variant="outline" onClick={() => window.print()}>
                    <Printer className="mr-2 h-4 w-4" /> Print Report Card
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
