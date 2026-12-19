/* Selectively read supported members; never extract a ZIP to the filesystem. */
(function(root) {
'use strict';
const C=root.VaultCore||(typeof require==='function'&&require('./core.js'));
const utf8=new TextDecoder('utf-8',{fatal:true});
const u16=(v,i)=>v.getUint16(i,true),u32=(v,i)=>v.getUint32(i,true);
async function view(blob,start,len){if(start<0||len<0||start+len>blob.size)C.fail('zip');return new DataView(await blob.slice(start,start+len).arrayBuffer());}
function parse(buf,name){let obj;try{obj=JSON.parse(utf8.decode(buf));}catch{C.fail('badJson');}return C.readDocument(obj,name);}
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?(0xedb88320^(n>>>1)):n>>>1;return n>>>0;});
function crc32(bytes){let n=0xffffffff;for(let i=0;i<bytes.length;i++)n=crcTable[(n^bytes[i])&255]^(n>>>8);return (n^0xffffffff)>>>0;}
async function zipDocs(file,budget) {
  const n=Math.min(file.size,65557), tail=await view(file,file.size-n,n);
  let end=-1;for(let i=n-22;i>=0;i--){if(u32(tail,i)===0x06054b50 && i+22+u16(tail,i+20)===n){end=i;break;}}
  if(end<0)C.fail('zip');
  const num=u16(tail,end+10),off=u32(tail,end+16),size=u32(tail,end+12),endOffset=file.size-n+end;
  if(u16(tail,end+4)||u16(tail,end+6)||u16(tail,end+8)!==num||num===65535||off===0xffffffff||size===0xffffffff)C.fail('zipType');
  if(num>50000||size>12*C.MiB)C.fail('limit');
  if(off+size>endOffset)C.fail('zip');
  const dir=await view(file,off,size),members=[];let i=0;
  for(let j=0;j<num;j++){
    if(i+46>size||u32(dir,i)!==0x02014b50)C.fail('zip');
    const ln=u16(dir,i+28),extra=u16(dir,i+30),comment=u16(dir,i+32),next=i+46+ln+extra+comment;
    if(next>size)C.fail('zip');
    // Known export basenames are ASCII. Ignore undecodable unrelated media names.
    const raw=new Uint8Array(dir.buffer,dir.byteOffset+i+46,ln);
    const path=new TextDecoder('utf-8').decode(raw);
    const unsafe=path.startsWith('/')||path.includes('\\')||path.split('/').some(p=>p==='.'||p==='..')||path.includes('\0');
    if(!unsafe&&C.kind(path)&&!path.split('/').includes('__MACOSX')) {
      const data={path,raw,offset:u32(dir,i+42),packed:u32(dir,i+20),bytes:u32(dir,i+24),crc:u32(dir,i+16),flags:u16(dir,i+8),method:u16(dir,i+10)};
      if(data.flags&1||![0,8].includes(data.method)||u16(dir,i+34))C.fail('zipType');
      if(data.bytes>C.JSON_LIMIT||data.packed>C.JSON_LIMIT+65536||members.length>=C.MAX_FILES)C.fail('limit');
      budget.bytes+=data.bytes;if(budget.bytes>C.BACKUP_LIMIT)C.fail('limit');members.push(data);
    }
    i=next;
  }
  if(!members.length)C.fail('noMembers');
  const docs=[];
  for(const m of members) {
    const h=await view(file,m.offset,30);
    if(u32(h,0)!==0x04034b50 || m.method!==u16(h,8)||m.flags!==u16(h,6))C.fail('zip');
    const nameLen=u16(h,26),start=m.offset+30+nameLen+u16(h,28);
    if(start+m.packed>off || nameLen!==m.raw.length)C.fail('zip');
    const localName=new Uint8Array(await file.slice(m.offset+30,m.offset+30+nameLen).arrayBuffer());
    if(m.raw.some((b,i)=>b!==localName[i]))C.fail('zip');
    let stream=file.slice(start,start+m.packed).stream();
    if(m.method===8){try {stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));}catch{C.fail('unzipFirst');}}
    const reader=stream.getReader(),bytes=new Uint8Array(m.bytes);let at=0;
    try{while(true){const {done,value}=await reader.read();if(done)break;if(at+value.length>m.bytes){await reader.cancel();C.fail('zip');}bytes.set(value,at);at+=value.length;}}
    catch{C.fail('zip');}finally{reader.releaseLock();}
    if(at!==m.bytes||crc32(bytes)!==m.crc)C.fail('zip');
    docs.push(parse(bytes,m.path));
  }
  return docs;
}
async function files(files) {
  if(!files.length||files.length>C.MAX_FILES)C.fail('limit');
  const out=[],budget={bytes:0};let rows=0;
  for(const f of files){
    const name=f.name||'';let data;
    if(/\.zip$/i.test(name))data=await zipDocs(f,budget);
    else if(/\.json$/i.test(name)){
      if(!C.kind(name)&&!/^instagram-vault-library(?: ?\(\d+\))?\.json$/i.test(name))C.fail('unsupported');
      const max=C.kind(name)?C.JSON_LIMIT:C.BACKUP_LIMIT;
      budget.bytes+=f.size;
      if(f.size>max||budget.bytes>C.BACKUP_LIMIT)C.fail('limit');
      data=[parse(await f.arrayBuffer(),name)];
    }else C.fail('unsupported');
    for(const d of data){rows+=d.rows.length+d.links.length;if(rows>C.MAX_ROWS*3||out.length>=C.MAX_FILES)C.fail('limit');out.push(d);}
  }
  return out;
}
const api={files};root.VaultImport=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
