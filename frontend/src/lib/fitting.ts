import { shop } from "./shopRules.ts";
import { defaultPort, threadSize, type Selection, type ferrules } from "./threadCatalog.ts";
// Domain model + geometry/weight math for hydraulic fittings. All dimensions are in mm.

export type BodyType = "Tee" | "Elbow" | "Adapter";
export type Slot = "top" | "bottom" | "side";
export type HeadStyle = "male" | "swivel";
export type Unit = "mm" | "inch";

export interface Body {
  id: string;
  name: string;
  type: BodyType;
  width: number; // Tee/Elbow: block side (square). Hex: across flats (A/F)
  height: number; // length along the Top–Bottom axis

}

export interface Head {
  id: string;
  name: string;
  style: HeadStyle; // male = threaded + internal cone, swivel = plain head + external cone
  collarDia: number;
  collarThk: number;
  neckDia: number; // undercut / neck
  neckLen: number;
  headOD: number; // thread OD / head OD
  headLen: number; // thread length / head length
  coneLen: number; // swivel only
  tipDia: number; // swivel only
  bore: number;
  drill: number;
  coneAngle: number;
}

export type HeadNumKey = Exclude<keyof Head, "id" | "name" | "style">;

export interface FittedHead extends Head {
  seal: Selection["seal"];
  pitch: number;
  tapered: boolean;
  socketOD: number; // envelope of the internal thread for female/swivel ends
}

export interface Material {
  id: string;
  name: string;
  density: number; // g/cm³
}

export interface Port {
  slot: Slot;
  label: string;
  head: FittedHead;
}

export const MATERIALS: Material[] = [
  { id: "ms", name: "Steel / MS", density: shop.defaultDensity },
  { id: "ss304", name: "SS304", density: 7.93 },
  { id: "ss316", name: "SS316", density: 8.0 },
  { id: "en8", name: "EN-8", density: 7.85 },
  { id: "brass", name: "Brass", density: 8.5 },
  { id: "pvc", name: "PVC", density: 1.38 },
];

export const BODY_TYPES: BodyType[] = ["Tee", "Elbow", "Adapter"];
export const TYPE_LABEL: Record<BodyType, string> = { Tee: "Tee", Elbow: "Elbow", Adapter: "Adapter" };

export const SLOTS: Record<BodyType, { slot: Slot; label: string }[]> = {
  Tee: [
    { slot: "top", label: "Port 1 (Top)" },
    { slot: "bottom", label: "Port 2 (Bottom)" },
    { slot: "side", label: "Port 3 (Side)" },
  ],
  Elbow: [
    { slot: "top", label: "Port 1 (Top)" },
    { slot: "side", label: "Port 2 (Side)" },
  ],
  Adapter: [
    { slot: "top", label: "Port 1 (Top)" },
    { slot: "bottom", label: "Port 2 (Bottom)" },
  ],
};

export const HEAD_FIELDS: { key: HeadNumKey; label: string; swivelOnly?: boolean }[] = [
  { key: "collarDia", label: "Collar Dia" },
  { key: "collarThk", label: "Collar Thickness" },
  { key: "headOD", label: "Thread / Head OD" },
  { key: "headLen", label: "Thread / Head Length" },
  { key: "neckDia", label: "Undercut / Neck Dia" },
  { key: "neckLen", label: "Undercut / Neck Length" },
  { key: "bore", label: "Bore ID" },
  { key: "drill", label: "Drill Size" },
  { key: "coneAngle", label: "Cone Angle (°)" },
  { key: "coneLen", label: "Cone Length", swivelOnly: true },
  { key: "tipDia", label: "Cone Tip Dia", swivelOnly: true },
];

const male = (id: string, name: string, v: [number, number, number, number, number, number, number, number, number]): Head => {
  const [collarDia, collarThk, neckDia, neckLen, headOD, headLen, bore, drill, coneAngle] = v;
  return { id, name, style: "male", collarDia, collarThk, neckDia, neckLen, headOD, headLen, coneLen: 0, tipDia: 0, bore, drill, coneAngle };
};
const swivel = (
  id: string,
  name: string,
  v: [number, number, number, number, number, number, number, number, number, number, number],
): Head => {
  const [collarDia, collarThk, neckDia, neckLen, headOD, headLen, coneLen, tipDia, bore, drill, coneAngle] = v;
  return { id, name, style: "swivel", collarDia, collarThk, neckDia, neckLen, headOD, headLen, coneLen, tipDia, bore, drill, coneAngle };
};

