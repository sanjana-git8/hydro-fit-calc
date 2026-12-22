import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { balance, entries, rupees, type Entry, type Job, type Kind } from "@/lib/books";
import TransactionForm from "@/components/TransactionForm";
import { downloadBlob } from "@/lib/library";
import "./accounts.css";

const total = (rows: Entry[]) => rows.reduce((sum, row) => sum + row.amount, 0);
const today = () => new Date().toLocaleDateString("en-CA");
const dateText = (date: string) => new Date(date + "T12:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
function status(row: Entry, rows: Entry[]) {
  const due = balance(row,rows);
  if (!due) return "Paid";
  if (row.dueDate && row.dueDate < today()) return "Overdue";
  return due < row.amount ? "Partially paid" : "Unpaid";
}
const sections = {Invoice:"Invoices",Payment:"Payments",Expense:"Expenses"};
type Section = Kind | "Customers";
function Metric({label,value}: {label:string;value:number}) {
  return <div className="account-metric"><span>{label}</span><strong>{rupees(value)}</strong></div>;
}

export default function Books() {
  const job = (useLocation().state as {job?:Job}|null)?.job;
  const [rows,setRows] = useState<Entry[]>([]);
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
    try { setRows((await entries()).sort((a,b) => b.date.localeCompare(a.date))); }
    catch { setMessage("Browser storage is unavailable."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); window.addEventListener("focus",refresh); return () => window.removeEventListener("focus",refresh); },[]);
  const invoices = rows.filter(r => r.kind === "Invoice");
  const parties = [...new Set(invoices.map(r => r.party))].sort((a,b) => a.localeCompare(b));
  const customerInvoices = customer ? invoices.filter(r => r.party === customer) : invoices;
  const ids = new Set(customerInvoices.map(r => r.id));
  const visible = customer ? rows.filter(r => (r.kind === "Invoice" && ids.has(r.id)) || (r.kind === "Payment" && ids.has(r.invoiceId))) : rows;
  const payments = visible.filter(r => r.kind === "Payment");
  const sales = total(customerInvoices), received = total(payments), spent = total(rows.filter(r => r.kind === "Expense"));
  const selected = visible.find(r => r.id === detail);
  const linked = visible.find(r => r.kind === "Invoice" && r.id === selected?.invoiceId);
  const matches = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const list = visible.filter(r => r.kind === section && matches([r.party,r.reference,r.description,invoices.find(i=>i.id===r.invoiceId)?.reference].join(" ")) &&
    (section !== "Invoice" || filter === "All" || status(r,rows) === filter));

  function navigate(next:Section) {
    setSection(next); setQuery(""); setFilter("All"); setDetail(""); setForm(null); setMessage("");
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
        <nav aria-label="Accounts sections">{(customer ? ["Invoice","Payment"] as const : ["Invoice","Payment","Expense","Customers"] as const).map(s =>
          <button key={s} aria-current={s===section ? "page" : undefined} onClick={()=>navigate(s)}>{s==="Customers"?s:sections[s]}</button>)}</nav>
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
        {message && <p role="status" className="no-print">{message}</p>}
        {!customer && section==="Expense" && <section className="account-metrics no-print">
          <Metric label="Expenses recorded" value={spent}/><Metric label="Sales less expenses" value={sales-spent}/><Metric label="Net cash received" value={received-spent}/>
        </section>}
        {form && !customer ? <section className="account-panel"><div className="account-heading"><h2>{form==="Invoice"?"New invoice":form==="Payment"?"Record payment":"New expense"}</h2>
          <button className="account-link" onClick={()=>setForm(null)}>Cancel</button></div>
          <TransactionForm key={form+initialInvoice} rows={rows} kind={form} initialInvoice={initialInvoice} job={job} saved={async()=>{
            await refresh();setForm(null);setMessage(form+" saved.");
          }}/></section>
        : selected ? <section className="account-panel account-document">
          <div className="account-heading no-print"><button className="account-link" onClick={()=>setDetail("")}>← Back to {section==="Customers"?"customers":sections[section].toLowerCase()}</button>
            <button className="account-secondary" onClick={()=>window.print()}>Print {selected.kind==="Payment"?"receipt":selected.kind.toLowerCase()}</button></div>
          <p>Rahul Engineering Works</p><h2>{selected.kind==="Payment"?"Payment receipt":selected.kind} {selected.reference}</h2>
          <p>{selected.party} · {dateText(selected.date)}</p>
          {selected.description && <p>{selected.description}</p>}
          <dl><dt>Amount</dt><dd>{rupees(selected.amount)}</dd>
          {selected.kind==="Invoice" && <><dt>Status</dt><dd>{status(selected,rows)}</dd><dt>Due date</dt><dd>{selected.dueDate?dateText(selected.dueDate):"—"}</dd>
            <dt>Balance due</dt><dd>{rupees(balance(selected,rows))}</dd></>}
          {linked && <><dt>Invoice</dt><dd>{linked.reference}</dd></>}
          {selected.method && <><dt>Payment method</dt><dd>{selected.method}</dd></>}</dl>
          {selected.kind==="Invoice" && <><h3>Payments received</h3>{payments.filter(p=>p.invoiceId===selected.id).length===0 && <p>No payments recorded.</p>}
            {payments.filter(p=>p.invoiceId===selected.id).map(p=><button className="account-row" key={p.id} onClick={()=>{navigate("Payment");setDetail(p.id)}}>
              <span>{p.reference || "Receipt"}<small>{dateText(p.date)}</small></span><b>{rupees(p.amount)}</b></button>)}</>}
          {selected.attachment && <button className="account-link no-print" onClick={()=>downloadBlob(selected.attachment!,selected.attachment!.name)}>Download {selected.attachment.name}</button>}
          {!customer && selected.kind==="Invoice" && balance(selected,rows)>0 && <button className="account-primary no-print" onClick={()=>openForm("Payment",selected.id)}>Record payment</button>}
        </section>
        : <section className="account-panel no-print"><div className="account-heading"><h2>{section==="Customers"?"Customers":sections[section]}</h2>
          {!customer && section!=="Customers" && <button className="account-primary" onClick={()=>openForm(section)}>{section==="Payment"?"Record payment":section==="Invoice"?"New invoice":"New expense"}</button>}</div>
          <div className="account-filters"><input className="account-control" aria-label="Search records" placeholder={section==="Customers"?"Search customers":"Search by name or reference"} value={query} onChange={e=>setQuery(e.target.value)}/>
          {section==="Invoice" && <select className="account-control" aria-label="Invoice status" value={filter} onChange={e=>setFilter(e.target.value)}>
            {["All","Unpaid","Partially paid","Overdue","Paid"].map(s=><option key={s} value={s}>{s==="All"?"All statuses":s}</option>)}</select>}</div>
          {section==="Customers" ? <>
            {parties.filter(matches).map(p=><button key={p} className="account-row" onClick={()=>statement(p)}><span><b>{p}</b><small>View customer statement</small></span><b>{rupees(invoices.filter(i=>i.party===p).reduce((sum,i)=>sum+balance(i,rows),0))} due ›</b></button>)}
            {!parties.filter(matches).length && <p className="account-empty">{loading?"Loading customers…":query?"No matching customers.":"Create an invoice to start a customer statement."}</p>}</>
          : <>{list.map(r=><button className="account-row" key={r.id} onClick={()=>setDetail(r.id)}>
            <span><b>{r.reference || r.kind}</b><small>{r.party} · {dateText(r.date)}</small></span>
            <span className="account-number"><b>{rupees(r.amount)}</b><small>{r.kind==="Invoice"?status(r,rows):r.kind==="Payment"?invoices.find(i=>i.id===r.invoiceId)?.reference:r.kind}</small></span></button>)}
            {!list.length && <p className="account-empty">{loading?"Loading records…":query||filter!=="All"?"No matching records.":"No "+sections[section].toLowerCase()+" recorded yet."}</p>}</>}
        </section>}
        {showStatement && <section className="print-only"><h2>Invoice and payment history</h2>{visible.map(r=><p key={r.id}>{dateText(r.date)} · {r.kind} · {r.reference || invoices.find(i=>i.id===r.invoiceId)?.reference} · {rupees(r.amount)}</p>)}</section>}
      </div>
    </div>
  </main>;
}

