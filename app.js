'use strict';
const $=id=>document.getElementById(id);
const config={apiKey:'AIzaSyBUB9eVwqBjgqZmSsGolDwUsBwMSjuDJ7U',authDomain:'simply-lift-v2.firebaseapp.com',projectId:'simply-lift-v2',storageBucket:'simply-lift-v2.firebasestorage.app',messagingSenderId:'354474148827',appId:'1:354474148827:web:8c108dd4aeaa5f2cdc5dfe'};
const tabs=[...document.querySelectorAll('nav button')];
let auth,sdk,busy=false,starting=false,unsubscribe;
function page(name){for(const t of tabs){const active=t.dataset.page===name;$(t.dataset.page).hidden=!active;if(active)t.setAttribute('aria-current','page');else t.removeAttribute('aria-current');}window.scrollTo(0,0);}
function render(user){$('login').hidden=!!user;$('main-navigation').hidden=!user;$('account-email').textContent=user?.email||'';$('firebase-status').textContent='Not verified in this session.';if(user){$('password').value='';page('workout');}else for(const t of tabs)$(t.dataset.page).hidden=true;}
function controls(){ $('sign-in').disabled=$('forgot-password').disabled=!auth||busy||!navigator.onLine; }
function connection(){ $('connection-status').textContent=navigator.onLine?'Network available':'Offline — server operations unavailable';controls(); }
for(const event of ['online','offline'])window.addEventListener(event,connection);
for(const t of tabs)t.addEventListener('click',()=>{if(auth?.currentUser)page(t.dataset.page);});
$('toggle-password').addEventListener('click',()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Hide':'Show';$('toggle-password').setAttribute('aria-pressed',String(show));});
async function init(){if(starting)return;starting=true;$('retry-auth').hidden=true;try{const appSDK=await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js');sdk=await import('https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js');const app=appSDK.getApps().find(a=>a.name==='simply-lift-v2')||appSDK.initializeApp(config,'simply-lift-v2');if(app.options.projectId!==config.projectId)throw Error('Wrong project');auth=sdk.getAuth(app);await auth.authStateReady();unsubscribe?.();unsubscribe=sdk.onAuthStateChanged(auth,render);render(auth.currentUser);$('login-status').textContent='Sign in to the V2 development preview.';}catch{auth=undefined;render(null);$('login-status').textContent='Unable to connect. Reconnect and retry.';$('retry-auth').hidden=false;}finally{starting=false;controls();}}
$('retry-auth').addEventListener('click',init);
$('login-form').addEventListener('submit',async e=>{e.preventDefault();if(!auth||busy||!navigator.onLine)return;busy=true;controls();$('login-status').textContent='Signing in…';try{await sdk.signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value);$('password').value='';}catch{$('login-status').textContent='Unable to sign in. Check credentials and connection.';}finally{busy=false;controls();}});
$('forgot-password').addEventListener('click',async()=>{if(!auth||busy||!navigator.onLine)return;const email=$('email');if(!email.value.trim()||!email.checkValidity()){ $('login-status').textContent='Enter a valid email address.';return;}if(!confirm('Send a password reset email to '+email.value.trim()+'?'))return;busy=true;controls();const generic='If an account exists, a password reset email will be sent.';try{await sdk.sendPasswordResetEmail(auth,email.value.trim());$('login-status').textContent=generic;}catch(e){$('login-status').textContent=e.code==='auth/user-not-found'?generic:'Unable to request password reset. Try again later.';}finally{busy=false;controls();}});
$('sign-out').addEventListener('click',async()=>{if(!auth||!confirm('Sign out of Simply Lift V2?'))return;$('sign-out').disabled=true;try{await sdk.signOut(auth);$('login-form').reset();$('password').type='password';$('toggle-password').textContent='Show';$('toggle-password').setAttribute('aria-pressed','false');$('login-status').textContent='Signed out of V2.';}catch{$('account-status').textContent='Unable to sign out. Try again.';}finally{$('sign-out').disabled=false;}});
$('verify').addEventListener('click',async()=>{const user=auth?.currentUser;if(!user||!navigator.onLine){$('firebase-status').textContent='Online sign-in required.';return;}$('verify').disabled=true;try{const token=await user.getIdTokenResult(true);if(auth.currentUser!==user)return;const valid=token.claims.aud===config.projectId&&token.claims.iss==='https://securetoken.google.com/'+config.projectId;$('firebase-status').textContent=valid?'V2 Firebase Authentication verified. Firestore not accessed.':'Unexpected token project. Stop testing.';}catch{$('firebase-status').textContent='Verification failed. Reconnect and retry.';}finally{$('verify').disabled=false;}});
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

$('run-validation').addEventListener('click',()=>{if(!auth?.currentUser)return;const results=commonValidationTests();$('validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});
// Phase 10C.2D.3C: pure document validation. Timestamp constructor supplied by caller.
const libraryValidation = (()=>{
 const v=validation, fail=message=>({ok:false,message}), pass=()=>({ok:true});
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const pair=x=>typeof x==='string'&&/^[A-Za-z0-9]{20}_[A-Za-z0-9]{20}$/.test(x);
 const refs=(a,check)=>Array.isArray(a)&&Array.from(a).every(check)&&new Set(a).size===a.length;
 function record(kind,id,d,Timestamp){
  if(!['exercise','scheme'].includes(kind)||!v.id(id).ok)return fail('Invalid document kind or ID.');
  const keys=['name','nameNormalized','routineIds','workingWeightIds','createdAt','updatedAt',...(kind==='exercise'?['defaultWeight','defaultIncrement']:['setsReps'])];
  if(!exact(d,keys))return fail('Incorrect fields.');
  const n=v.name(d.name);if(!n.ok||n.value.name!==d.name||n.value.nameNormalized!==d.nameNormalized)return fail('Invalid canonical name.');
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
 const a='A'.repeat(20),b='B'.repeat(20),c='C'.repeat(20),t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),base={name:'Bench Press',nameNormalized:'bench press',routineIds:[c],workingWeightIds:[a+'_'+b],createdAt:t,updatedAt:u};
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

$('run-library-validation').addEventListener('click',()=>{if(!auth?.currentUser)return;const results=libraryValidationTests();$('library-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('library-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});
// Phase 10C.2D.3D: pure routine and schedule document validation.
const routineValidation=(()=>{
 const v=validation, fail=message=>({ok:false,message}), pass=()=>({ok:true});
 const days=Object.freeze(['monday','tuesday','wednesday','thursday','friday','saturday','sunday']);
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
 function timestamps(d,T){const valid=t=>typeof T==='function'&&t instanceof T&&Number.isInteger(t.seconds)&&t.seconds>=-62135596800&&t.seconds<=253402300799&&Number.isInteger(t.nanoseconds)&&t.nanoseconds>=0&&t.nanoseconds<1e9;return valid(d.createdAt)&&valid(d.updatedAt)&&(d.updatedAt.seconds>d.createdAt.seconds||(d.updatedAt.seconds===d.createdAt.seconds&&d.updatedAt.nanoseconds>=d.createdAt.nanoseconds));}
 function record(id,d,T){if(!v.id(id).ok||!exact(d,['name','nameNormalized','items','createdAt','updatedAt']))return fail('Invalid routine structure.');const n=v.name(d.name);if(!n.ok||n.value.name!==d.name||n.value.nameNormalized!==d.nameNormalized)return fail('Invalid routine name.');if(!Array.isArray(d.items)||!d.items.length)return fail('At least one exercise is required.');const seen=new Set();for(const item of d.items){if(!exact(item,['exerciseId','schemeId'])||!v.id(item.exerciseId).ok||!v.id(item.schemeId).ok||seen.has(item.exerciseId))return fail('Invalid or duplicate routine exercise.');seen.add(item.exerciseId);}return timestamps(d,T)?pass():fail('Invalid timestamps.');}
 function reservation(key,d,name){const r=v.reservation(name);return exact(d,['routineId'])&&v.id(d.routineId).ok&&r.ok&&r.value===key?pass():fail('Invalid routine reservation.');}
 function schedule(id,d,T){return id==='weekly'&&exact(d,[...days,'createdAt','updatedAt'])&&days.every(k=>d[k]===null||v.id(d[k]).ok)&&timestamps(d,T)?pass():fail('Invalid weekly schedule.');}
 return Object.freeze({record,reservation,schedule});
})();
function routineValidationTests(){
 class SyntheticTimestamp{constructor(seconds,nanoseconds=0){this.seconds=seconds;this.nanoseconds=nanoseconds;}}
 const a='A'.repeat(20),b='B'.repeat(20),c='C'.repeat(20),t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),r={name:'Upper Body A',nameNormalized:'upper body a',items:[{exerciseId:a,schemeId:b}],createdAt:t,updatedAt:u},s={monday:c,tuesday:null,wednesday:null,thursday:c,friday:null,saturday:null,sunday:null,createdAt:t,updatedAt:u};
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
$('run-routine-validation').addEventListener('click',()=>{if(!auth?.currentUser)return;const results=routineValidationTests();$('routine-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('routine-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

const workingWeightValidation=(()=>{
 const days=Object.freeze(['monday','tuesday','wednesday','thursday','friday','saturday','sunday']);
 const exact=(o,keys)=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Reflect.ownKeys(o).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(o,k));
 const fail=message=>({ok:false,message});
 function monday(s){if(typeof s!=='string'||s.length!==10||!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.startsWith('0000'))return false;const d=new Date(s+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&d.getUTCDay()===1;}
 function record(id,d,T){
  if(!exact(d,['exerciseId','schemeId','workingWeight','weeklyIncrement','weekStart','requiredDays','metReps','createdAt','updatedAt']))return fail('Invalid working-weight fields.');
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
 const days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'],a='A'.repeat(20),b='B'.repeat(20),c='C'.repeat(20),id=a+'_'+b,t=new SyntheticTimestamp(100),u=new SyntheticTimestamp(101),m=Object.fromEntries(days.map(k=>[k,false])),d={exerciseId:a,schemeId:b,workingWeight:155,weeklyIncrement:5,weekStart:'2026-12-07',requiredDays:['monday','thursday'],metReps:m,createdAt:t,updatedAt:u};
 const cases=[],test=(label,fn,expected)=>cases.push({label,fn,expected}),check=(label,x,ok,key=id)=>test(label,()=>workingWeightValidation.record(key,x,SyntheticTimestamp).ok,ok);
 check('valid unchecked pair',d,true);check('one required day checked',{...d,metReps:{...m,monday:true}},true);check('all required days checked',{...d,metReps:{...m,monday:true,thursday:true}},true);check('unused pair',{...d,requiredDays:[]},true);check('all seven required',{...d,requiredDays:days,metReps:Object.fromEntries(days.map(k=>[k,true]))},true);check('different scheme independent pair',{...d,schemeId:c},true,a+'_'+c);
 for(const k of Object.keys(d)){const x={...d};delete x[k];check('missing '+k,x,false);}
 check('extra field',{...d,extra:1},false);check('null document',null,false);check('wrong pair ID',d,false,b+'_'+a);check('bad exercise',{...d,exerciseId:'bad'},false);check('bad scheme',{...d,schemeId:'bad'},false);check('wrong exercise owner',{...d,exerciseId:c},false);check('wrong scheme owner',{...d,schemeId:c},false);
 for(const k of ['workingWeight','weeklyIncrement']){for(const x of [0,10000])check(k+' accepts '+x,{...d,[k]:x},true);for(const x of [-5,2.5,7,10005,'5',null,true,NaN,Infinity])check(k+' rejects '+String(x),{...d,[k]:x},false);}
 for(const [x,ok] of [['2026-12-07',true],['2024-02-26',true],['2024-03-04',true],['2025-12-29',true],['0001-01-01',true],['9999-12-27',true],['2026-12-08',false],['2026-12-06',false],['2023-02-29',false],['2024-02-30',false],['2026-13-01',false],['2026-00-01',false],['2026-12-00',false],['2026-2-02',false],['2026-12-07\n',false],['0000-01-03',false],['2026-12-07T00:00:00Z',false],[null,false],[20261207,false]])check('weekStart '+JSON.stringify(x),{...d,weekStart:x},ok);
 for(const [label,x] of [['null',null],['string','monday'],['duplicate',['monday','monday']],['out of order',['thursday','monday']],['unknown',['holiday']],['uppercase',['Monday']],['sparse',Array(1)],['too many',[...days,'monday']],['null entry',[null]]])check('requiredDays '+label,{...d,requiredDays:x},false);
 for(const k of days){const x={...m};delete x[k];check('missing eligibility '+k,{...d,metReps:x},false);check('nonboolean eligibility '+k,{...d,metReps:{...m,[k]:1}},false);if(!d.requiredDays.includes(k))check('nonrequired true '+k,{...d,metReps:{...m,[k]:true}},false);}
 check('extra eligibility',{...d,metReps:{...m,holiday:false}},false);check('null eligibility',{...d,metReps:null},false);check('array eligibility',{...d,metReps:days.map(()=>false)},false);check('unused pair checked',{...d,requiredDays:[],metReps:{...m,monday:true}},false);check('string boolean',{...d,metReps:{...m,monday:'true'}},false);
 check('equal timestamps',{...d,updatedAt:t},true);for(const [label,patch] of [['plain timestamp',{createdAt:{seconds:100,nanoseconds:0}}],['null timestamp',{updatedAt:null}],['reversed timestamps',{updatedAt:new SyntheticTimestamp(99)}],['nanosecond order',{createdAt:new SyntheticTimestamp(100,2),updatedAt:new SyntheticTimestamp(100,1)}],['invalid nanoseconds',{updatedAt:new SyntheticTimestamp(101,1e9)}],['invalid seconds',{updatedAt:new SyntheticTimestamp(253402300800)}]])check(label,{...d,...patch},false);
 return cases.map(c=>{try{return {label:c.label,passed:Object.is(c.fn(),c.expected)};}catch{return {label:c.label,passed:false};}});
}
$('run-weight-validation').addEventListener('click',()=>{if(!auth?.currentUser)return;const results=workingWeightValidationTests();$('weight-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('weight-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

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
$('run-system-validation').addEventListener('click',()=>{if(!auth?.currentUser)return;const results=systemValidationTests();$('system-validation-results').replaceChildren(...results.map(r=>{const li=document.createElement('li');li.textContent=(r.passed?'PASS: ':'FAIL: ')+r.label;return li;}));$('system-validation-summary').textContent=results.filter(r=>r.passed).length+' of '+results.length+' tests passed.';});

function boot(){connection();void prepareCache();void init();}
if(location.pathname.startsWith('/simply-lift-v2/'))boot();else{$('login-status').textContent='Incorrect deployment path. Use /simply-lift-v2/.';$('cache-status').textContent='Cache registration blocked.';}
