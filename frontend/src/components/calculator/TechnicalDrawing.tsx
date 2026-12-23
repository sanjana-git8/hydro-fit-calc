import { useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { downloadBlob } from "@/lib/library";
import { faceCut, fmtDia, fmtLen, halfWidth, headLength, maleCone, portDepth } from "@/lib/fitting";
import type { Body, FittedHead, Port, Slot, Unit } from "@/lib/fitting";

type Mode = "finished" | "drill";
type Pt = [number, number];

const INK = "#111827";
const CL = "#DC2626";
const FONT = "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace";

interface Ctx {
  u: number;
  fs: number;
  A: number; // rotation of the current group (deg)
  unit: Unit;
  arrow: string;
}

const PORT_POSE: Record<Slot, (b: Body) => { x: number; y: number; a: number }> = {
  top: (b) => ({ x: 0, y: -b.height / 2, a: -90 }),
  bottom: (b) => ({ x: 0, y: b.height / 2, a: 90 }),
  side: (b) => ({ x: halfWidth(b), y: 0, a: 0 }),
};

const pts = (p: Pt[]) => p.map(([x, y]) => `${x},${y}`).join(" ");
const mirror = (up: Pt[]): Pt[] => [...up, ...up.slice().reverse().map(([x, y]): Pt => [x, -y])];

function Label({ x, y, rot, ctx, children, bold }: { x: number; y: number; rot: number; ctx: Ctx; children: ReactNode; bold?: boolean }) {
  return (
    <text
      x={x}
      y={y}
      transform={`rotate(${rot} ${x} ${y})`}
      fontSize={ctx.fs}
      fontFamily={FONT}
      fontWeight={bold ? 700 : 500}
      textAnchor="middle"
      dominantBaseline="central"
      fill={INK}
      stroke="#ffffff"
      strokeWidth={ctx.fs * 0.32}
      strokeLinejoin="round"
      style={{ paintOrder: "stroke" }}
    >
      {children}
    </text>
  );
}

function headOutline(h: FittedHead): { outer: Pt[]; boreFill: Pt[]; boreEdge: Pt[] } {
  const Rc = h.collarDia / 2, Rn = h.neckDia / 2, Rh = h.headOD / 2, br = h.bore / 2;
  const x1 = h.collarThk, x2 = x1 + h.neckLen, x3 = x2 + h.headLen, L = headLength(h);
  if (h.socketOD) {
    const up: Pt[] = [[0, -Rc], [x1, -Rc], [x1, -Rn], [x2, -Rn], [x2, -Rh], [x3, -Rh]];
    const root=h.socketOD/2, crest=Math.max(br,root-h.pitch*0.55);
    // The seat meets the tapped socket at the shoulder. Keep all thread crests inside the wall.
    const seatLen=h.coneAngle ? Math.min(h.headLen*0.35,(crest-br)/Math.tan(h.coneAngle*Math.PI/360)) : 0;
    const seatRadius=br+seatLen*Math.tan(h.coneAngle*Math.PI/360);
    const start=x2+seatLen;
    const edge: Pt[]=[[0,-br],[x2,-br],[start,-seatRadius],[start,-crest]];
    for(let x=start;x+h.pitch<L;x+=h.pitch) edge.push([x+h.pitch/2,-root],[x+h.pitch,-crest]);
    edge.push([L,-root]);
    if(h.tapered) for(const point of edge) if(point[0]>=start) point[1]+= (L-point[0])/32;
    if(h.style==="swivel"){
      const bevel=Math.min(h.pitch,(h.headOD-h.socketOD)/4);
      up.splice(up.length-2,2,[x2,-Rh+bevel],[x2+bevel,-Rh],[L-bevel,-Rh],[L,-Rh+bevel]);
    }
    return { outer: mirror(up), boreFill: mirror(edge.map(([x, y]): Pt => [x === 0 ? -0.3 : x, y])), boreEdge: edge };
  }
  const p = h.pitch;
  const d = p * 0.6;
  const up: Pt[] = [[0, -Rc], [x1, -Rc], [x1, -Rn], [x2, -Rn], [x2, -(Rh - d)]];
  for (let x = x2; x + p <= L - p * 0.4; x += p) up.push([x + p / 2, -Rh], [x + p, -(Rh - d)]);
  up.push([L, -(Rh - d)]);
  if(h.tapered) for(const point of up) if(point[0]>x2) point[1]+=(point[0]-x2)/32;
  const c = maleCone(h);
  const edge: Pt[] = [[0, -br], [L - c.len, -br], [L, -c.mouth / 2]];
  return { outer: mirror(up), boreFill: mirror([[-0.3, -br], ...edge.slice(1)]), boreEdge: edge };
}

function FinishedHead({ h, ctx }: { h: FittedHead; ctx: Ctx }) {
  const { u } = ctx;
  const g = headOutline(h);
  const L = headLength(h);
  const cut = faceCut(h);
  const edgeLow = g.boreEdge.map(([x, y]): Pt => [x, -y]);
  return (
    <g>
      <polygon points={pts(g.outer)} fill={`url(#${ctx.arrow}-hatch)`} stroke={INK} strokeWidth={u * 0.28} strokeLinejoin="round" />
      <polygon points={pts(g.boreFill)} fill="#ffffff" />
      <polyline points={pts(g.boreEdge)} fill="none" stroke={INK} strokeWidth={u * 0.22} />
      <polyline points={pts(edgeLow)} fill="none" stroke={INK} strokeWidth={u * 0.22} />
      {cut.depth > 0 && [-1, 1].map(sign => {
        const low = sign * cut.inner, high = sign * cut.outer;
        const outline: Pt[] = cut.chamfer
          ? [[L - cut.depth, low], [L, high]]
          : [[L, low], [L - cut.depth, low], [L - cut.depth, high], [L, high]];
        return <g key={sign}>
          <polygon points={pts([...outline, [L, low]])} fill="white" stroke="white" strokeWidth={u * 0.2}/>
          <polyline points={pts(outline)} fill="none" stroke={INK} strokeWidth={u * 0.18}/>
        </g>;
      })}
    </g>
  );
}

function DrillHead({ h, depth, ctx }: { h: FittedHead; depth: number; ctx: Ctx }) {
  const { u } = ctx;
  const L = headLength(h);
  const Rc = h.collarDia / 2;
  const dr = h.drill / 2;
  const tip = -depth - dr * 0.6;
  return (
    <g>
      <rect x={0} y={-Rc} width={L} height={2 * Rc} fill="#ffffff" stroke={INK} strokeWidth={u * 0.28} />
      <polyline points={pts([[L, -dr], [-depth, -dr], [tip, 0], [-depth, dr], [L, dr]])} fill="none" stroke={INK} strokeWidth={u * 0.18} strokeDasharray={`${u * 1.2} ${u * 0.7}`} />
    </g>
  );
}

function DrawingSvg({ body, ports, unit, mode, svgRef }: { body: Body; ports: Port[]; unit: Unit; mode: Mode; svgRef: React.Ref<SVGSVGElement> }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const arrow = `arr${rawId}`;
  const geo = useMemo(() => {
    const hw = halfWidth(body), hh = body.height / 2;
    let minX = -hw, maxX = hw, minY = -hh, maxY = hh;
    for (const p of ports) {
      const pose = PORT_POSE[p.slot](body);
      const L = headLength(p.head), R = p.head.collarDia / 2;
      const c = Math.cos((pose.a * Math.PI) / 180), s = Math.sin((pose.a * Math.PI) / 180);
      for (const [x, y] of [[0, -R], [0, R], [L, -R], [L, R]] as Pt[]) {
        const gx = pose.x + x * c - y * s, gy = pose.y + x * s + y * c;
        minX = Math.min(minX, gx); maxX = Math.max(maxX, gx); minY = Math.min(minY, gy); maxY = Math.max(maxY, gy);
      }
    }
    const u = Math.max(maxX - minX, maxY - minY) / 100;
    return { hw, hh, minX, maxX, minY, maxY, u, pad: 26 * u };
  }, [body, ports]);

  const { hw, hh, minX, maxX, minY, maxY, u, pad } = geo;
  const base: Ctx = { u, fs: 2.7 * u, A: 0, unit, arrow };
  const width=Math.max(maxX-minX+2*pad,160*u);
  const vb={x:(minX+maxX-width)/2,y:minY-12*u,w:width,h:maxY-minY+(36+ports.length*16)*u};

  // Body bores: each port drilled from its face towards the centre.
  const dia = (slot: Slot) => {
    const p = ports.find((q) => q.slot === slot);
    return p ? (mode === "finished" ? p.head.bore : p.head.drill) : 0;
  };
  const elbow = body.type === "Elbow";
  const bores: { x: number; y: number; w: number; h: number }[] = [];
  if (dia("top")) bores.push({ x: -dia("top") / 2, y: -hh - 0.5, w: dia("top"), h: hh + 0.5 + (elbow ? dia("side") / 2 : 0) });
  if (dia("bottom")) bores.push({ x: -dia("bottom") / 2, y: 0, w: dia("bottom"), h: hh + 0.5 });
  if (dia("side")) {
    const x0 = elbow ? -dia("top") / 2 : 0;
    bores.push({ x: x0, y: -dia("side") / 2, w: hw + 0.5 - x0, h: dia("side") });
  }

  const title=body.name+" · "+(mode==="finished"?"Finished drawing":"Drill preparation");

  return (
    <svg ref={svgRef} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} xmlns="http://www.w3.org/2000/svg" className="block h-auto w-full" data-testid="technical-drawing-svg">
      <defs>
        <pattern id={`${arrow}-hatch`} patternUnits="userSpaceOnUse" width={1.6 * u} height={1.6 * u} patternTransform="rotate(45)">
          <rect width={1.6 * u} height={1.6 * u} fill="#ffffff" />
          <line x1="0" y1="0" x2="0" y2={1.6 * u} stroke={INK} strokeWidth={u * 0.09} />
        </pattern>
        <pattern id={`${arrow}-grid`} patternUnits="userSpaceOnUse" width="5" height="5">
          <path d="M5 0 L0 0 0 5" fill="none" stroke="#E2E8F0" strokeWidth={Math.max(0.08, u * 0.08)} />
        </pattern>
      </defs>
      <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#ffffff" />
      <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#${arrow}-grid)`} />

      <text x={vb.x+3*u} y={vb.y+5*u} fontSize={3*u} fontFamily={FONT} fill={INK}>{title}</text>

      {/* body */}
      <rect x={-hw} y={-hh} width={2 * hw} height={2 * hh} fill={mode === "finished" ? `url(#${arrow}-hatch)` : "#ffffff"} stroke={INK} strokeWidth={u * 0.3} />
      {body.type === "Adapter" && [-hw / 2, hw / 2].map((x) => <line key={x} x1={x} y1={-hh} x2={x} y2={hh} stroke={INK} strokeWidth={u * 0.18} />)}
      {mode === "finished" && (
        <>
          {bores.map((b, i) => <rect key={`s${i}`} {...b} width={b.w} height={b.h} fill="none" stroke={INK} strokeWidth={u * 0.22} />)}
          {bores.map((b, i) => <rect key={`f${i}`} {...b} width={b.w} height={b.h} fill="#ffffff" />)}
        </>
      )}

      {/* heads */}
      {ports.map((p,i) => {
        const pose = PORT_POSE[p.slot](body);
        const ctx: Ctx = { ...base, A: pose.a };
        const depth = portDepth(body, p.slot);
        return (
          <g key={p.slot} transform={`translate(${pose.x} ${pose.y}) rotate(${pose.a})`}>
            {mode === "finished" ? <FinishedHead h={p.head} ctx={ctx} /> : <DrillHead h={p.head} depth={depth} ctx={ctx} />}
            <Label x={headLength(p.head)+5*u} y={0} rot={-pose.a} ctx={ctx} bold>{i+1}</Label>
            <line x1={-depth} y1={0} x2={headLength(p.head) + 3 * u} y2={0} stroke={CL} strokeWidth={u * 0.12} strokeDasharray={`${u * 3} ${u * 0.8} ${u * 0.6} ${u * 0.8}`} />
          </g>
        );
      })}

      <g fontFamily={FONT} fill={INK} fontSize={2.45*u}>
        <text x={vb.x+3*u} y={maxY+12*u}>Body · {fmtLen(body.width,unit)} {body.type==="Adapter"?"AF":"wide"} × {fmtLen(body.height,unit)} high</text>
        {ports.map((p,i)=>{
          const h=p.head, y=maxY+(19+i*16)*u;
          const lines=mode==="finished" ? [
            `Collar ${fmtDia(h.collarDia,unit)} × ${fmtLen(h.collarThk,unit)} · Neck ${fmtDia(h.neckDia,unit)} × ${fmtLen(h.neckLen,unit)}`,
            `Head ${fmtDia(h.headOD,unit)} × ${fmtLen(h.headLen,unit)} · Bore ${fmtDia(h.bore,unit)} · C/F ${fmtLen(portDepth(body,p.slot)+headLength(h),unit)}`+(h.coneAngle?` · ${h.coneAngle}°`:"")
          ] : [`Stock ${fmtDia(h.collarDia,unit)} × ${fmtLen(headLength(h),unit)} · Drill ${fmtDia(h.drill,unit)}, ${fmtLen(headLength(h)+portDepth(body,p.slot),unit)} deep`];
          return <g key={p.slot}><text x={vb.x+3*u} y={y} fontWeight="bold">{p.label} · {h.name}</text>
            {lines.map((line,j)=><text key={j} x={vb.x+3*u} y={y+(j+1)*3.8*u}>{line}</text>)}</g>;
        })}
      </g>
    </svg>
  );
}

