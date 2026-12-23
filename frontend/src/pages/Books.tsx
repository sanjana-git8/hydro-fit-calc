import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Alerts, MonthlyReport } from "@/components/AccountReview";
import { paymentAlerts } from "@/lib/paymentAlerts";
import { addDays, localDay, invoiceDue } from "@/lib/accountDates";
import { customers,saveCustomer,type Customer,balance, entries, rupees, type Entry, type Job } from "@/lib/books";
import TransactionForm from "@/components/TransactionForm";
import { downloadBlob } from "@/lib/library";
import "./accounts.css";

const total = (rows: Entry[]) => rows.reduce((sum, row) => sum + row.amount, 0);
const today = localDay;
const dateText = (date: string) => new Date(date + "T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
function status(row: Entry, rows: Entry[]) {
  const due = balance(row,rows);
  if (!due) return "Paid";
  if (invoiceDue(row) < today()) return "Overdue";
  return due < row.amount ? "Partially paid" : "Unpaid";
}
const sections = {Invoice:"Create invoice",Payment:"Payment tracking",Customers:"Customer management",Alerts:"Payment alerts",Report:"Monthly report"};
type Section=keyof typeof sections;
type Kind="Invoice"|"Payment";
function Metric({label,value}: {label:string;value:number}) {
  return <div className="account-metric"><span>{label}</span><strong>{rupees(value)}</strong></div>;
}

export default function Books() {
  const job = (useLocation().state as {job?:Job}|null)?.job;
  const [rows,setRows] = useState<Entry[]>([]);
  const [profiles,setProfiles]=useState<Customer[]>([]);
  const [editing,setEditing]=useState<string|null>(null);
  const [period,setPeriod]=useState(()=>Number(localStorage.getItem("books-reminder-frequency")) || 1);
  const [dismissed,setDismissed]=useState(()=>localStorage.getItem("books-reminder-reviewed") || "");
  const [day,setDay]=useState(today());
  const [section,setSection] = useState<Section>("Invoice");
  const [customer,setCustomer] = useState("");
  const [form,setForm] = useState<Kind|null>(job ? "Invoice" : null);
  const [initialInvoice,setInitialInvoice] = useState("");
  const [detail,setDetail] = useState("");
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState("All");
  const [message,setMessage] = useState("");
  const [loading,setLoading] = useState(true);
  async function refresh() {
    try {
      const [ledger,directory]=await Promise.all([entries(),customers()]);
      setRows(ledger.sort((a,b)=>b.date.localeCompare(a.date)));setProfiles(directory);setDay(today());
    }
    catch { setMessage("Browser storage is unavailable."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); window.addEventListener("focus",refresh); return () => window.removeEventListener("focus",refresh); },[]);
  useEffect(()=>{const timer=setInterval(()=>setDay(today()),60000);return ()=>clearInterval(timer)},[]);
  const reminders=paymentAlerts(rows,day,period);
  const dueCount=reminders.length;
  const periodStart=period===30 ? day.slice(0,7) : period===7 ? addDays(day,-((new Date(day+"T12:00:00").getDay()+6)%7)) : day;
  const digestKey=period+"-"+periodStart;
  function reviewReminders(){
    setDismissed(digestKey);
    localStorage.setItem("books-reminder-reviewed",digestKey);
    navigate("Alerts");
  }
  const invoices = rows.filter(r => r.kind === "Invoice");
  const parties = [...new Set([...invoices.map(r => r.party),...profiles.map(p=>p.name)])].sort((a,b) => a.localeCompare(b));
  const customerInvoices = customer ? invoices.filter(r => r.party === customer) : invoices;
  const ids = new Set(customerInvoices.map(r => r.id));
  const visible = customer ? rows.filter(r => (r.kind === "Invoice" && ids.has(r.id)) || (r.kind === "Payment" && ids.has(r.invoiceId))) : rows;
  const payments = visible.filter(r => r.kind === "Payment");
  const sales = total(customerInvoices), received = total(payments);
  const selected = visible.find(r => r.id === detail);
  const linked = visible.find(r => r.kind === "Invoice" && r.id === selected?.invoiceId);
  const matches = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const list = visible.filter(r => r.kind === section && matches([r.party,r.reference,r.description,invoices.find(i=>i.id===r.invoiceId)?.reference].join(" ")) &&
    (section !== "Invoice" || filter === "All" || status(r,rows) === filter));

  function navigate(next:Section) {
    setEditing(null);setSection(next); setQuery(""); setFilter("All"); setDetail(""); setForm(null); setMessage("");
  }
  function openForm(kind: Kind, invoiceId="") {
    navigate(kind); setInitialInvoice(invoiceId); setForm(kind);
  }
  function statement(party:string) { navigate("Invoice"); setCustomer(party); }
  const showStatement = !!customer && !selected;
  return <main className="accounts">
    <header className="account-top no-print"><Link to="/">← Fitting calculator</Link><span>Rahul Engineering Works</span></header>
    <div className="account-shell">
      <aside className="account-nav no-print">
        <strong>{customer ? "Customer view" : "Business view"}</strong>
        <nav aria-label="Accounts sections">{(customer ? ["Invoice","Payment"] as const : ["Invoice","Customers","Payment","Alerts","Report"] as const).map(s =>
          <button key={s} aria-current={s===section ? "page" : undefined} onClick={()=>s==="Alerts"?reviewReminders():s==="Invoice" && !customer?openForm("Invoice"):navigate(s)}>{customer && s==="Invoice"?"Invoices":sections[s]}{s==="Alerts" && dueCount>0 ? " ("+dueCount+")" : ""}</button>)}</nav>
        {customer && <button className="account-link" onClick={()=>{setCustomer("");navigate("Customers")}}>← Business view</button>}
        <small>Records saved in this browser.</small>
      </aside>
      <div className="account-content">
        <header className="account-heading no-print"><div><p>{customer ? "Customer statement preview" : "Workshop accounts"}</p>
          <h1>{customer || "Business overview"}</h1></div>
          {customer && !detail && <button className="account-secondary" onClick={()=>window.print()}>Print statement</button>}
        </header>
        {showStatement && <div className="print-only"><h1>Customer statement</h1><p>Rahul Engineering Works · {customer} · {dateText(today())}</p></div>}
        <section className={'account-metrics '+(showStatement?'':'no-print')} aria-label="Account totals">
          <Metric label={customer?"Balance due":"Outstanding balance"} value={sales-received}/>
          <Metric label="Total invoiced" value={sales}/><Metric label={customer?"Payments made":"Payments received"} value={received}/>
        </section>
        {!customer && !form && section!=="Alerts" && dueCount>0 && dismissed!==digestKey && <div className="account-heading account-panel no-print" role="status">
          <div><b>{period===1?"Daily":period===7?"Weekly":"Monthly"} payment reminder</b><p>{dueCount} outstanding {dueCount===1?"invoice needs":"invoices need"} attention.
            {reminders.some(r=>r.idle) && " A partial payment has had no follow-up for 30 days."}</p></div>
          <button className="account-link" onClick={reviewReminders}>Review alerts</button></div>}
        {message && <p role="status" className="no-print">{message}</p>}
        {section==="Alerts" ? <Alerts rows={rows} day={day} period={period} setPeriod={n=>{setPeriod(n);localStorage.setItem("books-reminder-frequency",String(n))}} open={id=>{navigate("Invoice");setDetail(id)}}/>
        : section==="Report" ? <MonthlyReport rows={rows} day={day}/>
        : editing!==null ? <section className="account-panel"><h2>{editing?"Edit customer":"Add customer"}</h2>
          <form className="grid gap-3" onSubmit={async e=>{
            e.preventDefault();const data=new FormData(e.currentTarget);
            const name=String(data.get("name")).trim();
            try {await saveCustomer({name,contact:String(data.get("contact")).trim()},editing);await refresh();navigate("Customers");setCustomer("");setMessage("Customer saved.")}
            catch(error){setMessage(error instanceof Error?error.message:"Could not save customer.")}
          }}><label>Customer name<input className="account-control" name="name" required defaultValue={editing}/></label>
          <label>Contact details<input className="account-control" name="contact" defaultValue={profiles.find(p=>p.name===editing)?.contact}/></label>
          <div><button className="account-primary">Save customer</button> <button type="button" className="account-link" onClick={()=>setEditing(null)}>Cancel</button></div></form></section>
        : form && !customer ? <section className="account-panel"><div className="account-heading"><h2>{form==="Invoice"?"New invoice":"Record payment"}</h2>
          <button className="account-link" onClick={()=>setForm(null)}>Cancel</button></div>
          <TransactionForm key={form+initialInvoice} rows={rows} parties={parties} kind={form} initialInvoice={initialInvoice} job={job} saved={async()=>{
            await refresh();setForm(null);setMessage(form+" saved.");
          }}/></section>
        : selected ? <section className="account-panel account-document">
          <div className="account-heading no-print"><button className="account-link" onClick={()=>setDetail("")}>← Back to {section==="Customers"?"customers":section==="Invoice"?"invoices":sections[section].toLowerCase()}</button>
            <button className="account-secondary" onClick={()=>window.print()}>Print {selected.kind==="Payment"?"receipt":selected.kind.toLowerCase()}</button></div>
          <p>Rahul Engineering Works</p><h2>{selected.kind==="Payment"?"Payment receipt":selected.kind} {selected.reference}</h2>
          <p>{selected.party} · {dateText(selected.date)}</p>
          {selected.description && <p>{selected.description}</p>}
          <dl><dt>Amount</dt><dd>{rupees(selected.amount)}</dd>
          {selected.kind==="Invoice" && <><dt>Status</dt><dd>{status(selected,rows)}</dd><dt>Due date</dt><dd>{dateText(invoiceDue(selected))}</dd>
            <dt>Balance due</dt><dd>{rupees(balance(selected,rows))}</dd></>}
          {linked && <><dt>Invoice</dt><dd>{linked.reference}</dd></>}
          {selected.method && <><dt>Payment method</dt><dd>{selected.method}</dd></>}</dl>
          {selected.kind==="Invoice" && <><h3>Payments received</h3>{payments.filter(p=>p.invoiceId===selected.id).length===0 && <p>No payments recorded.</p>}
            {payments.filter(p=>p.invoiceId===selected.id).map(p=><button className="account-row" key={p.id} onClick={()=>{navigate("Payment");setDetail(p.id)}}>
              <span>{p.reference || "Receipt"}<small>{dateText(p.date)}</small></span><b>{rupees(p.amount)}</b></button>)}</>}
          {selected.attachment && <button className="account-link no-print" onClick={()=>downloadBlob(selected.attachment!,selected.attachment!.name)}>Download {selected.attachment.name}</button>}
          {!customer && selected.kind==="Invoice" && balance(selected,rows)>0 && <button className="account-primary no-print" onClick={()=>openForm("Payment",selected.id)}>Record payment</button>}
        </section>
        : <section className="account-panel no-print"><div className="account-heading"><h2>{section==="Invoice"?"Invoices":sections[section]}</h2>
          {section==="Customers" && <button className="account-primary" onClick={()=>setEditing("")}>Add customer</button>}
          {customer && <button className="account-secondary" onClick={()=>setEditing(customer)}>Edit customer</button>}
          {!customer && section!=="Customers" && <button className="account-primary" onClick={()=>openForm(section)}>{section==="Payment"?"Record payment":"New invoice"}</button>}</div>
          <div className="account-filters"><input className="account-control" aria-label="Search records" placeholder={section==="Customers"?"Search customers":"Search by name or reference"} value={query} onChange={e=>setQuery(e.target.value)}/>
          {section==="Invoice" && <select className="account-control" aria-label="Invoice status" value={filter} onChange={e=>setFilter(e.target.value)}>
            {["All","Unpaid","Partially paid","Overdue","Paid"].map(s=><option key={s} value={s}>{s==="All"?"All statuses":s}</option>)}</select>}</div>
          {section==="Customers" ? <>
            {parties.filter(matches).map(p=><button key={p} className="account-row" onClick={()=>statement(p)}><span><b>{p}</b><small>{profiles.find(profile=>profile.name===p)?.contact || "View customer statement"}</small></span><b>{rupees(invoices.filter(i=>i.party===p).reduce((sum,i)=>sum+balance(i,rows),0))} due ›</b></button>)}
            {!parties.filter(matches).length && <p className="account-empty">{loading?"Loading customers…":query?"No matching customers.":"Add a customer or create an invoice to start a statement."}</p>}</>
          : <>{list.map(r=><button className="account-row" key={r.id} onClick={()=>setDetail(r.id)}>
            <span><b>{r.reference || r.kind}</b><small>{r.party} · {dateText(r.date)}</small></span>
            <span className="account-number"><b>{rupees(r.amount)}</b><small>{r.kind==="Invoice"?status(r,rows):r.kind==="Payment"?invoices.find(i=>i.id===r.invoiceId)?.reference:r.kind}</small></span></button>)}
            {!list.length && <p className="account-empty">{loading?"Loading records…":query||filter!=="All"?"No matching records.":section==="Invoice"?"No invoices recorded yet.":"No payments recorded yet."}</p>}</>}
        </section>}
        {showStatement && <section className="print-only"><h2>Invoice and payment history</h2>{visible.map(r=><p key={r.id}>{dateText(r.date)} · {r.kind} · {r.reference || invoices.find(i=>i.id===r.invoiceId)?.reference} · {rupees(r.amount)}</p>)}</section>}
      </div>
    </div>
  </main>;
}

