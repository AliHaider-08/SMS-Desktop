"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CalendarCheck, Save, CheckCircle2, XCircle, CalendarClock } from "lucide-react";
import { api, todayStr, type ClassSection, type Student, type Teacher } from "@/lib/sms";

type AttRecord = { id: string; status: string; note?: string | null; personId: string };
const STATUSES = [
  { value: "PRESENT", label: "Present", cls: "bg-emerald-600 hover:bg-emerald-700 text-white" },
  { value: "ABSENT", label: "Absent", cls: "bg-rose-600 hover:bg-rose-700 text-white" },
  { value: "LEAVE", label: "Leave", cls: "bg-amber-500 hover:bg-amber-600 text-white" },
];

export default function AttendanceModule() {
  const [type, setType] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [date, setDate] = useState(todayStr());
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [classFilter, setClassFilter] = useState("all");
  const [people, setPeople] = useState<(Student | Teacher)[] | null>(null);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    api<ClassSection[]>("/api/classes").then(setClasses).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setPeople(null);
    try {
      if (type === "TEACHER") {
        const [teachers, recs] = await Promise.all([
          api<Teacher[]>("/api/teachers"),
          api<{ records: AttRecord[] }>(`/api/attendance?date=${date}&type=TEACHER`),
        ]);
        setPeople(teachers.filter((t) => t.status === "ACTIVE"));
        const m: Record<string, string> = {};
        recs.records.forEach((r) => { m[r.personId] = r.status; });
        setMarks(m);
      } else {
        const [students, recs] = await Promise.all([
          api<Student[]>(`/api/students${classFilter !== "all" ? `?classId=${classFilter}` : ""}`),
          api<{ records: AttRecord[] }>(`/api/attendance?date=${date}&type=STUDENT`),
        ]);
        setPeople(students.filter((s) => s.status === "ACTIVE"));
        const m: Record<string, string> = {};
        recs.records.forEach((r) => { m[r.personId] = r.status; });
        setMarks(m);
      }
    } catch {
      setPeople([]);
    }
  }, [type, date, classFilter]);

  useEffect(() => { load(); }, [load]);

  async function save() {
    const entries = (people || [])
      .map((p) => ({ personId: p.id, status: marks[p.id] || "PRESENT" }));
    if (entries.length === 0) return;
    setSaving(true);
    try {
      await api("/api/attendance", { method: "POST", body: JSON.stringify({ date, type, entries }) });
      toast({ title: "Attendance saved", description: `${entries.length} ${type === "STUDENT" ? "students" : "teachers"} marked for ${date}.` });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  const marked = Object.keys(marks).length;
  const present = Object.values(marks).filter((v) => v === "PRESENT").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <CalendarCheck className="h-6 w-6 text-emerald-600" /> Attendance
          </h1>
          <p className="text-sm text-muted-foreground">Daily attendance for students and teachers</p>
        </div>
        <Tabs value={type} onValueChange={(v) => setType(v as "STUDENT" | "TEACHER")}>
          <TabsList>
            <TabsTrigger value="STUDENT">Students</TabsTrigger>
            <TabsTrigger value="TEACHER">Teachers</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-end">
          <div className="space-y-1.5">
            <Label>Date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" />
          </div>
          {type === "STUDENT" && (
            <div className="space-y-1.5">
              <Label>Class</Label>
              <Select value={classFilter} onValueChange={setClassFilter}>
                <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All classes</SelectItem>
                  {classes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <Button variant="outline" onClick={() => { const m: Record<string, string> = {}; (people || []).forEach((p) => (m[p.id] = "PRESENT")); setMarks(m); }}>
            <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" /> Mark All Present
          </Button>
          <Button className="bg-emerald-600 hover:bg-emerald-700 ml-auto" disabled={saving || !people || people.length === 0} onClick={save}>
            <Save className="mr-2 h-4 w-4" /> {saving ? "Saving..." : "Save Attendance"}
          </Button>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-4 items-center text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4" /> {people?.length ?? 0} total</span>
        <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> {present} present</span>
        <span className="flex items-center gap-1.5"><XCircle className="h-4 w-4 text-rose-600" /> {marked - present} absent/leave</span>
      </div>

      <Card>
        <CardContent className="p-0">
          {!people ? (
            <div className="p-4 space-y-3">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : people.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No {type === "STUDENT" ? "students" : "teachers"} found for this selection.
            </div>
          ) : (
            <div className="divide-y max-h-[30rem] overflow-y-auto">
              {people.map((p) => {
                const isStudent = type === "STUDENT";
                const s = p as Student;
                const t = p as Teacher;
                return (
                  <div key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-44 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{p.name}</span>
                        <Badge variant="secondary" className="font-mono">{isStudent ? s.rollNo : t.empNo}</Badge>
                        {marks[p.id] && (
                          <Badge className={
                            marks[p.id] === "PRESENT" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                            : marks[p.id] === "ABSENT" ? "bg-rose-100 text-rose-800 hover:bg-rose-100"
                            : "bg-amber-100 text-amber-800 hover:bg-amber-100"
                          }>{marks[p.id]}</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {isStudent ? `Class ${s.class?.name || "—"} · Father: ${s.fatherName}` : t.subject || "Faculty"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {STATUSES.map((st) => (
                        <Button
                          key={st.value}
                          size="sm"
                          variant={marks[p.id] === st.value ? "default" : "outline"}
                          className={marks[p.id] === st.value ? st.cls : ""}
                          onClick={() => setMarks({ ...marks, [p.id]: st.value })}
                          aria-label={`${st.label} for ${p.name}`}
                        >
                          {st.label}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