async function svgToPng(svg: SVGSVGElement, width = 1800): Promise<Blob> {
  const vb = svg.viewBox.baseVal;
  const height = Math.round((width * vb.height) / vb.width);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("render failed"));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const c2d = canvas.getContext("2d");
    if (!c2d) throw new Error("canvas unavailable");
    c2d.fillStyle = "#ffffff";
    c2d.fillRect(0, 0, width, height);
    c2d.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("png failed"))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function TechnicalDrawing({ body, ports, unit }: { body: Body; ports: Port[]; unit: Unit }) {
  const [mode, setMode] = useState<Mode>("finished");
  const svgRef = useRef<SVGSVGElement>(null);
  const filename = `${body.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${mode === "finished" ? "finished" : "drill-prep"}.png`;

  const download = async () => {
    if (!svgRef.current) return;
    try {
      downloadBlob(await svgToPng(svgRef.current), filename);
      toast.success("Drawing downloaded as PNG");
    } catch {
      toast.error("Could not create the image");
    }
  };

  const share = async () => {
    if (!svgRef.current) return;
    try {
      const blob = await svgToPng(svgRef.current);
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${body.name} drawing`, text: "Rahul Engineering Works — fitting drawing" });
      } else {
        downloadBlob(blob, filename);
        toast.info("Sharing isn't available here, so the image was downloaded instead");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error("Could not share the drawing");
    }
  };

  const tab = (m: Mode, label: string, testid: string) => (
    <button
      type="button"
      data-testid={testid}
      onClick={() => setMode(m)}
      className={cn(
        "flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-[background-color,color,box-shadow] duration-150",
        mode === m ? "bg-white text-[#1E88E5] shadow-sm" : "text-slate-600 hover:text-slate-900",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-3" data-testid="drawing-section">
      <div className="flex rounded-xl bg-[#F3F6FA] p-1">
        {tab("finished", "Finished Drawing", "drawing-toggle-finished")}
        {tab("drill", "Drill Prep Drawing", "drawing-toggle-drill-prep")}
      </div>
      <div key={mode} className="overflow-hidden rounded-xl border border-slate-200 bg-white animate-in fade-in duration-200">
        <DrawingSvg body={body} ports={ports} unit={unit} mode={mode} svgRef={svgRef} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button data-testid="download-drawing-btn" onClick={download} className="h-11 bg-[#1E88E5] text-white hover:bg-[#1565C0]">
          <Download className="size-4" /> Download Image (PNG)
        </Button>
        <Button data-testid="share-drawing-btn" variant="outline" onClick={share} className="h-11 border-[#1E88E5] text-[#1E88E5] hover:bg-blue-50">
          <Share2 className="size-4" /> Share
        </Button>
      </div>
    </div>
  );
}
