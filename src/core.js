'use strict';
(function(root){
function esc(s){return String(s==null?'':s).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));}
function fmtBytes(n){if(n==null||n===''||typeof n==='boolean')return '–';const v=Number(n);if(!Number.isFinite(v)||v<0)return '–';const u=['B','KB','MB','GB','TB'];let i=0,x=v;
 while(x>=1024&&i<u.length-1){x/=1024;i++;}return (i===0?String(Math.round(x)):x.toFixed(1))+' '+u[i];}
function ageDays(mtime,now){return Math.max(0,Math.floor(((now==null?Date.now():now)-Number(mtime))/86400000));}
function ageLabel(mtime,now){const t=now==null?Date.now():now;if(Number(mtime)-t>86400000)return 'in the future';const d=ageDays(mtime,now);if(d===0)return 'today';if(d===1)return '1 day ago';
 if(d<30)return d+' days ago';if(d<365){const m=Math.floor(d/30);return m+(m===1?' month ago':' months ago');}const y=Math.floor(d/365);return y+(y===1?' year ago':' years ago');}
function summarize(entries,now,staleDays){const list=entries||[];let total=0,newest=null,oldest=null,empty=0;
 const byHash=new Map();list.forEach(e=>{total+=Number(e.size)||0;if((Number(e.size)||0)===0)empty++;
  if(!newest||e.mtime>newest.mtime)newest=e;if(!oldest||e.mtime<oldest.mtime)oldest=e;
  if(e.sha256&&e.size>0){if(!byHash.has(e.sha256))byHash.set(e.sha256,[]);byHash.get(e.sha256).push(e.path);}});
 const duplicates=Array.from(byHash.entries()).filter(([,paths])=>paths.length>1)
  .map(([sha256,paths])=>({sha256,paths:paths.slice().sort()}));
 const staleAfter=Math.min(3650,Math.max(1,Math.floor(Number(staleDays)||30)));const future=list.filter(e=>Number(e.mtime)-(now==null?Date.now():now)>86400000).length;
 return{files:list.length,totalSize:total,newest,oldest,empty,duplicates,
  duplicateFiles:duplicates.reduce((s,d)=>s+d.paths.length-1,0),
  stale:newest?ageDays(newest.mtime,now)>staleAfter:false,staleAfter,future};}
function compareManifest(expected,actual){const exp=new Map();(expected||[]).forEach(e=>{if(!exp.has(e.path))exp.set(e.path,e);});
 const act=new Map();(actual||[]).forEach(e=>{if(!act.has(e.path))act.set(e.path,e);});const missing=[],changed=[],added=[];let ok=0;
 exp.forEach((e,path)=>{const a=act.get(path);if(!a)missing.push(path);
  else if(a.sha256!==e.sha256||Number(a.size)!==Number(e.size))changed.push(path);else ok++;});
 act.forEach((a,path)=>{if(!exp.has(path))added.push(path);});
 return{ok,missing:missing.sort(),changed:changed.sort(),added:added.sort()};}
function manifestCompleteness(data){const d=data||{};
 if(d.partial===true)return 'partial';
 if(d.completeness==='partial'||d.completeness==='complete'||d.completeness==='unknown')return d.completeness;
 if(d.complete===false)return 'partial';
 if(d.complete===true||d.partial===false)return 'complete';
 return 'unknown';}
function buildManifest(scan){const s=scan||{};
 const partial=!!s.capped||Number(s.skippedTotal||0)>0||(Array.isArray(s.skipped)&&s.skipped.length>0);
 return{app:'forge-backupcheck',version:1,createdAt:s.scannedAt||'',root:s.root||'',
  partial,complete:!partial,completeness:partial?'partial':'complete',entries:s.entries||[]};}
function sanitizeManifest(input){const data=input&&input.entries?input:(input&&input.manifest?input.manifest:null);
 if(!data||!Array.isArray(data.entries))throw new Error('Invalid manifest file.');
 const seen=new Set();
 const entries=data.entries.slice(0,20000).map(e=>({path:String((e&&e.path)||'').slice(0,1000),
  size:Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,Math.floor(Number(e&&e.size)||0))),mtime:Math.max(0,Number(e&&e.mtime)||0),
  sha256:/^[0-9a-f]{64}$/i.test(String((e&&e.sha256)||''))?String(e.sha256).toLowerCase():''}))
  .filter(e=>{if(!e.path||e.path.startsWith('/')||e.path.includes('\\')||e.path.includes('\0')||/^[A-Za-z]:/.test(e.path))return false;
   const parts=e.path.split('/');if(parts.some(x=>x===''||x==='.'||x==='..'))return false;
   if(seen.has(e.path))return false;seen.add(e.path);return true;});
 if(!entries.length)throw new Error('Manifest has no usable entries.');
 const completeness=manifestCompleteness(data);
 return{app:'forge-backupcheck',version:1,createdAt:String(data.createdAt||'').slice(0,40),
  root:String(data.root||'').slice(0,1000),partial:completeness==='partial',
  complete:completeness==='complete',completeness,entries};}
const api={esc,fmtBytes,ageDays,ageLabel,summarize,compareManifest,sanitizeManifest,buildManifest,manifestCompleteness};
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.BackupCheckCore=api;
})(typeof window!=='undefined'?window:globalThis);
