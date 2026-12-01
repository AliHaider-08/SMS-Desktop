"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Plus, Layers, Trash2 } from "lucide-react";
import { api, type ClassSection } from "@/lib/sms";

export default function ClassesManager() {
  const [classes, setClasses] = useState<ClassSection[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [roomNo, setRoomNo] = useState("");
  const { toast } = useToast();

  const load = useCallback(() => {
    api<(ClassSection & { _count?: { students: number } })[]>("/api/classes").then(setClasses).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  async function addClass() {
    if (!name.trim()) {
      toast({ title: "Class name required", variant: "destructive" });
      return;
    }
    try {
      await api("/api/classes", { method: "POST", body: JSON.stringify({ name: name.trim(), roomNo: roomNo || null }) });
      toast({ title: "Class created", description: `${name} is ready for students.` });
      setOpen(false);
      setName("");
      setRoomNo("");
      await load();
    } catch (e: any) {
      toast({ title: "Creation failed", description: e.message, variant: "destructive" });
    }
  }

  async function remove(c: any) {
    if (!window.confirm(`Delete ${c.name}? Students in it will be kept but unassigned.`)) return;
    try {
      await api(`/api/classes?id=${c.id}`, { method: "DELETE" });
      toast({ title: "Class deleted" });
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
  }

  return (
    <div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" onClick={() => setOpen(true)}>
            <Layers className="mr-2 h-4 w-4" /> Manage Classes
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Classes</DialogTitle>
            <DialogDescription>Create classes to group students (e.g. Class 5 — A).</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {classes.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No classes yet.</p>}
            <Table>
              <TableBody>
                {classes.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}{c.roomNo ? ` · Room ${c.roomNo}` : ""}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">{c._count?.students ?? 0} students</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t">
            <div className="space-y-1">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Class name" />
            </div>
            <div className="space-y-1">
              <Input value={roomNo} onChange={(e) => setRoomNo(e.target.value)} placeholder="Room no (opt.)" />
            </div>
          </div>
          <DialogFooter>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={addClass}>
              <Plus className="mr-2 h-4 w-4" /> Add Class
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {classes.length > 0 && (
        <Badge variant="secondary" className="hidden sm:inline-flex">{classes.length} classes</Badge>
      )}
    </div>
  );
}
