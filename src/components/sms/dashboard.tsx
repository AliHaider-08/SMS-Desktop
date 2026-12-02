"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  Clock3,
  CreditCard,
  GraduationCap,
  Landmark,
  Receipt,
  School,
  TrendingDown,
  TrendingUp,
  UserPlus,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { api, monthLabel, rs, type AuthUser } from "@/lib/sms";

type EnrollmentPoint = { month: string; count: number };
type ScheduleEntry = {
  id: string;
  period: number;
  subject: string;
  className: string;
  teacherName: string | null;
};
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
  attendanceToday: { total: number; present: number; absent: number; leave: number };
  enrollmentByMonth: EnrollmentPoint[];
  todaySchedule: ScheduleEntry[];
};
type AuditEntry = {
  id: string;
  username: string | null;
  action: string;
  entity: string;
  details: string | null;
  createdAt: string;
};
type QuickAction = {
  id: string;
  label: string;
  description: string;
  icon: typeof Users;
  color: string;
};

const QUICK_ACTIONS: QuickAction[] = [
  { id: "students", label: "Add Student", description: "Student records", icon: UserPlus, color: "bg-sky-50 text-sky-600" },
  { id: "fees", label: "Collect Fees", description: "Fee payments", icon: CreditCard, color: "bg-emerald-50 text-emerald-600" },
  { id: "attendance", label: "Attendance", description: "Mark attendance", icon: CalendarCheck, color: "bg-violet-50 text-violet-600" },
  { id: "exams", label: "Exams", description: "Marks & results", icon: ClipboardList, color: "bg-amber-50 text-amber-600" },
  { id: "timetable", label: "Timetable", description: "Class schedule", icon: BookOpen, color: "bg-cyan-50 text-cyan-600" },
  { id: "expenses", label: "Accounts", description: "Income & expenses", icon: Landmark, color: "bg-rose-50 text-rose-600" },
];

function monthShort(value: string) {
  const [year, month] = value.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleString("en", { month: "short" });
}

