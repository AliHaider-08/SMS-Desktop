"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { KeyRound, Sparkles, ShieldCheck, AlertTriangle, Copy, Check } from "lucide-react";
import { api } from "@/lib/sms";

export type LicenseInfo = {
  state: "none" | "trial" | "activated" | "locked";
  trialDaysLeft: number | null;
  trialDays: number;
  expiresAt: string | null;
  machineId?: string;
};

export default function LicenseGate({
  machineId,
  onLicensed,
}: {
  machineId?: string;
  onLicensed: (info: LicenseInfo) => void;
}) {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function startTrial() {
    setBusy(true);
    setError("");
    try {
      await api("/api/license", { method: "POST", body: JSON.stringify({ action: "start-trial" }) });
      const status = await api<LicenseInfo>("/api/license");
      onLicensed(status);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function activate() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ ok: boolean; message?: string }>("/api/license", {
        method: "POST",
        body: JSON.stringify({ action: "activate", key }),
      });
      const status = await api<LicenseInfo>("/api/license");
      onLicensed(status);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const locked = null; // gate works for both first-run and locked states

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-emerald-50 via-white to-teal-50">
      <main className="flex-1 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-8 items-center">
          {/* Left: branding */}
          <div className="text-center lg:text-left space-y-6">
            <div className="inline-flex items-center gap-3">
              <div className="h-14 w-14 overflow-hidden rounded-2xl bg-white shadow-lg">
                <Image
                  src="/ncs-logo.jpg"
                  alt="National College of Science logo"
                  width={56}
                  height={56}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">School Manager</h1>
                <p className="text-sm text-muted-foreground">Complete School Management System</p>
              </div>
            </div>

            <div className="space-y-3 text-sm text-muted-foreground">
              <p className="text-lg font-semibold text-foreground">Everything your school needs, in one place:</p>
              <ul className="space-y-2 text-left">
                {[
                  "Student records & monthly fee management",
                  "Teacher payroll & salary records",
                  "Attendance for students and teachers",
                  "Exams, marks & report cards",
                  "Expenses and income vs. expense report",
                ].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600 shrink-0" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap gap-2 justify-center lg:justify-start">
              <Badge variant="secondary">Fees</Badge>
              <Badge variant="secondary">Payroll</Badge>
              <Badge variant="secondary">Attendance</Badge>
              <Badge variant="secondary">Exams</Badge>
              <Badge variant="secondary">Accounts</Badge>
            </div>
          </div>

          {/* Right: activation card */}
          <Card className="shadow-xl border-emerald-100">
            <CardHeader className="text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center mb-2">
                <KeyRound className="h-6 w-6 text-emerald-700" />
              </div>
              <CardTitle className="text-xl">Activate Your Product</CardTitle>
              <CardDescription>
                Start your free {3}-day trial, or enter your product key to unlock the full software.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {machineId && (
                <div className="rounded-lg border bg-muted/50 p-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                      This PC Machine ID
                    </p>
                    <p className="font-mono text-sm font-semibold tracking-wider">{machineId}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard?.writeText(machineId);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="product-key">Product Key</Label>
                <Input
                  id="product-key"
                  placeholder="Paste license key (SMS1....)"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && key.trim() && activate()}
                  className="font-mono text-center h-11"
                />
                {error && (
                  <p className="text-sm text-destructive flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4" /> {error}
                  </p>
                )}
                <Button
                  className="w-full h-11 bg-emerald-600 hover:bg-emerald-700"
                  disabled={busy || !key.trim()}
                  onClick={activate}
                >
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  {busy ? "Checking..." : "Activate Product"}
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">or</span>
                </div>
              </div>

              <Button variant="outline" className="w-full h-11" disabled={busy} onClick={startTrial}>
                Start 3-Day Free Trial
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                The trial includes all features. After 3 days you will need a product key to continue.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="mt-auto py-4 text-center text-xs text-muted-foreground border-t bg-card">
        School Manager &copy; 2026 &mdash; Protected by product key licensing
      </footer>
    </div>
  );
}
