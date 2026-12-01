"use client";

// ---------- shared helpers for the School Management System ----------

export async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

export function rs(n: number | null | undefined): string {
  const v = Number(n || 0);
  return `Rs. ${v.toLocaleString("en-PK")}`;
}

export function monthStr(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(m: string): string {
  const [y, mo] = m.split("-").map(Number);
  return new Date(y, mo - 1, 1).toLocaleString("en", { month: "long", year: "numeric" });
}

export function lastMonths(n = 6): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    const m = monthStr(d);
    out.unshift({ value: m, label: monthLabel(m) });
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export type ClassSection = { id: string; name: string; roomNo?: string | null; teacherId?: string | null };
export type Student = {
  id: string;
  rollNo: string;
  name: string;
  fatherName: string;
  phone?: string | null;
  classId?: string | null;
  class?: ClassSection | null;
  monthlyFee: number;
  status: string;
};
export type Teacher = {
  id: string;
  empNo: string;
  name: string;
  subject?: string | null;
  phone?: string | null;
  email?: string | null;
  salary: number;
  status: string;
};

export type AuthUser = {
  id: string;
  username: string;
  name: string;
  role: "ADMIN" | "ACCOUNTANT" | "TEACHER";
};

export type SchoolSettings = {
  schoolName: string;
  schoolAddress: string;
  schoolPhone: string;
  schoolTagline: string;
  currencySymbol: string;
};

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
