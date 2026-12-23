import { addDays,invoiceDue,localDay } from "./accountDates.ts";
import { balance,type Entry } from "./books.ts";

export function reminderEnd(day:string,period:number){
  const date=new Date(day+"T12:00:00");
  if(period===7) return addDays(day,6-(date.getDay()+6)%7);
  if(period===30) return localDay(new Date(date.getFullYear(),date.getMonth()+1,0,12));
  return day;
}

export function paymentAlerts(rows:Entry[],day:string,horizon:number) {
  const end=reminderEnd(day,horizon);
  const effective=rows.filter(r=>r.date<=day);
  return effective.filter(r=>r.kind==="Invoice").flatMap(invoice=>{
    const amount=balance(invoice,effective);
    if(amount<=0) return [];
    const last=effective.filter(p=>p.kind==="Payment" && p.invoiceId===invoice.id).map(p=>p.date).sort().at(-1);
    const due=invoiceDue(invoice), idle=!!last && addDays(last,30)<=day;
    if(due>end && !idle) return [];
    return [{invoice,amount,due,last,idle}];
  }).sort((a,b)=>a.due.localeCompare(b.due));
}

