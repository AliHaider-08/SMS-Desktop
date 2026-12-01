"use client";

import { useEffect, useState, useCallback } from "react";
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
import { UserPlus, Search, Pencil, Trash2, Users, Phone, Download } from "lucide-react";
import { api, downloadCsv, rs, type ClassSection, type Student } from "@/lib/sms";
import ClassesManager from "./classes-manager";

const emptyForm = { name: "", fatherName: "", rollNo: "", phone: "", classId: "none", monthlyFee: "" };

export default function StudentsModule() {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    const [studs, cls] = await Promise.all([api<Student[]>("/api/students"), api<ClassSection[]>("/api/classes")]);
    setStudents(studs);
    setClasses(cls);
  }, []);

  useEffect(() => { load().catch(() => setStudents([])); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (classFilter !== "all") params.set("classId", classFilter);
      api<Student[]>(`/api/students?${params}`).then(setStudents).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q, classFilter]);

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(s: Student) {
    setEditing(s);
    setForm({
      name: s.name,
      fatherName: s.fatherName,
      rollNo: s.rollNo,
      phone: s.phone || "",
      classId: s.classId || "none",
      monthlyFee: String(s.monthlyFee),
    });
    setOpen(true);
  }

  async function save() {
    if (!form.name.trim() || !form.fatherName.trim() || !form.rollNo.trim()) {
      toast({ title: "Missing fields", description: "Name, roll no and father name are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        fatherName: form.fatherName,
        rollNo: form.rollNo,
        phone: form.phone || null,
        classId: form.classId === "none" ? null : form.classId,
        monthlyFee: Number(form.monthlyFee) || 0,
      };
      if (editing) {
        await api(`/api/students/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast({ title: "Student updated" });
      } else {
        await api("/api/students", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: "Student added", description: `${form.name} enrolled successfully.` });
      }
      setOpen(false);
      await load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function remove(s: Student) {
    if (!window.confirm(`Delete ${s.name}? Fee, attendance and result records will also be removed.`)) return;
    try {
      await api(`/api/students/${s.id}`, { method: "DELETE" });
      toast({ title: "Student deleted" });
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  }

  const filtered = students || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-emerald-600" /> Students
          </h1>
          <p className="text-sm text-muted-foreground">
            {students ? `${students.length} record(s)` : "Loading..."} — manage enrollment, class and monthly fee
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="outline"
            disabled={!filtered.length}
            onClick={() =>
              downloadCsv(
                `students-${new Date().toISOString().slice(0, 10)}.csv`,
                ["Roll No", "Name", "Father Name", "Class", "Phone", "Monthly Fee", "Status"],
                filtered.map((s) => [
                  s.rollNo,
                  s.name,
                  s.fatherName,
                  s.class?.name || "",
                  s.phone || "",
                  s.monthlyFee,
                  s.status,
                ])
              )
            }
          >
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <ClassesManager />
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={openAdd}>
            <UserPlus className="mr-2 h-4 w-4" /> Add Student
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by name, roll no or father name..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Select value={classFilter} onValueChange={setClassFilter}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All classes" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!students ? (
            <div className="p-4 space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-muted-foreground text-sm">
              No students found. Use “Add Student” to enroll the first student.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Roll No</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Father Name</TableHead>
                    <TableHead className="hidden md:table-cell">Class</TableHead>
                    <TableHead className="hidden lg:table-cell">Contact</TableHead>
                    <TableHead>Monthly Fee</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono font-medium">{s.rollNo}</TableCell>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="hidden sm:table-cell">{s.fatherName}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="secondary">{s.class?.name || "—"}</Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">
                        {s.phone ? <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{s.phone}</span> : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{rs(s.monthlyFee)}</TableCell>
                      <TableCell>
                        <Badge className={s.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : "bg-muted text-muted-foreground"} >
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}>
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

      {/* Add/Edit dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Student" : "Add Student"}</DialogTitle>
            <DialogDescription>
              {editing ? "Update the student's record." : "Enroll a new student and set the monthly fee."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Roll No *</Label>
                <Input value={form.rollNo} onChange={(e) => setForm({ ...form, rollNo: e.target.value })} placeholder="e.g. 101" />
              </div>
              <div className="space-y-1.5">
                <Label>Class</Label>
                <Select value={form.classId} onValueChange={(v) => setForm({ ...form, classId: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No class</SelectItem>
                    {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Student Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ali Raza" />
            </div>
            <div className="space-y-1.5">
              <Label>Father Name *</Label>
              <Input value={form.fatherName} onChange={(e) => setForm({ ...form, fatherName: e.target.value })} placeholder="e.g. Muhammad Raza" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0300-1234567" />
              </div>
              <div className="space-y-1.5">
                <Label>Monthly Fee (Rs.)</Label>
                <Input type="number" min="0" value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} placeholder="3500" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={save}>
              {saving ? "Saving..." : editing ? "Update" : "Add Student"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
