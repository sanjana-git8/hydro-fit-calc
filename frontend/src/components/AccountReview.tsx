import { useState } from "react";
import { paymentAlerts, reminderEnd } from "@/lib/paymentAlerts";
import { rupees,type Entry } from "@/lib/books";

export function Alerts({rows,day,open,period,setPeriod}:{rows:Entry[];day:string;open:(id:string)=>void;period:number;setPeriod:(n:number)=>void}) {
  const items=paymentAlerts(rows,day,period);
  return <section className="account-panel"><div className="account-heading"><h2>Payment alerts</h2>
    <label>Reminder frequency <select className="account-control" value={period} onChange={e=>setPeriod(Number(e.target.value))}>
      <option value={1}>Daily</option><option value={7}>Weekly</option><option value={30}>Monthly</option></select></label></div>
    <p>Outstanding reminders through {reminderEnd(day,period)}, including overdue invoices.</p>
    {items.map(({invoice,amount,due,last,idle})=><button key={invoice.id} className="account-row" onClick={()=>open(invoice.id)}>
      <span><b>{invoice.party} · {invoice.reference}</b><small>{due<day?"Overdue since":due===day?"Due today":"Due"} {due}</small>
      {idle && <small>No further payment for at least 30 days. Last payment on {last}.</small>}</span>
      <b>{rupees(amount)} due</b></button>)}
    {!items.length && <p className="account-empty">No payment reminders for this period.</p>}</section>;
}

export function MonthlyReport({rows,day}:{rows:Entry[];day:string}) {
  const [month,setMonth]=useState(day.slice(0,7));
  const ledger=rows.filter(r=>r.kind!=="Expense" && r.date.slice(0,7)<=month);
  const parties=[...new Set(ledger.map(r=>r.party))].sort();
  const summary=parties.map(party=>{
    let opening=0,sales=0,received=0;
    for(const r of ledger.filter(r=>r.party===party)){
      if(!r.date.startsWith(month)) opening+=r.kind==="Invoice"?r.amount:-r.amount;
      else if(r.kind==="Invoice") sales+=r.amount;
      else received+=r.amount;
    }
    return {party,opening,sales,received,closing:opening+sales-received};
  }).filter(s=>s.opening || s.sales || s.received);
  return <section className="account-panel"><div className="account-heading"><div><h2>Monthly report</h2><p>{month}</p></div>
    <label className="no-print">Report month <input className="account-control" type="month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/></label>
    <button className="account-secondary no-print" onClick={()=>window.print()}>Print report</button></div>
    <div style={{overflowX:"auto"}}><table className="monthly-report"><thead><tr>{["Customer","Opening balance","Invoiced","Received","Closing balance"].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{summary.map(s=><tr key={s.party}><th>{s.party}</th>{[s.opening,s.sales,s.received,s.closing].map((n,i)=><td key={i}>{rupees(n)}</td>)}</tr>)}</tbody>
    <tfoot><tr><th>Total</th>{(["opening","sales","received","closing"] as const).map(k=><td key={k}>{rupees(summary.reduce((n,s)=>n+s[k],0))}</td>)}</tr></tfoot></table></div>
    {!summary.length && <p className="account-empty">No activity or opening balance for this month.</p>}</section>;
}
