export type InvoiceFields = Partial<Record<"party"|"reference"|"date"|"amount"|"description",string>>;

export function extractFields(source:string):InvoiceFields {
  const fields:InvoiceFields={};
  const lines=source.replace(/\r/g,"").split("\n").map(s=>s.trim()).filter(Boolean);
  const split=(line:string)=>line.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c=>c.trim().replace(/^"|"$/g,""));
  if(lines.length>=2) {
    const keys=split(lines[0]), values=split(lines[1]);
    if(keys.length>1 && keys.length===values.length && keys.every(k=>/^[A-Za-z #._]+$/.test(k))) {
      lines.unshift(...keys.map((key,i)=>key+": "+values[i]));
    }
  }
  const text=lines.join("\n");
  const value=(label:string,pattern:string)=>text.match(new RegExp("(?:^|\\n|\\t| {2,})\\s*(?:"+label+")[ \\t]*(?:[:=#,]|\\t)?[ \\t]*(?:\\n[ \\t]*)?("+pattern+")","i"))?.[1]?.trim();
  fields.party=value("bill(?:ed)?\\s*to|buyer(?: name)?|customer(?: name)?|party(?: name)?","[^\\n\\t]+");
  fields.reference=value("(?:tax\\s+)?(?:invoice|inv\\.?)[ \\t]*(?:number|no\\.?|#|id)|reference","[\\w][\\w./-]*");
  fields.description=value("description|particulars","[^\\n\\t]+");
  const amountPattern="(?:(?:INR|Rs\\.?|₹)\\s*)?([\\d,]+(?:\\.\\d{1,2})?)(?=\\s|$)";
  const total=value("grand\\s+total|invoice\\s+(?:total|amount)|total\\s+(?:payable|amount)|net\\s+(?:payable|total)",amountPattern)
    || value("total|amount",amountPattern);
  if(total) fields.amount=total.replace(/[^\d.]/g,"");
  const date=value("(?:invoice\\s+|issue\\s+)?date|dated","(?:\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{1,2}[-/. ](?:\\d{1,2}|[A-Za-z]{3,9})[-/. ,]+\\d{2,4})");
  if(date) {
    const [a,b,c]=date.split(/[-/. ,]+/);
    const year=a.length===4?a:c.length===2?"20"+c:c;
    const month=/^\d+$/.test(b)?Number(b):1+"jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(b.slice(0,3).toLowerCase());
    const day=Number(a.length===4?c:a);
    const check=new Date(Number(year),month-1,day,12);
    if(check.getMonth()===month-1 && check.getDate()===day) fields.date=[year,String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
  }
  return Object.fromEntries(Object.entries(fields).filter(([,v])=>v));
}
