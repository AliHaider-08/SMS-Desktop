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
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Pencil, Trash2, UserCog, Search } from "lucide-react";
import { api, rs, type Teacher } from "@/lib/sms";

const emptyForm = { name: "", empNo: "", subject: "", phone: "", email: "", salary: "" };

export default function TeachersModule() {
  const [teachers, setTeachers] = useState<Teacher[] | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const load = useCallback(() => {
    api<Teacher[]>("/api/teachers").then(setTeachers).catch(() => setTeachers([]));
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => {
      api<Teacher[]>(`/api/teachers?q=${encodeURIComponent(q.trim())}`).then(setTeachers).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  function openAdd() { setEditing(null); setForm(emptyForm); setOpen(true); }

  function openEdit(t: Teacher) {
    setEditing(t);
    setForm({
      name: t.name,
      empNo: t.empNo,
      subject: t.subject || "",
      phone: t.phone || "",
      email: t.email || "",
      salary: String(t.salary),
    });
    setOpen(true);
  }

  async function save() {
    if (!form.name.trim() || !form.empNo.trim()) {
      toast({ title: "Missing fields", description: "Name and employee no are required.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        empNo: form.empNo,
        subject: form.subject || null,
        phone: form.phone || null,
        email: form.email || null,
        salary: Number(form.salary) || 0,
      };
      if (editing) {
        await api(`/api/teachers/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
        toast({ title: "Teacher updated" });
      } else {
        await api("/api/teachers", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: "Teacher added", description: `${form.name} added to staff.` });
      }
      setOpen(false);
      await load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function remove(t: Teacher) {
    if (!window.confirm(`Remove ${t.name}? Salary and attendance history will be deleted.`)) return;
    try {
      await api(`/api/teachers/${t.id}`, { method: "DELETE" });
      toast({ title: "Teacher removed" });
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  }

  const list = teachers || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <UserCog className="h-6 w-6 text-emerald-600" /> Teachers
          </h1>
          <p className="text-sm text-muted-foreground">
            {teachers ? `${teachers.length} staff member(s)` : "Loading..."} — profiles and salary settings
          </p>
        </div>
        <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={openAdd}>
          <UserPlus className="mr-2 h-4 w-4" /> Add Teacher
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by name, subject or employee no..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!teachers ? (
            <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : list.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No teachers found. Add your first teacher.</div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Emp No</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Subject</TableHead>
                    <TableHead className="hidden lg:table-cell">Phone</TableHead>
                    <TableHead>Monthly Salary</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono">{t.empNo}</TableCell>
                      <TableCell className="font-medium">{t.name}</TableCell>
                      <TableCell className="hidden sm:table-cell">{t.subject ? <Badge variant="secondary">{t.subject}</Badge> : "—"}</TableCell>
                      <TableCell className="hidden lg:table-cell text-muted-foreground">{t.phone || "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{rs(t.salary)}</TableCell>
                      <TableCell>
                        <Badge className={t.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : "bg-muted text-muted-foreground"}>
                          {t.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(t)} aria-label={`Edit ${t.name}`}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(t)} aria-label={`Delete ${t.name}`}>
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
            <DialogTitle>{editing ? "Edit Teacher" : "Add Teacher"}</DialogTitle>
            <DialogDescription>{editing ? "Update the teacher's record." : "Register a new staff member and set salary."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Employee No *</Label>
                <Input value={form.empNo} onChange={(e) => setForm({ ...form, empNo: e.target.value })} placeholder="e.g. T-01" />
              </div>
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Ayesha Khan" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="0300-1234567" />
              </div>
              <div className="space-y-1.5">
                <Label>Monthly Salary (Rs.)</Label>
                <Input type="number" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="45000" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="teacher@school.edu" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={save}>
              {saving ? "Saving..." : editing ? "Update" : "Add Teacher"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
