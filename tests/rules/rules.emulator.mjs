import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import fs from 'fs';
// Run from tests/rules with: npm test  (starts the Firestore emulator, needs Java 11+).
// Exits non-zero if any case fails, so CI goes red.
const env = await initializeTestEnvironment({projectId:'demo-x',firestore:{rules:fs.readFileSync(process.argv[2],'utf8'),host:'127.0.0.1',port:8080}});
firebase.firestore.setLogLevel('silent'); // expected denials are noisy
const ST = () => firebase.firestore.FieldValue.serverTimestamp();
const nameKey = n => 'n_' + n.toLowerCase().replace(/\|/g,'|p').replace(/\//g,'|s');
let pass=0, fail=0;
async function t(label, expectOk, fn){ try{ await (expectOk?assertSucceeds:assertFails)(fn()); pass++; } catch(e){ fail++; console.log('FAIL:', label, e.message.slice(0,200)); } }
const local = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const utc = off => { const d=new Date(Date.now()+off*86400000); return d.toISOString().slice(0,10); };
const today = utc(0);

for (const base of ['', 'leagues/ABC/']) {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const f=c.firestore();
    await f.doc('leagues/ABC').set({adminUids:['admin']});
    await f.doc('meta/league').set({adminUids:['admin'], joinCode:'X'});
    // legacy player, no linkedUids, no index entry, extra field
    await f.doc(base+'players/old').set({name:'Oldie', joinedAt: new Date(), color:'red'});
  });
  const as = uid => env.authenticatedContext(uid).firestore();
  const reg = (uid, name, owner=uid) => { const f=as(uid); const b=f.batch(); b.set(f.doc(base+'players/'+owner), {name, joinedAt:ST(), linkedUids:[owner]}); b.set(f.doc(base+'names/'+nameKey(name)), {uid:owner}); return b.commit(); };
  const P = base||'(legacy) ';
  await t(P+'register alice', true, () => reg('alice','Alice'));
  await t(P+'register without index', false, () => as('bob').doc(base+'players/bob').set({name:'Bob', joinedAt:ST(), linkedUids:['bob']}));
  await t(P+'bob claims Alice (case)', false, () => reg('bob','ALICE'));
  await t(P+'bob takes over index', false, () => as('bob').doc(base+'names/'+nameKey('Alice')).set({uid:'bob'}));
  await t(P+'register for someone else', false, () => reg('bob','Bobby','carol'));
  await t(P+'register bob', true, () => reg('bob','Bob'));
  await t(P+'name too long', false, () => reg('dave','x'.repeat(31)));
  await t(P+'slash name', true, () => reg('eve','a/b |c'));
  await t(P+'collide pipe', true, () => reg('gus','a|sb'));
  await t(P+'case slash claim', false, () => reg('hal','A/B |C'));
  // backfill by anyone for old
  await t(P+'backfill wrong uid', false, () => as('bob').doc(base+'names/'+nameKey('Oldie')).set({uid:'bob'}));
  await t(P+'backfill old by bob', true, () => as('bob').doc(base+'names/'+nameKey('Oldie')).set({uid:'old'}));
  await t(P+'old linkedUids backfill', true, () => as('old').doc(base+'players/old').set({linkedUids:['old']},{merge:true}));
  // rename
  const ren = (uid, owner, oldN, newN) => { const f=as(uid); const b=f.batch(); b.set(f.doc(base+'players/'+owner), {name:newN, joinedAt:ST()},{merge:true}); b.set(f.doc(base+'names/'+nameKey(newN)), {uid:owner}); if (nameKey(oldN)!==nameKey(newN)) b.delete(f.doc(base+'names/'+nameKey(oldN))); return b.commit(); };
  await t(P+'rename to taken', false, () => ren('bob','bob','Bob','alice'));
  await t(P+'rename ok', true, () => ren('bob','bob','Bob','Robert'));
  await t(P+'case rename', true, () => ren('bob','bob','Robert','ROBERT'));
  await t(P+'old name free again', true, () => reg('frank','Bob'));
  await t(P+'delete someone index', false, () => as('bob').doc(base+'names/'+nameKey('Alice')).delete());
  await t(P+'rename other player', false, () => as('bob').doc(base+'players/alice').set({name:'Alice2'},{merge:true}));
  await t(P+'set extra field', false, () => as('alice').doc(base+'players/alice').set({admin:true},{merge:true}));
  // merge
  // merge needs a PIN (pins/{player} hash, proven via own claims/{authUid} doc in the same batch)
  const H1='a'.repeat(64), H2='b'.repeat(64);
  const merge = (uid, owner, hash, claimFor=owner, claimAs=uid) => { const f=as(uid); const b=f.batch(); if (hash) b.set(f.doc(base+'claims/'+claimAs), {player:claimFor, hash}); b.update(f.doc(base+'players/'+owner), {linkedUids: firebase.firestore.FieldValue.arrayUnion(uid)}); return b.commit(); };
  const setPin = (uid, owner, hash, flag=true) => { const f=as(uid); const b=f.batch(); b.set(f.doc(base+'pins/'+owner), {hash}); if (flag!==null) b.set(f.doc(base+'players/'+owner), {hasPin:flag},{merge:true}); return b.commit(); };
  await t(P+'merge without pin set', false, () => merge('zed','alice'));
  await t(P+'merge no pin, with claim', false, () => merge('zed','alice',H1));
  await t(P+'pin set by stranger', false, () => setPin('bob','alice',H1));
  await t(P+'pin bad hash', false, () => setPin('alice','alice','1234'));
  await t(P+'hasPin true without pin doc', false, () => as('alice').doc(base+'players/alice').set({hasPin:true},{merge:true}));
  await t(P+'pin set by owner', true, () => setPin('alice','alice',H1));
  await t(P+'pin unreadable', false, () => as('alice').doc(base+'pins/alice').get());
  await t(P+'pin undeletable', false, () => as('alice').doc(base+'pins/alice').delete());
  await t(P+'hasPin false with pin', false, () => as('alice').doc(base+'players/alice').set({hasPin:false},{merge:true}));
  await t(P+'merge wrong pin', false, () => merge('zed','alice',H2));
  await t(P+'merge no claim', false, () => merge('zed','alice'));
  await t(P+'merge claim for other player', false, () => merge('zed','alice',H1,'bob'));
  await t(P+'claim write as other uid', false, () => as('zed').doc(base+'claims/yan').set({player:'alice',hash:H1}));
  await t(P+'merge drops hasPin', false, () => { const f=as('zed'); const b=f.batch(); b.set(f.doc(base+'claims/zed'),{player:'alice',hash:H1}); b.update(f.doc(base+'players/alice'),{linkedUids: firebase.firestore.FieldValue.arrayUnion('zed'), hasPin:false}); return b.commit(); });
  await t(P+'merge', true, () => merge('zed','alice',H1));
  await t(P+'claim readable by self', true, () => as('zed').doc(base+'claims/zed').get());
  await t(P+'claim unreadable by others', false, () => as('bob').doc(base+'claims/zed').get());
  await t(P+'claim delete self', true, () => as('zed').doc(base+'claims/zed').delete());
  await t(P+'merged device changes pin', true, () => setPin('zed','alice',H2));
  await t(P+'rename keeps hasPin', true, () => ren('alice','alice','Alice','Alicia'));
  await t(P+'old pin no longer works', false, () => merge('yan','alice',H1));
  await t(P+'new pin works', true, () => merge('yan','alice',H2));
  await t(P+'old player sets pin (pre-merge doc path)', true, () => setPin('old','old',H1));
  // admin PIN reset: admin writes pins/{player} + hasPin:true in one batch
  const H3='c'.repeat(64);
  const adminReset = (uid, owner, hash, extra={}) => { const f=as(uid); const b=f.batch(); b.set(f.doc(base+'pins/'+owner), {hash}); b.update(f.doc(base+'players/'+owner), Object.assign({hasPin:true}, extra)); return b.commit(); };
  await t(P+'non-admin resets pin', false, () => adminReset('bob','alice',H3));
  await t(P+'admin resets pin, bad hash', false, () => adminReset('admin','alice','1234'));
  await t(P+'admin reset also renames', false, () => adminReset('admin','alice',H3,{name:'Hacked'}));
  await t(P+'admin reset also links self', false, () => adminReset('admin','alice',H3,{linkedUids: firebase.firestore.FieldValue.arrayUnion('admin')}));
  await t(P+'admin sets hasPin false', false, () => as('admin').doc(base+'players/alice').update({hasPin:false}));
  await t(P+'admin pin for missing player', false, () => as('admin').doc(base+'pins/nobody').set({hash:H3}));
  await t(P+'admin still cannot read pin', false, () => as('admin').doc(base+'pins/alice').get());
  await t(P+'admin resets pin', true, () => adminReset('admin','alice',H3));
  await t(P+'pin from before reset fails', false, () => merge('xia','alice',H2));
  await t(P+'reset pin works', true, () => merge('xia','alice',H3));
  await t(P+'player then picks own pin', true, () => setPin('xia','alice',H1));
  await t(P+'admin resets never-set pin', true, () => adminReset('admin','frank',H3));
  await t(P+'locked-out frank merges', true, () => merge('fred','frank',H3));
  await t(P+'linked device drops other', false, () => as('zed').doc(base+'players/alice').update({linkedUids:['zed']}));
  // scores
  const sc = (uid, owner, o={}) => as(uid).doc(base+'scores/'+(o.date||today)+'~'+owner).set(Object.assign({uid:owner, date:today, q1:2.5, q2:10, q3:1.2, avg:Math.round(Math.cbrt(2.5*10*1.2)*100)/100, submittedAt:ST()}, o));
  await t(P+'score ok', true, () => sc('alice','alice'));
  await t(P+'score resubmit', true, () => sc('alice','alice',{q1:3, avg:Math.round(Math.cbrt(3*10*1.2)*100)/100}));
  await t(P+'score merged device', true, () => sc('zed','alice'));
  await t(P+'score for other', false, () => sc('bob','alice'));
  await t(P+'score legacy player', true, () => sc('old','old'));
  for (const off of (new Date().getUTCHours()<12?[-1,1]:[1])) await t(P+'score date '+off, true, () => sc('alice','alice',{date:utc(off)}));
  for (const off of (new Date().getUTCHours()<12?[-3,3,-400]:[-1,-3,3,-400])) await t(P+'score date '+off, false, () => sc('alice','alice',{date:utc(off)}));
  await t(P+'score bad date fmt', false, () => sc('alice','alice',{date:'2026-1-1'}));
  await t(P+'score q<1', false, () => sc('alice','alice',{q1:0.5, avg:Math.round(Math.cbrt(0.5*10*1.2)*100)/100}));
  await t(P+'score q huge', false, () => sc('alice','alice',{q1:1e6, avg:Math.round(Math.cbrt(1000*10*1.2)*100)/100}));
  await t(P+'score q string', false, () => sc('alice','alice',{q1:'2.5'}));
  await t(P+'score capped avg', true, () => sc('alice','alice',{q1:5000, avg:Math.round(Math.cbrt(1000*10*1.2)*100)/100}));
  await t(P+'score uncapped avg', false, () => sc('alice','alice',{q1:5000, avg:Math.round(Math.cbrt(5000*10*1.2)*100)/100}));
  await t(P+'score fake avg', false, () => sc('alice','alice',{avg:1}));
  await t(P+'score avg slightly off', false, () => sc('alice','alice',{avg:3.2}));
  await t(P+'score extra field', false, () => sc('alice','alice',{bonus:1}));
  await t(P+'score missing avg', false, () => as('alice').doc(base+'scores/'+today+'~alice').set({uid:'alice',date:today,q1:2,q2:2,q3:2,submittedAt:ST()}));
  await t(P+'score client time', false, () => sc('alice','alice',{submittedAt:new Date()}));
  await t(P+'score docId mismatch', false, () => as('alice').doc(base+'scores/2020-01-01~alice').set({uid:'alice', date:today, q1:2,q2:2,q3:2,avg:2,submittedAt:ST()}));
  await t(P+'score admin delete', true, () => as('admin').doc(base+'scores/'+today+'~alice').delete());
  await t(P+'score nonadmin delete', false, () => as('bob').doc(base+'scores/'+today+'~old').delete());
}
// geo mean tolerance fuzz: app's exact computation must always pass
await env.clearFirestore();
await env.withSecurityRulesDisabled(c => c.firestore().doc('players/u').set({name:'U', linkedUids:['u']}));
const f = env.authenticatedContext('u').firestore();
for (let i=0;i<40;i++) {
  const r = () => i<10 ? 1+Math.random()*0.02 : Math.exp(Math.random()*Math.log(99999));
  const v=[r(),r(),r()];
  const R = x=>Math.round(x*100)/100; const C = x=>Math.min(x,1000);
  await t('fuzz '+v.map(x=>x.toFixed(3)), true, () => f.doc('scores/'+today+'~u').set({uid:'u',date:today,q1:R(v[0]),q2:R(v[1]),q3:R(v[2]),avg:R(Math.cbrt(C(v[0])*C(v[1])*C(v[2]))),submittedAt:ST()}));
}
console.log('pass', pass, 'fail', fail);
await env.cleanup();
if (fail > 0) process.exit(1);
