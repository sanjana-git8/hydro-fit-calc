import { Link } from "react-router-dom";
import ThreadFields from "@/components/calculator/ThreadFields";
import { defaultPort, type Selection } from "@/lib/threadCatalog";
import { useRef, useState } from "react";
import { Calculator, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import TechnicalDrawing from "@/components/calculator/TechnicalDrawing";
import ResultsCards from "@/components/calculator/ResultsCards";
import ShapesManager from "@/components/calculator/ShapesManager";
import { useLibrary } from "@/lib/library";
import {
  BODY_TYPES, SLOTS, DEFAULT_MATERIAL_ID, MATERIALS, TYPE_LABEL, autoFit, fmtLen, n2, pieceGrams,
} from "@/lib/fitting";
import type { BodyType, Unit } from "@/lib/fitting";

const portIndex = {top:0,bottom:1,side:2} as const;

const blueTrigger =
  "h-12 w-full rounded-xl border border-white/30 bg-[#1565C0] px-3 text-base font-semibold text-white shadow-inner transition-[background-color,border-color] duration-150 hover:bg-[#0D47A1] data-[popup-open]:bg-[#0D47A1] [&_svg]:text-white";
const grayInput = "h-12 rounded-xl border-slate-200 bg-[#F3F6FA] text-lg font-semibold text-[#111827]";

export default function Home() {
  const { lib, setLib } = useLibrary();
  const [shape, setShape] = useState<BodyType>("Tee");
  const [materialId, setMaterialId] = useState(DEFAULT_MATERIAL_ID);
  const [selections, setSelections] = useState<Selection[]>([defaultPort, defaultPort, defaultPort]);
  const [unit, setUnit] = useState<Unit>("mm");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("85");
  const [shown, setShown] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  const { body, ports, legs, overallWidth, overallHeight } = autoFit(shape, SLOTS[shape].map(p=>selections[portIndex[p.slot]]));
  const material = MATERIALS.find((m) => m.id === materialId) ?? MATERIALS[0];
  function changeShape(next: BodyType) {
    setShape(next);
  }
  const jobDescription = [body.name, material.name, ...ports.map(p => p.label + " " + p.head.name), qty + " pc"].join(" · ");
  const qtyN = Math.floor(Number(qty));
  const rateN = Number(rate) || 0;

  const grams = pieceGrams(body, ports, material.density);
  const calculate = () => {
    if (!(qtyN >= 1)) return toast.error("Quantity must be at least 1");
    if (rateN < 0) return toast.error("Rate can't be negative");
    setShown(true);
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };

  const reset = () => {
    setShape("Tee");
    setMaterialId(DEFAULT_MATERIAL_ID);
    setSelections([defaultPort, defaultPort, defaultPort]);
    setUnit("mm");
    setQty("1");
    setRate("85");
    setShown(false);
  };

  return (
    <div className="min-h-svh bg-slate-100 md:py-8">
      <Toaster richColors />
      <main className="mx-auto flex min-h-svh max-w-xl flex-col overflow-hidden bg-white text-[#111827] md:min-h-0 md:rounded-2xl md:border md:border-slate-200 md:shadow-[0_20px_60px_-25px_rgba(15,23,42,0.35)]">
        {/* header */}
        <header className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-tight" data-testid="app-title">Rahul Engineering Works</h1>
            <p className="text-xs font-medium text-slate-500">Fitting Weight &amp; Drawing Calculator</p>
          </div>
          <Link to="/accounts" className="ml-auto text-sm font-bold text-blue-700">Accounts</Link>
          <Button data-testid="manage-shapes-modal-btn" onClick={() => setManagerOpen(true)} className="h-10 shrink-0 rounded-xl bg-[#1E88E5] px-4 font-semibold text-white transition-transform duration-150 hover:bg-[#1565C0] active:scale-95">
            <Plus className="size-4" /> Head library
          </Button>
        </header>

        {/* step 1: blue selector bar */}
        <section className="grid grid-cols-2 gap-3 bg-[#1E88E5] px-4 pb-4 pt-3 text-white">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-100">1 · Body shape</p>
            <Select value={shape} onValueChange={v => { if (v) changeShape(v as BodyType); }}>
              <SelectTrigger className={blueTrigger} data-testid="body-shape-select">
                <SelectValue>{TYPE_LABEL[shape]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {BODY_TYPES.map(t => <SelectItem key={t} value={t} data-testid={`body-option-${t}`}>{TYPE_LABEL[t]}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-blue-100" data-testid="body-info">
              {ports.length} ports
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-blue-100">Material</p>
            <Select value={material.id} onValueChange={(v: string) => setMaterialId(v)}>
              <SelectTrigger className={blueTrigger} data-testid="material-select">
                <SelectValue>{(v) => MATERIALS.find((m) => m.id === v)?.name}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {MATERIALS.map((m) => (
                  <SelectItem key={m.id} value={m.id} data-testid={`material-option-${m.id}`}>{m.name} — {n2(m.density)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="font-mono text-xs font-semibold text-white" data-testid="density-display">{material.density.toFixed(2)} gm/cm³</p>
          </div>
        </section>

        {/* step 2: heads + inputs */}
        <section className="space-y-4 px-4 py-5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#1E88E5]">2 · Pick the head for each side</p>
          {ports.map((p, i) => (
            <fieldset key={i} className="rounded-xl border border-slate-200 px-3 pb-3">
              <legend className="px-1 text-sm font-bold">{p.label}</legend>
              <ThreadFields value={selections[portIndex[p.slot]]} change={value => setSelections(previous => previous.map((old, j) => j === portIndex[p.slot] ? value : old))}/>
            </fieldset>
          ))}
          <section className="space-y-1 rounded-xl bg-blue-50 p-3 text-sm" data-testid="auto-fitted-body">
            <h2 className="font-bold">Auto-Fitted Body · {body.name}</h2>
            <p>{shape === "Adapter" ? "Hex AF" : "Square block"} {fmtLen(body.width, unit)} · {shape === "Adapter" ? "Collar length" : "Block height"} {fmtLen(body.height, unit)}</p>
            <p>Overall {fmtLen(overallWidth, unit)} wide × {fmtLen(overallHeight, unit)} long</p>
            <p>Center to face · {legs.map((leg,i) => `P${i+1} ${fmtLen(leg,unit)}`).join(" · ")}</p>
            <p className="text-xs text-slate-600">Shop estimates for material and pricing. Confirm machining dimensions against the part specification.</p>
          </section>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Unit</Label>
              <div className="flex h-12 rounded-xl bg-[#F3F6FA] p-1">
                {(["mm", "inch"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    data-testid={`unit-toggle-${u}`}
                    onClick={() => setUnit(u)}
                    className={cn(
                      "flex-1 rounded-lg text-sm font-bold transition-[background-color,color] duration-150",
                      unit === u ? "bg-[#1E88E5] text-white" : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qty" className="text-sm font-semibold">Quantity</Label>
              <Input id="qty" type="number" inputMode="numeric" min={1} data-testid="quantity-input" className={grayInput} value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rate" className="text-sm font-semibold">Rate (₹/kg)</Label>
              <Input id="rate" type="number" inputMode="decimal" min={0} data-testid="rate-input" className={grayInput} value={rate} onChange={(e) => setRate(e.target.value)} />
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <Button data-testid="calculate-btn" onClick={calculate} className="h-14 flex-1 rounded-xl bg-[#1E88E5] text-lg font-bold text-white shadow-[0_10px_24px_-10px_rgba(30,136,229,0.8)] transition-[transform,background-color] duration-150 hover:bg-[#1565C0] active:scale-[0.98]">
              <Calculator className="size-5" /> Calculate
            </Button>
            <Button data-testid="reset-btn" variant="secondary" onClick={reset} className="h-14 rounded-xl bg-slate-200 px-6 text-base font-semibold text-slate-700 hover:bg-slate-300">
              <RotateCcw className="size-4" /> Reset
            </Button>
          </div>
        </section>

        {/* step 3: results */}
        {shown && body && ports.length > 0 && (
          <section ref={resultsRef} className="space-y-5 border-t border-slate-100 px-4 pb-8 pt-5 animate-in fade-in slide-in-from-bottom-2 duration-300" data-testid="results-panel">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#1E88E5]">3 · Results — {material.name}</p>
            <ResultsCards pieceGrams={grams} qty={qtyN} rate={rateN} />
            <TechnicalDrawing body={body} ports={ports} unit={unit} />
            <Link className="block rounded-lg bg-slate-900 p-3 text-center font-semibold text-white" to="/accounts" state={{job:{description:jobDescription,cost:Math.round(grams * qtyN * rateN / 10)}}}>Use this job in accounts</Link>
          </section>
        )}
      </main>

      <ShapesManager open={managerOpen} onOpenChange={setManagerOpen} lib={lib} setLib={setLib} />
    </div>
  );
}
