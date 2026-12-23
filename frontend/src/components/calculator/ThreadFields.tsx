import { useId } from "react";
import { catalog, forms, seals, ferrules, threadSize, type Selection } from "@/lib/threadCatalog";

function Field({label, value, children, change}: {label:string; value:string; children:React.ReactNode; change:(v:string)=>void}) {
  const id = useId();
  return <div className="min-w-0 text-xs font-semibold"><label htmlFor={id}>{label}</label>
    <select id={id} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900" value={value} onChange={e => change(e.target.value)}>
      {children}
    </select></div>;
}
const options = (items: readonly string[]) => items.map(item => <option key={item}>{item}</option>);

export default function ThreadFields({value, change}: {value: Selection; change:(t:Selection)=>void}) {
  const size = threadSize(value);
  const isFerrule = value.family === "Ferrule Degree";
  const [series, tube] = value.ferrule.split(" ") as [keyof typeof ferrules,string];
  function changeFamily(name: string) {
    const family = name as Selection["family"];
    if (family === "Ferrule Degree") change({...value, family, seal:family, size:tube});
    else change({...value, family, size:catalog[family][0].name, seal:isFerrule ? "BSP Degree" : value.seal});
  }
  return <div className="space-y-2">
    <div className="grid grid-cols-3 gap-2">
      <Field label="Thread family" value={value.family} change={changeFamily}>{options([...Object.keys(catalog),"Ferrule Degree"])}</Field>
      {isFerrule ? <Field label="Ferrule size (mm)" value={tube} change={size=>change({...value,size,ferrule:series+" "+size})}>{options(ferrules[series].map(String))}</Field>
        : <Field label="Nominal size" value={value.size} change={size=>change({...value,size})}>{options(catalog[value.family as keyof typeof catalog].map(s=>s.name))}</Field>}
      <Field label="Connection" value={value.form} change={form=>change({...value,form:form as Selection["form"]})}>{options(forms)}</Field>
    </div>
    <p className="text-xs text-slate-600">Ø {size.od.toFixed(2)} mm · {size.tpi ? size.tpi+" TPI" : size.pitch+" mm pitch"}</p>
    <div className="grid grid-cols-2 gap-2">
      <Field label="Head style" value={value.seal} change={seal=>{
        if(seal==="Ferrule Degree") changeFamily(seal);
        else change({...value, ...(isFerrule ? {family:"BSP" as const,size:"1/2"} : {}), seal:seal as Selection["seal"]});
      }}>{options(seals)}</Field>
      {isFerrule && <Field label="Ferrule series" value={series} change={v=>{
        const sizes=ferrules[v as keyof typeof ferrules];
        const size=String(sizes.includes(Number(tube)) ? tube : sizes[0]);
        change({...value,size,ferrule:v+" "+size});
      }}>{options(Object.keys(ferrules))}</Field>}
    </div>
  </div>;
}
