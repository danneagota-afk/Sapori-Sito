(()=>{
'use strict';
const k=window.sr66Invite||null, scope=k?'test':'real', prefix='sr95_pending:', localSave=save;
let initialCart={...state.cart};
let mode='loading',uid=null,baseline={},flight=null,failed=false,stopped=false,mem=new Map(),errorKind='',lastSaved=0;
const tr=(it,ro)=>lang==='ro'?ro:it;
const normalize=x=>Object.fromEntries(Object.entries(x||{}).filter(([id,n])=>/^(0|[1-9]\d{0,5})$/.test(id)&&typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=1000).sort(([a],[b])=>Number(a)-Number(b)));
const equal=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
const delta=(a,b)=>Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(id=>[id,Math.round(((b[id]||0)-(a[id]||0))*100)/100]).filter(([,n])=>n!==0));
function user(token){try{let part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');const sub=JSON.parse(atob(part.padEnd(Math.ceil(part.length/4)*4,'='))).sub;return /^[0-9a-f-]{36}$/i.test(sub)?sub:null}catch{return null}}
const notice=document.createElement('div');notice.id='sr95-sync-notice';notice.setAttribute('role','status');notice.hidden=true;document.querySelector('header')?.after(notice);
const cartNotice=document.createElement('div');cartNotice.id='sr96-cart-status';cartNotice.setAttribute('role','status');document.getElementById('sr26-steps')?.after(cartNotice);
function status(){
 const area=scope==='test'?' · TEST':'';
 const detail=errorKind==='auth'?tr('Accedi di nuovo al tuo account.','Autentifică-te din nou în cont.'):
 errorKind==='sql'?tr('Verifica SQL 25 su Supabase.','Verifică SQL 25 în Supabase.'):
 errorKind==='invite'?tr('Apri un link TEST valido.','Deschide un link TEST valid.'):
 errorKind==='server'?tr('Salvataggio non riuscito sul server.','Salvarea pe server a eșuat.'):
 tr('Controlla la connessione.','Verifică conexiunea.');
 const waiting=uid&&allOps().length>0;
 const msg=failed?tr('Carrello non sincronizzato. ','Coș nesincronizat. ')+detail:
 mode==='loading'||waiting?tr('Sincronizzazione del carrello…','Se sincronizează coșul…'):
 mode==='guest'?tr('Carrello su questo dispositivo. Accedi per sincronizzarlo.','Coș pe acest dispozitiv. Autentifică-te pentru sincronizare.'):
 lastSaved?tr('✓ Carrello salvato nel tuo account','✓ Coș salvat în contul tău'):tr('Sincronizzazione del carrello…','Se sincronizează coșul…');
 const value=msg+area;
 if(cartNotice.textContent!==value)cartNotice.textContent=value;
 cartNotice.dataset.state=failed?'error':mode==='account'&&!waiting&&lastSaved?'saved':'neutral';
 notice.hidden=!(mode==='loading'||failed);if(notice.textContent!==value)notice.textContent=value;
}
function classify(e){const c=String(e?.data?.code||''),m=String(e?.message||'');if(e?.status===401||e?.status===403||/session|accesso necessario/i.test(m))return 'auth';if(/PGRST202|42883|42P01/.test(c)||e?.status===404)return 'sql';if(/link di prova/i.test(m))return 'invite';if(e?.status)return 'server';return 'network'}
function ownPrefix(){return prefix+uid+':'+scope+':'}
function queue(op){const id=ownPrefix()+op.id;mem.set(id,op);try{localStorage.setItem(id,JSON.stringify(op))}catch{}return id}
function allOps(){const m=new Map(mem);try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key?.startsWith(ownPrefix())){try{const op=JSON.parse(localStorage.getItem(key));if(op?.id===key.slice(ownPrefix().length)&&['delta','merge'].includes(op.mode))m.set(key,op)}catch{}}}}catch{}return [...m].filter(([key])=>key.startsWith(ownPrefix())).sort((a,b)=>a[1].time-b[1].time||a[0].localeCompare(b[0]))}
function remove(key){mem.delete(key);try{localStorage.removeItem(key)}catch{}}
function applyPending(cart){const v={...cart};for(const [,op] of allOps())for(const [id,n] of Object.entries(op.items)){const q=Math.max(0,Math.min(1000,op.mode==='merge'?Math.max(v[id]||0,n):(v[id]||0)+n));if(q)v[id]=q;else delete v[id]}return normalize(v)}
function repaint(){renderProducts();renderFeatured();if(typeof window.sr95CartChanged==='function')window.sr95CartChanged();renderText();renderCart();renderDetail();}
function display(v){v=normalize(v);const changed=!equal(state.cart,v);baseline=v;state.cart={...v};if(changed)repaint();}
function capture(){if(mode==='guest'){localSave();return}if(mode!=='account'||stopped)return;const v=normalize(state.cart),d=delta(baseline,v);baseline=v;if(Object.keys(d).length){queue({id:crypto.randomUUID(),mode:'delta',items:d,time:Date.now()});status();sync().catch(()=>{})}}
save=capture;
async function request(path,args,token){return srRequest('/rest/v1/rpc/'+path,args,token)}
function sync(){if(stopped)return Promise.resolve(false);if(flight)return flight;
 flight=(async()=>{try{
  if(typeof window.srAccountToken!=='function')throw Error('session unavailable');
  const token=await window.srAccountToken();const id=token?user(token):null;
  if(token&&!id)throw Error('session');
  if(!id){if(uid){stopped=true;location.reload();return false}mode='guest';failed=false;errorKind='';status();localSave();return true}
  if(mode==='guest'){initialCart={...state.cart};mode='loading';status()}
  if(uid&&uid!==id){stopped=true;location.reload();return false}uid=id;
  if(mode==='loading'){
   // Migrate old per-device cart once. Retrying the same operation is idempotent.
   const initial=normalize(initialCart);const migrationKey=ownPrefix()+'migration';let migration;
   try{migration=JSON.parse(localStorage.getItem(migrationKey)||'null')}catch{}
   if(Object.keys(initial).length){if(!migration||!equal(migration.items,initial)){migration={id:crypto.randomUUID(),mode:'merge',items:initial,time:Date.now()};try{localStorage.setItem(migrationKey,JSON.stringify(migration))}catch{}}await request('sr95_cart_apply',{k,p_op:migration.id,p_mode:'merge',p_items:migration.items},token);try{sr70CartStorage.removeItem(sr66CartKey);localStorage.removeItem(migrationKey)}catch{} initialCart={} }
  }
  // Flush pending mutations before reading canonical state. Keep the same ID after a lost response.
  let v,loops=0;
  do {for(const [key,op] of allOps()){if(stopped)return false;v=await request('sr95_cart_apply',{k,p_op:op.id,p_mode:op.mode,p_items:op.items},token);remove(key)}v=await request('sr95_cart_read',{k},token)}while(allOps().length&&++loops<8);
  if(!v||typeof v!=='object'||Array.isArray(v)||stopped)throw Error('invalid response');
  mode='account';failed=false;errorKind='';lastSaved=Date.now();display(applyPending(v));status();return !allOps().length;
 }catch(e){failed=true;errorKind=classify(e);status();return false}finally{flight=null}})();return flight;
}
// Avoid exposing an unsynchronized cart during initialization. Also guard checkout on network failure.
const selector='[data-sr89-action],#sr26-add-detail,[data-cminus],[data-cplus],[data-cremove],[data-add],[data-minus],#sr26-next,#sr28-clear';
document.addEventListener('click',e=>{if(mode!=='loading')return;const el=e.target.closest(selector);if(el){e.preventDefault();e.stopImmediatePropagation();toast(tr('Attendi la sincronizzazione del carrello.','Așteaptă sincronizarea coșului.'));sync().catch(()=>{})}},true);
const previousAllowed=allowed;allowed=id=>mode!=='loading'&&previousAllowed(id);
const originalChange=sr26Change;sr26Change=(...args)=>{if(mode==='loading'){toast(tr('Attendi la sincronizzazione del carrello.','Așteaptă sincronizarea coșului.'));return}try{return originalChange(...args)}finally{capture()}};
// The checkout checks the shared cart again before progressing, rather than using a stale quotation.
window.sr95BeforeCheckout=async()=>{const before=normalize(state.cart),ok=await sync();if(!ok){toast(tr('Connessione necessaria per sincronizzare il carrello.','Conexiunea este necesară pentru sincronizarea coșului.'));return false}if(!equal(before,state.cart)){toast(tr('Carrello aggiornato. Controlla i prodotti prima di continuare.','Coș actualizat. Verifică produsele înainte de a continua.'));return false}return true};
window.sr95IsAccount=()=>mode==='account';
window.sr95CanEdit=()=>mode!=='loading';
window.sr95OrderDone=v=>{if(mode!=='account')return;baseline=normalize(v);state.cart={...baseline};sync().catch(()=>{})};
function refresh(){if(!document.hidden&&(!window.sr95CheckoutBusy?.()||mode==='loading'))sync().then(ok=>{if(ok)window.sr118Reorder?.()}).catch(()=>{})}
function periodic(){if(mode!=='guest')refresh()}
window.addEventListener('sr48-language-ready',status);window.addEventListener('focus',refresh);window.addEventListener('pageshow',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
window.addEventListener('sr72-auth-change',()=>{if(mode==='loading')return;stopped=true;location.reload()});
window.addEventListener('storage',e=>{if(uid&&e.key?.startsWith(ownPrefix()))refresh()});
for(const id of ['cartbtn','bottomcart'])document.getElementById(id)?.addEventListener('click',refresh);
setInterval(periodic,60000);status();sync().then(()=>{if(!stopped&&mode!=='loading'){window.sr118Reorder?.();render()}});
})();
