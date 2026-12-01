"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { api, type AuthUser, type SchoolSettings } from "@/lib/sms";
import LicenseGate, { type LicenseInfo } from "@/components/sms/license-gate";
import LoginGate from "@/components/sms/login-gate";
import AppShell from "@/components/sms/app-shell";

const DEFAULT_SCHOOL: SchoolSettings = {
  schoolName: "School Manager",
  schoolAddress: "",
  schoolPhone: "",
  schoolTagline: "School Management System",
  currencySymbol: "Rs.",
};

export default function Home() {
  const [license, setLicense] = useState<LicenseInfo | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [school, setSchool] = useState<SchoolSettings>(DEFAULT_SCHOOL);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api<LicenseInfo>("/api/license").catch(() => ({
        state: "locked" as const,
        trialDaysLeft: 0,
        trialDays: 3,
        expiresAt: null,
      })),
      api<{ needsSetup: boolean; user: AuthUser | null }>("/api/auth/me").catch(() => ({
        needsSetup: false,
        user: null,
      })),
      api<SchoolSettings>("/api/settings").catch(() => DEFAULT_SCHOOL),
    ])
      .then(([lic, auth, sch]) => {
        setLicense(lic);
        setNeedsSetup(auth.needsSetup);
        setUser(auth.user);
        setSchool(sch);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-16 w-16 rounded-2xl mx-auto" />
          <Skeleton className="h-8 w-64 mx-auto" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    );
  }

  if (!license || license.state === "none" || license.state === "locked") {
    return <LicenseGate machineId={license?.machineId} onLicensed={setLicense} />;
  }

  if (!user) {
    return (
      <LoginGate
        needsSetup={needsSetup}
        school={school}
        onAuthenticated={(u) => {
          setNeedsSetup(false);
          setUser(u);
        }}
      />
    );
  }

  return (
    <AppShell
      license={license}
      user={user}
      school={school}
      onSchoolUpdate={setSchool}
      onLogout={async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        setUser(null);
      }}
    />
  );
}