//                                    collar  thk  undercut len  threadOD len  bore drill cone
export const STARTER_HEADS: Head[] = [
  male("h-bsp-1-male", '1" BSP Male', [40.5, 5, 30.2, 4.3, 33.1, 17.5, 22, 20.5, 60]),
  //                                                    collar thk  neck len  headOD len  coneLen tip  bore drill cone
  swivel("h-bsp-1-swivel", '1" BSP Swivel Nipple', [34, 3.2, 26.3, 8, 30.2, 11.4, 7.9, 22, 18.5, 17.5, 60]),
  male("h-bsp-14-male", '1/4" BSP Male', [19, 3, 11.4, 2.5, 13.1, 11, 7, 6.5, 60]),
  male("h-bsp-38-male", '3/8" BSP Male', [23, 3.5, 14.9, 3, 16.6, 12, 10, 9.5, 60]),
  male("h-bsp-12-male", '1/2" BSP Male', [27, 4, 18.6, 3.5, 20.9, 14, 13, 12.5, 60]),
  male("h-bsp-34-male", '3/4" BSP Male', [34, 4.5, 24.1, 4, 26.4, 16, 18, 17.5, 60]),
  swivel("h-bsp-12-swivel", '1/2" BSP Swivel Nipple', [22, 2.5, 16.5, 6, 18.6, 8, 4.5, 13.5, 10, 9.5, 60]),
  swivel("h-bsp-34-swivel", '3/4" BSP Swivel Nipple', [28, 3, 21.5, 7, 24.1, 9.5, 5.5, 17.8, 14, 13.5, 60]),
  male("h-unf-1516-male", '1-5/16" UNF (JIC 37°)', [40, 5, 30.5, 4, 33.2, 16, 23, 22, 37]),
];

export const DEFAULT_MATERIAL_ID = "ms";

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;

// ---------- geometry ----------
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Half of the visible body width (hex is drawn across corners). */
export const halfWidth = (b: Body) => (b.type === "Adapter" ? b.width / Math.sqrt(3) : b.width / 2);
export const headLength = (h: Head) => h.collarThk + h.neckLen + h.headLen + (h.style === "swivel" ? h.coneLen : 0);
/** Depth from a port face to the body centre. */
export const portDepth = (b: Body, slot: Slot) => (slot === "side" ? halfWidth(b) : b.height / 2);

/** Internal seat cone of a male head: mouth dia and cone length. */
export function maleCone(h: Head) {
  if (!h.coneAngle) return { mouth: h.bore, len: 0 };
  const mouth = Math.max(h.bore, Math.min(h.bore + shop.seatMouthGrowth, h.headOD - 2 * Math.min(shop.seatWall,(h.headOD-h.bore)/4)));
  const tan = Math.tan(rad(Math.max(10, Math.min(170, h.coneAngle)) / 2));
  const len = Math.min((mouth - h.bore) / 2 / tan, h.headLen * shop.maxSeatFraction);
  return { mouth, len };
}

const cyl = (d: number, l: number) => (Math.PI * d * d * l) / 4;
const frustum = (d1: number, d2: number, l: number) => (Math.PI * l * (d1 * d1 + d1 * d2 + d2 * d2)) / 12;

export function faceCut(h: FittedHead) {
  const outer = h.headOD / 2;
  const inner = (h.socketOD || h.bore) / 2;
  const land = outer - inner;
  if (h.seal === "O'Ring Face Groove") {
    const width = land * shop.grooveLandFraction;
    const mid = (outer + inner) / 2;
    return { inner: mid - width / 2, outer: mid + width / 2, depth: Math.min(width, shop.grooveDepthMax), chamfer: false };
  }
  const depth = h.seal === "No Degree (Only Chamfer)" ? Math.min(land / 2, shop.chamferMax) : 0;
  return { inner, outer: inner + depth, depth, chamfer: true };
}

