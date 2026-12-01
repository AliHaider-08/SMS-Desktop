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
import { Receipt, FilePlus2, HandCoins, Search, Download } from "lucide-react";
import { api, downloadCsv, rs, lastMonths, monthStr, monthLabel } from "@/lib/sms";

type Fee = {
  id: string;
  month: string;
  amount: number;
  discount: number;
  paidAmount: number;
  status: string;
  method?: string | null;
  note?: string | null;
  student: { id: string; rollNo: string; name: string; class?: { name: string } | null };
};

const METHODS = ["Cash", "Bank Transfer", "Easypaisa", "JazzCash"];

export default function FeesModule() {
  const months = lastMonths(8);
  const [month, setMonth] = useState(monthStr());
  const [fees, setFees] = useState<Fee[] | null>(null);
  const [q, setQ] = useState("");
  const [onlyUnpaid, setOnlyUnpaid] = useState(false);
  const [paying, setPaying] = useState<Fee | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("Cash");
  const [payNote, setPayNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async (m: string) => {
    setFees(null);
    api<{ fees: Fee[] }>(`/api/fees?month=${m}`).then((r) => setFees(r.fees)).catch(() => setFees([]));
  }, []);

  useEffect(() => { load(month); }, [month, load]);

  async function generate() {
    setBusy(true);
    try {
      const r = await api<{ created: number }>("/api/fees", { method: "POST", body: JSON.stringify({ month }) });
      toast({
        title: "Fee challans generated",
        description: r.created > 0 ? `${r.created} challan(s) created for ${monthLabel(month)}.` : "Challans for this month already exist.",
      });
      await load(month);
    } catch (e: any) {
      toast({ title: "Generation failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  function openPay(f: Fee) {
    setPaying(f);
    const payable = f.amount - f.discount;
    setPayAmount(String(Math.max(0, payable - f.paidAmount)));
    setPayMethod(f.method || "Cash");
    setPayNote("");
  }

  async function submitPayment() {
    if (!paying) return;
    setBusy(true);
    try {
      await api("/api/fees", {
        method: "PATCH",
        body: JSON.stringify({ id: paying.id, paidAmount: Number(payAmount), method: payMethod, note: payNote }),
      });
      toast({ title: "Payment recorded", description: `${rs(Number(payAmount))} received from ${paying.student.name}.` });
      setPaying(null);
      await load(month);
    } catch (e: any) {
      toast({ title: "Payment failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  const list = (fees || []).filter((f) => {
    if (onlyUnpaid && f.status === "PAID") return false;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      f.student.name.toLowerCase().includes(s) ||
      f.student.rollNo.toLowerCase().includes(s) ||
      (f.student.class?.name || "").toLowerCase().includes(s)
    );
  });

  const billed = (fees || []).reduce((t, f) => t + (f.amount - f.discount), 0);
  const collected = (fees || []).reduce((t, f) => t + f.paidAmount, 0);
  const defaulters = (fees || []).filter((f) => f.status !== "PAID");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Receipt className="h-6 w-6 text-emerald-600" /> Student Fees
          </h1>
          <p className="text-sm text-muted-foreground">Generate monthly challans and record fee payments</p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <Button
            variant="outline"
            disabled={!list.length}
            onClick={() =>
              downloadCsv(
                `fees-${month}.csv`,
                ["Roll No", "Student", "Class", "Month", "Amount", "Discount", "Paid", "Status", "Method"],
                list.map((f) => [
                  f.student.rollNo,
                  f.student.name,
                  f.student.class?.name || "",
                  f.month,
                  f.amount,
                  f.discount,
                  f.paidAmount,
                  f.status,
                  f.method || "",
                ])
              )
            }
          >
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={generate}>
            <FilePlus2 className="mr-2 h-4 w-4" /> Generate Challans
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Total Billed</p>
          <p className="text-xl font-bold">{rs(billed)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Collected</p>
          <p className="text-xl font-bold text-emerald-700">{rs(collected)}</p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Pending / Defaulters</p>
          <p className="text-xl font-bold text-rose-700">{rs(billed - collected)} <span className="text-sm font-medium">({defaulters.length} students)</span></p>
        </CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-4 flex flex-wrap gap-3 items-center">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              {months.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="relative flex-1 min-w-44">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search student..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
          <Button variant={onlyUnpaid ? "default" : "outline"} size="sm" className={onlyUnpaid ? "bg-rose-600 hover:bg-rose-700" : ""} onClick={() => setOnlyUnpaid((v) => !v)}>
            {onlyUnpaid ? "Showing defaulters" : "Defaulters only"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {!fees ? (
            <div className="p-4 space-y-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : list.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No fee records for {monthLabel(month)}. Click <b>Generate Challans</b> to create this month&apos;s fee records.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Roll</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead className="hidden sm:table-cell">Class</TableHead>
                    <TableHead>Payable</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden md:table-cell">Method</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((f) => {
                    const payable = f.amount - f.discount;
                    return (
                      <TableRow key={f.id}>
                        <TableCell className="font-mono">{f.student.rollNo}</TableCell>
                        <TableCell className="font-medium">{f.student.name}</TableCell>
                        <TableCell className="hidden sm:table-cell"><Badge variant="secondary">{f.student.class?.name || "—"}</Badge></TableCell>
                        <TableCell className="whitespace-nowrap">{rs(payable)}</TableCell>
                        <TableCell className="whitespace-nowrap">{rs(f.paidAmount)}</TableCell>
                        <TableCell>
                          <Badge
                            className={
                              f.status === "PAID" ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100"
                              : f.status === "PARTIAL" ? "bg-amber-100 text-amber-800 hover:bg-amber-100"
                              : "bg-rose-100 text-rose-800 hover:bg-rose-100"
                            }
                          >
                            {f.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-muted-foreground">{f.method || "—"}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant={f.status === "PAID" ? "outline" : "default"} className={f.status === "PAID" ? "" : "bg-emerald-600 hover:bg-emerald-700"} onClick={() => openPay(f)}>
                            <HandCoins className="mr-1 h-3.5 w-3.5" /> {f.status === "PAID" ? "Edit" : "Collect"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment dialog */}
      <Dialog open={!!paying} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Collect Fee</DialogTitle>
            <DialogDescription>
              {paying && (
                <>
                  {paying.student.name} ({paying.student.rollNo}) — {monthLabel(paying.month)}
                  <br />
                  Payable: <b>{rs(paying.amount - paying.discount)}</b>, already paid: <b>{rs(paying.paidAmount)}</b>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Amount Received (Rs.)</Label>
                <Input type="number" min="0" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={payMethod} onValueChange={setPayMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Note (optional)</Label>
              <Input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="e.g. Challan #123" />
            </div>
            {paying && Number(payAmount) + paying.paidAmount < paying.amount - paying.discount && Number(payAmount) > 0 && (
              <p className="text-xs text-amber-700">This will be saved as a PARTIAL payment.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={submitPayment}>
              {busy ? "Saving..." : "Record Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
