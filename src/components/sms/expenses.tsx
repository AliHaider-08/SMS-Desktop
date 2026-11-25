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
import { Landmark, Plus, Trash2 } from "lucide-react";
import { api, rs, todayStr } from "@/lib/sms";

type Expense = { id: string; title: string; category: string; amount: number; date: string; note?: string | null };

const CATEGORIES = ["Electricity", "Rent", "Supplies", "Maintenance", "Transport", "Salaries (extra)", "Other"];

export default function ExpensesModule() {
  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", category: "Other", amount: "", date: todayStr(), note: "" });
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const load = useCallback(() => {
    api<Expense[]>("/api/expenses").then(setExpenses).catch(() => setExpenses([]));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save() {
    if (!form.title.trim() || !form.amount) {
      toast({ title: "Missing fields", description: "Title and amount are required.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      await api("/api/expenses", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          amount: Number(form.amount),
          date: form.date || undefined,
          note: form.note || null,
        }),
      });
      toast({ title: "Expense recorded", description: `${rs(Number(form.amount))} — ${form.category}.` });
      setOpen(false);
      setForm({ title: "", category: "Other", amount: "", date: todayStr(), note: "" });
      await load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(x: Expense) {
    if (!window.confirm(`Delete expense "${x.title}"?`)) return;
    try {
      await api(`/api/expenses?id=${x.id}`, { method: "DELETE" });
      toast({ title: "Expense deleted" });
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  }

  const total = (expenses || []).reduce((t, x) => t + x.amount, 0);
  const byCat: Record<string, number> = {};
  (expenses || []).forEach((x) => (byCat[x.category] = (byCat[x.category] || 0) + x.amount));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Landmark className="h-6 w-6 text-emerald-600" /> Expenses & Accounts
          </h1>
          <p className="text-sm text-muted-foreground">Record school expenses — electricity, rent, supplies and more</p>
        </div>
        <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Add Expense
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Total Expenses (all records)</p>
          <p className="text-xl font-bold text-rose-700">{rs(total)}</p>
        </CardContent></Card>
        <Card className="sm:col-span-2"><CardContent className="p-4">
          <p className="text-xs text-muted-foreground mb-2">By Category</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(byCat).length === 0 && <span className="text-sm text-muted-foreground">No expenses yet.</span>}
            {Object.entries(byCat)
              .sort((a, b) => b[1] - a[1])
              .map(([cat, amt]) => (
                <Badge key={cat} variant="secondary" className="text-xs">
                  {cat}: {rs(amt)}
                </Badge>
              ))}
          </div>
        </CardContent></Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {!expenses ? (
            <div className="p-4 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : expenses.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">No expenses recorded yet. Use “Add Expense” to record your first one.</div>
          ) : (
            <div className="overflow-x-auto max-h-[28rem] overflow-y-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead className="hidden sm:table-cell">Category</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead className="hidden md:table-cell">Note</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((x) => (
                    <TableRow key={x.id}>
                      <TableCell className="whitespace-nowrap">{new Date(x.date).toLocaleDateString()}</TableCell>
                      <TableCell className="font-medium">{x.title}</TableCell>
                      <TableCell className="hidden sm:table-cell"><Badge variant="secondary">{x.category}</Badge></TableCell>
                      <TableCell className="whitespace-nowrap font-semibold text-rose-700">{rs(x.amount)}</TableCell>
                      <TableCell className="hidden md:table-cell text-muted-foreground">{x.note || "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(x)} aria-label={`Delete ${x.title}`}>
                          <Trash2 className="h-4 w-4" />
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
            <DialogDescription>Record a school expense entry.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Electricity bill — November" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Amount (Rs.) *</Label>
                <Input type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="12500" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Note (optional)</Label>
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={save}>
              {busy ? "Saving..." : "Save Expense"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
