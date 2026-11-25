"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CalendarClock, Settings2, Wand2, Printer, RefreshCw, Clock3, User2 } from "lucide-react";
import { api, type ClassSection } from "@/lib/sms";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type TtConfig = {
  start: string;
  periodMinutes: number;
  periodsPerDay: number;
  breakAfter: number;
  breakMinutes: number;
  days: number;
};

type TtEntry = {
  id: string;
  day: number;
  period: number;
  subject: string;
  teacher?: { name: string } | null;
};

const SUBJECT_COLORS: Record<string, string> = {
  English: "bg-sky-100 text-sky-800 border-sky-200",
  Urdu: "bg-violet-100 text-violet-800 border-violet-200",
  Mathematics: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Science: "bg-teal-100 text-teal-800 border-teal-200",
  Islamiat: "bg-amber-100 text-amber-800 border-amber-200",
  "Social Studies": "bg-rose-100 text-rose-800 border-rose-200",
  Computer: "bg-indigo-100 text-indigo-800 border-indigo-200",
  "Arts & Crafts": "bg-pink-100 text-pink-800 border-pink-200",
};

function subjCls(subject: string): string {
  return SUBJECT_COLORS[subject] || "bg-muted text-foreground border-border";
}

function hhmmToMin(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

function fmt(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// compute the wall-clock time of each period (break inserted after breakAfter)
function periodTimes(cfg: TtConfig): Array<{ from: number; to: number; isBreak?: boolean }> {
  const out: Array<{ from: number; to: number; isBreak?: boolean }> = [];
  let t = hhmmToMin(cfg.start);
  for (let p = 1; p <= cfg.periodsPerDay; p++) {
    out.push({ from: t, to: t + cfg.periodMinutes });
    t += cfg.periodMinutes;
    if (p === cfg.breakAfter && p < cfg.periodsPerDay) {
      out.push({ from: t, to: t + cfg.breakMinutes, isBreak: true });
      t += cfg.breakMinutes;
    }
  }
  return out;
}

export default function TimetableModule() {
  const { toast } = useToast();
  const [classes, setClasses] = useState<ClassSection[] | null>(null);
  const [cfg, setCfg] = useState<TtConfig | null>(null);
  const [form, setForm] = useState({ start: "08:00", periodMinutes: "40", periodsPerDay: "8", breakAfter: "4", breakMinutes: "20", days: "6" });
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [classId, setClassId] = useState("");
  const [entries, setEntries] = useState<TtEntry[] | null>(null);
  const [generatedCount, setGeneratedCount] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const [cls, config, counts] = await Promise.all([
        api<ClassSection[]>("/api/classes"),
        api<TtConfig>("/api/timetable/config"),
        api<Array<{ classId: string; _count: { id: number } }>>("/api/timetable"),
      ]);
      setClasses(cls);
      setCfg(config);
      setForm({
        start: config.start,
        periodMinutes: String(config.periodMinutes),
        periodsPerDay: String(config.periodsPerDay),
        breakAfter: String(config.breakAfter),
        breakMinutes: String(config.breakMinutes),
        days: String(config.days),
      });
      const total = counts.reduce((t, c) => t + c._count.id, 0);
      setGeneratedCount(total || null);
      if (cls.length && !classId) setClassId(cls[0].id);
    } catch {
      setClasses([]);
    }
  }, [classId]);

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  // load class grid whenever class changes
  useEffect(() => {
    if (!classId) return;
    let active = true;
    (async () => {
      try {
        const r = await api<{ entries: TtEntry[] }>(`/api/timetable?classId=${classId}`);
        if (active) setEntries(r.entries);
      } catch {
        if (active) setEntries([]);
      }
    })();
    return () => { active = false; };
  }, [classId]);

  async function saveConfig() {
    setSaving(true);
    try {
      const r = await api<{ config: TtConfig }>("/api/timetable/config", {
        method: "PUT",
        body: JSON.stringify({
          start: form.start,
          periodMinutes: Number(form.periodMinutes),
          periodsPerDay: Number(form.periodsPerDay),
          breakAfter: Number(form.breakAfter),
          breakMinutes: Number(form.breakMinutes),
          days: Number(form.days),
        }),
      });
      setCfg(r.config);
      toast({ title: "Timings saved", description: "Principal's school timings updated." });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function generate() {
    setGenerating(true);
    try {
      const r = await api<{ created: number; skippedSlots: number }>("/api/timetable/generate", { method: "POST" });
      setGeneratedCount(r.created);
      setEntries(null);
      toast({
        title: "Timetable generated",
        description: `${r.created} periods scheduled across all classes${r.skippedSlots ? ` (${r.skippedSlots} slots left free due to conflicts)` : ""}.`,
      });
      // reload current class grid
      if (classId) {
        const rr = await api<{ entries: TtEntry[] }>(`/api/timetable?classId=${classId}`);
        setEntries(rr.entries);
      }
    } catch (e: any) {
      toast({ title: "Generation failed", description: e.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }

  const times = useMemo(() => (cfg ? periodTimes(cfg) : []), [cfg]);

  // grid data: map[day][period] = entry
  const grid = useMemo(() => {
    const m = new Map<number, Map<number, TtEntry>>();
    (entries || []).forEach((e) => {
      if (!m.has(e.day)) m.set(e.day, new Map());
      m.get(e.day)!.set(e.period, e);
    });
    return m;
  }, [entries]);

  const schoolEnd = times.length ? fmt(times[times.length - 1].to) : "—";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <CalendarClock className="h-6 w-6 text-emerald-600" /> Class Timetable
        </h1>
        <p className="text-sm text-muted-foreground">
          Principal sets school timings &amp; break, then generate the whole school&apos;s clash-free timetable
        </p>
      </div>

      {/* principal settings + generate */}
      <Card className="border-border/60">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-emerald-600" /> Principal&apos;s School Timings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <div className="space-y-1.5">
              <Label>School Starts</Label>
              <Input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Period Duration (min)</Label>
              <Input type="number" min="15" value={form.periodMinutes} onChange={(e) => setForm({ ...form, periodMinutes: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Periods / Day</Label>
              <Input type="number" min="1" max="10" value={form.periodsPerDay} onChange={(e) => setForm({ ...form, periodsPerDay: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Break After Period</Label>
              <Input type="number" min="1" value={form.breakAfter} onChange={(e) => setForm({ ...form, breakAfter: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Break Duration (min)</Label>
              <Input type="number" min="5" value={form.breakMinutes} onChange={(e) => setForm({ ...form, breakMinutes: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Days / Week</Label>
              <Select value={form.days} onValueChange={(v) => setForm({ ...form, days: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[5, 6].map((d) => <SelectItem key={d} value={String(d)}>{d === 5 ? "Mon – Fri (5)" : "Mon – Sat (6)"}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" disabled={saving} onClick={saveConfig}>
              <Clock3 className="mr-2 h-4 w-4" /> {saving ? "Saving..." : "Save Timings"}
            </Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={generating} onClick={generate}>
              {generating ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
              {generating ? "Generating..." : "Auto-Generate Timetable"}
            </Button>
            {generatedCount != null && (
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                {generatedCount} periods scheduled
              </Badge>
            )}
            {cfg && (
              <span className="text-xs text-muted-foreground">
                {cfg.start} – {schoolEnd} · {cfg.periodMinutes} min periods · {cfg.breakMinutes} min break after P{cfg.breakAfter}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* class selector */}
      <Card className="border-border/60">
        <CardContent className="p-4 flex flex-wrap items-center gap-3">
          <div className="space-y-1.5">
            <Label>Class</Label>
            <Select value={classId} onValueChange={setClassId}>
              <SelectTrigger className="w-48"><SelectValue placeholder="Select class" /></SelectTrigger>
              <SelectContent>
                {(classes || []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {entries && entries.length > 0 && (
            <Button variant="outline" className="ml-auto" onClick={() => window.print()}>
              <Printer className="mr-2 h-4 w-4" /> Print Timetable
            </Button>
          )}
        </CardContent>
      </Card>

      {/* timetable grid */}
      {!classes ? (
        <div className="space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : classes.length === 0 ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">No classes found.</CardContent></Card>
      ) : !cfg ? null : entries === null ? (
        <Card><CardContent className="p-10 text-center text-sm text-muted-foreground">Select a class.</CardContent></Card>
      ) : entries.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            No timetable generated yet. Set the school timings above and click <b>Auto-Generate Timetable</b>.
          </CardContent>
        </Card>
      ) : (
        <Card id="print-area">
          <CardHeader className="pb-2">
            <div className="hidden print:block text-center border-b pb-3 mb-3">
              <h2 className="text-xl font-bold">School Manager — The Educators</h2>
              <p className="text-sm mt-1">Class Timetable — {(classes || []).find((c) => c.id === classId)?.name}</p>
            </div>
            <CardTitle className="text-base flex items-center gap-2">
              Timetable — {(classes || []).find((c) => c.id === classId)?.name}
              <Badge variant="secondary">{cfg.days} days · {cfg.periodsPerDay} periods</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Time</TableHead>
                    {Array.from({ length: cfg.days }, (_, i) => (
                      <TableHead key={i} className="text-center">{DAY_NAMES[i]}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {times.map((t) => {
                    if (t.isBreak) {
                      return (
                        <TableRow key={`b${t.from}`} className="bg-amber-50/60">
                          <TableCell className="font-mono text-xs text-amber-800 whitespace-nowrap">
                            {fmt(t.from)} – {fmt(t.to)}
                          </TableCell>
                          {Array.from({ length: cfg.days }, (_, i) => (
                            <TableCell key={i} className="text-center text-xs font-semibold text-amber-800 tracking-widest">
                              BREAK
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    }
                    const p = times.filter((x) => !x.isBreak).indexOf(t) + 1;
                    return (
                      <TableRow key={`p${p}`}>
                        <TableCell className="font-mono text-xs whitespace-nowrap">
                          <span className="font-semibold">P{p}</span>
                          <span className="block text-muted-foreground">{fmt(t.from)} – {fmt(t.to)}</span>
                        </TableCell>
                        {Array.from({ length: cfg.days }, (_, d) => {
                          const e = grid.get(d + 1)?.get(p);
                          return (
                            <TableCell key={d} className="text-center">
                              {e ? (
                                <div className={`rounded-lg border px-2 py-1.5 ${subjCls(e.subject)}`}>
                                  <div className="text-xs font-semibold leading-tight">{e.subject}</div>
                                  <div className="text-[10px] opacity-80 flex items-center justify-center gap-0.5 mt-0.5">
                                    <User2 className="h-2.5 w-2.5 inline" />
                                    {e.teacher?.name ? e.teacher.name.split("(")[0].trim() : "—"}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <p className="px-4 py-3 text-xs text-muted-foreground">
              A teacher never has two classes in the same period, and no subject repeats in a class on the same day.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