function timeAgo(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function Dashboard({
  onNavigate,
  user,
  schoolName,
  availableModules,
}: {
  onNavigate: (module: string) => void;
  user: AuthUser;
  schoolName: string;
  availableModules: readonly string[];
}) {
  const [data, setData] = useState<Dash | null>(null);
  const [activities, setActivities] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activitiesLoading, setActivitiesLoading] = useState(user.role === "ADMIN");
  const [error, setError] = useState<string | null>(null);
  const [activitiesError, setActivitiesError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const isAdmin = user.role === "ADMIN";

  useEffect(() => {
    let active = true;

    api<Dash>("/api/dashboard")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load dashboard data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    if (isAdmin) {
      api<AuditEntry[]>("/api/audit")
        .then((result) => {
          if (active) setActivities(result.slice(0, 4));
        })
        .catch((cause: unknown) => {
          if (active) setActivitiesError(cause instanceof Error ? cause.message : "Could not load recent activity.");
        })
        .finally(() => {
          if (active) setActivitiesLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [isAdmin, retryKey]);

  const chart = useMemo(() => {
    if (!data) return null;
    const values = data.enrollmentByMonth.map((point) => point.count);
    const max = Math.max(5, ...values);
    const points = values.map((value, index) => ({
      x: 48 + (index * 640) / Math.max(1, values.length - 1),
      y: 160 - (value / max) * 126,
      value,
    }));
    const line = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
    const area = `${line} L 688 164 L 48 164 Z`;
    return { points, line, area, max };
  }, [data]);

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[...Array(4)].map((_, index) => <Skeleton key={index} className="h-28 rounded-2xl" />)}
        </div>
        <div className="grid gap-4 xl:grid-cols-12">
          <Skeleton className="h-72 rounded-2xl xl:col-span-7" />
          <Skeleton className="h-72 rounded-2xl xl:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !data || !chart) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
        <p className="font-semibold text-slate-900">Dashboard could not load</p>
        <p className="mt-1 text-sm text-slate-500">{error || "No dashboard data was returned."}</p>
        <Button
          className="mt-4 bg-emerald-600 hover:bg-emerald-700"
          onClick={() => {
            setError(null);
            setActivitiesError(null);
            setActivitiesLoading(isAdmin);
            setLoading(true);
            setRetryKey((key) => key + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const attendancePercent = data.attendanceToday.total
    ? Math.round((data.attendanceToday.present / data.attendanceToday.total) * 100)
    : 0;
  const attendanceBackground = `conic-gradient(#14b8a6 ${attendancePercent}%, #e2e8f0 ${attendancePercent}% 100%)`;
  const quickActions = QUICK_ACTIONS.filter((action) => availableModules.includes(action.id));
  const statCards = [
    {
      label: "Active Students",
      value: String(data.activeStudents),
      note: `${data.students} enrolled · ${data.classes} classes`,
      icon: Users,
      color: "bg-sky-500",
      tint: "bg-sky-50 text-sky-600",
      nav: "students",
    },
    {
      label: "Fee Collected",
      value: rs(data.feeCollected),
      note: `${data.feeDefaulters} unpaid challans`,
      icon: Receipt,
      color: "bg-emerald-500",
      tint: "bg-emerald-50 text-emerald-600",
      nav: "fees",
    },
    {
      label: "Fee Pending",
      value: rs(data.feePending),
      note: `of ${rs(data.feeBilled)} billed`,
      icon: TrendingDown,
      color: "bg-orange-500",
      tint: "bg-orange-50 text-orange-600",
      nav: "fees",
    },
    {
      label: "Teachers",
      value: String(data.teachers),
      note: `${rs(data.salaryPaid)} salary paid`,
      icon: UserRound,
      color: "bg-violet-500",
      tint: "bg-violet-50 text-violet-600",
      nav: "teachers",
    },
  ];
  const moneyRows = [
    { label: "Fee income", value: data.feeCollected, color: "bg-emerald-500" },
    { label: "Salaries paid", value: data.salaryPaid, color: "bg-sky-500" },
    { label: "Other expenses", value: data.expenseTotal, color: "bg-orange-400" },
  ];
  const maxMoney = Math.max(1, ...moneyRows.map((row) => row.value));

  return (
    <div className="space-y-4 sm:space-y-5">
      <section className="relative isolate overflow-hidden rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-100 via-white to-cyan-100 px-5 py-5 shadow-sm sm:px-7 sm:py-6">
        <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full bg-white/50 blur-2xl" />
        <div className="absolute -bottom-16 right-1/4 h-36 w-72 rounded-full bg-cyan-200/40 blur-xl" />
        <div className="relative z-10 flex min-h-24 items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-sky-700 shadow-sm sm:flex">
              <GraduationCap className="h-10 w-10" />
            </div>
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">
                {new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Welcome back, <span className="text-teal-600">{firstName}!</span>
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Manage {schoolName || "your school"} efficiently and achieve greater success.
              </p>
            </div>
          </div>
          <div className="absolute -right-2 bottom-0 hidden text-sky-700/25 md:block lg:right-8">
            <School className="h-28 w-28" strokeWidth={1.2} />
          </div>
        </div>
        <div className="absolute bottom-0 left-0 h-1 w-full bg-gradient-to-r from-sky-400 via-teal-400 to-emerald-400" />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="School overview">
        {statCards.map((stat) => (
          <button
            type="button"
            key={stat.label}
            onClick={() => onNavigate(stat.nav)}
            disabled={!availableModules.includes(stat.nav)}
            className={`group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition sm:p-5 ${
              availableModules.includes(stat.nav) ? "hover:-translate-y-0.5 hover:shadow-lg" : "cursor-default"
            }`}
          >
            <div className={`absolute bottom-0 left-0 h-1 w-full ${stat.color}`} />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-500">{stat.label}</p>
                <p className="mt-2 truncate text-2xl font-bold tracking-tight text-slate-900" title={stat.value}>{stat.value}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{stat.note}</p>
              </div>
              <div className={`rounded-xl p-3 ${stat.tint}`}>
                <stat.icon className="h-5 w-5" />
              </div>
            </div>
            <span className="sr-only">Open related module</span>
          </button>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 xl:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-sky-50 p-2 text-sky-700"><TrendingUp className="h-4 w-4" /></div>
              <div>
                <h2 className="font-semibold text-slate-900">Student Enrollment Overview</h2>
                <p className="text-xs text-slate-500">New students added by month</p>
              </div>
            </div>
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              {new Date().getFullYear()}
            </span>
          </div>
          <div className="overflow-hidden">
            <svg
              viewBox="0 0 720 205"
              className="h-48 w-full"
              role="img"
              aria-label={`Monthly student enrollment for ${new Date().getFullYear()}`}
            >
              <defs>
                <linearGradient id="enrollment-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 1, 2, 3, 4].map((tick) => {
                const y = 34 + tick * 32;
                return (
                  <g key={tick}>
                    <line x1="48" x2="688" y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="3 5" />
                    <text x="35" y={y + 4} textAnchor="end" fill="#64748b" fontSize="11">
                      {Math.round((chart.max * (4 - tick)) / 4)}
                    </text>
                  </g>
                );
              })}
              <path d={chart.area} fill="url(#enrollment-area)" />
              <path d={chart.line} fill="none" stroke="#0faaa6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              {chart.points.map((point, index) => (
                <g key={data.enrollmentByMonth[index].month}>
                  <circle cx={point.x} cy={point.y} r="4.5" fill="white" stroke="#0faaa6" strokeWidth="2.5">
                    <title>{`${monthLabel(data.enrollmentByMonth[index].month)}: ${point.value} students`}</title>
                  </circle>
                  <text x={point.x} y="190" textAnchor="middle" fill="#64748b" fontSize="10">
                    {monthShort(data.enrollmentByMonth[index].month)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 xl:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-700"><CalendarCheck className="h-4 w-4" /></div>
              <div>
                <h2 className="font-semibold text-slate-900">Attendance Overview</h2>
                <p className="text-xs text-slate-500">Today</p>
              </div>
            </div>
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">Today</span>
          </div>
          <div className="flex flex-col items-center justify-center gap-5 py-2 sm:flex-row">
            <div
              className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full"
              style={{ background: attendanceBackground }}
              role="img"
              aria-label={`${attendancePercent}% attendance present`}
            >
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white shadow-inner">
                <span className="text-2xl font-bold text-slate-900">{attendancePercent}%</span>
                <span className="text-xs text-slate-500">Present</span>
              </div>
            </div>
            <div className="w-full space-y-3 sm:max-w-44">
              {[
                { label: "Present", value: data.attendanceToday.present, color: "bg-emerald-500" },
                { label: "Absent", value: data.attendanceToday.absent, color: "bg-rose-500" },
                { label: "Leave", value: data.attendanceToday.leave, color: "bg-sky-500" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                    {item.label}
                  </span>
                  <span className="font-semibold text-slate-900">{item.value}</span>
                </div>
              ))}
              <p className="border-t pt-2 text-xs text-slate-500">{data.attendanceToday.total} records marked</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-center text-sm font-medium text-emerald-800">
            {data.attendanceToday.total ? "Attendance recorded for today" : "No attendance has been marked today"}
          </div>
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 xl:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-indigo-50 p-2 text-indigo-700"><Clock3 className="h-4 w-4" /></div>
              <h2 className="font-semibold text-slate-900">Today&apos;s Timetable</h2>
            </div>
            {availableModules.includes("timetable") && (
              <button onClick={() => onNavigate("timetable")} className="text-xs font-semibold text-sky-700 hover:text-sky-900">
                View all <ArrowRight className="ml-1 inline h-3 w-3" />
              </button>
            )}
          </div>
          {data.todaySchedule.length ? (
            <div className="divide-y divide-slate-100">
              {data.todaySchedule.slice(0, 4).map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 py-3 first:pt-1">
                  <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-sky-50 px-2 text-xs font-bold text-sky-700">
                    {entry.period}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{entry.subject}</p>
                    <p className="truncate text-xs text-slate-500">{entry.className}{entry.teacherName ? ` · ${entry.teacherName}` : ""}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex min-h-32 flex-col items-center justify-center text-center">
              <BookOpen className="mb-2 h-7 w-7 text-slate-300" />
              <p className="text-sm font-medium text-slate-600">No classes scheduled today</p>
              <p className="mt-1 text-xs text-slate-400">Add entries in Timetable to see them here.</p>
            </div>
          )}
        </article>

        {isAdmin ? (
          <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 xl:col-span-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-teal-50 p-2 text-teal-700"><Activity className="h-4 w-4" /></div>
                <h2 className="font-semibold text-slate-900">Recent Activities</h2>
              </div>
              {availableModules.includes("settings") && (
                <button onClick={() => onNavigate("settings")} className="text-xs font-semibold text-sky-700 hover:text-sky-900">
                  View all <ArrowRight className="ml-1 inline h-3 w-3" />
                </button>
              )}
            </div>
            {activitiesLoading ? (
              <div className="space-y-3 py-2">
                {[...Array(3)].map((_, index) => <Skeleton key={index} className="h-10" />)}
              </div>
            ) : activitiesError ? (
              <p className="py-8 text-center text-sm text-rose-600">{activitiesError}</p>
            ) : activities.length ? (
              <div className="divide-y divide-slate-100">
                {activities.map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3 py-3 first:pt-1">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                      <Activity className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {activity.details || activity.action.replace(/_/g, " ")}
                      </p>
                      <p className="truncate text-xs text-slate-500">{activity.username || activity.entity}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(activity.createdAt)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex min-h-32 flex-col items-center justify-center text-center">
                <Activity className="mb-2 h-7 w-7 text-slate-300" />
                <p className="text-sm font-medium text-slate-600">No recent activity yet</p>
              </div>
            )}
          </article>
        ) : (
          <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 xl:col-span-5">
            <div className="mb-4 flex items-center gap-2">
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700"><Wallet className="h-4 w-4" /></div>
              <h2 className="font-semibold text-slate-900">Monthly Money Flow</h2>
            </div>
            <div className="space-y-4">
              {moneyRows.map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="text-slate-500">{row.label}</span>
                    <span className="font-semibold text-slate-800">{rs(row.value)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${(row.value / maxMoney) * 100}%` }} />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="text-slate-500">Net position</span>
                <span className={`font-bold ${data.netPosition >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{rs(data.netPosition)}</span>
              </div>
            </div>
          </article>
        )}

        <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5 xl:col-span-3">
          <div className="mb-3 flex items-center gap-2">
            <div className="rounded-lg bg-sky-50 p-2 text-sky-700"><ArrowRight className="h-4 w-4" /></div>
            <h2 className="font-semibold text-slate-900">Quick Access</h2>
          </div>
          {quickActions.length ? (
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map((action) => (
                <button
                  type="button"
                  key={action.id}
                  onClick={() => onNavigate(action.id)}
                  className="flex min-h-24 flex-col items-start justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left transition hover:border-sky-200 hover:bg-sky-50"
                >
                  <span className={`rounded-lg p-2 ${action.color}`}><action.icon className="h-4 w-4" /></span>
                  <span>
                    <span className="block text-xs font-semibold text-slate-800">{action.label}</span>
                    <span className="mt-0.5 block text-[10px] text-slate-500">{action.description}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">No quick actions available for your role.</p>
          )}
        </article>
      </section>

      {isAdmin && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-amber-50 p-2 text-amber-700"><Wallet className="h-4 w-4" /></div>
            <div>
              <h2 className="font-semibold text-slate-900">Monthly Financial Summary</h2>
              <p className="text-xs text-slate-500">{monthLabel(data.month)}</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
            data.netPosition >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
          }`}>
            {data.netPosition >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            Net {rs(data.netPosition)}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Fee income", value: data.feeCollected, icon: Receipt, color: "text-emerald-600" },
            { label: "Salary paid", value: data.salaryPaid, icon: Wallet, color: "text-sky-600" },
            { label: "Other expenses", value: data.expenseTotal, icon: Landmark, color: "text-orange-600" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
              <item.icon className={`h-5 w-5 ${item.color}`} />
              <div>
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="font-semibold text-slate-900">{rs(item.value)}</p>
              </div>
            </div>
          ))}
        </div>
        </section>
      )}
    </div>
  );
}
