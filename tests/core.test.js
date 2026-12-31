'use strict';const test=require('node:test');const assert=require('node:assert');const C=require('../src/core.js');
const H='a'.repeat(64),H2='b'.repeat(64);const NOW=Date.parse('2026-02-01T00:00:00Z');
test('summarize totals, duplicates, empty, stale',()=>{const s=C.summarize([
 {path:'a.txt',size:100,mtime:NOW-86400000,sha256:H},{path:'b.txt',size:100,mtime:NOW-40*86400000,sha256:H},
 {path:'empty',size:0,mtime:NOW-86400000,sha256:H2}],NOW,30);
 assert.strictEqual(s.files,3);assert.strictEqual(s.totalSize,200);assert.strictEqual(s.empty,1);
 assert.strictEqual(s.duplicateFiles,1);assert.deepStrictEqual(s.duplicates[0].paths,['a.txt','b.txt']);
 assert.strictEqual(s.stale,false);assert.strictEqual(s.newest.path,'a.txt');});
test('stale when newest older than threshold; empty scan not stale',()=>{
 assert.strictEqual(C.summarize([{path:'x',size:1,mtime:NOW-31*86400000,sha256:H}],NOW,30).stale,true);
 const e=C.summarize([],NOW,30);assert.strictEqual(e.stale,false);assert.strictEqual(e.newest,null);});
test('ageLabel',()=>{assert.strictEqual(C.ageLabel(NOW,NOW),'today');assert.strictEqual(C.ageLabel(NOW-86400000,NOW),'1 day ago');
 assert.strictEqual(C.ageLabel(NOW-90*86400000,NOW),'3 months ago');});
test('compareManifest missing changed added ok',()=>{const exp=[{path:'a',size:1,sha256:H},{path:'b',size:2,sha256:H2},{path:'c',size:3,sha256:H}];
 const act=[{path:'a',size:1,sha256:H},{path:'b',size:2,sha256:H},{path:'d',size:4,sha256:H2}];
 assert.deepStrictEqual(C.compareManifest(exp,act),{ok:1,missing:['c'],changed:['b'],added:['d']});});
test('sanitizeManifest rejects traversal and bad hashes',()=>{assert.throws(()=>C.sanitizeManifest({}));
 const m=C.sanitizeManifest({entries:[{path:'ok.txt',size:5,mtime:1,sha256:H.toUpperCase()},
  {path:'../evil',size:5,sha256:H},{path:'/abs',size:5,sha256:H},{path:'bad.txt',size:5,sha256:'xyz'}]});
 assert.strictEqual(m.entries.length,2);assert.strictEqual(m.entries[0].sha256,H);assert.strictEqual(m.entries[1].sha256,'');});
test('fmtBytes',()=>{assert.strictEqual(C.fmtBytes(0),'0 B');assert.strictEqual(C.fmtBytes(2048),'2.0 KB');});

test('regression: manifest traversal variants, dup paths, future, fmtBytes',()=>{
 const m=C.sanitizeManifest({entries:[{path:'ok.txt',size:1,sha256:H},{path:'ok.txt',size:2,sha256:H2},
  {path:'..\\secret',size:1,sha256:H},{path:'./a',size:1,sha256:H},{path:'a//b',size:1,sha256:H},{path:'C:/x',size:1,sha256:H}]});
 assert.deepStrictEqual(m.entries.map(e=>e.path),['ok.txt']);
 assert.strictEqual(C.ageLabel(NOW-30*86400000,NOW),'1 month ago');
 assert.strictEqual(C.ageLabel(NOW+2*86400000,NOW),'in the future');
 assert.strictEqual(C.summarize([{path:'f',size:1,mtime:NOW+2*86400000,sha256:H}],NOW,30).future,1);
 assert.strictEqual(C.fmtBytes(null),'–');
 assert.strictEqual(C.compareManifest([{path:'a',size:1,sha256:H},{path:'a',size:9,sha256:H2}],[{path:'a',size:1,sha256:H}]).ok,1);});

test('regression B2: buildManifest marks partial (cap/skipped) vs complete; sanitize preserves marker',()=>{
 const capped=C.buildManifest({root:'/a',scannedAt:'t',capped:true,skippedTotal:0,entries:[{path:'a',size:1,sha256:H}]});
 assert.deepStrictEqual([capped.partial,capped.complete,capped.completeness],[true,false,'partial']);
 const skipped=C.buildManifest({root:'/a',scannedAt:'t',capped:false,skippedTotal:2,entries:[{path:'a',size:1,sha256:H}]});
 assert.strictEqual(skipped.partial,true);assert.strictEqual(skipped.complete,false);
 const clean=C.buildManifest({root:'/a',scannedAt:'t',capped:false,skippedTotal:0,skipped:[],entries:[{path:'a',size:1,sha256:H}]});
 assert.deepStrictEqual([clean.partial,clean.complete,clean.completeness],[false,true,'complete']);
 // Marker survives import (sanitize) and a second sanitize in main, both ways.
 for(const m of [capped,clean]){const once=C.sanitizeManifest(m);const twice=C.sanitizeManifest(once);
  assert.strictEqual(once.completeness,m.completeness);assert.strictEqual(twice.completeness,m.completeness);
  assert.strictEqual(twice.partial,m.partial);assert.strictEqual(twice.complete,m.complete);}
 // Legacy unmarked manifest: unknown, never silently complete; stays unknown round-trip.
 const legacy=C.sanitizeManifest({entries:[{path:'a',size:1,sha256:H}]});
 assert.deepStrictEqual([legacy.partial,legacy.complete,legacy.completeness],[false,false,'unknown']);
 assert.strictEqual(C.sanitizeManifest(legacy).completeness,'unknown');
 // Contradictory markers resolve to the safer partial warning.
 assert.strictEqual(C.sanitizeManifest({partial:true,complete:true,entries:[{path:'a',size:1,sha256:H}]}).completeness,'partial');
 assert.strictEqual(C.sanitizeManifest({complete:false,entries:[{path:'a',size:1,sha256:H}]}).completeness,'partial');});
