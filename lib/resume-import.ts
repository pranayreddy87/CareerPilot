// Extract text from a DOCX locally. The document is never sent to a third party.
export async function importResume(file:File):Promise<string>{
 if(file.size>15*1024*1024)throw Error("Please choose a resume under 15 MB.");
 if(!file.name.toLowerCase().endsWith(".docx"))return file.text();
 const buf=await file.arrayBuffer(),v=new DataView(buf),bytes=new Uint8Array(buf);
 let eocd=-1;for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-65557);i--){if(v.getUint32(i,true)===0x06054b50){eocd=i;break}}
 if(eocd<0)throw Error("Could not read DOCX zip directory.");
 const entries=v.getUint16(eocd+10,true);let offset=v.getUint32(eocd+16,true),xml="";
 for(let i=0;i<entries;i++){
  if(v.getUint32(offset,true)!==0x02014b50)throw Error("Invalid DOCX directory.");
  const method=v.getUint16(offset+10,true),compressed=v.getUint32(offset+20,true),expanded=v.getUint32(offset+24,true),len=v.getUint16(offset+28,true),extra=v.getUint16(offset+30,true),comment=v.getUint16(offset+32,true),local=v.getUint32(offset+42,true);
  const name=new TextDecoder().decode(bytes.slice(offset+46,offset+46+len));offset+=46+len+extra+comment;
  if(name!=="word/document.xml")continue;
  if(expanded>8*1024*1024)throw Error("Resume document is too large.");
  if(v.getUint32(local,true)!==0x04034b50)throw Error("Invalid DOCX entry.");
  const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true),compressedData=bytes.slice(start,start+compressed);
  if(method===0)xml=new TextDecoder().decode(compressedData);
  else if(method===8){
   const stream=new Blob([compressedData]).stream().pipeThrough(new DecompressionStream("deflate-raw")); xml=await new Response(stream).text();
  }else throw Error("Unsupported DOCX compression.");
  break;
 }
 if(!xml)throw Error("Document text was not found.");
 const root=new DOMParser().parseFromString(xml,"application/xml");if(root.querySelector("parsererror"))throw Error("Could not parse resume text.");
 const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
 const lines=Array.from(root.getElementsByTagNameNS(ns,"p")).map(p=>{
  const txt=Array.from(p.getElementsByTagNameNS(ns,"t")).map(t=>t.textContent||"").join("").trim();
  return txt&&p.getElementsByTagNameNS(ns,"numPr").length?"• "+txt:txt;
 }).filter(Boolean);
 if(!lines.length)throw Error("No readable text found. Paste the resume instead.");
 return lines.join("\n");
}
