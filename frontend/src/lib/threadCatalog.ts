// Dimensions in mm. Inch pitch is converted from threads per inch.
export interface ThreadSize { name: string; od: number; pitch: number; tpi?: number }
function inch(name: string, od: number, tpi: number): ThreadSize {
  return { name, od, tpi, pitch: 25.4 / tpi };
}
function metric(od: number, pitch: number): ThreadSize {
  return { name: `M${od} × ${pitch}`, od, pitch };
}
// BSP major OD and BSPT basic OD at the gauge plane and TPI (supplement to sheet):
// https://britishmetrix.com/images/pdf/technical/bspp_bspt_4.htm
const bsp = [
  inch("1/8",9.728,28), inch("1/4",13.157,19), inch("3/8",16.662,19),
  inch("1/2",20.955,14), inch("5/8",22.911,14), inch("3/4",26.441,14),
  inch("1",33.249,11), inch("1 1/4",41.910,11), inch("1 1/2",47.803,11), inch("2",59.614,11),
];
export const catalog = {
  BSP: bsp,
  BSPT: bsp.filter(s => !["5/8","2"].includes(s.name)),
  // NPT taper has no single OD. Use nominal pipe OD for the material envelope.
  // Pipe OD and TPI supplement the sheet: https://amesweb.info/screws/NPT-Thread-Chart.aspx
  NPT: [inch("1/8",10.287,27), inch("1/4",13.716,18), inch("3/8",17.145,18),
    inch("1/2",21.336,14), inch("3/4",26.670,14), inch("1",33.401,11.5),
    inch("1 1/4",42.164,11.5), inch("1 1/2",48.260,11.5)],
  UNF: [
    inch("7/16",25.4*7/16,20), inch("1/2",12.7,20), inch("9/16",25.4*9/16,18),
    inch("5/8",25.4*5/8,18), inch("11/16",25.4*11/16,16), inch("3/4",19.05,16),
    inch("13/16",25.4*13/16,16), inch("7/8",25.4*7/8,14), inch("1",25.4,14),
    inch("1 1/16",25.4*17/16,12), inch("1 3/16",25.4*19/16,12), inch("1 5/16",25.4*21/16,12),
    inch("1 7/16",25.4*23/16,12), inch("1 5/8",25.4*13/8,12), inch("1 11/16",25.4*27/16,12),
    inch("1 7/8",25.4*15/8,12), inch("2 1/2",63.5,12),
  ],
  Metric: [...[10,12,14,16,18,20,22,24,26,30].map(od => metric(od,1.5)),
    metric(30,2), metric(36,1.5), metric(36,2), metric(42,2), metric(45,1.5), metric(52,2)],
};
export const seals = ["BSP Degree","UNF Degree","Ferrule Degree","O'Ring Face Groove","No Degree (Only Chamfer)"] as const;
export const ferrules = { LL: [4,6,8], L: [6,8,10,12,15,18,22,28,35,42], S: [6,8,10,12,14,16,20,25,30,38] };
export const forms = ["Male","Swivel","Female"] as const;
export interface Selection {
  family: keyof typeof catalog | "Ferrule Degree";
  size: string;
  form: typeof forms[number];
  seal: typeof seals[number];
  ferrule: string;
}
export const defaultPort: Selection = { family:"BSP", size:"1/2", form:"Male", seal:"BSP Degree", ferrule:"L 15" };
export function threadSize(port: Selection) {
  if (port.family === "Ferrule Degree") {
    // Tube-side thread sizes from the DIN 2353 fitting catalogue (DICSA).
    const diameters = {LL:[8,10,12], L:[12,14,16,18,22,26,30,36,45,52], S:[14,16,18,20,22,24,30,36,42,52]};
    const [series, tube] = port.ferrule.split(" ") as [keyof typeof ferrules,string];
    const od = diameters[series][ferrules[series].indexOf(Number(tube))];
    return metric(od, series === "LL" ? 1 : od >= 30 ? 2 : 1.5);
  }
  const size = catalog[port.family].find(row => row.name === port.size);
  if (!size) throw new Error(`Unknown ${port.family} size ${port.size}`);
  return size;
}
