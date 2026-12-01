"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Database, Download, History, School, Shield, UserPlus } from "lucide-react";
import { api, type AuthUser, type SchoolSettings } from "@/lib/sms";

type StaffUser = AuthUser & { isActive: boolean; createdAt: string };
type AuditEntry = {
  id: string;
  username: string | null;
  action: string;
  entity: string;
  details: string | null;
  createdAt: string;
};

export default function SettingsModule({
  school,
  onSchoolUpdate,
}: {
  school: SchoolSettings;
  onSchoolUpdate: (s: SchoolSettings) => void;
}) {
  const { toast } = useToast();
  const [profile, setProfile] = useState<SchoolSettings>(school);
  const [savingProfile, setSavingProfile] = useState(false);

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);

  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"ADMIN" | "ACCOUNTANT" | "TEACHER">("TEACHER");
  const [creatingUser, setCreatingUser] = useState(false);

  async function loadAdminData() {
    try {
      const [u, l] = await Promise.all([api<StaffUser[]>("/api/users"), api<AuditEntry[]>("/api/audit")]);
      setUsers(u);
      setLogs(l);
    } catch {
      /* handled by toast on action */
    }
  }

  useEffect(() => {
    setProfile(school);
  }, [school]);

  useEffect(() => {
    loadAdminData();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const saved = await api<SchoolSettings>("/api/settings", {
        method: "POST",
        body: JSON.stringify(profile),
      });
      onSchoolUpdate(saved);
      toast({ title: "School profile saved" });
      loadAdminData();
    } catch (err: unknown) {
      toast({
        title: "Failed to save",
        description: err instanceof Error ? err.message : "Error",
        variant: "destructive",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setCreatingUser(true);
    try {
      await api("/api/users", {
        method: "POST",
        body: JSON.stringify({
          name: newName,
          username: newUsername,
          password: newPassword,
          role: newRole,
        }),
      });
      toast({ title: "Staff account created" });
      setNewName("");
      setNewUsername("");
      setNewPassword("");
      loadAdminData();
    } catch (err: unknown) {
      toast({
        title: "Could not create user",
        description: err instanceof Error ? err.message : "Error",
        variant: "destructive",
      });
    } finally {
      setCreatingUser(false);
    }
  }

  async function toggleActive(u: StaffUser) {
    try {
      await api("/api/users", {
        method: "PATCH",
        body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
      });
      toast({ title: u.isActive ? "User disabled" : "User enabled" });
      loadAdminData();
    } catch (err: unknown) {
      toast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "destructive",
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings & Administration</h1>
          <p className="text-sm text-muted-foreground">
            Manage school profile, staff accounts, database backups, and activity logs.
          </p>
        </div>
        <Button asChild variant="outline" className="gap-2">
          <a href="/api/backup">
            <Download className="h-4 w-4" />
            Download Database Backup
          </a>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* School Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <School className="h-5 w-5 text-emerald-600" />
              School Profile
            </CardTitle>
            <CardDescription>Displayed across the app header and printed reports.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfile} className="space-y-3">
              <div className="space-y-1">
                <Label>School Name</Label>
                <Input
                  value={profile.schoolName}
                  onChange={(e) => setProfile({ ...profile, schoolName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Tagline</Label>
                <Input
                  value={profile.schoolTagline}
                  onChange={(e) => setProfile({ ...profile, schoolTagline: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Phone</Label>
                  <Input
                    value={profile.schoolPhone}
                    onChange={(e) => setProfile({ ...profile, schoolPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Currency Symbol</Label>
                  <Input
                    value={profile.currencySymbol}
                    onChange={(e) => setProfile({ ...profile, currencySymbol: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Address</Label>
                <Input
                  value={profile.schoolAddress}
                  onChange={(e) => setProfile({ ...profile, schoolAddress: e.target.value })}
                />
              </div>
              <Button type="submit" disabled={savingProfile} className="bg-emerald-600 hover:bg-emerald-700">
                {savingProfile ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Create Staff User */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-emerald-600" />
              Add Staff Account
            </CardTitle>
            <CardDescription>
              Create role-based logins for Accountants (Fees/Salaries/Expenses) and Teachers (Attendance/Exams).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={createUser} className="space-y-3">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  placeholder="e.g. Sara Khan"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Username</Label>
                  <Input
                    placeholder="e.g. sara"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Role</Label>
                  <Select value={newRole} onValueChange={(v) => setNewRole(v as StaffUser["role"])}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ADMIN">Admin</SelectItem>
                      <SelectItem value="ACCOUNTANT">Accountant</SelectItem>
                      <SelectItem value="TEACHER">Teacher</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Password (min 6 chars)</Label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={creatingUser} className="bg-emerald-600 hover:bg-emerald-700">
                {creatingUser ? "Creating..." : "Create Staff User"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Staff Accounts Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield className="h-5 w-5 text-emerald-600" />
            Staff Accounts ({users.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell>{u.username}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{u.role}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={u.isActive ? "bg-emerald-600" : "bg-slate-400"}>
                      {u.isActive ? "Active" : "Disabled"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => toggleActive(u)}>
                      {u.isActive ? "Disable" : "Enable"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Audit Log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <History className="h-5 w-5 text-emerald-600" />
            Recent Activity Log
          </CardTitle>
          <CardDescription>Tracks logins, user changes, fee/salary payments, expenses, and backups.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-80 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                      <Database className="h-5 w-5 mx-auto mb-1 opacity-50" />
                      No audit events recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(l.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-medium">{l.username || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[11px]">
                          {l.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{l.details || l.entity}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
