/* The only optional persistence is a user-requested IndexedDB snapshot. */
'use strict';
const C=VaultCore, I=VaultImport, el=id=>document.getElementById(id);
const fa={
skip:'رفتن به کتابخانه',beta:'بتای آفلاین',local:'فضای کار محلی',heading:'کتابخانهٔ آفلاین تو.',lead:'پست‌هایی را که ذخیره یا پسندیده‌ای، مستقیماً از خروجی اینستاگرامت پیدا کن. بدون اتصال حساب.',
choose:'ورود فایل ZIP یا JSON',demo:'دیدن نمونه',hint:'خروجی باید از نوع JSON باشد. فقط اطلاعات پست‌های ذخیره‌شده و پسندیده خوانده می‌شود؛ نه رسانه و نه پیام‌ها.',
catalogue:'فهرست',library:'کتابخانه',search:'جست‌وجو',view:'نمایش',all:'همهٔ پست‌ها',saved:'ذخیره‌شده',liked:'پسندیده',sort:'مرتب‌سازی',recent:'تازه‌ترین فعالیت',old:'قدیمی‌ترین فعالیت',creator:'سازنده',prev:'قبلی',next:'بعدی',
storage:'نگهداری',keep:'یک نسخه نگه دار',privacy:'داده‌ها در همین زبانه می‌مانند، مگر آنکه در این مرورگر ذخیره‌شان کنی یا خروجی بگیری. هیچ‌کدام داده‌ها را رمزگذاری نمی‌کند.',
remember:'ذخیره در همین مرورگر',backup:'خروجی JSON کتابخانه',csv:'خروجی CSV فیلترشده',clear:'پاک کردن کتابخانه',copyHint:'JSON پشتیبانِ قابل‌بازیابی همهٔ رکوردهاست. CSV فقط نتایج فیلتر را دارد. پاک کردن کتابخانه فایل‌های خروجی قبلی را حذف نمی‌کند.',independent:'نرم‌افزاری مستقل، بدون وابستگی به متا.',
placeholder:'سازنده، توضیح، مجموعه یا شناسهٔ پست', working:'در حال خواندن فایل‌های محلی…',empty:'هنوز پستی اینجا نیست. فایل خروجی اینستاگرام را وارد کن یا نمونه را ببین.',nomatch:'نتیجه‌ای پیدا نشد. عبارت جست‌وجو یا فیلتر را عوض کن.', unknown:'سازندهٔ نامشخص',
stored:'نسخهٔ فعلی در همین مرورگر ذخیره شد.',restored:'نسخهٔ ذخیره‌شدهٔ همین مرورگر بازیابی شد.',demoMsg:'این نمونه کاملاً ساختگی است. با ورود فایل خودت جایگزین می‌شود.',
clearAsk:'کتابخانه و نسخهٔ ذخیره‌شدهٔ همین مرورگر پاک شود؟ فایل‌های خروجی‌ات تغییری نمی‌کنند.',cleared:'کتابخانهٔ این مرورگر پاک شد.',download:'خروجی آماده شد؛ فایل ذخیره‌شده را در دانلودهای مرورگرت بررسی کن.',
noMembers:'در ZIP، فایل JSON سازگار برای پست‌های ذخیره‌شده یا پسندیده پیدا نشد. در خروجی اینستاگرام فرمت JSON را انتخاب کن.',
unsupported:'این فایل یا ساختار پشتیبانی نمی‌شود. فایل‌های saved_posts.json یا liked_posts.json یا پشتیبان همین برنامه را انتخاب کن.',
badJson:'فایل JSON معتبر با کدگذاری UTF-8 نیست. چیزی تغییر نکرد.',badBackup:'این پشتیبان معتبر نیست یا نسخه‌اش پشتیبانی نمی‌شود.',zip:'ZIP ناقص یا خراب است. فایل‌های JSON را جداگانه انتخاب کن.',
zipType:'ZIP رمزدار، چندبخشی، ZIP64 یا روش فشرده‌سازی آن پشتیبانی نمی‌شود. آرشیو را محلی باز کن و JSONها را انتخاب کن.',unzipFirst:'مرورگر این فشرده‌سازی را پشتیبانی نمی‌کند. ZIP را محلی باز کن و JSONها را انتخاب کن.',
limit:'حجم یا تعداد رکوردها از حد بتا بیشتر است. فایل‌های JSON کوچک‌تر یا بازهٔ زمانی کوتاه‌تر را انتخاب کن.',storageFail:'مرورگر نتوانست به حافظهٔ محلی دسترسی پیدا کند. از خروجی JSON استفاده کن.',generic:'فایل یا عملیات قابل‌پردازش نبود؛ کتابخانهٔ جاری حفظ شد.',
matched:'نتیجه',total:'پست',page:'صفحه',added:'جدید',known:'تکراری یا مشترک',skipped:'ردشده',unmatched:'عضویت بدون پست',done:'ورود انجام شد',sampleBlock:'ابتدا کتابخانه را پاک کن تا نمونه را جداگانه ببینی.',clearUnverified:'فهرست این زبانه پاک شد؛ حذف نسخهٔ ذخیره‌شده در مرورگر تأیید نشد. داده‌های سایت را در تنظیمات مرورگر بررسی کن.',snapshotBad:'نسخهٔ ذخیره‌شده قابل بازیابی نبود. در صورت نیاز فایل پشتیبان JSON را وارد کن.'};
const en={working:'Reading local files…',empty:'No posts yet. Import your Instagram export or try the sample.',nomatch:'No matching posts. Try another search or filter.',unknown:'Unknown creator',
stored:'A snapshot of this library was saved in this browser.',restored:'Restored the snapshot saved in this browser.',demoMsg:'This sample is entirely fictional. Importing your own files will replace it.',
clearAsk:'Clear the current library and its saved browser snapshot? Your exported files will not change.',cleared:'This browser library was cleared.',download:'Export prepared. Check the saved file in your browser downloads.',
noMembers:'No supported saved/liked JSON files in this ZIP. Request a JSON-format export, not HTML.',unsupported:'Unsupported file or format. Choose saved_posts.json, liked_posts.json, or a Vault backup.',
badJson:'Not valid UTF-8 JSON. Nothing was changed.',badBackup:'This Vault backup is invalid or its format version is not supported.',zip:'The ZIP looks incomplete or damaged. Select the extracted JSON files instead.',
zipType:'Encrypted, multi-part, ZIP64, or this compression method is not supported. Extract the archive locally and choose JSON files.',unzipFirst:'This browser cannot decompress that ZIP. Extract it locally and select the JSON files.',
limit:'This exceeds the beta size or record limit. Select smaller JSON files or a shorter export date range.',storageFail:'Browser storage is unavailable or full. Use Export library JSON instead.',generic:'Could not complete that operation. Your current library was kept.',
matched:'matches',total:'posts',page:'Page',added:'new',known:'duplicates/overlap',skipped:'skipped',unmatched:'unmatched memberships',done:'Imported',sampleBlock:'Clear the library before trying the standalone sample.',clearUnverified:'This tab was cleared, but removal of browser storage could not be confirmed. Review site data in browser settings.',snapshotBad:'The saved snapshot could not be restored. Use a JSON backup if available.',
placeholder:'Creator, caption, collection or post ID'};
document.querySelectorAll('[data-t]').forEach(n=>en[n.dataset.t]=n.textContent);
let lang=navigator.language.toLowerCase().startsWith('fa')?'fa':'en';
try{const l=localStorage.getItem('ig-vault-edition-language');if(['en','fa'].includes(l))lang=l;}catch{}
let rows=[],visible=[],pg=0,sample=false,snapshot=false,dirty=false,busy=true,message='',statusError=false;
const perPage=30;
const t=k=>(lang==='fa'?fa:en)[k]||en[k]||k,num=x=>Number(x).toLocaleString(lang==='fa'?'fa-IR':'en-US');
function setMsg(k,isError=false){message=k;statusError=isError;paintMsg();}
function paintMsg(){el('msg').textContent=typeof message==='function'?message():message?t(message):'';el('msg').className=statusError?'error':'';}
function language(){document.documentElement.lang=lang;document.documentElement.dir=lang==='fa'?'rtl':'ltr';el('lang').textContent=lang==='fa'?'English':'فارسی';el('lang').lang=lang==='fa'?'en':'fa';el('query').placeholder=t('placeholder');document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));paintMsg();render();}
function node(tag,cls,str){let n=document.createElement(tag);if(cls)n.className=cls;if(str!==undefined)n.textContent=str;return n;}
function render(){
  const q=C.norm(el('query').value.trim()),group=el('group').value,order=el('sort').value;
  const time=r=>group==='saved'?r.savedAt:group==='liked'?r.likedAt:Math.max(r.savedAt||0,r.likedAt||0);
  visible=rows.filter(r=>(group==='all'||r[group])&&(!q||C.norm([r.id,r.owner,r.caption,...r.collections].join(' ')).includes(q)));
  const comp=new Intl.Collator(lang,{sensitivity:'base',numeric:true});
  visible.sort((a,b)=>order==='owner'?comp.compare(a.owner,b.owner)||comp.compare(a.id,b.id):((order==='new'?-1:1)*((time(a)||0)-(time(b)||0))||comp.compare(a.id,b.id)));
  const pages=Math.max(1,Math.ceil(visible.length/perPage));pg=Math.min(pages-1,Math.max(0,pg));const frag=document.createDocumentFragment();
  if(!visible.length)frag.append(node('p','empty',t(rows.length?'nomatch':'empty')));
  const dt=new Intl.DateTimeFormat(lang==='fa'?'fa-IR':'en-GB',{dateStyle:'medium',timeZone:'UTC'});
  for(const r of visible.slice(pg*perPage,(pg+1)*perPage)){
    const item=node('article','card');item.setAttribute('role','listitem');const top=node('div');
    const h=node('h3','',r.owner||t('unknown'));h.dir='auto';top.append(h);
    const meta=[...r.collections];if(time(r))meta.unshift(dt.format(time(r)*1000)+' UTC');if(meta.length)top.append(node('p','meta',meta.join(' · ')));
    item.append(top);const chips=node('div','chips');for(const k of ['saved','liked'])if(r[k])chips.append(node('span','tag',t(k)));item.append(chips);
    if(r.caption){const p=node('p','caption',r.caption);p.dir='auto';item.append(p);}item.append(node('p','url',r.url));frag.append(item);
  }
  el('items').replaceChildren(frag);el('total').textContent=num(rows.length)+' '+t('total');el('stat').textContent=num(visible.length)+' '+t('matched');
  el('page').textContent=t('page')+' '+num(pg+1)+' / '+num(pages);document.querySelector('.pager').hidden=pages===1;el('prev').disabled=pg===0;el('next').disabled=pg===pages-1;
  for(const id of ['choose','demo','save','backup','csv','clear']){el(id).disabled=busy||(['save','backup'].includes(id)&&!rows.length)||(id==='clear'&&!rows.length&&!snapshot)||(id==='csv'&&!visible.length)||(id==='demo'&&!!rows.length);}
}
function storage(action,data){return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(new Error('storageFail'));return;}
  const req=indexedDB.open('instagram-vault-offline-v1',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('snapshots');req.onerror=()=>reject(new Error('storageFail'));
  req.onblocked=()=>reject(new Error('storageFail'));
  req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>db.close();const tx=db.transaction('snapshots',action==='get'?'readonly':'readwrite');const st=tx.objectStore('snapshots');
    const op=action==='get'?st.get('library'):action==='put'?st.put(data,'library'):st.delete('library');
    tx.oncomplete=()=>{const val=op.result;db.close();resolve(val);};tx.onerror=tx.onabort=()=>{db.close();reject(new Error('storageFail'));};};
});}
async function act(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){setMsg(Object.hasOwn(en,e.message)?e.message:'generic',true);}finally{busy=false;render();}}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
el('choose').onclick=()=>el('files').click();
el('files').onchange=()=>{const f=[...el('files').files];el('files').value='';if(!f.length)return;act(async()=>{setMsg('working');const docs=await I.files(f);const s=C.merge(sample?[]:rows,docs);rows=s.rows;sample=false;dirty=true;pg=0;
  setMsg(()=>t('done')+': '+[[s.added,'added'],[s.imported-s.added,'known'],[s.skipped,'skipped'],[s.unmatched,'unmatched']].map(([n,k])=>num(n)+' '+t(k)).join(' · '));});};
