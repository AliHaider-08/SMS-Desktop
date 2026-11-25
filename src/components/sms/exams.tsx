"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ClipboardList, Plus, Trash2, Save, ArrowLeft } from "lucide-react";
import { api, type ClassSection } from "@/lib/sms";

type Exam = {
  id: string;
  title: string;
  term?: string | null;
  subject: string;
  maxMarks: number;
  examDate?: string | null;
  class?: ClassSection | null;
  _count?: { results: number };
};

type ExamResult = { id: string; studentId: string; marksObtained: number; grade?: string | null };

const TERMS = ["Mid Term", "Final Term", "Monthly Test", "Quiz"];

export default function ExamsModule() {
  const [exams, setExams] = useState<Exam[] | null>(null);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", term: "Mid Term", subject: "", classId: "none", maxMarks: "100", examDate: "" });
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<{ exam: Exam; students: any[]; results: ExamResult[] } | null>(null);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const { toast } = useToast();

  const load = useCallback(async () => {
    const [exs, cls] = await Promise.all([api<Exam[]>("/api/exams"), api<ClassSection[]>("/api/classes")]);
    setExams(exs);
    setClasses(cls);
  }, []);

  useEffect(() => { load().catch(() => setExams([])); }, [load]);

  async function createExam() {
    if (!form.title.trim() || !form.subject.trim()) {
      toast({ title: "Missing fields", description: "Title and subject are required.", variant: "destructive" });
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
          classId: form.classId === "none" ? null : form.classId,
          maxMarks: Number(form.maxMarks) || 100,
          examDate: form.examDate || null,
        }),
      });
      toast({ title: "Exam created", description: "You can now enter marks." });
      setOpen(false);
      setForm({ title: "", term: "Mid Term", subject: "", classId: "none", maxMarks: "100", examDate: "" });
      await load();
    } catch (e: any) {
      toast({ title: "Creation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function removeExam(e: Exam) {
    if (!window.confirm(`Delete exam "${e.title} — ${e.subject}" and all its results?`)) return;
    try {
      await api(`/api/exams?id=${e.id}`, { method: "DELETE" });
      toast({ title: "Exam deleted" });
      if (selected?.exam.id === e.id) setSelected(null);
      await load();
    } catch (err: any) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    }
  }

  async function openMarks(e: Exam) {
    const r = await api<{ exam: Exam; students: any[]; results: ExamResult[] }>(`/api/exams/results?examId=${e.id}`);
    setSelected(r);
    const m: Record<string, string> = {};
    r.results.forEach((res) => (m[res.studentId] = String(res.marksObtained)));
    setMarks(m);
  }

  async function saveMarks() {
    if (!selected) return;
    const entries = selected.students.map((s) => ({ studentId: s.id, marksObtained: marks[s.id] }));
    const filled = entries.filter((e) => e.marksObtained !== "" && e.marksObtained !== undefined && e.marksObtained !== null);
    setBusy(true);
    try {
      const r = await api<{ saved: number }>("/api/exams/results", {
        method: "POST",
        body: JSON.stringify({ examId: selected.exam.id, entries }),
      });
      toast({ title: "Marks saved", description: `${(r as any).saved} result(s) recorded.` });
      await openMarks(selected.exam);
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const gradeColor = (g: string | null | undefined) =>
    !g ? "bg-muted"
    : g.startsWith("A") ? "bg-emerald-100 text-emerald-800"
    : g === "B" ? "bg-teal-100 text-teal-800"
    : g === "C" ? "bg-amber-100 text-amber-800"
    : g === "D" ? "bg-orange-100 text-orange-800"
    : "bg-rose-100 text-rose-800";

  // ---- marks entry view ----
  if (selected) {
    const resMap: Record<string, ExamResult> = {};
    selected.results.forEach((r) => (resMap[r.studentId] = r));
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Button variant="ghost" size="sm" onClick={() => setSelected(null)} className="mb-1 -ml-2">
              <ArrowLeft className="mr-1 h-4 w-4" /> Back to exams
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">{selected.exam.title}</h1>
            <p className="text-sm text-muted-foreground">
              {selected.exam.subject} · {selected.exam.class?.name || "All classes"} · Max marks {selected.exam.maxMarks}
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
                      <TableHead className="hidden sm:table-cell">Class</TableHead>
                      <TableHead>Marks (out of {selected.exam.maxMarks})</TableHead>
                      <TableHead>Grade</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selected.students.map((s) => {
                      const res = resMap[s.id];
                      return (
                        <TableRow key={s.id}>
                          <TableCell className="font-mono">{s.rollNo}</TableCell>
                          <TableCell className="font-medium">{s.name}</TableCell>
                          <TableCell className="hidden sm:table-cell"><Badge variant="secondary">{s.class?.name || "—"}</Badge></TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              max={selected.exam.maxMarks}
                              value={marks[s.id] ?? ""}
                              onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })}
                              className="w-28"
                              placeholder="—"
                            />
                          </TableCell>
                          <TableCell>
                            {res?.grade ? <Badge className={gradeColor(res.grade)}>{res.grade}</Badge> : <span className="text-muted-foreground">—</span>}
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
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-emerald-600" /> Exams & Results
          </h1>
          <p className="text-sm text-muted-foreground">Create exams, enter marks and view grades</p>
        </div>
        <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> New Exam
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {!exams ? (
            <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : exams.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No exams yet. Create your first exam.</div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Exam</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead className="hidden sm:table-cell">Class</TableHead>
                    <TableHead className="hidden md:table-cell">Max Marks</TableHead>
                    <TableHead>Results</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exams.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium">
                        {e.title}
                        {e.term && <Badge variant="secondary" className="ml-2">{e.term}</Badge>}
                      </TableCell>
                      <TableCell>{e.subject}</TableCell>
                      <TableCell className="hidden sm:table-cell"><Badge variant="secondary">{e.class?.name || "All"}</Badge></TableCell>
                      <TableCell className="hidden md:table-cell">{e.maxMarks}</TableCell>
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
            <DialogDescription>Create an exam for a class, then enter marks.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label>Exam Title *</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mid Term 2026" />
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
                <Label>Subject *</Label>
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Class</Label>
                <Select value={form.classId} onValueChange={(v) => setForm({ ...form, classId: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">All classes</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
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
