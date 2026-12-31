
'use strict';
const $=(s,r)=>(r||document).querySelector(s);
const $$=(s,r)=>Array.from((r||document).querySelectorAll(s));
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
let toastTimer=null;
function toast(msg){let t=$('#toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},3800);}
function confirmDialog(title,message,label){return new Promise(resolve=>{const back=document.createElement('div');back.className='modal-back';back.innerHTML='<div class="modal" role="dialog" aria-modal="true"><h3></h3><p></p><div class="row"><button class="btn btn-ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok"></button></div></div>';back.querySelector('h3').textContent=title;back.querySelector('p').textContent=message;back.querySelector('[data-a="ok"]').textContent=label||'Confirm';const done=v=>{back.remove();document.removeEventListener('keydown',onKey);resolve(v);};const onKey=e=>{if(e.key==='Escape')done(false);};document.addEventListener('keydown',onKey);back.addEventListener('click',e=>{if(e.target===back)done(false);const a=e.target.getAttribute&&e.target.getAttribute('data-a');if(a==='ok')done(true);if(a==='cancel')done(false);});document.body.appendChild(back);back.querySelector('[data-a="cancel"]').focus();});}
function promptDialog(title,label,initial){return new Promise(resolve=>{const back=document.createElement('div');back.className='modal-back';back.innerHTML='<div class="modal" role="dialog" aria-modal="true"><h3></h3><label><span></span><input></label><div class="row"><button class="btn btn-ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok">OK</button></div></div>';back.querySelector('h3').textContent=title;back.querySelector('label span').textContent=label;const input=back.querySelector('input');input.value=initial||'';const done=v=>{back.remove();document.removeEventListener('keydown',onKey);resolve(v);};const onKey=e=>{if(e.key==='Escape')done(null);if(e.key==='Enter')done(input.value);};document.addEventListener('keydown',onKey);back.addEventListener('click',e=>{if(e.target===back)done(null);const a=e.target.getAttribute&&e.target.getAttribute('data-a');if(a==='ok')done(input.value);if(a==='cancel')done(null);});document.body.appendChild(back);input.focus();input.select();});}
function showView(name){$$('.view').forEach(v=>v.classList.toggle('is-active',v.id==='view-'+name));$$('.nav-item').forEach(n=>n.classList.toggle('is-active',n.dataset.view===name));closeDrawer();}
function openDrawer(){$('#drawer').classList.add('is-open');$('#backdrop').hidden=false;$('#menuBtn').setAttribute('aria-expanded','true');}
function closeDrawer(){$('#drawer').classList.remove('is-open');$('#backdrop').hidden=true;$('#menuBtn').setAttribute('aria-expanded','false');}
document.addEventListener('DOMContentLoaded',()=>{
 $('#menuBtn').addEventListener('click',openDrawer);
 $('#drawerClose').addEventListener('click',closeDrawer);
 $('#backdrop').addEventListener('click',closeDrawer);
 $$('.nav-item').forEach(n=>n.addEventListener('click',()=>showView(n.dataset.view)));
 $$('.arj-links a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();if(window.appApi)window.appApi.openExternal(a.href);}));
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer();});
 if(typeof initApp==='function')initApp();
});
async function saveText(name,text){try{const r=await window.appApi.saveText({name,text});if(r&&r.ok)toast('Saved to '+r.path);else if(r&&!r.canceled)toast(r.error||'Save failed.');return r;}catch(err){toast('Save failed: '+err.message);return{ok:false,error:err.message};}}
async function copyText(text,label){try{const r=await window.appApi.copy(text);toast(r&&r.ok?(label||'Copied.'):((r&&r.error)||'Copy failed.'));}catch(err){toast('Copy failed: '+err.message);}}


const C=window.BackupCheckCore;let scan=null;let busy=false;
function clearCompare(msg){$('#compare').innerHTML='<p class="muted">'+esc(msg||'No manifest comparison for the current scan.')+'</p>';}
function setBusy(on){busy=on;$('#scanBtn').disabled=on;$('#verifyBtn').disabled=on;$('#staleDays').disabled=on;
 $('#exportManifest').disabled=on||!scan;}
function renderScan(){if(!scan)return;const staleDays=Number($('#staleDays').value)||30;
 const s=C.summarize(scan.entries,Date.now(),staleDays);
 $('#statFiles').textContent=s.files.toLocaleString('en-US');$('#statSize').textContent=C.fmtBytes(s.totalSize);
 $('#statNewest').textContent=s.newest?C.ageLabel(s.newest.mtime):'–';
 $('#statDup').textContent=s.duplicateFiles+' / '+s.empty;
 $('#banner').innerHTML=(s.stale?'<div class="banner warn">Stale backup: the newest file is '+C.ageLabel(s.newest.mtime)+
   ', older than your '+s.staleAfter+'-day threshold.</div>':'')+
  (scan.capped?'<div class="banner warn">Scan stopped at the 20,000-file safety cap; results are partial.</div>':'')+
  (s.future?'<div class="banner warn">'+s.future+' file(s) have a future modification time; staleness may be misleading.</div>':'')+(!s.stale&&!s.future&&s.files?'<div class="banner ok">Backup looks current: newest file '+C.ageLabel(s.newest.mtime)+'.</div>':'');
 const rows=[];
 rows.push('<div class="card"><div class="row"><strong class="grow">Folder</strong><span class="mono small">'+esc(scan.root)+'</span></div></div>');
 if(s.newest)rows.push('<div class="card"><div class="row"><strong class="grow">Newest</strong><span>'+esc(s.newest.path)+' · '+C.ageLabel(s.newest.mtime)+'</span></div></div>');
 if(s.oldest&&s.oldest!==s.newest)rows.push('<div class="card"><div class="row"><strong class="grow">Oldest</strong><span>'+esc(s.oldest.path)+' · '+C.ageLabel(s.oldest.mtime)+'</span></div></div>');
 s.duplicates.slice(0,50).forEach(d=>rows.push('<div class="card"><div class="row"><span class="badge err">duplicate</span>'+
  '<span class="grow">'+d.paths.slice(0,20).map(esc).join('<br>')+(d.paths.length>20?'<br>…and '+(d.paths.length-20)+' more':'')+'</span><span class="muted mono small">'+esc(d.sha256.slice(0,12))+'…</span></div></div>'));
 scan.entries.filter(e=>e.size===0).slice(0,50).forEach(e=>rows.push('<div class="card"><div class="row"><span class="badge err">empty</span><span class="grow">'+esc(e.path)+'</span></div></div>'));
 (scan.skipped||[]).slice(0,50).forEach(p=>rows.push('<div class="card"><div class="row"><span class="badge">skipped</span><span class="grow">'+esc(p)+'</span></div></div>'));
 if(s.duplicates.length>50)rows.push('<p class="muted">Showing first 50 of '+s.duplicates.length+' duplicate groups.</p>');
 const emptyCount=scan.entries.filter(e=>e.size===0).length;if(emptyCount>50)rows.push('<p class="muted">Showing first 50 of '+emptyCount+' empty files.</p>');
 if((scan.skippedTotal||0)>(scan.skipped||[]).length||(scan.skipped||[]).length>50)rows.push('<p class="muted">Showing first 50 of '+(scan.skippedTotal||scan.skipped.length)+' skipped items.</p>');
 if(!s.files)rows.push('<p class="muted">No files found in this folder.</p>');
 $('#findings').innerHTML=rows.join('');
 $('#status').textContent='Scanned '+s.files+' files in '+scan.root;}
function renderCompare(cmp,root,capped,manifestCompleteness,skippedTotal){const section=(label,list,cls)=>'<div class="card"><div class="row">'+
  '<span class="badge '+cls+'">'+label+' '+list.length+'</span><span class="grow">'+
  (list.length?list.slice(0,200).map(esc).join('<br>')+(list.length>200?'<br>…and '+(list.length-200)+' more':''):'none')+'</span></div></div>';
 $('#compare').innerHTML='<div class="card"><div class="row"><strong class="grow">Verified against manifest</strong><span class="mono small">'+esc(root)+'</span></div></div>'+
  (manifestCompleteness==='partial'?'<div class="banner warn">This manifest was exported from a partial scan (file cap hit or items skipped), so it does not list every file: intact/added results below are partial and cannot prove the whole backup.</div>':
   manifestCompleteness==='unknown'?'<div class="banner warn">This manifest carries no partial/complete marker (older export), so its completeness is unknown; treat the results below with caution.</div>':'')+
  (capped?'<div class="banner warn">Scan hit the 20,000-file cap, so missing/added results below are partial.</div>':'')+
  (skippedTotal?'<div class="banner warn">'+skippedTotal+' item(s) were skipped during this scan (symlink, unreadable, too deep, or changed), so they may appear as missing below.</div>':'')+
  '<div class="card"><div class="row"><span class="badge okb">intact '+cmp.ok+'</span><span class="grow">Files matching their manifest hash.</span></div></div>'+
  section('missing',cmp.missing,'err')+section('changed',cmp.changed,'err')+section('added',cmp.added,'');}
function initApp(){
 $('#staleDays').addEventListener('change',()=>{if(!busy)renderScan();});
 $('#scanBtn').addEventListener('click',async()=>{if(busy)return;clearCompare('Comparison cleared: a new scan was started, so any previous manifest verdict no longer applies.');setBusy(true);$('#status').textContent='Scanning and hashing (read-only)…';
  try{const r=await window.appApi.scanBackup();
   if(!r.ok){if(!r.canceled)toast(r.error||'Scan failed.');$('#status').textContent=scan?('Scan cancelled; still showing the previous scan of '+scan.root+'.'):'Scan cancelled.';return;}
   scan=r;renderScan();toast('Scan complete: '+r.entries.length+' files.');}
  catch(err){toast('Scan failed: '+err.message);$('#status').textContent=scan?('Scan failed; still showing the previous scan of '+scan.root+'.'):'Scan failed.';}finally{setBusy(false);}});
 $('#exportManifest').addEventListener('click',async()=>{if(!scan||busy)return;const snapshot=scan;const manifest=C.buildManifest(snapshot);
  setBusy(true);
  try{if(manifest.partial&&!await confirmDialog('Export partial manifest','This scan was partial (the 20,000-file cap was hit or items were skipped), so the manifest is incomplete and will be marked partial. Export anyway?','Export'))return;
   await saveText('forge-backupcheck-manifest.json',JSON.stringify(manifest,null,2));}
  finally{setBusy(false);}});
 $('#verifyBtn').addEventListener('click',async()=>{if(busy)return;clearCompare('Comparison cleared: a new verification was started, so any previous manifest verdict no longer applies.');setBusy(true);try{const r=await window.appApi.openText({filters:[{name:'JSON',extensions:['json']}]});
  if(!r.ok){if(!r.canceled)toast(r.error);$('#status').textContent=scan?('Verify cancelled; still showing the previous scan of '+scan.root+'.'):'Verify cancelled.';return;}
  let manifest;try{manifest=C.sanitizeManifest(JSON.parse(r.text));}
  catch(err){toast('Manifest rejected: '+err.message);return;}
  if(manifest.completeness!=='complete')toast(manifest.completeness==='partial'?'Warning: this manifest is marked partial; results cannot prove the whole backup.':'Warning: this manifest has no partial/complete marker; its completeness is unknown.');
  $('#status').textContent='Choose the folder to verify…';
  const v=await window.appApi.verifyBackup(manifest);
  if(!v.ok){if(!v.canceled)toast(v.error||'Verify failed.');$('#status').textContent=scan?('Verify cancelled; still showing the previous scan of '+scan.root+'.'):'Verify cancelled.';return;}
  scan=v;renderScan();renderCompare(v.compare,v.root,v.capped,v.manifestCompleteness||manifest.completeness,v.skippedTotal);
  toast('Verify complete: '+v.compare.ok+' intact, '+v.compare.missing.length+' missing, '+v.compare.changed.length+' changed.'+(manifest.completeness==='partial'?' Manifest was partial.':manifest.completeness==='unknown'?' Manifest completeness unknown.':''));}catch(err){toast('Verify failed: '+err.message);}finally{setBusy(false);}});}
