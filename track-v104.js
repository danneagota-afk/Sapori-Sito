/* V104: present public order numbers, retain the existing private-token lookup. */
(()=>{'use strict';
const oldRender=render;
render=function(){oldRender();if(current?.orderNumber){const h=result.querySelector('.track-head h2');if(h)h.textContent=current.orderNumber;}};
lookup=async function(auto=false){
 if(busy&&auto)return;
 const k=code.value.trim(),seq=++request;clearTimeout(timer);
 if(!auto){current=null;render();message(tr('Ricerca in corso…','Se caută…'));}
 if(!valid(k)){busy=false;$('search').disabled=false;message(tr('Inserisci un codice valido.','Introdu un cod valid.'),true);return;}
 busy=true;$('search').disabled=true;
 try{
  history.replaceState(null,'',location.pathname+location.search+'#'+k);
  const o=await srRequest('/rest/v1/rpc/sr104_track',{k});
  if(seq!==request)return;if(!o?.id)throw Error('notfound');current=o;render();message();
 }catch(e){if(seq!==request)return;message(e.message==='notfound'?tr('Ordine non trovato. Controlla il codice.','Comandă negăsită. Verifică codul.'):tr('Impossibile aggiornare. Riprova.','Actualizare imposibilă. Încearcă din nou.'),true);}
 finally{if(seq===request){busy=false;$('search').disabled=false;if(current)timer=setTimeout(()=>{if(!document.hidden&&code.value.trim()===k)lookup(true)},30000);}}
};
// The preceding legacy script may already have started a read; its sequence is invalidated.
if(valid(code.value.trim()))lookup();
})();
