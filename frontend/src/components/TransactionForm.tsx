import { useRef, useState, type FormEvent } from "react";
import { addDays, localDay } from "@/lib/accountDates";
import { balance, saveEntry, rupees, type Entry, type Job } from "@/lib/books";

const control = "account-control";
const action = "account-primary";
export default function TransactionForm({kind, rows, initialInvoice, job, parties, saved}: {
  kind: "Invoice"|"Payment"; rows: Entry[]; initialInvoice: string; job?: Job; parties:string[]; saved: () => Promise<void>;
}) {
  const [invoiceId,setInvoiceId] = useState(initialInvoice);
  const [issueDate,setIssueDate] = useState(localDay());
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const imported=useRef<Record<string,string>>({});
  const [reading,setReading]=useState(false);
  async function importFile(file:File, form:HTMLFormElement) {
    for(const [key,previous] of Object.entries(imported.current)) {
      const input=form.elements.namedItem(key);
      if(input instanceof HTMLInputElement && input.value===previous) {
        if(key==="date") setIssueDate(localDay()); else input.value="";
      }
    }
    imported.current={};
    setReading(true);setMessage("Reading invoice…");
    try {
      const {readInvoice}=await import("@/lib/invoiceReader");
      const fields=await readInvoice(file);
      imported.current=fields;
      setIssueDate(fields.date || "");
      for(const [key,value] of Object.entries(fields)) {
        if(key!=="date") {
          const input=form.elements.namedItem(key);
          if(input instanceof HTMLInputElement) input.value=value;
        }
      }
      setMessage(Object.keys(fields).length ? "Review the imported details and complete any missing fields." : "No labeled invoice details found. Enter the details below.");
    }catch(err){setMessage((err instanceof Error?err.message:"Could not read this invoice.")+" You can still attach it and enter the details.")}
    finally{setReading(false)}
  }
  const unpaid = rows.filter(r => r.kind === "Invoice" && balance(r, rows) > 0);
  const selected = unpaid.find(r => r.id === invoiceId);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); if(busy || reading)return;
    const form=e.currentTarget, data=new FormData(form);
    const field=(name:string)=>String(data.get(name)??"").trim();
    const attachment=data.get("attachment");
    setBusy(true);
    try{
      const amount=field("amount");
      if(!/^\d+(\.\d{1,2})?$/.test(amount))throw Error("Enter rupees with up to two decimal places.");
      if(kind!=="Payment"&&!field("party"))throw Error("Enter a customer name.");
      if(kind==="Invoice"&&!field("reference"))throw Error("Enter an invoice number.");
      await saveEntry({id:crypto.randomUUID(),kind,date:field("date"),amount:Math.round(Number(amount)*100),party:field("party"),invoiceId:kind==="Payment"?invoiceId:"",reference:field("reference"),description:field("description"),dueDate:field("dueDate"),method:field("method"),attachment:attachment instanceof File && attachment.size ? attachment : undefined});
      await saved();
    }catch(err){setMessage(err instanceof Error?err.message:"Save failed.")}finally{setBusy(false)}
  }
  return <>
    {job&&kind!=="Payment"&&<p className="mb-3 text-sm">Calculator job · {job.description} · Estimated material cost {rupees(job.cost)}</p>}
    <form key={kind} onSubmit={submit} className="grid gap-3 text-sm sm:grid-cols-2">
      <label className="sm:col-span-2">{kind==="Invoice"?"Import invoice file":"Attach receipt"}<input name="attachment" type="file" className={control} disabled={reading} onChange={e=>{
        const file=e.target.files?.[0];
        if(kind==="Invoice" && file && e.target.form) void importFile(file,e.target.form);
      }}/></label>
      <fieldset disabled={reading || busy} className="contents">
      {kind==="Payment"?<label>Open invoice<select required className={control} value={invoiceId} onChange={e=>setInvoiceId(e.target.value)}><option value="">Choose an invoice</option>{unpaid.map(i=><option key={i.id} value={i.id}>{i.reference} · {i.party} · {rupees(balance(i,rows))} due</option>)}</select></label>:<label>Customer<input required name="party" list="invoice-customers" className={control}/><datalist id="invoice-customers">{parties.map(p=><option key={p}>{p}</option>)}</datalist></label>}
      <label>{kind==="Invoice"?"Invoice number":"Reference (optional)"}<input name="reference" required={kind==="Invoice"} className={control}/></label>
      <label>Date<input required type="date" name="date" className={control} value={issueDate} onChange={e=>setIssueDate(e.target.value)}/></label>
      <label>{kind==="Invoice"?"Sale amount":"Amount received"} (₹)<input name="amount" required type="number" min="0.01" step="0.01" className={control} key={invoiceId} defaultValue={kind==="Payment"&&selected?(balance(selected,rows)/100).toFixed(2):""}/></label>
      {kind==="Invoice" && <label>Payment reminder (30 days after invoice)<input readOnly type="date" name="dueDate" value={addDays(issueDate,30)} className={control}/></label>}
      {kind==="Payment" && <label>Payment method<select name="method" className={control}>{["Bank transfer","UPI","Cash","Cheque","Other"].map(m=><option key={m}>{m}</option>)}</select></label>}
      <label>Description<input name="description" className={control} defaultValue={kind!=="Payment"?job?.description:""}/></label>
      </fieldset>
      <button className={action} disabled={reading || busy || (kind==="Payment" && !unpaid.length)}>Save {kind.toLowerCase()}</button></form>
    {kind==="Payment" && !unpaid.length && <p>There are no outstanding invoices.</p>}
    <p role="status">{message}</p>
  </>;
}
