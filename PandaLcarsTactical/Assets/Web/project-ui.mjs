// Standalone integration module; not installed. No network/credential access.
// Mount with the existing 04 project's text elements; do not add layout elements/CSS.
// The "source" field is exposed in the existing text element's tooltip, not as a new control.
export function createProjectUI({bridge, title, status, nextStep, source, onState=()=>{}, now=()=>Date.now(), timeoutMs=17000}) {
  const labels={not_configured:'Notion nicht verbunden',auth_required:'Anmeldung erforderlich',auth_expired:'Anmeldung abgelaufen',source_auth_required:'Notion-Zugang erneuern',forbidden:'Kein Zugriff auf die Projektseite',offline:'Verbindung zum Notion-Dienst fehlgeschlagen',
    request_timeout:'Zeitlimit beim Notion-Abruf erreicht',
    dns_error:'Adresse des Notion-Dienstes nicht auflösbar',
    tls_error:'Sichere Verbindung zum Notion-Dienst fehlgeschlagen',
    proxy_error:'Proxy-Verbindung zum Notion-Dienst fehlgeschlagen',
    app_no_reply:'Keine Antwort der Windows-App auf den Notion-Abruf',
    app_bridge_error:'Notion-Anfrage konnte nicht an die Windows-App gesendet werden',unavailable:'Quelle nicht verfügbar',invalid_response:'Ungültiger Projektstatus',busy:'Abruf läuft bereits',cancelled:'Abruf abgebrochen',waiting:'Projektstatus wird geladen'};
  // The native bridge checks the exact approved page URL; packaged JS contains no private page identifier.
  const safeSource=value=>typeof value==='string'&&/^https:\/\/app\.notion\.com\/p\/[0-9a-f]{32}$/.test(value);
  let serial=0,active=null,timer=null,disposed=false;
  const clearClock=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
  function blank(state){
    title.textContent='LCARS Dashboard';status.textContent=labels[state]??labels.unavailable;nextStep.textContent='Kein bestätigter Projektabruf';
    source.textContent='Notion · kein aktueller Abruf';source.title='';onState(state);
  }
  function valid(p){
    return !!p&&Object.keys(p).length===5&&p.title==='LCARS Dashboard'&&safeSource(p.source)&&
      typeof p.status==='string'&&p.status.length<=80&&typeof p.nextStep==='string'&&p.nextStep.length<=1200&&
      typeof p.fetchedAt==='string'&&Number.isFinite(Date.parse(p.fetchedAt))&&
      Date.parse(p.fetchedAt)<=now()+60000&&Date.parse(p.fetchedAt)>=now()-300000;
  }
  function received(e){
    const m=e.data;
    if(disposed||!active||m?.type!=='notionProjectResult'||m.id!==active)return;
    active=null;clearClock();
    if(m.state!=='ok'||!valid(m.project)){blank(m.state==='ok'?'invalid_response':m.state);return;}
    title.textContent=m.project.title;status.textContent=m.project.status||'Kein Status';
    nextStep.textContent=m.project.nextStep||'Kein nächster Schritt';
    source.textContent='Notion · '+new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',dateStyle:'short',timeStyle:'short'}).format(Date.parse(m.project.fetchedAt));
    source.title=m.project.source;onState('ok');
  }
  bridge?.addEventListener('message',received);
  return {
    enter(){if(disposed||active)return;if(!bridge?.postMessage){blank('not_configured');return;}
      active='notion-project-'+(++serial);blank('waiting');const request=active;
      timer=setTimeout(()=>{if(active===request){active=null;timer=null;blank('app_no_reply');}},timeoutMs);
      try{bridge.postMessage({type:'notionProjectRead',id:request});}catch{active=null;clearClock();blank('app_bridge_error');}},
    leave(){active=null;clearClock();blank('cancelled');},
    dispose(){active=null;disposed=true;clearClock();bridge?.removeEventListener('message',received);blank('cancelled');}
  };
}
