"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Wallet, FilePlus2, HandCoins } from "lucide-react";
import { api, rs, lastMonths, monthStr, monthLabel } from "@/lib/sms";

type Salary = {
  id: string;
  month: string;
  baseSalary: number;
  bonus: number;
  deduction: number;
  netPaid: number;
  status: string;
  method?: string | null;
  note?: string | null;
  teacher: { id: string; empNo: string; name: string; subject?: string | null };
};

const METHODS = ["Cash", "Bank Transfer", "Cheque"];

export default function SalariesModule() {
  const months = lastMonths(8);
  const [month, setMonth] = useState(monthStr());
  const [salaries, setSalaries] = useState<Salary[] | null>(null);
  const [paying, setPaying] = useState<Salary | null>(null);
  const [bonus, setBonus] = useState("0");
  const [deduction, setDeduction] = useState("0");
  const [method, setMethod] = useState("Cash");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const load = useCallback((m: string) => {
    setSalaries(null);
    api<{ salaries: Salary[] }>(`/api/salaries?month=${m}`).then((r) => setSalaries(r.salaries)).catch(() => setSalaries([]));
  }, []);

  useEffect(() => { load(month); }, [month, load]);

  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ created: number }>("/api/salaries", { method: "POST", body: JSON.stringify({ month }) });
      toast({
        title: "Payroll generated",
        description: r.created > 0 ? `${r.created} salary record(s) created for ${monthLabel(month)}.` : "Payroll for this month already exists.",
      });
      await load(month);
    } catch (e: any) {
      toast({ title: "Payroll failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  function openPay(s: Salary) {
    setPaying(s);
    setBonus(String(s.bonus || 0));
    setDeduction(String(s.deduction || 0));
    setMethod(s.method || "Cash");
    setNote("");
  }

  async function submitPayment() {
    if (!paying) return;
    setBusy(true);
    try {
      await api("/api/salaries", {
        method: "PATCH",
        body: JSON.stringify({
          id: paying.id,
          bonus: Number(bonus) || 0,
          deduction: Number(deduction) || 0,
          method,
          note,
        }),
      });
      toast({ title: "Salary paid", description: `${rs(paying.baseSalary + Number(bonus) - Number(deduction))} paid to ${paying.teacher.name}.` });
      setPaying(null);
      await load(month);
    } catch (e: any) {
      toast({ title: "Payment failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const totalBase = (salaries || []).reduce((t, s) => t + s.baseSalary, 0);
  const totalNet = (salaries || []).reduce((t, s) => t + s.netPaid, 0);
  const unpaid = (salaries || []).filter((s) => s.status !== "PAID");

  const netPreview = paying ? paying.baseSalary + (Number(bonus) || 0) - (Number(deduction) || 0) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Wallet className="h-6 w-6 text-emerald-600" /> Teacher Salaries
          </h1>
          <p className="text-sm text-muted-foreground">Generate monthly payroll and record salary payments</p>
        </div>
        <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={generate}>
          <FilePlus2 className="mr-2 h-4 w-4" /> Generate Payroll
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Total Base Salary</p>
          <p className="text-xl font-bold">{rs(totalBase)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Net Paid</p>
          <p className="text-xl font-bold text-emerald-700">{rs(totalNet)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Pending</p>
          <p className="text-xl font-bold text-rose-700">{rs(totalBase - totalNet)} <span className="text-sm font-medium">({unpaid.length} teacher(s))</span></p>
        </CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-4">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              {months.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!salaries ? (
            <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : salaries.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No payroll for {monthLabel(month)}. Click <b>Generate Payroll</b> to create salary records.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Emp No</TableHead>
                    <TableHead>Teacher</TableHead>
                    <TableHead>Base Salary</TableHead>
                    <TableHead className="hidden sm:table-cell">Bonus</TableHead>
                    <TableHead className="hidden sm:table-cell">Deduction</TableHead>
                    <TableHead>Net</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {salaries.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono">{s.teacher.empNo}</TableCell>
                      <TableCell className="font-medium">{s.teacher.name}</TableCell>
                      <TableCell className="whitespace-nowrap">{rs(s.baseSalary)}</TableCell>
                      <TableCell className="hidden sm:table-cell">{rs(s.bonus)}</TableCell>
                      <TableCell className="hidden sm:table-cell">{rs(s.deduction)}</TableCell>
                      <TableCell className="whitespace-nowrap font-semibold">{rs(s.baseSalary + s.bonus - s.deduction)}</TableCell>
                      <TableCell>
                        <Badge className={s.status === "PAID" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : "bg-rose-100 text-rose-800 hover:bg-rose-100"}>
                          {s.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button size="sm" variant={s.status === "PAID" ? "outline" : "default"} className={s.status === "PAID" ? "" : "bg-emerald-600 hover:bg-emerald-700"} onClick={() => openPay(s)}>
                          <HandCoins className="mr-1 h-3.5 w-3.5" /> {s.status === "PAID" ? "View" : "Pay"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Salary payment dialog */}
      <Dialog open={!!paying} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Pay Salary</DialogTitle>
            <DialogDescription>
              {paying && (
                <>
                  {paying.teacher.name} ({paying.teacher.empNo}) — {monthLabel(paying.month)}
                  <br />Base salary: <b>{rs(paying.baseSalary)}</b>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Bonus (Rs.)</Label>
                <Input type="number" value={bonus} onChange={(e) => setBonus(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Deduction (Rs.)</Label>
                <Input type="number" value={deduction} onChange={(e) => setDeduction(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Note (optional)</Label>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Advance adjusted" />
            </div>
            <div className="rounded-lg border bg-muted/40 px-4 py-3 flex justify-between text-sm font-medium">
              <span>Net Payable</span>
              <span className="text-emerald-700">{rs(netPreview)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={submitPayment}>
              {busy ? "Saving..." : paying?.status === "PAID" ? "Update Record" : "Pay Salary"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
