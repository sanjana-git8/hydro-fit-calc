import assert from "node:assert/strict";
import test from "node:test";
import { extractFields } from "../frontend/src/lib/invoiceFields.ts";
import { addDays,invoiceDue } from "../frontend/src/lib/accountDates.ts";

test("invoice totals and dates take precedence over line items and deadlines",()=>{
  const data=extractFields("Bill to: Mira Works\nInvoice No. RW-25\nInvoice date: 30/01/2024\nDue date: 20/02/2024\nSubtotal: 1,000\nGrand Total: INR 1,180.50");
  assert.deepEqual(data,{party:"Mira Works",reference:"RW-25",date:"2024-01-30",amount:"1180.50"});
  assert.equal(addDays(data.date,30),"2024-02-29");
  assert.equal(invoiceDue({date:data.date,dueDate:"2024-02-20"}),"2024-02-20");
});

test("tabular invoice imports and invalid dates",()=>{
  const data=extractFields('Customer,Invoice number,Date,Total\nMira Works,RW-28,31/02/2025,"1,234.60"');
  assert.deepEqual(data,{party:"Mira Works",reference:"RW-28",amount:"1234.60"});
});

test("partial payment inactivity follows the latest payment and stops at settlement",async()=>{
  const {paymentAlerts}=await import("../frontend/src/lib/paymentAlerts.ts");
  const invoice={id:"i",kind:"Invoice",date:"2024-01-01",amount:10000};
  const payment={kind:"Payment",invoiceId:"i",date:"2024-01-12",amount:1000};
  const rows=[invoice,payment,{...payment,date:"2024-01-25"}];
  assert.equal(paymentAlerts(rows,"2024-01-24",1).length,0);
  assert.equal(paymentAlerts(rows,"2024-01-24",30).length,1);
  assert.equal(paymentAlerts(rows,"2024-02-23",1)[0].idle,false);
  assert.equal(paymentAlerts(rows,"2024-02-24",1)[0].idle,true);
  assert.equal(paymentAlerts([...rows,{...payment,date:"2024-02-24",amount:8000}],"2024-02-24",7).length,0);
});
