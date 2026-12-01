"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  Receipt,
  UserCog,
  Wallet,
  CalendarCheck,
  ClipboardList,
  Landmark,
  AlertTriangle,
  CalendarClock,
  Settings,
  LogOut,
} from "lucide-react";
import { api, monthLabel, monthStr, type AuthUser, type SchoolSettings } from "@/lib/sms";
import type { LicenseInfo } from "./license-gate";
import Dashboard from "./dashboard";
import StudentsModule from "./students";
import FeesModule from "./fees";
import TeachersModule from "./teachers";
import SalariesModule from "./salaries";
import AttendanceModule from "./attendance";
import ExamsModule from "./exams";
import ExpensesModule from "./expenses";
import TimetableModule from "./timetable";
import SettingsModule from "./settings";

const MODULES = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "ACCOUNTANT", "TEACHER"] },
  { id: "students", label: "Students", icon: Users, roles: ["ADMIN", "ACCOUNTANT", "TEACHER"] },
  { id: "fees", label: "Student Fees", icon: Receipt, roles: ["ADMIN", "ACCOUNTANT"] },
  { id: "teachers", label: "Teachers", icon: UserCog, roles: ["ADMIN"] },
  { id: "salaries", label: "Teacher Salaries", icon: Wallet, roles: ["ADMIN", "ACCOUNTANT"] },
  { id: "attendance", label: "Attendance", icon: CalendarCheck, roles: ["ADMIN", "TEACHER"] },
  { id: "exams", label: "Exams & Results", icon: ClipboardList, roles: ["ADMIN", "TEACHER"] },
  { id: "timetable", label: "Timetable", icon: CalendarClock, roles: ["ADMIN", "TEACHER"] },
  { id: "expenses", label: "Expenses & Accounts", icon: Landmark, roles: ["ADMIN", "ACCOUNTANT"] },
  { id: "settings", label: "Settings & Admin", icon: Settings, roles: ["ADMIN"] },
] as const;

type ModuleId = (typeof MODULES)[number]["id"];

