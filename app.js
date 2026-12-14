'use strict';
const $=id=>document.getElementById(id);
const config={apiKey:'AIzaSyBUB9eVwqBjgqZmSsGolDwUsBwMSjuDJ7U',authDomain:'simply-lift-v2.firebaseapp.com',projectId:'simply-lift-v2',storageBucket:'simply-lift-v2.firebasestorage.app',messagingSenderId:'354474148827',appId:'1:354474148827:web:8c108dd4aeaa5f2cdc5dfe'};
const tabs=[...document.querySelectorAll('nav button')];
let auth,sdk,busy=false,starting=false,unsubscribe;
function page(name){for(const t of tabs){const active=t.dataset.page===name;$(t.dataset.page).hidden=!active;if(active)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');}window.scrollTo(0,0);}
let firebaseApp, gateEpoch=0, gateAllowed=false, gateTimer, gateUser=null;
function lockGate(user,message){
 gateAllowed=false; $('main-navigation').hidden=true;
 for(const t of tabs) $(t.dataset.page).hidden=true;
 $('login').hidden=!!user; $('authorization-gate').hidden=!user;
 $('gate-email').textContent=user?.email||''; $('gate-status').textContent=message;
 $('gate-retry').disabled=!user||!navigator.onLine;
}
function render(user){
 gateEpoch++; clearTimeout(gateTimer); gateUser=user;
 $('account-email').textContent=user?.email||''; $('firebase-status').textContent='Not verified in this session.';
 lockGate(user,'Checking private authorization…');
 if(user){$('password').value='';void checkAuthorization();}
}
async function checkAuthorization(){
 const user=auth?.currentUser, epoch=++gateEpoch; const previous=tabs.find(t=>t.getAttribute('aria-current')==='page')?.dataset.page||'workout'; clearTimeout(gateTimer);
 if(!user){lockGate(null,'');return;}
 lockGate(user,navigator.onLine?'Checking private authorization…':'Offline — authorization cannot be verified. Reconnect and retry.');
 if(!navigator.onLine)return;
 const current=()=>epoch===gateEpoch&&auth?.currentUser===user&&navigator.onLine;
 let timer;
 try{
  const result=await Promise.race([(async()=>{
   const fs=await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js');
   if(!current())return null;
   const snap=await fs.getDocFromServer(fs.doc(fs.getFirestore(firebaseApp),'authorizedUsers',user.uid));
   if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)throw Error('Unverified snapshot');
   if(!snap.exists())return 'missing';
   const data=snap.data();
   if(!systemValidation.authorization(snap.id,data,fs.Timestamp).ok||snap.id!==user.uid)return 'invalid';
   return data.enabled?'enabled':'disabled';
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Verification timeout')),15000);})]);
  if(!current())return;
  if(result==='enabled'){
   gateAllowed=true; $('authorization-gate').hidden=true; $('main-navigation').hidden=false;
   $('authorization-status').textContent='Private authorization verified. Account initialization is not available in this release.';page(previous);
  }else lockGate(user,({missing:'This account has not been authorized. Contact the administrator.',invalid:'Invalid authorization record. Contact the administrator.',disabled:'Account authorization is disabled. Contact the administrator.'})[result]||'Authorization verification unavailable. Retry.');
 }catch{if(current())lockGate(user,'Authorization verification unavailable. Reconnect or retry.');}
 finally{clearTimeout(timer);if(current())gateTimer=setTimeout(()=>{if(document.visibilityState==='visible')void checkAuthorization();},120000);}
}
$('gate-retry').addEventListener('click',()=>void checkAuthorization());
$('gate-sign-out').addEventListener('click',()=> $('sign-out').click());
$('authorization-refresh').addEventListener('click',()=>void checkAuthorization());
window.addEventListener('offline',()=>{gateEpoch++;clearTimeout(gateTimer);lockGate(auth?.currentUser,'Offline — authorization cannot be verified. Reconnect and retry.');});
window.addEventListener('online',()=>{if(auth?.currentUser)void checkAuthorization();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&auth?.currentUser)void checkAuthorization();else if(document.visibilityState==='hidden'){gateEpoch++;clearTimeout(gateTimer);lockGate(auth?.currentUser,'Authorization will be rechecked on return.');}});
window.addEventListener('pageshow',e=>{if(e.persisted&&auth?.currentUser)void checkAuthorization();});
function controls(){ $('sign-in').disabled=$('forgot-password').disabled=!auth||busy||!navigator.onLine; }
function connection(){ $('connection-status').textContent=navigator.onLine?'Network available':'Offline — server operations unavailable';controls(); }
for(const event of ['online','offline'])window.addEventListener(event,connection);
for(const t of tabs)t.addEventListener('click',()=>{if(gateAllowed&&auth?.currentUser)page(t.dataset.page);});
$('toggle-password').addEventListener('click',()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Hide':'Show';$('toggle-password').setAttribute('aria-pressed',String(show));});
async function init(){if(starting)return;starting=true;$('retry-auth').hidden=true;try{const appSDK=await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js');sdk=await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js');const app=appSDK.getApps().find(a=>a.name==='simply-lift-v2')||appSDK.initializeApp(config,'simply-lift-v2');if(app.options.projectId!==config.projectId)throw Error('Wrong project');firebaseApp=app;auth=sdk.getAuth(app);await auth.authStateReady();unsubscribe?.();unsubscribe=sdk.onAuthStateChanged(auth,render);$('login-status').textContent='Sign in to the V2 development preview.';}catch{auth=undefined;render(null);$('login-status').textContent='Unable to connect. Reconnect and retry.';$('retry-auth').hidden=false;}finally{starting=false;controls();}}
$('retry-auth').addEventListener('click',init);
$('login-form').addEventListener('submit',async e=>{e.preventDefault();if(!auth||busy||!navigator.onLine)return;busy=true;controls();$('login-status').textContent='Signing in…';try{await sdk.signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value='';}catch{$('login-status').textContent='Unable to sign in. Check credentials and connection.';}finally{busy=false;controls();}});
$('forgot-password').addEventListener('click',async()=>{if(!auth||busy||!navigator.onLine)return;const email=$('email');if(!email.value.trim()||!email.checkValidity()){ $('login-status').textContent='Enter a valid email address.';return;}if(!confirm('Send a password reset email to '+email.value.trim()+'?'))return;busy=true;controls();const generic='If an account exists, a password reset email will be sent.';try{await sdk.sendPasswordResetEmail(auth,email.value.trim());$('login-status').textContent=generic;}catch(e){$('login-status').textContent=e.code==='auth/user-not-found'?generic:'Unable to request password reset. Try again later.';}finally{busy=false;controls();}});
$('sign-out').addEventListener('click',async()=>{if(!auth||!confirm('Sign out of Simply Lift V2?'))return;$('sign-out').disabled=true;$('gate-sign-out').disabled=true;gateEpoch++;clearTimeout(gateTimer);lockGate(auth.currentUser,'Signing out…');try{await sdk.signOut(auth);$('login-form').reset();$('password').type='password';$('toggle-password').textContent='Show';$('toggle-password').setAttribute('aria-pressed','false');$('login-status').textContent='Signed out of V2.';}catch{lockGate(auth.currentUser,'Unable to sign out. Try again.');}finally{$('sign-out').disabled=false;$('gate-sign-out').disabled=false;}});
$('verify').addEventListener('click',async()=>{const user=auth?.currentUser;if(!user||!navigator.onLine){$('firebase-status').textContent='Online sign-in required.';return;}$('verify').disabled=true;try{const token=await user.getIdTokenResult(true);if(auth.currentUser!==user)return;const valid=token.claims.aud===config.projectId&&token.claims.iss==='https://securetoken.google.com/'+config.projectId;$('firebase-status').textContent=valid?'V2 Firebase Authentication verified. Authentication token verified.':'Unexpected token project. Stop testing.';}catch{$('firebase-status').textContent='Verification failed. Reconnect and retry.';}finally{$('verify').disabled=false;}});
async function prepareCache(){if('serviceWorker' in navigator){try{const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./'});if(new URL(reg.scope).pathname!=='/simply-lift-v2/')throw Error('Unexpected scope');await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error("Cache activation timed out")),10000))]);$('cache-status').textContent='V2 application cache ready';}catch{$('cache-status').textContent='V2 application cache unavailable';}}else $('cache-status').textContent='Application cache unsupported';}
// Phase 10C.2D.3B: pure common validators; no database access.
const validation = (() => {
  const fail = message => ({ok:false,message});
  const pass = value => ({ok:true,value});
  function text(value,max) {
    if(typeof value!=='string') return fail('Enter text.');
    if(/[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(value)) return fail('Control characters or invalid Unicode are not allowed.');
    const clean=value.trim().normalize('NFC');
    if(!clean || [...clean].length>max) return fail(`Enter 1–${max} characters.`);
    return pass(clean);
  }
  function name(value) { const r=text(value,50); return r.ok?pass({name:r.value,nameNormalized:r.value.toLowerCase().normalize('NFC')}):r; }
  function prescription(value){return text(value,100);}
  function storedWeight(value){return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=10000&&value%5===0?pass(value===0?0:value):fail('Use a whole multiple of 5 from 0 to 10,000.');}
  function weightInput(value){return typeof value==='string'&&/^[0-9]+$/.test(value.trim())?storedWeight(Number(value.trim())):fail('Enter digits only.');}
  function id(value){return typeof value==='string'&&/^[A-Za-z0-9]{20}$/.test(value)?pass(value):fail('Invalid automatic document ID.');}
  function pairId(exercise,scheme){return id(exercise).ok&&id(scheme).ok?pass(exercise+'_'+scheme):fail('Invalid pair references.');}
  function reservation(value){const r=name(value);return r.ok?pass('n_'+encodeURIComponent(r.value.nameNormalized)):r;}
  return Object.freeze({name,prescription,storedWeight,weightInput,id,pairId,reservation});
})();
function commonValidationTests(){
  const v=validation, cases=[];
  const test=(label,fn,expected)=>cases.push({label,fn,expected});
  const a='A'.repeat(20),b='B'.repeat(20);
  for(const [x,ok] of [['0',true],['5',true],['155',true],['10000',true],[' 005 ',true],['',false],[' ',false],['-5',false],['+5',false],['27.5',false],['5.0',false],['1e2',false],['87',false],['10005',false],['Infinity',false],['0x10',false],['1,000',false],[5,false],['9999999999999999999999999999',false]]) test('Weight input '+JSON.stringify(x),()=>v.weightInput(x).ok,ok);
  for(const [x,ok] of [[0,true],[5,true],[10000,true],[10005,false],[-5,false],[2.5,false],['5',false],[null,false],[true,false],[NaN,false],[Infinity,false]]) test('Stored weight '+String(x),()=>v.storedWeight(x).ok,ok);
  for(const [x,ok] of [['Bench Press',true],['  Bench Press  ',true],['',false],['   ',false],['a'.repeat(50),true],['a'.repeat(51),false],['Heavy / Light',true],["Farmer's Walk",true],['a\nb',false],['a\u0000b',false],['a\u0085b',false],['\ud800',false],['🏋️',true],[null,false],[123,false]]) test('Name '+JSON.stringify(x),()=>v.name(x).ok,ok);
  test('Trim and preserve display case',()=>v.name('  Bench Press ').value.name,'Bench Press');
  test('Case-insensitive key',()=>v.name('BENCH Press').value.nameNormalized,'bench press');
  test('NFC equivalent names',()=>v.reservation('Cafe\u0301').value,v.reservation('Café').value);
  test('Slash encoded in reservation',()=>v.reservation('Heavy / Light').value,'n_heavy%20%2F%20light');
  for(const [x,ok] of [['4 x 6',true],['3 × 8–12',true],['1 × 5, 2 × 10',true],['a'.repeat(100),true],['a'.repeat(101),false],['',false],['\t4 x 6',false],[null,false]])test('Prescription '+JSON.stringify(x),()=>v.prescription(x).ok,ok);
  for(const [x,ok] of [[a,true],[b,true],['A'.repeat(19),false],['A'.repeat(21),false],['A'.repeat(19)+'_',false],['A'.repeat(19)+'/',false],['',false],[null,false]])test('ID '+JSON.stringify(x),()=>v.id(x).ok,ok);
  test('Deterministic pair',()=>v.pairId(a,b).value,a+'_'+b);
  test('Different scheme yields different pair',()=>v.pairId(a,b).value!==v.pairId(a,a).value,true);
  test('Invalid pair rejected',()=>v.pairId(a,'bad').ok,false);
  return cases.map(c=>{try{return {label:c.label,passed:Object.is(c.fn(),c.expected)};}catch{return {label:c.label,passed:false};}});
}

$('run-validation').addEventListener('click',()=>{if(!gateAllowed||!auth?.currentUser)return;const results=commonValidationTests();$('validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});
// Phase 10C.2D.3C: pure document validation. Timestamp constructor supplied by caller.
const libraryValidation = (()=>{
 const v=validation, fail=message=>({ok:false,message}), pass=()=>({ok:true});
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const pair=x=>typeof x==='string'&&/^[A-Za-z0-9]{20}_[A-Za-z0-9]{20}$/.test(x);
 const refs=(a,check)=>Array.isArray(a)&&Array.from(a).every(check)&&new Set(a).size===a.length;
 function record(kind,id,d,Timestamp){
  if(!['exercise','scheme'].includes(kind)||!v.id(id).ok)return fail('Invalid document kind or ID.');
  const keys=['name','nameNormalized','nameKey','routineIds','workingWeightIds','createdAt','updatedAt',...(kind==='exercise'?['defaultWeight','defaultIncrement']:['setsReps'])];
  if(!exact(d,keys))return fail('Incorrect fields.');
  const n=v.name(d.name);if(!n.ok||n.value.name!==d.name||n.value.nameNormalized!==d.nameNormalized||validation.reservation(d.name).value!==d.nameKey)return fail('Invalid canonical name.');
  if(kind==='exercise'&&(!v.storedWeight(d.defaultWeight).ok||!v.storedWeight(d.defaultIncrement).ok))return fail('Invalid defaults.');
  if(kind==='scheme'){const p=v.prescription(d.setsReps);if(!p.ok||p.value!==d.setsReps)return fail('Invalid prescription.');}
  if(!refs(d.routineIds,x=>v.id(x).ok)||!refs(d.workingWeightIds,x=>pair(x)&&(kind==='exercise'?x.slice(0,20):x.slice(21))===id))return fail('Invalid reference array.');
  const stamp=t=>typeof Timestamp==='function'&&t instanceof Timestamp&&Number.isInteger(t.seconds)&&t.seconds>=-62135596800&&t.seconds<=253402300799&&Number.isInteger(t.nanoseconds)&&t.nanoseconds>=0&&t.nanoseconds<1000000000;
  if(!stamp(d.createdAt)||!stamp(d.updatedAt))return fail('Invalid timestamps.');
  if(d.updatedAt.seconds<d.createdAt.seconds||(d.updatedAt.seconds===d.createdAt.seconds&&d.updatedAt.nanoseconds<d.createdAt.nanoseconds))return fail('Timestamp order invalid.');
  return pass();
 }
 function reservation(kind,key,d,name){if(!['exercise','scheme'].includes(kind))return fail('Invalid kind.');const field=kind+'Id',r=v.reservation(name);return exact(d,[field])&&v.id(d[field]).ok&&r.ok&&r.value===key?pass():fail('Invalid reservation.');}
 return Object.freeze({record,reservation});
})();
function libraryValidationTests(){
 class SyntheticTimestamp{constructor(seconds,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds;}}
 const a='A'.repeat(20),b='B'.repeat(20),c='C'.repeat(20),t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),base={name:'Bench Press',nameNormalized:'bench press',nameKey:'n_bench%20press',routineIds:[c],workingWeightIds:[a+'_'+b],createdAt:t,updatedAt:u};
 const cases=[],test=(label,fn,expected)=>cases.push({label,fn,expected});
 for(const kind of ['exercise','scheme']){
 const id=kind==='exercise'?a:b,d={...base,...(kind==='exercise'?{defaultWeight:155,defaultIncrement:5}:{setsReps:'4 x 6'})};
 const check=(label,x,ok,docId=id)=>test(kind+' — '+label,()=>libraryValidation.record(kind,docId,x,SyntheticTimestamp).ok,ok);
 check('valid document',d,true);check('empty references',{...d,routineIds:[],workingWeightIds:[]},true);
 for(const k of Object.keys(d)){const x={...d};delete x[k];check('missing '+k,x,false);}
 for(const [label,patch] of [['extra field',{extra:1}],['untrimmed name',{name:' Bench Press'}],['wrong normalized name',{nameNormalized:'Bench Press'}],['blank name',{name:''}],['nontext name',{name:5}],['routine array type',{routineIds:c}],['duplicate routines',{routineIds:[c,c]}],['invalid routine ID',{routineIds:['bad']}],['sparse routine array',{routineIds:Array(1)}],['pair array type',{workingWeightIds:null}],['duplicate pairs',{workingWeightIds:[a+'_'+b,a+'_'+b]}],['malformed pair',{workingWeightIds:['bad']}],['wrong pair owner',{workingWeightIds:[c+'_'+c]}],['plain timestamp',{createdAt:{seconds:100,nanoseconds:0}}],['null timestamp',{updatedAt:null}],['reversed timestamps',{updatedAt:new SyntheticTimestamp(99)}],['nanosecond order',{createdAt:new SyntheticTimestamp(100,2),updatedAt:new SyntheticTimestamp(100,1)}],['invalid nanoseconds',{updatedAt:new SyntheticTimestamp(101,1e9)}]])check(label,{...d,...patch},false);
 check('equal timestamps',{...d,updatedAt:t},true);check('invalid document ID',d,false,'bad');check('null document',null,false);
 if(kind==='exercise'){for(const field of ['defaultWeight','defaultIncrement']){for(const x of [-5,2.5,7,10005,'5',null])check(field+' rejects '+String(x),{...d,[field]:x},false);for(const x of [0,10000])check(field+' accepts '+x,{...d,[field]:x},true);}}else{for(const x of ['', ' 4 x 6','a'.repeat(101),null,'a\nb'])check('invalid prescription '+JSON.stringify(x),{...d,setsReps:x},false);check('free text prescription',{...d,setsReps:'3 × 8–12'},true);}
 const key='n_bench%20press',r={[kind+'Id']:id};
 for(const [label,k,x,n,ok] of [['valid reservation',key,r,'Bench Press',true],['wrong key','n_wrong',r,'Bench Press',false],['extra field',key,{...r,extra:1},'Bench Press',false],['missing field',key,{},'Bench Press',false],['invalid reference',key,{[kind+'Id']:'bad'},'Bench Press',false],['wrong name',key,r,'Squat',false]])test(kind+' — '+label,()=>libraryValidation.reservation(kind,k,x,n).ok,ok);
 }
 return cases.map(c=>{try{return {label:c.label,passed:Object.is(c.fn(),c.expected)};}catch{return {label:c.label,passed:false};}});
}

$('run-library-validation').addEventListener('click',()=>{if(!gateAllowed||!auth?.currentUser)return;const results=libraryValidationTests();$('library-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('library-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});
// Phase 10C.2D.3D: pure routine and schedule document validation.
const routineValidation=(()=>{
 const v=validation, fail=message=>({ok:false,message}), pass=()=>({ok:true});
 const days=Object.freeze(['monday','tuesday','wednesday','thursday','friday','saturday','sunday']);
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
 function timestamps(d,T){const valid=t=>typeof T==='function'&&t instanceof T&&Number.isInteger(t.seconds)&&t.seconds>=-62135596800&&t.seconds<=253402300799&&Number.isInteger(t.nanoseconds)&&t.nanoseconds>=0&&t.nanoseconds<1e9;return valid(d.createdAt)&&valid(d.updatedAt)&&(d.updatedAt.seconds>d.createdAt.seconds||(d.updatedAt.seconds===d.createdAt.seconds&&d.updatedAt.nanoseconds>=d.createdAt.nanoseconds));}
 function record(id,d,T){if(!v.id(id).ok||!exact(d,['name','nameNormalized','nameKey','items','createdAt','updatedAt']))return fail('Invalid routine structure.');const n=v.name(d.name);if(!n.ok||n.value.name!==d.name||n.value.nameNormalized!==d.nameNormalized||validation.reservation(d.name).value!==d.nameKey)return fail('Invalid routine name.');if(!Array.isArray(d.items)||!d.items.length)return fail('At least one exercise is required.');const seen=new Set();for(const item of d.items){if(!exact(item,['exerciseId','schemeId'])||!v.id(item.exerciseId).ok||!v.id(item.schemeId).ok||seen.has(item.exerciseId))return fail('Invalid or duplicate routine exercise.');seen.add(item.exerciseId);}return timestamps(d,T)?pass():fail('Invalid timestamps.');}
 function reservation(key,d,name){const r=v.reservation(name);return exact(d,['routineId'])&&v.id(d.routineId).ok&&r.ok&&r.value===key?pass():fail('Invalid routine reservation.');}
 function schedule(id,d,T){return id==='weekly'&&exact(d,[...days,'createdAt','updatedAt'])&&days.every(k=>d[k]===null||v.id(d[k]).ok)&&timestamps(d,T)?pass():fail('Invalid weekly schedule.');}
 return Object.freeze({record,reservation,schedule});
})();
function routineValidationTests(){
 class SyntheticTimestamp{constructor(seconds,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds;}}
 const a='A'.repeat(20),b='B'.repeat(20),c='C'.repeat(20),t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),r={name:'Upper Body A',nameNormalized:'upper body a',nameKey:'n_upper%20body%20a',items:[{exerciseId:a,schemeId:b}],createdAt:t,updatedAt:u},s={monday:c,tuesday:null,wednesday:null,thursday:c,friday:null,saturday:null,sunday:null,createdAt:t,updatedAt:u};
 const cases=[],test=(label,fn,expected)=>cases.push({label,fn,expected});
 const rc=(label,d,ok,id=c)=>test('Routine — '+label,()=>routineValidation.record(id,d,SyntheticTimestamp).ok,ok),sc=(label,d,ok,id='weekly')=>test('Schedule — '+label,()=>routineValidation.schedule(id,d,SyntheticTimestamp).ok,ok);
 rc('valid',r,true);rc('same scheme for distinct exercises',{...r,items:[...r.items,{exerciseId:c,schemeId:b}]},true);rc('different order',{...r,items:[{exerciseId:c,schemeId:b},...r.items]},true);
 for(const k of Object.keys(r)){const d={...r};delete d[k];rc('missing '+k,d,false);}
 for(const [label,patch] of [['extra field',{extra:1}],['blank name',{name:''}],['untrimmed name',{name:' Upper Body A'}],['wrong normalized name',{nameNormalized:'Upper Body A'}],['nontext name',{name:5}],['empty items',{items:[]}],['null items',{items:null}],['nonarray items',{items:{}}],['sparse items',{items:Array(1)}],['null item',{items:[null]}],['extra item field',{items:[{...r.items[0],weight:5}]}],['missing exercise',{items:[{schemeId:b}]}],['missing scheme',{items:[{exerciseId:a}]}],['bad exercise',{items:[{exerciseId:'bad',schemeId:b}]}],['bad scheme',{items:[{exerciseId:a,schemeId:'bad'}]}],['duplicate exercise same scheme',{items:[...r.items,...r.items]}],['duplicate exercise different scheme',{items:[...r.items,{exerciseId:a,schemeId:c}]}]])rc(label,{...r,...patch},false);
 rc('bad document ID',r,false,'bad');rc('null document',null,false);
 sc('valid repeated routine',s,true);sc('all rest',{...s,monday:null,thursday:null},true);sc('all scheduled',Object.fromEntries(Object.entries(s).map(([k,v])=>[k,v===null?c:v])),true);
 for(const k of Object.keys(s)){const d={...s};delete d[k];sc('missing '+k,d,false);}
 for(const k of ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'])sc('invalid '+k,{...s,[k]:'Rest Day'},false);
 sc('extra field',{...s,extra:1},false);sc('wrong singleton ID',s,false,'other');sc('null document',null,false);sc('boolean day',{...s,monday:false},false);sc('numeric day',{...s,monday:5},false);sc('empty day',{...s,monday:''},false);
 for(const [check,d] of [[rc,r],[sc,s]]){check('equal timestamps',{...d,updatedAt:t},true);for(const [label,patch] of [['plain timestamp',{createdAt:{seconds:100,nanoseconds:0}}],['null timestamp',{updatedAt:null}],['reversed timestamps',{updatedAt:new SyntheticTimestamp(99)}],['nanosecond order',{createdAt:new SyntheticTimestamp(100,2),updatedAt:new SyntheticTimestamp(100,1)}],['invalid nanoseconds',{updatedAt:new SyntheticTimestamp(101,1e9)}],['invalid seconds',{updatedAt:new SyntheticTimestamp(253402300800)}]])check(label,{...d,...patch},false);}
 const key='n_upper%20body%20a',res={routineId:c};for(const [label,k,d,n,ok] of [['valid',key,res,r.name,true],['wrong key','n_wrong',res,r.name,false],['extra field',key,{...res,extra:1},r.name,false],['missing field',key,{},r.name,false],['invalid reference',key,{routineId:'bad'},r.name,false],['wrong name',key,res,'Lower Body A',false]])test('Reservation — '+label,()=>routineValidation.reservation(k,d,n).ok,ok);
 return cases.map(c=>{try{return {label:c.label,passed:Object.is(c.fn(),c.expected)};}catch{return {label:c.label,passed:false};}});
}
$('run-routine-validation').addEventListener('click',()=>{if(!gateAllowed||!auth?.currentUser)return;const results=routineValidationTests();$('routine-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('routine-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

const workingWeightValidation=(()=>{
 const days=Object.freeze(['monday','tuesday','wednesday','thursday','friday','saturday','sunday']);
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
 const fail=message=>({ok:false,message});
 function monday(s){if(typeof s!=='string'||s.length!==10||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return false;const d=new Date(s+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&d.getUTCDay()===1;}
 function record(id,d,T){
  if(!exact(d,['exerciseId','schemeId','workingWeight','weeklyIncrement','weekStart','requiredDays','metReps','routineIds','createdAt','updatedAt']))return fail('Invalid working-weight fields.');
  if(!Array.isArray(d.routineIds)||!Array.from(d.routineIds).every(x=>validation.id(x).ok)||new Set(d.routineIds).size!==d.routineIds.length)return fail('Invalid routine references.');
   const pair=validation.pairId(d.exerciseId,d.schemeId);if(!pair.ok||pair.value!==id)return fail('Invalid pair identifier.');
  if(!validation.storedWeight(d.workingWeight).ok||!validation.storedWeight(d.weeklyIncrement).ok)return fail('Invalid weight or increment.');
  if(!monday(d.weekStart))return fail('Invalid Monday date.');
  if(!Array.isArray(d.requiredDays)||d.requiredDays.length>7)return fail('Invalid required days.');
  let previous=-1;for(let i=0;i<d.requiredDays.length;i++){const index=days.indexOf(d.requiredDays[i]);if(!Object.prototype.hasOwnProperty.call(d.requiredDays,i)||index<=previous)return fail('Required days must be unique and ordered.');previous=index;}
  if(!exact(d.metReps,days)||!days.every(k=>typeof d.metReps[k]==='boolean'&&(!d.metReps[k]||d.requiredDays.includes(k))))return fail('Invalid weekday eligibility.');
  const valid=t=>typeof T==='function'&&t instanceof T&&Number.isInteger(t.seconds)&&t.seconds>=-62135596800&&t.seconds<=253402300799&&Number.isInteger(t.nanoseconds)&&t.nanoseconds>=0&&t.nanoseconds<1e9;
  if(!valid(d.createdAt)||!valid(d.updatedAt)||d.updatedAt.seconds<d.createdAt.seconds||(d.updatedAt.seconds===d.createdAt.seconds&&d.updatedAt.nanoseconds<d.createdAt.nanoseconds))return fail('Invalid timestamps.');
  return {ok:true};
 }
 return Object.freeze({monday,record});
})();
function workingWeightValidationTests(){
 class SyntheticTimestamp{constructor(seconds,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds;}}
 const days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'],a='A'.repeat(20),b='B'.repeat(20),c='C'.repeat(20),id=a+'_'+b,t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),m=Object.fromEntries(days.map(k=>[k,false])),d={exerciseId:a,schemeId:b,workingWeight:155,weeklyIncrement:5,weekStart:'2026-12-07',requiredDays:['monday','thursday'],metReps:m,routineIds:[],createdAt:t,updatedAt:u};
 const cases=[],test=(label,fn,expected)=>cases.push({label,fn,expected}),check=(label,x,ok,key=id)=>test(label,()=>workingWeightValidation.record(key,x,SyntheticTimestamp).ok,ok);
 check('valid unchecked pair',d,true);check('one required day checked',{...d,metReps:{...m,monday:true}},true);check('all required days checked',{...d,metReps:{...m,monday:true,thursday:true}},true);check('unused pair',{...d,requiredDays:[]},true);check('all seven required',{...d,requiredDays:days,metReps:Object.fromEntries(days.map(k=>[k,true]))},true);check('different scheme independent pair',{...d,schemeId:c},true,a+'_'+c);
 for(const k of Object.keys(d)){const x={...d};delete x[k];check('missing '+k,x,false);}
 check('valid routine references',{...d,routineIds:[c]},true);check('duplicate routine references',{...d,routineIds:[c,c]},false);check('invalid routine reference',{...d,routineIds:['bad']},false);check('invalid routine array',{...d,routineIds:null},false);check('sparse routine array',{...d,routineIds:Array(1)},false);
  check('extra field',{...d,extra:1},false);check('null document',null,false);check('wrong pair ID',d,false,b+'_'+a);check('bad exercise',{...d,exerciseId:'bad'},false);check('bad scheme',{...d,schemeId:'bad'},false);check('wrong exercise owner',{...d,exerciseId:c},false);check('wrong scheme owner',{...d,schemeId:c},false);
 for(const k of ['workingWeight','weeklyIncrement']){for(const x of [0,10000])check(k+' accepts '+x,{...d,[k]:x},true);for(const x of [-5,2.5,7,10005,'5',null,true,NaN,Infinity])check(k+' rejects '+String(x),{...d,[k]:x},false);}
 for(const [x,ok] of [['2026-12-07',true],['2024-02-26',true],['2024-03-04',true],['2025-12-29',true],['0001-01-01',true],['9999-12-27',true],['2026-12-08',false],['2026-12-06',false],['2023-02-29',false],['2024-02-30',false],['2026-13-01',false],['2026-00-01',false],['2026-12-00',false],['2026-2-02',false],['2026-12-07\n',false],['0000-01-03',false],['2026-12-07T00:00:00Z',false],[null,false],[20261207,false]])check('weekStart '+JSON.stringify(x),{...d,weekStart:x},ok);
 for(const [label,x] of [['null',null],['string','monday'],['duplicate',['monday','monday']],['out of order',['thursday','monday']],['unknown',['holiday']],['uppercase',['Monday']],['sparse',Array(1)],['too many',[...days,'monday']],['null entry',[null]]])check('requiredDays '+label,{...d,requiredDays:x},false);
 for(const k of days){const x={...m};delete x[k];check('missing eligibility '+k,{...d,metReps:x},false);check('nonboolean eligibility '+k,{...d,metReps:{...m,[k]:1}},false);if(!d.requiredDays.includes(k))check('nonrequired true '+k,{...d,metReps:{...m,[k]:true}},false);}
 check('extra eligibility',{...d,metReps:{...m,holiday:false}},false);check('null eligibility',{...d,metReps:null},false);check('array eligibility',{...d,metReps:days.map(()=>false)},false);check('unused pair checked',{...d,requiredDays:[],metReps:{...m,monday:true}},false);check('string boolean',{...d,metReps:{...m,monday:'true'}},false);
 check('equal timestamps',{...d,updatedAt:t},true);for(const [label,patch] of [['plain timestamp',{createdAt:{seconds:100,nanoseconds:0}}],['null timestamp',{updatedAt:null}],['reversed timestamps',{updatedAt:new SyntheticTimestamp(99)}],['nanosecond order',{createdAt:new SyntheticTimestamp(100,2),updatedAt:new SyntheticTimestamp(100,1)}],['invalid nanoseconds',{updatedAt:new SyntheticTimestamp(101,1e9)}],['invalid seconds',{updatedAt:new SyntheticTimestamp(253402300800)}]])check(label,{...d,...patch},false);
 return cases.map(c=>{try{return {label:c.label,passed:Object.is(c.fn(),c.expected)};}catch{return {label:c.label,passed:false};}});
}
$('run-weight-validation').addEventListener('click',()=>{if(!gateAllowed||!auth?.currentUser)return;const results=workingWeightValidationTests();$('weight-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('weight-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

// Phase 10C.2D.3F: structural checks only; no authorization decision or database access.
const systemValidation=(()=>{
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
 const fail=message=>({ok:false,message});
 function timestamps(d,T){const valid=t=>typeof T==='function'&&t instanceof T&&Number.isInteger(t.seconds)&&t.seconds>=-62135596800&&t.seconds<=253402300799&&Number.isInteger(t.nanoseconds)&&t.nanoseconds>=0&&t.nanoseconds<1e9;return valid(d.createdAt)&&valid(d.updatedAt)&&(d.updatedAt.seconds>d.createdAt.seconds||(d.updatedAt.seconds===d.createdAt.seconds&&d.updatedAt.nanoseconds>=d.createdAt.nanoseconds));}
 function zone(s){if(typeof s!=='string'||!(/^(?:UTC|[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)+)$/.test(s))||s!==s.trim())return false;try{new Intl.DateTimeFormat('en-US',{timeZone:s});return true;}catch{return false;}}
 function state(id,d,T){if(id!=='state'||!exact(d,['schemaVersion','timeZone','activeWeekStart','configurationRevision','initializationState','createdAt','updatedAt']))return fail('Invalid system fields or ID.');if(d.schemaVersion!==2||!zone(d.timeZone)||!workingWeightValidation.monday(d.activeWeekStart)||!Number.isSafeInteger(d.configurationRevision)||d.configurationRevision<0||!['initializing','ready'].includes(d.initializationState)||!timestamps(d,T))return fail('Invalid system values.');return {ok:true};}
 function uid(s){return typeof s==='string'&&s.length>=1&&s.length<=128&&s===s.trim()&&!/[\/\u0000-\u001f\u007f-\u009f]/u.test(s)&&s!=='.'&&s!=='..'&&!/^__.*__$/.test(s)&&!/[\uD800-\uDFFF]/u.test(s);}
 function authorization(id,d,T){if(!uid(id)||!exact(d,['enabled','initializationProfile','createdAt','updatedAt'])||typeof d.enabled!=='boolean'||!['personal','standard'].includes(d.initializationProfile)||!timestamps(d,T))return fail('Invalid authorization record.');return {ok:true};}
 return Object.freeze({state,authorization,zone,uid});
})();
function systemValidationTests(){
 class SyntheticTimestamp{constructor(seconds,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds;}}
 const t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),s={schemaVersion:2,timeZone:'America/New_York',activeWeekStart:'2026-12-07',configurationRevision:0,initializationState:'ready',createdAt:t,updatedAt:u},a={enabled:true,initializationProfile:'personal',createdAt:t,updatedAt:u},uid='SyntheticAuthUID1234567890123';
 const cases=[],test=(label,fn,expected)=>cases.push({label,fn,expected}),sc=(label,d,ok,id='state')=>test('System — '+label,()=>systemValidation.state(id,d,SyntheticTimestamp).ok,ok),ac=(label,d,ok,id=uid)=>test('Authorization — '+label,()=>systemValidation.authorization(id,d,SyntheticTimestamp).ok,ok);
 sc('valid ready state',s,true);sc('initializing state',{...s,initializationState:'initializing'},true);ac('enabled personal',a,true);ac('disabled personal',{...a,enabled:false},true);ac('enabled standard',{...a,initializationProfile:'standard'},true);ac('disabled standard',{...a,enabled:false,initializationProfile:'standard'},true);
 for(const [base,check] of [[s,sc],[a,ac]]){for(const k of Object.keys(base)){const x={...base};delete x[k];check('missing '+k,x,false);}check('extra field',{...base,extra:1},false);check('null document',null,false);check('array document',[],false);check('equal timestamps',{...base,updatedAt:t},true);for(const [label,patch] of [['plain timestamp',{createdAt:{seconds:100,nanoseconds:0}}],['null timestamp',{updatedAt:null}],['reversed timestamps',{updatedAt:new SyntheticTimestamp(99)}],['nanosecond order',{createdAt:new SyntheticTimestamp(100,2),updatedAt:new SyntheticTimestamp(100,1)}],['invalid nanoseconds',{updatedAt:new SyntheticTimestamp(101,1e9)}],['invalid seconds',{updatedAt:new SyntheticTimestamp(253402300800)}]])check(label,{...base,...patch},false);}
 sc('wrong singleton ID',s,false,'weekly');for(const x of [1,3,'2',null,true])sc('schemaVersion '+String(x),{...s,schemaVersion:x},false);
 for(const x of ['UTC','America/Chicago','Europe/London','Asia/Kolkata','Pacific/Auckland','Etc/GMT+5'])sc('valid zone '+x,{...s,timeZone:x},true);
 for(const x of ['',' America/New_York','America/New_York\n','Mars/Olympus','+05:00','EST',null,5])sc('invalid zone '+JSON.stringify(x),{...s,timeZone:x},false);
 for(const x of ['2024-02-26','2025-12-29'])sc('valid week '+x,{...s,activeWeekStart:x},true);for(const x of ['2026-12-08','2023-02-29','2026-2-02','2026-12-07\n',null,20261207])sc('invalid week '+JSON.stringify(x),{...s,activeWeekStart:x},false);
 for(const x of [1,Number.MAX_SAFE_INTEGER])sc('valid revision '+x,{...s,configurationRevision:x},true);for(const x of [-1,1.5,Number.MAX_SAFE_INTEGER+1,'0',null,true,NaN,Infinity])sc('invalid revision '+String(x),{...s,configurationRevision:x},false);
 for(const x of ['Ready','pending','',null,true])sc('invalid initialization state '+String(x),{...s,initializationState:x},false);
 for(const x of ['true',1,0,null])ac('invalid enabled '+String(x),{...a,enabled:x},false);for(const x of ['admin','Personal','',null,1])ac('invalid profile '+String(x),{...a,initializationProfile:x},false);
 for(const x of ['A','A'.repeat(128),'custom_uid-1'])ac('valid UID '+x,a,true,x);for(const x of ['', 'A'.repeat(129),'a/b',' a','a\n','a\u0000b','.','..','__reserved__',null,1,'\uD800'])ac('invalid UID '+JSON.stringify(x),a,false,x);
 return cases.map(c=>{try{return {label:c.label,passed:Object.is(c.fn(),c.expected)};}catch{return {label:c.label,passed:false};}});
}
$('run-system-validation').addEventListener('click',()=>{if(!gateAllowed||!auth?.currentUser)return;const results=systemValidationTests();$('system-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('system-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

// Phase 3G: pure audit of a complete, single-account, ready-state snapshot.
const relationshipValidation=(()=>{
 const days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
 const kinds=['exercises','exerciseNames','schemes','schemeNames','routines','routineNames','schedules','workingWeights','system','authorizedUsers'];
 const plain=o=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
 function audit(s,uid,T){
  const errors=[],pending=[],err=(code,path)=>errors.push({code,path});
  const result=()=>({ok:!errors.length,ready:!errors.length&&!pending.length,errors,pending});
  if(!systemValidation.uid(uid)||!plain(s)||Reflect.ownKeys(s).length!==kinds.length||!kinds.every(k=>Object.hasOwn(s,k)&&plain(s[k]))){err('snapshot','root');return result();}
  const maps=Object.fromEntries(kinds.map(k=>[k,new Map(Object.entries(s[k]))]));
  const {exercises:e,schemes:h,routines:r,workingWeights:w,schedules:q,system:y,authorizedUsers:a}=maps;
  if(y.size!==1||!y.has('state'))err('system-singleton','system');
  if(q.size!==1||!q.has('weekly'))err('schedule-singleton','schedules');
  if(a.size!==1||!a.has(uid))err('authorization-scope','authorizedUsers');
  for(const [k,m] of Object.entries(maps))for(const [id,d] of m){let ok=true;
   if(k==='exercises'||k==='schemes')ok=libraryValidation.record(k==='exercises'?'exercise':'scheme',id,d,T).ok;
   else if(k==='routines')ok=routineValidation.record(id,d,T).ok;
   else if(k==='workingWeights')ok=workingWeightValidation.record(id,d,T).ok;
   else if(k==='schedules')ok=routineValidation.schedule(id,d,T).ok;
   else if(k==='system')ok=systemValidation.state(id,d,T).ok;
   else if(k==='authorizedUsers')ok=systemValidation.authorization(id,d,T).ok;
   else {const field={exerciseNames:'exerciseId',schemeNames:'schemeId',routineNames:'routineId'}[k];ok=plain(d)&&Reflect.ownKeys(d).length===1&&Object.hasOwn(d,field)&&validation.id(d[field]).ok;}
   if(!ok)err('structure',k+'/'+id);
  }
  if(errors.length)return result();
  const state=y.get('state'),schedule=q.get('weekly');
  if(state.initializationState!=='ready'){err('not-ready','system/state');return result();}
  if(!a.get(uid).enabled)pending.push({code:'disabled',path:'authorizedUsers/'+uid});
  for(const [kind,docs,names,field] of [['exercise',e,maps.exerciseNames,'exerciseId'],['scheme',h,maps.schemeNames,'schemeId'],['routine',r,maps.routineNames,'routineId']]){
   for(const [id,d] of docs){const key=validation.reservation(d.name).value;if(names.get(key)?.[field]!==id)err('missing-or-wrong-reservation',kind+'/'+id);}
   for(const [key,d] of names){const target=docs.get(d[field]);if(!target||validation.reservation(target.name).value!==key)err('orphan-or-wrong-reservation',kind+'Names/'+key);}
  }
  const er=new Map([...e.keys()].map(id=>[id,new Set()])),hr=new Map([...h.keys()].map(id=>[id,new Set()])),ew=new Map([...e.keys()].map(id=>[id,new Set()])),hw=new Map([...h.keys()].map(id=>[id,new Set()])),required=new Map([...w.keys()].map(id=>[id,new Set()])),wr=new Map([...w.keys()].map(id=>[id,new Set()]));
  for(const [id,d] of r)for(const item of d.items){const p=validation.pairId(item.exerciseId,item.schemeId).value;if(!e.has(item.exerciseId))err('missing-exercise','routines/'+id);else er.get(item.exerciseId).add(id);if(!h.has(item.schemeId))err('missing-scheme','routines/'+id);else hr.get(item.schemeId).add(id);if(!w.has(p))err('missing-pair','routines/'+id);else wr.get(p).add(id);}
  for(const day of days){const id=schedule[day];if(id===null)continue;if(!r.has(id)){err('missing-scheduled-routine','schedules/'+day);continue;}for(const item of r.get(id).items)required.get(validation.pairId(item.exerciseId,item.schemeId).value)?.add(day);}
  for(const [id,d] of w){if(!e.has(d.exerciseId))err('orphan-pair-exercise','workingWeights/'+id);else ew.get(d.exerciseId).add(id);if(!h.has(d.schemeId))err('orphan-pair-scheme','workingWeights/'+id);else hw.get(d.schemeId).add(id);
   if(d.weekStart>state.activeWeekStart)err('future-pair-week','workingWeights/'+id);
   else if(d.weekStart<state.activeWeekStart)pending.push({code:'prior-week',path:'workingWeights/'+id});
   else if(JSON.stringify(d.requiredDays)!==JSON.stringify(days.filter(day=>required.get(id).has(day))))err('required-days','workingWeights/'+id);
  }
  const same=(arr,set)=>arr.length===set.size&&arr.every(x=>set.has(x));
  for(const [docs,rr,ww,kind] of [[e,er,ew,'exercises'],[h,hr,hw,'schemes']])for(const [id,d] of docs){if(!same(d.routineIds,rr.get(id)))err('routine-reverse',kind+'/'+id);if(!same(d.workingWeightIds,ww.get(id)))err('pair-reverse',kind+'/'+id);}
  for(const [id,d] of w)if(!same(d.routineIds,wr.get(id)))err('weight-routine-reverse','workingWeights/'+id);
  return result();
 }
 function deletion(s,uid,T,kind,id){const a=audit(s,uid,T);if(!a.ready)return {ok:false,reason:'Snapshot not ready'};if(!['exercises','schemes','routines','workingWeights'].includes(kind)||!Object.hasOwn(s[kind],id))return {ok:false,reason:'Invalid target'};const d=s[kind][id];let blocked;
  if(kind==='exercises'||kind==='schemes')blocked=d.routineIds.length||d.workingWeightIds.length;
  else if(kind==='routines')blocked=days.some(day=>s.schedules.weekly[day]===id);
  else blocked=Object.values(s.routines).some(r=>r.items.some(i=>i.exerciseId===d.exerciseId&&i.schemeId===d.schemeId))||d.requiredDays.length||days.some(day=>d.metReps[day]);
  return {ok:!blocked,reason:blocked?'Referenced record':'No dependencies in supplied snapshot'};
 }
 return Object.freeze({audit,deletion});
})();
function relationshipValidationTests(){
 class T{constructor(seconds=100,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds;}}
 const A='A'.repeat(20),B='B'.repeat(20),C='C'.repeat(20),D='D'.repeat(20),P=A+'_'+B,U='SyntheticUID',days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
 function fixture(){const t={createdAt:new T(),updatedAt:new T()},n=(name)=>({name,nameNormalized:name.toLowerCase(),nameKey:validation.reservation(name).value}),refs={routineIds:[C],workingWeightIds:[P]};return {exercises:{[A]:{...t,...n('Bench'),...refs,routineIds:[C],workingWeightIds:[P],defaultWeight:155,defaultIncrement:5}},exerciseNames:{n_bench:{exerciseId:A}},schemes:{[B]:{...t,...n('Strength'),...refs,routineIds:[C],workingWeightIds:[P],setsReps:'4 x 6'}},schemeNames:{n_strength:{schemeId:B}},routines:{[C]:{...t,...n('Upper'),items:[{exerciseId:A,schemeId:B}]}},routineNames:{n_upper:{routineId:C}},schedules:{weekly:{...t,...Object.fromEntries(days.map(d=>[d,d==='monday'||d==='thursday'?C:null]))}},workingWeights:{[P]:{...t,exerciseId:A,schemeId:B,workingWeight:155,weeklyIncrement:5,weekStart:'2026-12-07',requiredDays:['monday','thursday'],routineIds:[C],metReps:Object.fromEntries(days.map(d=>[d,false]))}},system:{state:{...t,schemaVersion:2,timeZone:'America/New_York',activeWeekStart:'2026-12-07',configurationRevision:0,initializationState:'ready'}},authorizedUsers:{[U]:{...t,enabled:true,initializationProfile:'personal'}}};}
 const results=[];function test(label,fn){try{results.push({label,passed:fn()===true});}catch{results.push({label,passed:false});}}
 const audit=s=>relationshipValidation.audit(s,U,T),bad=(label,mut,code)=>test(label,()=>{const s=fixture();mut(s);return audit(s).errors.some(e=>e.code===code);});
 test('Complete consistent snapshot',()=>audit(fixture()).ready);
 for(const k of Object.keys(fixture()))bad('Missing collection '+k,s=>delete s[k],'snapshot');
 for(const [k,id] of [['exercises',A],['schemes',B],['routines',C],['workingWeights',P],['system','state'],['schedules','weekly'],['authorizedUsers',U],['exerciseNames','n_bench'],['schemeNames','n_strength'],['routineNames','n_upper']])bad('Malformed '+k,s=>s[k][id].extra=true,'structure');
 for(const [k,key,field] of [['exerciseNames','n_bench','exerciseId'],['schemeNames','n_strength','schemeId'],['routineNames','n_upper','routineId']]){bad('Missing '+k,s=>delete s[k][key],'missing-or-wrong-reservation');bad('Wrong target '+k,s=>s[k][key][field]=D,'orphan-or-wrong-reservation');bad('Extra reservation '+k,s=>s[k].n_wrong={...s[k][key]},'orphan-or-wrong-reservation');}
 bad('Missing exercise',s=>delete s.exercises[A],'missing-exercise');bad('Missing scheme',s=>delete s.schemes[B],'missing-scheme');bad('Missing pair',s=>delete s.workingWeights[P],'missing-pair');bad('Missing scheduled routine',s=>s.schedules.weekly.monday=D,'missing-scheduled-routine');bad('Orphan exercise pair',s=>delete s.exercises[A],'orphan-pair-exercise');bad('Orphan scheme pair',s=>delete s.schemes[B],'orphan-pair-scheme');
 for(const [k,id] of [['exercises',A],['schemes',B]]){bad('Missing routine reverse '+k,s=>s[k][id].routineIds=[],'routine-reverse');bad('Extra routine reverse '+k,s=>s[k][id].routineIds.push(D),'routine-reverse');bad('Missing pair reverse '+k,s=>s[k][id].workingWeightIds=[],'pair-reverse');bad('Extra pair reverse '+k,s=>s[k][id].workingWeightIds.push(k==='exercises'?A+'_'+D:D+'_'+B),'pair-reverse');}
 bad('Missing weight routine reference',s=>s.workingWeights[P].routineIds=[],'weight-routine-reverse');bad('Extra weight routine reference',s=>s.workingWeights[P].routineIds.push(D),'weight-routine-reverse');
 bad('Required day missing',s=>s.workingWeights[P].requiredDays=['monday'],'required-days');bad('Required day extra',s=>s.workingWeights[P].requiredDays.push('sunday'),'required-days');bad('Future pair week',s=>s.workingWeights[P].weekStart='2026-12-14','future-pair-week');bad('Missing state',s=>delete s.system.state,'system-singleton');bad('Missing schedule',s=>delete s.schedules.weekly,'schedule-singleton');bad('Missing authorization',s=>delete s.authorizedUsers[U],'authorization-scope');bad('Other account authorization',s=>s.authorizedUsers.Other=s.authorizedUsers[U],'authorization-scope');bad('Initializing state',s=>s.system.state.initializationState='initializing','not-ready');
 test('Prior week is pending, not corruption',()=>{const s=fixture();s.workingWeights[P].weekStart='2026-11-30';s.workingWeights[P].requiredDays=['tuesday'];const a=audit(s);return a.ok&&!a.ready&&a.pending.some(p=>p.code==='prior-week');});
 test('Disabled authorization blocks readiness',()=>{const s=fixture();s.authorizedUsers[U].enabled=false;return audit(s).ok&&!audit(s).ready;});
 const del=(s,k,id)=>relationshipValidation.deletion(s,U,T,k,id).ok;
 for(const [k,id] of [['exercises',A],['schemes',B],['routines',C],['workingWeights',P]])test('Block referenced '+k,()=>!del(fixture(),k,id));
 function unschedule(s){s.schedules.weekly.monday=null;s.schedules.weekly.thursday=null;s.workingWeights[P].requiredDays=[];return s;}
 test('Unscheduled routine deletable',()=>del(unschedule(fixture()),'routines',C));test('Unscheduled routine still protects pair',()=>!del(unschedule(fixture()),'workingWeights',P));
 function unused(){const s=unschedule(fixture());delete s.routines[C];delete s.routineNames.n_upper;s.exercises[A].routineIds=[];s.schemes[B].routineIds=[];s.workingWeights[P].routineIds=[];return s;}
 test('Unused pair retained and valid',()=>audit(unused()).ready);test('Unused pair deletable',()=>del(unused(),'workingWeights',P));test('Unused pair protects exercise',()=>!del(unused(),'exercises',A));test('Unused pair protects scheme',()=>!del(unused(),'schemes',B));
 test('Unused exercise and scheme deletable after pair removed',()=>{const s=unused();delete s.workingWeights[P];s.exercises[A].workingWeightIds=[];s.schemes[B].workingWeightIds=[];return del(s,'exercises',A)&&del(s,'schemes',B);});
 test('Empty standard account valid',()=>{const s=unused();for(const k of ['exercises','exerciseNames','schemes','schemeNames','workingWeights'])s[k]={};s.authorizedUsers[U].initializationProfile='standard';return audit(s).ready;});
 test('No deletion with pending prior week',()=>{const s=unused();s.workingWeights[P].weekStart='2026-11-30';return !del(s,'workingWeights',P);});test('No deletion with invalid snapshot',()=>{const s=unused();delete s.exerciseNames.n_bench;return !del(s,'workingWeights',P);});test('No singleton deletion',()=>!del(fixture(),'system','state'));test('No missing target deletion',()=>!del(fixture(),'routines',D));
 return results;
}
$('run-relationship-validation').addEventListener('click',()=>{if(!gateAllowed||!auth?.currentUser)return;const results=relationshipValidationTests();$('relationship-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('relationship-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

function boot(){connection();void prepareCache();void init();}
if(location.pathname.startsWith('/simply-lift-v2/'))boot();else{$('login-status').textContent='Incorrect deployment path. Use /simply-lift-v2/.';$('cache-status').textContent='Cache registration blocked.';}
