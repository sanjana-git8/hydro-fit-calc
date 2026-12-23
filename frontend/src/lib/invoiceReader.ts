import { extractFields } from "./invoiceFields";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import language from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

async function recognize(input:File|HTMLCanvasElement) {
  const {createWorker}=await import("tesseract.js");
  const langPath=new URL(".",new URL(language,window.location.href)).href;
  const worker=await createWorker("eng",1,{workerPath,corePath,langPath});
  try { return (await worker.recognize(input)).data.text; }
  finally {await worker.terminate();}
}

async function pdfText(file:File) {
  const pdf=await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc=pdfWorker;
  const task=pdf.getDocument({data:await file.arrayBuffer()});
  const doc=await task.promise;
  const pages:string[]=[];
  try {
    for(let i=1;i<=doc.numPages;i++) {
      const page=await doc.getPage(i);
      const content=await page.getTextContent();
      let text=content.items.map(item=>"str" in item ? item.str+(item.hasEOL?"\n":" ") : "").join("");
      if(text.trim().length<12) {
        const canvas=document.createElement("canvas"), base=page.getViewport({scale:1});
        const viewport=page.getViewport({scale:Math.min(2,2400/Math.max(base.width,base.height))});
        canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
        await page.render({canvas,viewport}).promise;
        text=await recognize(canvas);
      }
      pages.push(text);
      page.cleanup();
    }
    return pages.join("\n");
  } finally {await task.destroy();}
}

async function officeText(file:File) {
  const {unzipSync,strFromU8}=await import("fflate");
  let bytes=0;
  const parts=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
    if(!/^(word\/document|content|xl\/(?:sharedStrings|styles|workbook|worksheets\/sheet\d+))\.xml$/.test(entry.name)) return false;
    bytes+=entry.originalSize;
    if(bytes>32*1024*1024) throw Error("Document is too large to read.");
    return true;
  }});
  const parser=new DOMParser();
  const xml=(name:string)=>parser.parseFromString(strFromU8(parts[name]),"application/xml");
  const tags=(node:Document|Element,tag:string)=>Array.from(node.getElementsByTagNameNS("*",tag));
  if(parts["word/document.xml"] || parts["content.xml"]) {
    const doc=xml(parts["word/document.xml"]?"word/document.xml":"content.xml");
    return tags(doc,"p").map(p=>p.textContent).join("\n");
  }
  const strings=parts["xl/sharedStrings.xml"]?tags(xml("xl/sharedStrings.xml"),"si").map(si=>si.textContent):[];
  const styles=parts["xl/styles.xml"]?xml("xl/styles.xml"):null;
  const formats=styles?tags(styles,"cellXfs")[0]?.children:undefined;
  const dateCodes=new Set([14,15,16,17,22]);
  for(const fmt of styles?tags(styles,"numFmt"):[]) {
    if(/[dy]/i.test((fmt.getAttribute("formatCode")||"").replace(/"[^"]*"/g,""))) dateCodes.add(Number(fmt.getAttribute("numFmtId")));
  }
  const epoch1904=parts["xl/workbook.xml"] && ["1","true"].includes(tags(xml("xl/workbook.xml"),"workbookPr")[0]?.getAttribute("date1904")||"");
  return Object.keys(parts).filter(name=>name.includes("/sheet")).flatMap(name=>tags(xml(name),"row").map(row=>tags(row,"c").map(cell=>{
    const raw=tags(cell,"v")[0]?.textContent;
    const style=formats?.[Number(cell.getAttribute("s"))];
    if(raw && dateCodes.has(Number(style?.getAttribute("numFmtId"))) && Number.isFinite(Number(raw))) {
      const time=Date.UTC(epoch1904?1904:1899,epoch1904?0:11,epoch1904?1:30)+Math.floor(Number(raw))*86400000;
      return new Date(time).toISOString().slice(0,10);
    }
    return cell.getAttribute("t")==="s"?strings[Number(raw)]:raw??cell.textContent;
  }).join("\t"))).join("\n");
}

export async function readInvoice(file:File) {
  if(file.size>32*1024*1024) throw Error("This file exceeds the 32 MB import limit.");
  const ext=file.name.split(".").pop()?.toLowerCase()||"";
  let text:string;
  if(ext==="pdf" || file.type==="application/pdf") text=await pdfText(file);
  else if(file.type.startsWith("image/") || /^(png|jpe?g|webp|bmp|gif)$/.test(ext)) text=await recognize(file);
  else if(/^(docx|xlsx|odt|ods)$/.test(ext)) text=await officeText(file);
  else if(/^(html|htm)$/.test(ext)) {
    const doc=new DOMParser().parseFromString(await file.text(),"text/html");
    doc.querySelectorAll("style,script").forEach(el=>el.remove());
    doc.querySelectorAll("br,p,div,tr,td,th").forEach(el=>el.append(el.tagName==="TD" || el.tagName==="TH"?"\t":"\n"));
    text=doc.body.textContent || "";
  } else if(ext==="json") {
    const obj=JSON.parse(await file.text());
    text=Object.entries(Array.isArray(obj)?obj[0]:obj).map(([key,val])=>key.replace(/([a-z])([A-Z])/g,"$1 $2").replaceAll("_"," ")+": "+val).join("\n");
  } else if(/^(txt|csv|tsv)$/.test(ext) || file.type==="text/plain") text=await file.text();
  else throw Error("Autofill is unavailable for this file type.");
  return extractFields(text);
}