export default function AppShell({
  license: initial,
  user,
  school,
  onSchoolUpdate,
  onLogout,
}: {
  license: LicenseInfo;
  user: AuthUser;
  school: SchoolSettings;
  onSchoolUpdate: (s: SchoolSettings) => void;
  onLogout: () => void;
}) {
  const visibleModules = useMemo(
    () => MODULES.filter((m) => (m.roles as readonly string[]).includes(user.role)),
    [user.role]
  );

  const [active, setActive] = useState<ModuleId>(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab") as ModuleId | null;
      if (tab && visibleModules.some((m) => m.id === tab)) return tab;
    }
    return "dashboard";
  });

  const [license, setLicense] = useState(initial);
  const [menuOpen, setMenuOpen] = useState(false);
  const { toast } = useToast();

  function navigate(id: ModuleId) {
    if (!visibleModules.some((m) => m.id === id)) return;
    setActive(id);
    setMenuOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", id);
      window.history.replaceState({}, "", url.toString());
    }
  }

  // poll license status — if trial expires while using the app, lock it
  useEffect(() => {
    const iv = setInterval(async () => {
      try {
        const status = await api<LicenseInfo>("/api/license");
        setLicense(status);
      } catch {
        /* ignore */
      }
    }, 60_000);
    return () => clearInterval(iv);
  }, []);

  if (license.state !== "trial" && license.state !== "activated") {
    return null;
  }

  const trialPct =
    license.state === "trial" && license.trialDaysLeft != null
      ? (license.trialDaysLeft / (license.trialDays || 3)) * 100
      : 0;

  function renderModule() {
    switch (active) {
      case "dashboard":
        return <Dashboard onNavigate={(m: string) => navigate(m as ModuleId)} />;
      case "students":
        return <StudentsModule />;
      case "fees":
        return <FeesModule />;
      case "teachers":
        return <TeachersModule />;
      case "salaries":
        return <SalariesModule />;
      case "attendance":
        return <AttendanceModule />;
      case "exams":
        return <ExamsModule />;
      case "timetable":
        return <TimetableModule />;
      case "expenses":
        return <ExpensesModule />;
      case "settings":
        return <SettingsModule school={school} onSchoolUpdate={onSchoolUpdate} />;
      default:
        return <Dashboard onNavigate={() => {}} />;
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-emerald-50/40 to-slate-100">
      {/* Trial banner */}
      {license.state === "trial" && (
        <div className="border-b border-amber-200 bg-amber-100/70 print:hidden">
          <div className="container mx-auto max-w-7xl px-4 py-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium text-amber-900">
              <AlertTriangle className="h-4 w-4" />
              Free Trial — {license.trialDaysLeft} day{license.trialDaysLeft === 1 ? "" : "s"} left
            </span>
            <Progress value={trialPct} className="h-2 w-40 bg-amber-200 [&>div]:bg-amber-500" />
            <span className="text-amber-800 hidden sm:block">
              Enter your product key anytime to unlock the software permanently.
            </span>
            <Button
              size="sm"
              className="ml-auto h-7 bg-emerald-600 hover:bg-emerald-700 text-xs"
              onClick={async () => {
                const k = window.prompt("Enter your product key:");
                if (!k) return;
                try {
                  const res = await api<{ message?: string }>("/api/license", {
                    method: "POST",
                    body: JSON.stringify({ action: "activate", key: k }),
                  });
                  toast({ title: "Product activated", description: res.message || "License activated successfully." });
                  const status = await api<LicenseInfo>("/api/license");
                  setLicense(status);
                } catch (e: unknown) {
                  toast({
                    title: "Invalid key",
                    description: e instanceof Error ? e.message : "Error",
                    variant: "destructive",
                  });
                }
              }}
            >
              Enter Product Key
            </Button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside
          className={`${menuOpen ? "block" : "hidden"} lg:flex lg:flex-col w-full lg:w-64 shrink-0 border-r bg-card lg:h-auto print:hidden lg:bg-gradient-to-b lg:from-slate-900 lg:to-slate-950 lg:border-slate-800 lg:shadow-xl`}
        >
          <div className="p-4 flex items-center gap-3 border-b lg:border-slate-800">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="font-bold leading-tight lg:text-white truncate">{school.schoolName}</div>
              <div className="text-[11px] text-muted-foreground lg:text-emerald-400/80">
                {license.state === "activated" ? "Licensed" : "Trial version"}
              </div>
            </div>
          </div>

          <nav className="p-3 space-y-1 flex-1" aria-label="Main navigation">
            {visibleModules.map((m) => (
              <button
                key={m.id}
                onClick={() => navigate(m.id)}
                className={
                  active === m.id
                    ? "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-left bg-emerald-600 text-white lg:bg-gradient-to-r lg:from-emerald-600 lg:to-teal-600 lg:shadow-md lg:shadow-emerald-600/25"
                    : "w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-left text-muted-foreground hover:bg-muted hover:text-foreground lg:hover:bg-slate-800/70 lg:hover:text-white"
                }
                aria-current={active === m.id ? "page" : undefined}
              >
                <m.icon className="h-4 w-4 shrink-0" />
                {m.label}
              </button>
            ))}
          </nav>

          <div className="p-4 border-t text-xs text-muted-foreground lg:border-slate-800 lg:text-slate-400 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium text-foreground lg:text-white truncate">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-emerald-600 lg:text-emerald-400">{user.role}</p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={onLogout}
                title="Sign Out"
                className="h-8 px-2 lg:text-slate-300 lg:hover:text-white lg:hover:bg-slate-800"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
            <div className="hidden lg:block pt-1 border-t border-slate-800">
              <p>
                Month: <span className="font-medium text-emerald-300">{monthLabel(monthStr())}</span>
              </p>
              <p className="mt-0.5">Currency: {school.currencySymbol}</p>
            </div>
          </div>
        </aside>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Mobile top bar */}
          <div className="lg:hidden flex items-center justify-between border-b bg-card px-4 py-2 sticky top-0 z-10 print:hidden">
            <button
              className="text-sm font-medium px-3 py-1.5 rounded-md border"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              ☰ Menu
            </button>
            <span className="font-bold text-sm truncate px-2">{school.schoolName}</span>
            <div className="flex items-center gap-2">
              {license.state === "activated" ? (
                <Badge className="bg-emerald-600 hover:bg-emerald-600">Licensed</Badge>
              ) : (
                <Badge variant="outline" className="text-amber-700 border-amber-300">
                  Trial
                </Badge>
              )}
              <Button size="sm" variant="ghost" onClick={onLogout} className="h-8 px-2" aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <main className="p-4 sm:p-6 max-w-7xl w-full mx-auto">{renderModule()}</main>
        </div>
      </div>

      <footer className="mt-auto border-t bg-gradient-to-r from-slate-900 to-slate-950 py-3 text-center text-xs text-slate-400 print:hidden">
        {school.schoolName} &copy; 2026 &mdash; {license.state === "activated" ? "Licensed copy" : "Trial version"} &mdash; Currency: {school.currencySymbol}
      </footer>
    </div>
  );
}
