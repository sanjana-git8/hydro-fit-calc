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
  function changeFamily(name: string) {
    const family = name as Selection["family"];
    change({...value, family, size:catalog[family][0].name});
  }
  return <div className="space-y-2">
    <div className="grid grid-cols-3 gap-2">
      <Field label="Thread family" value={value.family} change={changeFamily}>{options(Object.keys(catalog))}</Field>
      <Field label="Nominal size" value={value.size} change={size => change({...value,size})}>{options(catalog[value.family].map(s => s.name))}</Field>
      <Field label="Connection" value={value.form} change={form => change({...value,form:form as Selection["form"]})}>{options(forms)}</Field>
    </div>
    <p className="text-xs text-slate-600">Ø {size.od.toFixed(2)} mm · {size.tpi ? size.tpi + " TPI" : size.pitch + " mm pitch"}</p>
    <div className="grid grid-cols-2 gap-2">
      <Field label="Head style" value={value.seal} change={seal => change({...value,seal:seal as Selection["seal"]})}>{options(seals)}</Field>
      {value.seal === "Ferrule Degree" && <Field label="Ferrule size" value={value.ferrule} change={ferrule => change({...value,ferrule})}>
        {Object.entries(ferrules).map(([series,sizes]) => <optgroup key={series} label={series + " series"}>{options(sizes.map(n => series + " " + n))}</optgroup>)}
      </Field>}
    </div>
  </div>;
}
