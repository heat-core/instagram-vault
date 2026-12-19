/* Instagram Vault • offline edition. No network or storage access in this module. */
(function(root) {
  'use strict';
  const MiB = 1048576, JSON_LIMIT = 24 * MiB, SESSION_LIMIT = 64 * MiB, BACKUP_LIMIT = 72 * MiB;
  const MAX_ROWS = 50000, MAX_FILES = 100, MAX_LABELS = 64, MAX_COLLECTIONS = 200;
  function fail(code) { throw new Error(code); }
  function text(v,n=200) {
    if(typeof v!=='string')return '';
    let s=v.trim().slice(0,n);
    // Some JSON exports represent UTF-8 bytes as Latin-1 code points. Only repair byte runs with a valid UTF-8 decoding.
    s=s.replace(/[\u0080-\u00ff]{2,}/g,run=>{try{return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(run,c=>c.charCodeAt(0)));}catch{return run;}});
    return s.slice(0,n);
  }
  function norm(v) {return String(v||'').normalize('NFKC').replace(/ي|ى/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').toLowerCase();}
  function stamp(v) {const n=Number(v); return Number.isSafeInteger(n) && n>0 && n<=253402300799 ? n : null;}
  function link(v) {
    try {
      const u = new URL(v);
      if (u.protocol !== 'https:' || !['www.instagram.com','instagram.com'].includes(u.hostname) || u.port || u.username || u.password) return null;
      const m = /^\/(p|reels?|tv)\/([a-zA-Z0-9_-]{1,64})\/?$/.exec(u.pathname);
      if (!m) return null;
      return {id:m[2],url:'https://www.instagram.com/'+(m[1]==='reels'?'reel':m[1])+'/'+m[2]+'/'};
    } catch {return null;}
  }
  const allowedNames=/^(saved_posts|liked_posts|posts_you(?:'|’)ve_liked|posts_you_have_liked|saved_collections)(?:_\d+)?\.json$/i;
  function kind(path) {
    const m=allowedNames.exec(String(path).split(/[\\/]/).pop() || '');
    return !m?'':m[1].toLowerCase()==='saved_collections'?'collections':m[1].toLowerCase().startsWith('saved_posts')?'saved':'liked';
  }
  function labels(v) {
    if(!Array.isArray(v)) return {};
    return Object.fromEntries(v.slice(0,MAX_LABELS).filter(i=>i && typeof i.label==='string').map(i=>[i.label,i.value]));
  }
  function parseRow(raw,source) {
    if(!raw || typeof raw!=='object')return null;
    const l=Array.isArray(raw.label_values)?raw.label_values.slice(0,MAX_LABELS):[];
    const props=labels(l);
    const owner=l.find(x=>x?.title==='Owner')?.dict;
    const nested=labels(Array.isArray(owner)?owner[0]?.dict:[]);
    const fields=[...(raw.string_map_data && typeof raw.string_map_data==='object' && !Array.isArray(raw.string_map_data)?Object.values(raw.string_map_data).slice(0,MAX_LABELS):[]),...(Array.isArray(raw.string_list_data)?raw.string_list_data.slice(0,MAX_LABELS):[])];
    const target=fields.find(v=>v && link(v.href));
    const u=link(props.URL)||link(target?.href);
    if(!u) return null;
    const t=stamp(raw.timestamp)||stamp(target?.timestamp);
    return {...u,owner:text(nested.Username || raw.title),caption:text(props.Caption,8192),saved:source==='saved',liked:source==='liked',
      savedAt:source==='saved'?t:null,likedAt:source==='liked'?t:null,collections:[]};
  }
  function direct(raw,source) {
    if(Array.isArray(raw))return raw;
    const keys=source==='saved'?['saved_saved_media','saved_posts']:source==='liked'?['likes_media_likes','liked_posts']:['saved_saved_collections','saved_collections'];
    return keys.map(k=>raw?.[k]).find(Array.isArray);
  }
  function backupRow(v) {
    if (!v || typeof v!=='object' || typeof v.saved!=='boolean' || typeof v.liked!=='boolean' || (!v.saved && !v.liked))fail('badBackup');
    const u=link(v.url); if(!u||v.id!==u.id||typeof v.owner!=='string'||v.owner.length>200||typeof v.caption!=='string'||v.caption.length>8192)fail('badBackup');
    if (!Array.isArray(v.collections)||v.collections.length>MAX_COLLECTIONS||v.collections.some(c=>typeof c!=='string'||!c.trim()||c.length>200))fail('badBackup');
    for(const x of [v.savedAt,v.likedAt]) if(x!==null&&(!stamp(x)||typeof x!=='number'))fail('badBackup');
    return {...u,owner:v.owner,caption:v.caption,saved:v.saved,liked:v.liked,savedAt:v.savedAt,likedAt:v.likedAt,collections:[...new Set(v.collections)]};
  }
  function readDocument(raw, name) {
    if (raw?.format==='instagram-vault/offline-library') {
      if(raw.version!==1||!Array.isArray(raw.records)||raw.records.length>MAX_ROWS)fail('badBackup');
      return {rows:raw.records.map(backupRow),skipped:0,links:[],recognized:true,backup:true};
    }
    const source=kind(name); if(!source) fail('unsupported');
    const entries=direct(raw,source); if(!entries)fail('unsupported');
    if(entries.length>MAX_ROWS)fail('limit');
    const rows=[],links=[];let skipped=0;
    for(const item of entries) {
      if(source!=='collections'){
        const r=parseRow(item,source); if(r)rows.push(r);else skipped++;
      } else {
        const lab=Array.isArray(item?.label_values)?item.label_values:[];
        const name=text(labels(lab).Name||item?.title);
        const members=lab.find(x=>x?.title==='Media')?.dict;
        if(!name||!Array.isArray(members)){skipped++;continue;}
        if(members.length>MAX_ROWS||links.length+members.length>MAX_ROWS)fail('limit');
        for(const m of members){const r=parseRow({label_values:m?.dict},'saved');if(r)links.push([r.id,name]);else skipped++;}
      }
    }
    return {rows,links,skipped,recognized:true};
  }
  function merge(base,docs) {
    const map=new Map(base.map(x=>[x.id,{...x,collections:[...x.collections]}])); const links=[];let skipped=0, imported=0, unmatched=0;
    for(const d of docs){
      skipped+=d.skipped; importRows(d.rows); for(const pair of d.links) links.push(pair);
      if(links.length>MAX_ROWS)fail('limit');
    }
    function importRows(records){for(const row of records){imported++;const a=map.get(row.id);if(!a)map.set(row.id,{...row,collections:[...row.collections]});
      else {a.owner ||= row.owner; a.caption ||= row.caption; a.liked ||= row.liked; a.saved ||= row.saved;
        a.likedAt=Math.max(a.likedAt||0,row.likedAt||0)||null; a.savedAt=Math.max(a.savedAt||0,row.savedAt||0)||null;
        a.collections=[...new Set([...a.collections,...row.collections])];if(a.collections.length>MAX_COLLECTIONS)fail('limit');}
      if(map.size>MAX_ROWS)fail('limit');}}
    for(const [id,name] of links){const a=map.get(id);if(!a){unmatched++;continue;}if(!a.collections.includes(name))a.collections.push(name);if(a.collections.length>MAX_COLLECTIONS)fail('limit');}
    const rows=[...map.values()];
    if(new Blob([JSON.stringify(rows)]).size>SESSION_LIMIT)fail('limit');
    return {rows,imported,added:rows.length-base.length,skipped,unmatched};
  }
  function pack(rows){return {format:'instagram-vault/offline-library',version:1,records:rows};}
  function csv(rows){
    const safe=x=>{let s=String(x??'');if(/^[\s]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const lines=[['Post link','Owner','Caption','Saved','Liked','Saved UTC','Liked UTC','Collections'],...rows.map(r=>[r.url,r.owner,r.caption,r.saved,r.liked,
      r.savedAt?new Date(r.savedAt*1000).toISOString():'',r.likedAt?new Date(r.likedAt*1000).toISOString():'',r.collections.join(' | ')])];
    return '\uFEFF'+lines.map(l=>l.map(safe).join(',')).join('\r\n')+'\r\n';
  }
  const api={MiB,JSON_LIMIT,SESSION_LIMIT,BACKUP_LIMIT,MAX_ROWS,MAX_FILES,fail,norm,kind,link,readDocument,merge,pack,csv};
  root.VaultCore=api; if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
