import { useState, type FormEvent } from "react";
import { balance, saveEntry, rupees, type Entry, type Job, type Kind } from "@/lib/books";

const control = "account-control";
const action = "account-primary";
export default function TransactionForm({kind, rows, initialInvoice, job, saved}: {
  kind: Kind; rows: Entry[]; initialInvoice: string; job?: Job; saved: () => Promise<void>;
}) {
  const [invoiceId,setInvoiceId] = useState(initialInvoice);
  const [issueDate,setIssueDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const unpaid = rows.filter(r => r.kind === "Invoice" && balance(r, rows) > 0);
  const selected = unpaid.find(r => r.id === invoiceId);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); if(busy)return;
    const form=e.currentTarget, data=new FormData(form);
    const field=(name:string)=>String(data.get(name)??"").trim();
    const attachment=data.get("attachment");
    setBusy(true);
    try{
      const amount=field("amount");
      if(!/^\d+(\.\d{1,2})?$/.test(amount))throw Error("Enter rupees with up to two decimal places.");
      if(kind!=="Payment"&&!field("party"))throw Error("Enter a customer or supplier.");
      if(kind==="Invoice"&&!field("reference"))throw Error("Enter an invoice number.");
      await saveEntry({id:crypto.randomUUID(),kind,date:field("date"),amount:Math.round(Number(amount)*100),party:field("party"),invoiceId:kind==="Payment"?invoiceId:"",reference:field("reference"),description:field("description"),dueDate:field("dueDate"),method:field("method"),attachment:attachment instanceof File && attachment.size ? attachment : undefined});
      await saved();
    }catch(err){setMessage(err instanceof Error?err.message:"Save failed.")}finally{setBusy(false)}
  }
  return <>
    {job&&kind!=="Payment"&&<p className="mb-3 text-sm">Calculator job · {job.description} · Estimated material cost {rupees(job.cost)}</p>}
    <form key={kind} onSubmit={submit} className="grid gap-3 text-sm sm:grid-cols-2">
      {kind==="Payment"?<label>Open invoice<select required className={control} value={invoiceId} onChange={e=>setInvoiceId(e.target.value)}><option value="">Choose an invoice</option>{unpaid.map(i=><option key={i.id} value={i.id}>{i.reference} · {i.party} · {rupees(balance(i,rows))} due</option>)}</select></label>:<label>{kind==="Invoice"?"Customer":"Supplier / payee"}<input required name="party" className={control}/></label>}
      <label>{kind==="Invoice"?"Invoice number":"Reference (optional)"}<input name="reference" required={kind==="Invoice"} className={control}/></label>
      <label>Date<input required type="date" name="date" className={control} value={issueDate} onChange={e=>setIssueDate(e.target.value)}/></label>
      <label>{kind==="Invoice"?"Sale amount":kind==="Payment"?"Amount received":"Amount spent"} (₹)<input name="amount" required type="number" min="0.01" step="0.01" className={control} key={invoiceId} defaultValue={kind==="Payment"&&selected?(balance(selected,rows)/100).toFixed(2):kind==="Expense"&&job?(job.cost/100).toFixed(2):""}/></label>
      {kind==="Invoice" && <label>Due date (optional)<input type="date" name="dueDate" min={issueDate} className={control}/></label>}
      {kind==="Payment" && <label>Payment method<select name="method" className={control}>{["Bank transfer","UPI","Cash","Cheque","Other"].map(m=><option key={m}>{m}</option>)}</select></label>}
      <label>Description<input name="description" className={control} defaultValue={kind!=="Payment"?job?.description:""}/></label>
      <label>Attach invoice or receipt<input name="attachment" type="file" accept="image/*,application/pdf" className={control}/></label>
      <button className={action} disabled={busy || (kind==="Payment" && !unpaid.length)}>Save {kind.toLowerCase()}</button></form>
    {kind==="Payment" && !unpaid.length && <p>There are no outstanding invoices.</p>}
    <p role="status">{message}</p>
  </>;
}
