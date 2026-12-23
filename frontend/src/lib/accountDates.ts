export function localDay(date = new Date()) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
export function addDays(day:string, days:number) {
  if (!day) return "";
  const date = new Date(day+"T12:00:00");
  date.setDate(date.getDate()+days);
  return localDay(date);
}
export function invoiceDue(invoice:{date:string;dueDate?:string}) {
  return invoice.dueDate || addDays(invoice.date,30);
}
