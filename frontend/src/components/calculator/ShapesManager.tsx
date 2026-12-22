import { useRef, useState } from "react";
import { Download, Pencil, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { HEAD_FIELDS, n2, uid } from "@/lib/fitting";
import type { Head, HeadNumKey, HeadStyle } from "@/lib/fitting";
import { defaultLibrary, downloadBlob, parseLibrary } from "@/lib/library";
import type { Library } from "@/lib/library";

interface HeadDraft { id?: string; name: string; style: HeadStyle; nums: Record<HeadNumKey, string> }

const STYLE_LABEL: Record<HeadStyle, string> = { male: "Male thread", swivel: "Swivel nipple" };
const REQUIRED: HeadNumKey[] = ["collarDia", "collarThk", "neckDia", "headOD", "headLen", "bore", "drill", "coneAngle"];

const emptyHead = (): HeadDraft => ({ name: "", style: "male", nums: Object.fromEntries(HEAD_FIELDS.map((f) => [f.key, ""])) as Record<HeadNumKey, string> });
const headToDraft = (h: Head): HeadDraft => ({ id: h.id, name: h.name, style: h.style, nums: Object.fromEntries(HEAD_FIELDS.map((f) => [f.key, String(h[f.key])])) as Record<HeadNumKey, string> });

const fieldCls = "h-11 bg-[#F3F6FA] border-slate-200 text-base";

export default function ShapesManager({ open, onOpenChange, lib, setLib }: { open: boolean; onOpenChange: (o: boolean) => void; lib: Library; setLib: (l: Library) => void }) {
  const [headDraft, setHeadDraft] = useState<HeadDraft | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const withUndo = (next: Library, msg: string) => {
    const before = lib;
    setLib(next);
    toast.success(msg, { action: { label: "Undo", onClick: () => setLib(before) } });
  };

  const saveHead = () => {
    if (!headDraft) return;
    const keys = headDraft.style === "swivel" ? [...REQUIRED, "coneLen", "tipDia"] : REQUIRED;
    const nums = {} as Record<HeadNumKey, number>;
    for (const f of HEAD_FIELDS) {
      const v = Number(headDraft.nums[f.key] || 0);
      if (!Number.isFinite(v) || v < 0 || (keys.includes(f.key) && v <= 0)) return toast.error(`Enter a valid ${f.label}`);
      nums[f.key] = v;
    }
    if (!headDraft.name.trim()) return toast.error("Enter a head name");
    if (nums.bore >= nums.headOD) return toast.error("Bore must be smaller than the Thread / Head OD");
    const head: Head = { id: headDraft.id ?? uid(), name: headDraft.name.trim(), style: headDraft.style, ...nums };
    const exists = lib.heads.some((h) => h.id === head.id);
    setLib({ ...lib, heads: exists ? lib.heads.map((h) => (h.id === head.id ? head : h)) : [...lib.heads, head] });
    toast.success(exists ? "Head updated" : "Head added");
    setHeadDraft(null);
  };

  const exportJson = () => {
    downloadBlob(new Blob([JSON.stringify(lib, null, 2)], { type: "application/json" }), `rahul-shapes-heads-backup.json`);
    toast.success("Backup exported");
  };

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = parseLibrary(JSON.parse(await file.text()));
      if (!parsed || (!parsed.bodies.length && !parsed.heads.length)) throw new Error("bad");
      withUndo(parsed, `Imported ${parsed.heads.length} heads`);
    } catch {
      toast.error("That file is not a valid backup");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" data-testid="shapes-manager-modal">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">Measured head library</DialogTitle>
          <DialogDescription>Shop reference measurements saved on this device. Export a backup to keep it safe.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportJson} data-testid="export-json-btn"><Download className="size-4" /> Export</Button>
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} data-testid="import-json-btn"><Upload className="size-4" /> Import</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" data-testid="import-json-input" onChange={(e) => importJson(e.target.files?.[0])} />
          <Button variant="ghost" size="sm" onClick={() => withUndo(defaultLibrary(), "Starter data restored")} data-testid="restore-starter-btn"><RotateCcw className="size-4" /> Restore starter data</Button>
        </div>

        <div className="space-y-3 pt-2">
            {headDraft ? (
              <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4" data-testid="head-form">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2 space-y-1">
                    <Label>Head Name</Label>
                    <Input className={fieldCls} data-testid="head-name-input" value={headDraft.name} placeholder='e.g. 1" BSP Male' onChange={(e) => setHeadDraft({ ...headDraft, name: e.target.value })} />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <Label>Head Style</Label>
                    <Select value={headDraft.style} onValueChange={(v: string) => setHeadDraft({ ...headDraft, style: v as HeadStyle })}>
                      <SelectTrigger className={`${fieldCls} w-full`} data-testid="head-style-select"><SelectValue>{(v) => STYLE_LABEL[v as HeadStyle]}</SelectValue></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male thread (internal cone)</SelectItem>
                        <SelectItem value="swivel">Swivel nipple (external cone)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {HEAD_FIELDS.filter((f) => !f.swivelOnly || headDraft.style === "swivel").map((f) => (
                    <div key={f.key} className="space-y-1">
                      <Label>{f.label}</Label>
                      <Input className={fieldCls} type="number" inputMode="decimal" data-testid={`head-${f.key}-input`} value={headDraft.nums[f.key]} onChange={(e) => setHeadDraft({ ...headDraft, nums: { ...headDraft.nums, [f.key]: e.target.value } })} />
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button className="bg-[#1E88E5] text-white hover:bg-[#1565C0]" onClick={saveHead} data-testid="head-save-btn">Save Head</Button>
                  <Button variant="ghost" onClick={() => setHeadDraft(null)} data-testid="head-cancel-btn">Cancel</Button>
                </div>
              </div>
            ) : (
              <Button className="w-full bg-[#1E88E5] text-white hover:bg-[#1565C0]" onClick={() => setHeadDraft(emptyHead())} data-testid="add-head-btn">
                <Plus className="size-4" /> Add Head
              </Button>
            )}
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {lib.heads.map((h) => (
                <li key={h.id} className="flex items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-slate-50" data-testid={`head-row-${h.id}`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{h.name}</p>
                    <p className="text-xs text-slate-500">{STYLE_LABEL[h.style]} · collar {n2(h.collarDia)} · OD {n2(h.headOD)} · bore {n2(h.bore)} · {n2(h.coneAngle)}°</p>
                  </div>
                  <Button size="icon-sm" variant="ghost" aria-label="Edit head" onClick={() => setHeadDraft(headToDraft(h))} data-testid={`head-edit-${h.id}`}><Pencil className="size-4" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Delete head" className="text-red-600" onClick={() => withUndo({ ...lib, heads: lib.heads.filter((x) => x.id !== h.id) }, `${h.name} deleted`)} data-testid={`head-delete-${h.id}`}><Trash2 className="size-4" /></Button>
                </li>
              ))}
            </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
