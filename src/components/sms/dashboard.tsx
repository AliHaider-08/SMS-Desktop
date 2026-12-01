"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Users, Receipt, Wallet, Landmark, TrendingUp, TrendingDown, CalendarCheck } from "lucide-react";
import { api, rs, monthLabel } from "@/lib/sms";

type Dash = {
  month: string;
  students: number;
  activeStudents: number;
  teachers: number;
  classes: number;
  feeCollected: number;
  feeBilled: number;
  feePending: number;
  feeDefaulters: number;
  salaryPaid: number;
  salaryPending: number;
  expenseTotal: number;
  netPosition: number;
  attendanceToday: { total: number; present: number };
};

export default function Dashboard({ onNavigate }: { onNavigate: (m: string) => void }) {
  const [data, setData] = useState<Dash | null>(null);

  useEffect(() => {
    api<Dash>("/api/dashboard").then(setData).catch(() => setData(null));
  }, []);

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: "Active Students",
      value: String(data.activeStudents),
      sub: `${data.students} total, ${data.classes} classes`,
      icon: Users,
      color: "text-emerald-600 bg-emerald-100",
      nav: "students",
    },
    {
      label: "Fee Collected",
      value: rs(data.feeCollected),
      sub: `of ${rs(data.feeBilled)} billed`,
      icon: Receipt,
      color: "text-teal-600 bg-teal-100",
      nav: "fees",
    },
    {
      label: "Fee Pending",
      value: rs(data.feePending),
      sub: `${data.feeDefaulters} unpaid challans`,
      icon: TrendingDown,
      color: "text-rose-600 bg-rose-100",
      nav: "fees",
    },
    {
      label: "Teachers",
      value: String(data.teachers),
      sub: `${rs(data.salaryPaid)} salary paid`,
      icon: Wallet,
      color: "text-amber-600 bg-amber-100",
      nav: "teachers",
    },
    {
      label: "Salary Pending",
      value: rs(data.salaryPending),
      sub: "this month",
      icon: Wallet,
      color: "text-orange-600 bg-orange-100",
      nav: "salaries",
    },
    {
      label: "Expenses",
      value: rs(data.expenseTotal),
      sub: "this month",
      icon: Landmark,
      color: "text-red-600 bg-red-100",
      nav: "expenses",
    },
    {
      label: "Net Position",
      value: rs(data.netPosition),
      sub: data.netPosition >= 0 ? "income exceeds outgo" : "outgo exceeds income",
      icon: data.netPosition >= 0 ? TrendingUp : TrendingDown,
      color: data.netPosition >= 0 ? "text-emerald-600 bg-emerald-100" : "text-rose-600 bg-rose-100",
      nav: "expenses",
    },
    {
      label: "Attendance Today",
      value: `${data.attendanceToday.present}/${data.attendanceToday.total}`,
      sub: data.attendanceToday.total ? `${Math.round((data.attendanceToday.present / Math.max(1, data.attendanceToday.total)) * 100)}% present` : "not marked yet",
      icon: CalendarCheck,
      color: "text-cyan-700 bg-cyan-100",
      nav: "attendance",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-slate-900 via-emerald-800 to-teal-700 bg-clip-text text-transparent">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview for {monthLabel(data.month)}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="hover:shadow-lg hover:-translate-y-0.5 transition-all border-border/60">
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                  <p className="text-2xl font-bold truncate" title={s.value}>{s.value}</p>
                  <p className="text-xs text-muted-foreground truncate">{s.sub}</p>
                </div>
                <div className={`rounded-lg p-2.5 ${s.color} shrink-0`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
              <Button variant="ghost" size="sm" className="mt-3 h-7 text-xs text-emerald-700 hover:text-emerald-800 px-0" onClick={() => onNavigate(s.nav)}>
                Open module →
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Monthly Money Flow — {monthLabel(data.month)}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              { label: "Fee Income (collected)", value: data.feeCollected, cls: "bg-emerald-500" },
              { label: "Salary Paid", value: data.salaryPaid, cls: "bg-amber-500" },
              { label: "Other Expenses", value: data.expenseTotal, cls: "bg-rose-500" },
            ].map((row) => {
              const max = Math.max(data.feeCollected, data.salaryPaid, data.expenseTotal, 1);
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="font-semibold">{rs(row.value)}</span>
                  </div>
                  <div className="h-3 rounded-full bg-muted overflow-hidden">
                    <div className={`h-full rounded-full ${row.cls} transition-all`} style={{ width: `${(row.value / max) * 100}%` }} />
                  </div>
                </div>
              );
            })}
            <div className="flex justify-between rounded-lg border bg-muted/40 px-4 py-3 text-sm font-medium">
              <span>Net Position (income − salary − expenses)</span>
              <span className={data.netPosition >= 0 ? "text-emerald-700" : "text-rose-700"}>{rs(data.netPosition)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