el('demo').onclick=()=>{if(rows.length)return;const make=(code,who,caption,time,saved,liked,col)=>({id:code,url:'https://www.instagram.com/p/'+code+'/',owner:who,caption,saved,liked,savedAt:saved?time:null,likedAt:liked?time:null,collections:col});
  rows=[make('VAULT_DEMO_A','Demo Studio','Window light · نور پنجره',1704153600,true,true,['Light studies']),make('VAULT_DEMO_B','Demo Atelier','An indigo textile study.',1704067200,true,false,[]),make('VAULT_DEMO_C','Demo Gallery','تمرین ترکیب‌بندی',1704240000,false,true,[])];sample=true;dirty=false;pg=0;setMsg('demoMsg');render();};
for(const [id,event] of [['query','input'],['group','change'],['sort','change']])el(id).addEventListener(event,()=>{pg=0;render();});
el('prev').onclick=()=>{pg--;render();};el('next').onclick=()=>{pg++;render();};el('lang').onclick=()=>{lang=lang==='en'?'fa':'en';try{localStorage.setItem('ig-vault-edition-language',lang);}catch{}language();};
el('save').onclick=()=>act(async()=>{await storage('put',C.pack(rows));snapshot=true;dirty=false;setMsg('stored');});
el('backup').onclick=()=>{download('Instagram-Vault-library.json',JSON.stringify(C.pack(rows)),'application/json');setMsg('download');};
el('csv').onclick=()=>{download('Instagram-Vault-view.csv',C.csv(visible),'text/csv;charset=utf-8');setMsg('download');};
el('clear').onclick=()=>{if(confirm(t('clearAsk')))act(async()=>{let ok=true;try{await storage('delete');snapshot=false;}catch{ok=false;}rows=[];sample=false;dirty=false;el('query').value='';el('group').value='all';pg=0;setMsg(ok?'cleared':'clearUnverified',!ok);});};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
(async()=>{language();try{const d=await storage('get');if(d){snapshot=true;rows=C.merge([],[C.readDocument(d,'backup.json')]).rows;setMsg('restored');}}catch(e){setMsg(e.message==='storageFail'?'storageFail':'snapshotBad',true);}finally{busy=false;render();}})();