export function headVolume(h: FittedHead) {
  let v = cyl(h.collarDia, h.collarThk) + cyl(h.neckDia, h.neckLen) + cyl(h.headOD, h.headLen);
  if (h.style === "swivel") v += frustum(h.headOD, h.tipDia, h.coneLen);
  v -= cyl(h.bore, headLength(h));
  if (h.socketOD) {
    v -= cyl(h.socketOD, h.headLen) - cyl(h.bore, h.headLen);
  } else if (h.style === "male") {
    const c = maleCone(h);
    v -= frustum(c.mouth, h.bore, c.len) - cyl(h.bore, c.len);
  }
  const cut = faceCut(h);
  const inner = cut.inner * 2, outer = cut.outer * 2;
  v -= (cut.chamfer ? frustum(inner, outer, cut.depth) : cyl(outer, cut.depth)) - cyl(inner, cut.depth);
  return Math.max(0, v);
}

export function bodyVolume(b: Body) {
  return b.type === "Adapter" ? (Math.sqrt(3) / 2) * b.width * b.width * b.height : b.width * b.width * b.height;
}

/** Finished weight of ONE piece in grams. */
export function pieceGrams(body: Body, ports: Port[], density: number) {
  let mm3 = bodyVolume(body);
  for (const p of ports) {
    mm3 -= cyl(p.head.bore, portDepth(body, p.slot));
    mm3 += headVolume(p.head);
  }
  return (Math.max(0, mm3) / 1000) * density;
}

function fitHead(selection: Selection): FittedHead {
  const { od, pitch } = threadSize(selection);
  const { seal, form } = selection;
  const seat = shop.seats[seal];
  let requiredOD = od;
  let allowance = seat.allowance;
  if (seal === "Ferrule Degree") {
    const [series, size] = selection.ferrule.split(" ");
    const ferruleOD = Number(size) + 2 * shop.ferruleBuild[series as keyof typeof ferrules];
    requiredOD = Math.max(od, ferruleOD);
    allowance += ferruleOD * shop.ferruleLengthRatio;
  }
  const socketOD = form === "Male" ? 0 : od;
  const headOD = socketOD ? requiredOD + 2 * shop.wall : od;
  const collarDia = Math.max(headOD, requiredOD) + 2 * shop.wall;
  const bore = od * shop.boreRatio;
  const name = selection.family === "Ferrule Degree" ? [seal,selection.ferrule+" mm",form].join(" · ") : [selection.family, selection.size, form, seal, seal === "Ferrule Degree" && selection.ferrule].filter(Boolean).join(" · ");
  return {
    id: name, name, style: form === "Swivel" ? "swivel" : "male", socketOD, pitch, seal, tapered:selection.family==="BSPT" || selection.family==="NPT",
    collarDia, collarThk: Math.max(shop.minCollar, shop.collarRatio * collarDia) + allowance,
    headOD, headLen: Math.max(shop.minTurns * pitch, od * shop.engagementRatio[form]),
    neckDia: headOD * shop.neckRatio, neckLen: pitch * shop.neckPitches,
    bore, drill: bore * shop.drillRatio, coneAngle: seat.angle, coneLen: 0, tipDia: headOD,
  };
}

export function autoFit(type: BodyType, selections: readonly Selection[]) {
  const ports = SLOTS[type].map((slot, i) => ({ ...slot, head: fitHead(selections[i] ?? defaultPort) }));
  const required = Math.max(...ports.map(p => p.head.collarDia));
  const width = type === "Adapter" ? shop.hexAF.find(af => af >= required) : Math.ceil(required / shop.blockStep) * shop.blockStep;
  if (!width) throw new Error("No configured hex stock clears these ports");
  const body: Body = { id: type, type, name: TYPE_LABEL[type], width, height: type === "Adapter" ? width * shop.hexLengthRatio : width };
  const legs = ports.map(p => portDepth(body, p.slot) + headLength(p.head));
  const overallHeight = legs[0] + (type === "Elbow" ? body.height / 2 : legs[1]);
  const overallWidth = type === "Adapter" ? 2 * halfWidth(body) : halfWidth(body) + legs[legs.length - 1];
  return { body, ports, legs, overallHeight, overallWidth };
}

// ---------- formatting ----------
export const n2 = (v: number) => Number(v.toFixed(2)).toString();
export const fmtLen = (mm: number, unit: Unit) => (unit === "mm" ? `${n2(mm)} mm` : `${(mm / 25.4).toFixed(3)}"`);
export const fmtDia = (mm: number, unit: Unit) => (unit === "mm" ? `${n2(mm)} dia` : `${(mm / 25.4).toFixed(3)}" dia`);
