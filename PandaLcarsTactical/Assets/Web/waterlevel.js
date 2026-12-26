"use strict";
(() => {
 const image=document.getElementById('waterImage'),status=document.getElementById('waterStatus');
 const refresh=(manual=false)=>window.chrome?.webview?.postMessage(manual?{type:'waterLevel',manual:true}:{type:'waterLevel'});
 let fetched=null;
 const stamp=()=>fetched?new Date(fetched).toLocaleTimeString('de-AT',{hour:'2-digit',minute:'2-digit'}):'';
 const showOffline=()=>{status.textContent=fetched?'OFFLINE · Abruf '+stamp():'OFFLINE · keine Grafik';};
 const showReady=fetchedAt=>{
  image.hidden=false;
  fetched=fetchedAt;
  status.textContent='Hydro NÖ · Abruf '+stamp()+' · 10 Min.';
 };
 window.chrome?.webview?.addEventListener('message',({data:m})=>{
  if(m.type==='connectivity'&&!m.connected){showOffline();return;}
  if(m.type!=='waterLevel')return;
  if(m.state==='ready'&&typeof m.data==='string'&&m.data.startsWith('data:image/png;base64,')&&m.data.length<2000000){
   if(image.src===m.data&&image.complete&&image.naturalWidth>0){showReady(m.fetchedAt);return;}
   image.onload=()=>showReady(m.fetchedAt);
   image.onerror=()=>{status.textContent='Grafik nicht lesbar · Quelle öffnen';};
   image.src=m.data;
  }else if(m.state==='loading')status.textContent=fetched?'Aktualisierung · letzter Abruf '+stamp():'Originalgrafik wird geladen …';
  else if(m.state==='offline')showOffline();
  else if(m.state==='error')status.textContent=fetched?'NICHT AKTUELL · Abruf '+stamp():'Grafik nicht verfügbar · Quelle öffnen';
 });
 document.getElementById('waterRefresh').onclick=()=>refresh(true);
 document.getElementById('waterOpen').onclick=()=>window.chrome?.webview?.postMessage({type:'menu',action:'water'});
 window.addEventListener('panda-internet-restored',()=>refresh());
 refresh();
})();
