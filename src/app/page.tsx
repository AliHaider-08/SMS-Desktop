"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/sms";
import LicenseGate, { type LicenseInfo } from "@/components/sms/license-gate";
import AppShell from "@/components/sms/app-shell";

export default function Home() {
  const [license, setLicense] = useState<LicenseInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<LicenseInfo>("/api/license")
      .then(setLicense)
      .catch(() => setLicense({ state: "locked", trialDaysLeft: 0, trialDays: 3, expiresAt: null }))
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
    return <LicenseGate onLicensed={setLicense} />;
  }

  return <AppShell license={license} />;
}
