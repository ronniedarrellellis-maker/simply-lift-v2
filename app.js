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
function boot(){connection();void prepareCache();void init();}
if(location.pathname.startsWith('/simply-lift-v2/'))boot();else{$('login-status').textContent='Incorrect deployment path. Use /simply-lift-v2/.';$('cache-status').textContent='Cache registration blocked.';}
