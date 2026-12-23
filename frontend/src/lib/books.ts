export type Kind = "Invoice" | "Payment" | "Expense";
export type Entry = {
  id: string; kind: Kind; party: string; date: string; amount: number;
  reference: string; description: string; invoiceId: string; attachment?: File;
  dueDate?: string; method?: string;
};
export type Job = {description:string; cost:number};
export const rupees = (paise:number) => (paise/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
export function balance(invoice:Entry, rows:Entry[]) {
  return invoice.amount - rows.filter(r=>r.kind==="Payment" && r.invoiceId===invoice.id).reduce((sum,r)=>sum+r.amount,0);
}
function open():Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("rahul-engineering-books",2);
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains("entries")) req.result.createObjectStore("entries",{keyPath:"id"});
      req.result.createObjectStore("customers",{keyPath:"name"});
    };
    req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close(); resolve(req.result)};
    req.onerror=()=>reject(req.error);
  });
}
export async function entries():Promise<Entry[]> {
  const db=await open();
  return new Promise((resolve,reject)=>{
    const req=db.transaction("entries").objectStore("entries").getAll();
    req.onsuccess=()=>{db.close();resolve(req.result)};
    req.onerror=()=>{db.close();reject(req.error)};
  });
}
export async function saveEntry(row:Entry) {
  const db=await open();
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction("entries","readwrite");
    const store=tx.objectStore("entries");
    let issue="";
    const req=store.getAll();
    req.onsuccess=()=>{
      const rows:Entry[]=req.result;
      const invoice=rows.find(r=>r.id===row.invoiceId && r.kind==="Invoice");
      if (!Number.isSafeInteger(row.amount)||row.amount<=0) issue="Enter a positive amount.";
      if(row.kind==="Payment" && (!invoice || row.amount>balance(invoice,rows))) issue="Payment exceeds the outstanding invoice balance.";
      if(row.kind==="Invoice" && rows.some(r=>r.kind==="Invoice" && r.reference.toLowerCase()===row.reference.toLowerCase())) issue="This invoice number already exists.";
      if(issue) tx.abort(); else store.add({...row,party:row.kind==="Payment" && invoice ? invoice.party : row.party});
    };
    tx.oncomplete=()=>{db.close();resolve()};
    tx.onabort=()=>{db.close();reject(new Error(issue || "Could not save the record in browser storage."))};
  });
}

export type Customer = {name:string; contact:string};
export async function customers():Promise<Customer[]> {
  const db=await open();
  return new Promise((resolve,reject)=>{
    const request=db.transaction("customers").objectStore("customers").getAll();
    request.onsuccess=()=>{db.close();resolve(request.result)};
    request.onerror=()=>{db.close();reject(request.error)};
  });
}
export async function saveCustomer(profile:Customer,original:string) {
  const db=await open();
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction(["customers","entries"],"readwrite");
    const directory=tx.objectStore("customers"), ledger=tx.objectStore("entries");
    let reason="Customer could not be saved.";
    const names=directory.getAllKeys(), records=ledger.getAll();
    records.onsuccess=()=>{
      const rows:Entry[]=records.result;
      const exists=[...names.result.map(String),...rows.filter(r=>r.kind==="Invoice").map(r=>r.party)]
        .some(name=>name!==original && name.toLowerCase()===profile.name.toLowerCase());
      if(!profile.name.trim() || exists){reason="Enter a unique customer name.";tx.abort();return;}
      if(original && original!==profile.name){
        directory.delete(original);
        for(const row of rows) if(row.kind!=="Expense" && row.party===original) ledger.put({...row,party:profile.name});
      }
      directory.put(profile);
    };
    tx.oncomplete=()=>{db.close();resolve()};
    tx.onabort=()=>{db.close();reject(Error(reason))};
  });
}
