"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import ncsLogo from "@/app/Images/NCS Logo.jpg";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Home,
  Users,
  Receipt,
  UserCog,
  Wallet,
  CalendarCheck,
  ClipboardList,
  Landmark,
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  Menu,
  Search,
  Settings,
  LogOut,
  GraduationCap,
  UserRound,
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
  { id: "dashboard", label: "Dashboard", icon: Home, roles: ["ADMIN", "ACCOUNTANT", "TEACHER"] },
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const { toast } = useToast();
  const searchResults = searchTerm.trim()
    ? visibleModules.filter((m) => m.label.toLowerCase().includes(searchTerm.trim().toLowerCase())).slice(0, 5)
    : [];

  function navigate(id: ModuleId) {
    if (!visibleModules.some((m) => m.id === id)) return;
    setActive(id);
    setMenuOpen(false);
    setSearchOpen(false);
    setSearchTerm("");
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
    const dashboard = (
      <Dashboard
        onNavigate={(m: string) => navigate(m as ModuleId)}
        user={user}
        schoolName={school.schoolName}
        availableModules={visibleModules.map((m) => m.id)}
      />
    );

    switch (active) {
      case "dashboard":
        return dashboard;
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
        return dashboard;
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

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Sidebar */}
        <aside
          className={`${menuOpen ? "block" : "hidden"} lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col w-full ${
            sidebarCollapsed ? "lg:w-[80px]" : "lg:w-[204px]"
          } shrink-0 border-r bg-card print:hidden lg:border-slate-800 lg:bg-gradient-to-b lg:from-[#071a3b] lg:via-[#09224a] lg:to-[#061735] lg:shadow-xl`}
        >
          <div className={`flex shrink-0 border-b lg:border-slate-800/80 ${sidebarCollapsed ? "items-center justify-center p-4" : "flex-col items-center px-3 pb-5 pt-6 text-center"}`}>
            <div className={`overflow-hidden rounded-full bg-white shadow-lg ring-2 ring-white/20 shrink-0 ${sidebarCollapsed ? "h-12 w-12" : "h-[76px] w-[76px]"}`}>
              <Image
                src={ncsLogo}
                alt="National College of Science logo"
                width={80}
                height={80}
                className="h-full w-full object-contain"
              />
            </div>
            {!sidebarCollapsed && (
              <div className="mt-2.5 min-w-0">
                <div className="truncate text-[19px] font-bold leading-tight tracking-tight text-white">{school.schoolName}</div>
                <div className="mt-1 text-[11px] text-slate-300">School Management System</div>
              </div>
            )}
          </div>

          <nav className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-2 py-4" aria-label="Main navigation">
            {visibleModules.map((m) => (
              <button
                key={m.id}
                onClick={() => navigate(m.id)}
                className={
                  active === m.id
                      ? `relative w-full flex items-center rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-3 py-2.5 text-[13px] font-semibold text-white shadow-md shadow-cyan-950/30 ring-1 ring-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09224a] ${sidebarCollapsed ? "justify-center" : "gap-3 text-left"}`
                      : `w-full flex items-center rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09224a] ${sidebarCollapsed ? "justify-center" : "gap-3 text-left"}`
                }
                aria-current={active === m.id ? "page" : undefined}
                aria-label={sidebarCollapsed ? m.label : undefined}
                title={sidebarCollapsed ? m.label : undefined}
              >
                <m.icon className="h-[18px] w-[18px] shrink-0" />
                {!sidebarCollapsed && m.label}
              </button>
            ))}
          </nav>

          {!sidebarCollapsed && (
            <div className="relative mx-3 mb-4 flex shrink-0 items-center gap-2 overflow-hidden rounded-xl border border-cyan-400/30 bg-gradient-to-br from-sky-900 via-blue-900 to-slate-900 px-2.5 py-3">
              <GraduationCap className="relative z-10 h-8 w-8 shrink-0 text-amber-300" />
              <p className="relative z-10 text-[13px] font-semibold italic leading-tight text-cyan-50">
                Better Education
                <span className="block text-cyan-200">Brighter Future</span>
              </p>
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-2 left-[-10%] h-3 w-[120%] rotate-[-5deg] rounded-[50%] bg-gradient-to-r from-cyan-500 via-teal-400 to-sky-500" />
            </div>
          )}

          <div className={`flex shrink-0 items-center border-t border-slate-700/80 px-3 py-3 ${sidebarCollapsed ? "flex-col justify-center gap-2" : "gap-2.5"}`}>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-100 to-slate-300 text-slate-700 shadow-inner">
              <UserRound className="h-6 w-6" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-slate-400">
                  {user.role === "ADMIN" ? "Administrator" : user.role === "ACCOUNTANT" ? "Accountant" : "Teacher"}
                </p>
              </div>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={onLogout}
              title="Sign Out"
              aria-label="Sign out"
              className="h-8 px-2 text-slate-300 hover:bg-slate-800 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09224a]"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </aside>

        {/* Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 hidden h-[68px] shrink-0 items-center gap-4 border-b border-slate-200 bg-white/95 px-5 backdrop-blur lg:flex">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="shrink-0 text-slate-600"
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div className="relative w-full max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && searchResults[0]) navigate(searchResults[0].id);
                  if (event.key === "Escape") setSearchOpen(false);
                }}
                placeholder="Search modules..."
                aria-label="Search modules"
                className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-sky-300 focus:bg-white focus:ring-4 focus:ring-sky-100"
              />
              {searchOpen && searchTerm.trim() && (
                <div className="absolute left-0 right-0 top-12 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                  {searchResults.length ? searchResults.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-sky-50"
                    >
                      <item.icon className="h-4 w-4 text-sky-600" />
                      {item.label}
                    </button>
                  )) : <p className="px-3 py-2 text-sm text-slate-500">No matching modules</p>}
                </div>
              )}
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2">
              <span className="inline-flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm">
                <CalendarDays className="h-4 w-4 text-sky-700" />
                {monthLabel(monthStr())}
              </span>
              {visibleModules.some((m) => m.id === "settings") && (
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  aria-label="Open settings"
                  className="rounded-full border-slate-200 text-slate-600 shadow-sm"
                  onClick={() => navigate("settings")}
                >
                  <Settings className="h-4 w-4" />
                </Button>
              )}
            </div>
          </header>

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

          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-5 lg:p-6">{renderModule()}</main>
          <footer className="mt-auto border-t bg-gradient-to-r from-slate-900 to-slate-950 py-3 text-center text-xs text-slate-400 print:hidden">
            {school.schoolName} &copy; 2026 &mdash; {license.state === "activated" ? "Licensed copy" : "Trial version"} &mdash; Currency: {school.currencySymbol}
          </footer>
        </div>
      </div>
    </div>
  );
}
