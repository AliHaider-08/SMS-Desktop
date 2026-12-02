"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Lock, ShieldCheck, UserPlus } from "lucide-react";
import { api, type AuthUser, type SchoolSettings } from "@/lib/sms";

export default function LoginGate({
  needsSetup,
  school,
  onAuthenticated,
}: {
  needsSetup: boolean;
  school: SchoolSettings;
  onAuthenticated: (user: AuthUser) => void;
}) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = needsSetup ? "/api/auth/setup" : "/api/auth/login";
      const payload = needsSetup ? { name, username, password } : { username, password };
      const res = await api<{ user: AuthUser }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      onAuthenticated(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950 p-4">
      <Card className="w-full max-w-md shadow-2xl border-slate-800 bg-card/95 backdrop-blur">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto h-14 w-14 overflow-hidden rounded-2xl bg-white shadow-lg shadow-emerald-500/25">
            <Image
              src="/ncs-logo.jpg"
              alt="National College of Science logo"
              width={56}
              height={56}
              className="h-full w-full object-contain"
            />
          </div>
          <CardTitle className="text-2xl">{school.schoolName || "School Manager"}</CardTitle>
          <CardDescription>
            {needsSetup
              ? "Create your first Administrator account to secure the system."
              : "Sign in with your staff account to continue."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {needsSetup && (
              <div className="space-y-1.5">
                <Label htmlFor="setup-name">Full Name</Label>
                <Input
                  id="setup-name"
                  placeholder="e.g. Principal Ahmad"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="auth-username">Username</Label>
              <Input
                id="auth-username"
                placeholder="e.g. admin"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="auth-password">Password</Label>
              <Input
                id="auth-password"
                type="password"
                placeholder={needsSetup ? "At least 6 characters" : "Enter password"}
                autoComplete={needsSetup ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {error && (
              <div className="rounded-md bg-destructive/10 border border-destructive/30 px-3 py-2 text-sm text-destructive">
                {error}
              </div>
            )}
            <Button type="submit" disabled={busy} className="w-full bg-emerald-600 hover:bg-emerald-700">
              {needsSetup ? (
                <>
                  <ShieldCheck className="h-4 w-4 mr-2" />
                  {busy ? "Creating Admin..." : "Create Admin Account"}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 mr-2" />
                  {busy ? "Signing in..." : "Sign In"}
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
