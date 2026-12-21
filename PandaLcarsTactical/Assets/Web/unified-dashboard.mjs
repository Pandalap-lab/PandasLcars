import {createProjectUI} from './project-ui.mjs';
import {createRegistry,registryMarkup} from './project-register.mjs';
import {createNotifyStagingUI} from './notify-staging.mjs';
import {createNotifyInboxUI} from './notify-inbox.mjs';
import {feeds,parseQuakes,parseNoaa,ageState,parseAurora,parseVolcanoes,parseGeoSphereText,mergeEarthEvents,auroraStyle} from './earth-pulse-data.mjs';
const $=id=>document.getElementById(id), dash=document.querySelector('.dashboard');
const tactical=[...dash.querySelectorAll(':scope > .tactical,:scope > .right,:scope > .bottom,:scope > .insignia')];
const titles={tactical:'TACTICAL',data:'SPACEX',web:'INTELLIGENCE',notify:'NOTIFY','earth-pulse':'EARTH PULSE'};
const view=(id,cls,markup)=>{const node=document.createElement('section');node.id=id;node.className=cls;node.hidden=true;node.innerHTML=markup;dash.append(node);return node;};
const earth=view('earthPulse','lcars-workspace ep-layout',`<header class="lcars-content-title"><h1>EARTH PULSE</h1><small>PLANET MONITOR // ERDBEBEN // SONNENAKTIVITÄT // UMWELT</small></header>
<section class="panel ep-map"><div class="ep-map-stage"><div id="epGlobe" aria-label="Interaktiver Erdglobus"></div><p id="epMapStatus" role="status">Warte auf USGS-Daten</p><p id="epMapScale" role="status">ERDANSICHT</p><div class="map-controls"><button id="epZoomIn">ZOOM +</button><button id="epZoomOut">ZOOM −</button><button id="epCenter">CENTER</button><button id="epVienna">WIEN</button><button id="epRefresh">AKTUALISIEREN</button><button id="epRotate" aria-pressed="true">DREHUNG AN</button></div><aside id="epAuroraLegend" class="ep-aurora-legend" hidden>NOAA OVATION · Rasterwert (Anzeige)<div class="ep-aurora-colors"><span><i style="background:#20ff78"></i>5–19</span><span><i style="background:#a0ff3a"></i>20–39</span><span><i style="background:#ffc333"></i>40–69</span><span><i style="background:#ff3e41"></i>70–100</span></div>0–4 ausgeblendet · Prognose</aside><div id="epInfo" class="ep-info" role="status" hidden></div></div><div class="ep-layers"><h2>DATENEBENEN</h2><button id="epQuakes" aria-pressed="true">USGS</button><button id="epGeo" aria-pressed="true">GEOSPHERE AT</button><button id="epSolar" aria-pressed="true">SONNENAKTIVITÄT</button><button id="epAurora" aria-pressed="false">POLARLICHT</button><button id="epVolcano" aria-pressed="false">VULKANE</button><button disabled>WALDBRÄNDE</button><button disabled>LUFTQUALITÄT</button></div></section>
<aside class="ep-side"><section class="panel"><h2>ERDBEBEN · 24H</h2><div class="lcars-content"><strong id="epCount">–</strong><p>M ≥ 2,5 · weltweit</p><p id="epLargest">Keine Daten</p><div id="epDistribution" aria-label="Magnitudenverteilung"></div><p id="epQuakeStatus" class="lcars-muted" role="status">USGS · wartet</p></div></section><section class="panel" id="epSolarPanel"><h2>SONNENWIND</h2><div class="lcars-content"><div class="ep-data-row">Geschwindigkeit <b id="epSpeed">– km/s</b></div><div class="ep-data-row">Protonendichte <b id="epDensity">– p/cm³</b></div><div class="ep-data-row">Bz (GSM) <b id="epBz">– nT</b></div><p id="epWindStatus" class="lcars-muted">NOAA · wartet</p><p id="epMagStatus" class="lcars-muted"></p></div></section><section class="panel" id="epKpPanel"><h2>GEOMAGNETIK</h2><div class="lcars-content"><strong id="epKp">Kp –</strong><p>Planetarer Kp-Index (3 Stunden)</p><p id="epGeomagneticState">Keine Messwerte</p><progress id="epKpGauge" max="9" value="0" aria-label="Kp-Index"></progress><p id="epKpStatus" class="lcars-muted">NOAA · wartet</p></div></section></aside>
<div class="lcars-lower"><section class="panel"><h2>EREIGNISSE · USGS / GEOSPHERE</h2><div class="lcars-content"><ol id="epEvents"></ol><p id="epGeoCount">GeoSphere · Alpenraum: –</p><ol id="epGeoEvents" class="ep-geo-events"></ol><p id="epEmpty">Keine Erdbebendaten geladen.</p></div></section><section class="panel"><h2>DATENQUELLEN</h2><div class="lcars-content"><p>USGS · M2,5+ / 24h · GeoJSON</p><p id="epGeoStatus">GeoSphere Austria · Alpenraum (24h) · wartet</p><p>NOAA SWPC · RTSW / Kp</p><p id="epAuroraStatus">Polarlicht · NOAA OVATION · aus</p><p id="epVolcanoStatus">Vulkane · USGS USA · aus</p><p>Stand in Wiener Ortszeit. Globus: Natural Earth (lokal); Nahzoom: OpenStreetMap (Online-Detailkarte, kein Satelliten-Livebild).</p><p class="lcars-muted">Waldbrände und Luftqualität sind noch nicht angebunden. Kein amtliches Warnsystem.</p></div></section></div>`);
const intelligence=view('pandaIntelligence','lcars-workspace pi-layout pi-register-layout',`
<header class="pi-heading">
  <div><h1>PANDAs Intelligence</h1><small>04 // PROJEKTE UND RELEASES</small></div><p id="registrySource" role="status">Noch keine Projektliste geladen</p>

</header>
${registryMarkup}
<details class="pi-secondary"><summary>Lokale Entwürfe und Verbindungen</summary>
<button id="piPortal" type="button">PandaNuovo öffnen</button>
<div class="pi-secondary-grid">
<section class="panel pi-main" aria-labelledby="piDraftHeading">
  <header class="pi-card-heading">
    <h2 id="piDraftHeading">Lokale Entwürfe</h2>
    <p id="piActivity" role="status">0 Entwürfe</p>
  </header>
  <div class="pi-chat" id="piHistory" role="region" aria-label="Entwurfsverlauf" tabindex="0">
    <div class="pi-intro">
      <p>Willkommen, Panda.</p>
      <p>Deine Entwürfe bleiben in dieser Sitzung. Sie werden nicht gesendet.</p>
    </div>
  </div>
  <form id="piForm">
    <label for="piPrompt">Dein Entwurf</label>
    <textarea id="piPrompt" maxlength="4000" placeholder="Was möchtest du festhalten?" required></textarea>
    <div class="pi-actions">
      <button id="piIdea" type="button">Planungsvorlage</button>
      <button id="piClear" type="button">Sitzung leeren</button>
      <button class="pi-primary" type="submit">Entwurf ablegen</button>
    </div>
  </form>
</section>
<aside class="pi-side" aria-label="Projekt und Verbindungen">
  <section class="panel pi-project" aria-labelledby="piProjectHeading">
    <header class="pi-card-heading"><h2 id="piProjectHeading">Projektstand</h2></header>
    <div class="pi-project-body">
      <h3 id="piProjectTitle">LCARS Dashboard</h3>
      <p id="piProjectStatus" role="status">Notion nicht verbunden</p>
      <h4>Nächster Schritt</h4>
      <p id="piProjectNext" tabindex="0">Kein bestätigter Projektabruf</p>
    </div>
    <p id="piProjectSource">Notion · kein aktueller Abruf</p>
  </section>
  <section class="panel pi-connections" aria-labelledby="piConnectionsHeading">
    <header class="pi-card-heading"><h2 id="piConnectionsHeading">Verbindungen</h2></header>
    <dl>
      <div><dt>Notion</dt><dd id="piNotionState" data-state="idle">Kein bestätigter Abruf</dd></div>
      <div><dt>KI-Engine</dt><dd>Nicht verbunden</dd></div>
      <div><dt>MCP</dt><dd>Nicht verbunden</dd></div>
    </dl>
  </section>
</aside></div></details>`);
const notifyView=view('pandaNotify','lcars-workspace pi-layout notify-layout',`<header class="pi-heading"><h1>PANDA Notify</h1></header>
<section class="panel notify-card" aria-labelledby="notifyHeading">
  <header class="pi-card-heading"><h2 id="notifyHeading">Benachrichtigungen</h2></header>
  <div id="notifyBrowserFallback" class="pi-chat">
    <p>Nachrichten und Geräteeinstellungen findest du in PANDA Notify.</p>
    <button id="notifyOpen" class="pi-primary" type="button">PANDA Notify im Browser öffnen</button>
    <p id="notifyState" role="status" hidden></p>
  </div>
  <div id="notifyNative" class="notify-staging" hidden>
    <div class="notify-toolbar">
      <p id="notifyNativeStatus" role="status">PANDA Notify wird geladen …</p>
      <button id="notifyNativeRefresh" type="button">Aktualisieren</button>
    </div>
    <section id="notifyNativeInbox" aria-labelledby="notifyNativeHeading" hidden>
      <div class="notify-toolbar">
        <h3 id="notifyNativeHeading">Posteingang</h3>
        <span id="notifyNativeUnread" aria-live="polite"></span>
      </div>
      <p id="notifyNativeEmpty" hidden>Keine Nachrichten vorhanden.</p>
      <ol id="notifyNativeMessages" class="notify-inbox-messages" aria-label="Nachrichten"></ol>
    </section>
  </div>
  <div id="notifyStaging" class="notify-staging" hidden>
    <div class="notify-toolbar">
      <p id="notifyStagingStatus" role="status">Privates Staging</p>
      <button id="notifyRefresh" type="button">Aktualisieren</button>
    </div>
    <form id="notifyPair" hidden>
      <label>Gerätename <input name="name" maxlength="50" value="LCARS PandaSpeed" required></label>
      <label>Testgeräteplatz
        <select name="slot"><option value="4">Windows-Laptop 1</option><option value="5">Windows-Laptop 2</option></select>
      </label>
      <label>Kopplungscode <input name="code" type="password" maxlength="128" autocomplete="off" required></label>
      <button class="pi-primary" type="submit">Testgerät koppeln</button>
    </form>
    <section id="notifyInbox" aria-labelledby="notifyInboxTitle" hidden>
      <div class="notify-toolbar">
        <h3 id="notifyInboxTitle">Posteingang</h3>
        <span id="notifyUnread" aria-live="polite"></span>
        <button id="notifyMarkRead" type="button">Als gelesen markieren</button>
      </div>
      <p id="notifyEmpty" hidden>Keine Nachrichten vorhanden.</p>
      <ol id="notifyMessages" aria-label="Nachrichten"></ol>
    </section>
  </div>
</section>`);
const mini=view('moduleMini','panel lcars-mini','<h2 id="moduleMiniTitle"></h2><img id="moduleMiniImg" alt=""><p id="moduleMiniText"></p><button id="sxApodOpen" hidden type="button">NASA APOD QUELLE ↗</button>');
let selected='tactical',epViewer=null,epLoading=null,quakes=null,epTimer=null,fetching=false,lastFetch=0,epMarkers=null,geoQuakes=null,geoPending=false,geoTimeout=null,geoLastRequest=0;const epData={};
const send=(type,data={})=>window.chrome?.webview?.postMessage({type,...data});
const dateFormat=new Intl.DateTimeFormat('de-AT',{timeZone:'Europe/Vienna',dateStyle:'short',timeStyle:'short'});
const number=new Intl.NumberFormat('de-AT',{maximumFractionDigits:2});
const text=(id,value)=>{$(id).textContent=value;};
function switchView(name){if(!Object.hasOwn(titles,name)||name===selected)return;selected=name;tactical.forEach(n=>n.hidden=name!=='tactical');earth.hidden=name!=='earth-pulse';intelligence.hidden=name!=='web';notifyView.hidden=name!=='notify';mini.hidden=name==='tactical'||name==='notify'||name==='web';mini.classList.toggle('ep-mini',name==='earth-pulse');mini.classList.toggle('sx-mini',name==='data');closeEpInfo();if(name!=='earth-pulse')earth.classList.remove('ep-expanded');for(const button of dash.querySelectorAll('.menu-buttons button')){if(button.dataset.action===name)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}for(const r of dash.querySelectorAll('[data-nav-fill]'))r.setAttribute('fill',r.dataset.navFill===name?'#ed789a':r.dataset.navFill==='notify'?'#779ffd':'#ffb343');const title=$('lcarsViewTitle');if(title){title.textContent=titles[name];title.setAttribute('textLength',name==='tactical'?94:name==='data'?75:name==='web'?145:name==='notify'?90:130);}text('moduleMiniTitle',name==='data'?'MISSION CONTROL':name==='web'?'PANDA INTELLIGENCE':'PLANET MONITOR');$('moduleMiniImg').onerror=null;$('moduleMiniImg').title='';$('moduleMiniImg').alt='';$('sxApodOpen').hidden=name!=='data';$('moduleMiniImg').src=name==='data'?'spacex-launch.jpg':name==='web'?'panda-starfleet.png':'earth-pulse-day.jpg';text('moduleMiniText',name==='data'?'NASA APOD · lädt':name==='web'?'Lokaler Entwurfsmodus':'Earth Pulse · Natural Earth · Klick = groß');document.dispatchEvent(new CustomEvent('panda-view-changed',{detail:name}));animateWorkspace(name);if(name==='earth-pulse'){epMotion.resumeAt=0;epMotion.last=null;initEarth();refreshEarth();epTimer=setInterval(refreshEarth,600_000);}else{clearInterval(epTimer);epTimer=null;stopEpZoom();epMotion.holding=false;}if(name==='tactical')requestAnimationFrame(()=>{try{viewer?.resize();viewer?.scene.requestRender();}catch{}});}
let workspaceAnimations=[];
function animateWorkspace(name){for(const a of workspaceAnimations)a.cancel();workspaceAnimations=[];if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let nodes=name==='tactical'?tactical:[name==='earth-pulse'?earth:name==='web'?intelligence:name==='notify'?notifyView:$('spacexBoard')];if(name!=='tactical'&&name!=='notify')nodes.push(mini);for(const node of nodes){if(node&&!node.hidden&&node.animate)workspaceAnimations.push(node.animate([{opacity:.25},{opacity:1}],{duration:350,easing:'cubic-bezier(.16,1,.3,1)'}));}}
const projectRead=createProjectUI({
  bridge:window.chrome?.webview,
  title:$('piProjectTitle'),status:$('piProjectStatus'),nextStep:$('piProjectNext'),source:$('piProjectSource'),
  onState(state){
    $('piProjectStatus').dataset.state=state;
    $('piNotionState').dataset.state=state;
    text('piNotionState',state==='ok'?'Abruf bestätigt':state==='waiting'?'Abruf läuft':'Kein bestätigter Abruf');
  }
});
const registry=createRegistry(intelligence,{openNotion:url=>send('openProjectNotion',{url}),dateFormat,bridge:window.chrome?.webview});
document.addEventListener('panda-view-changed',e=>{
  if(e.detail!=='web'){projectRead.leave();return;}
  registry.enter();
  if(intelligence.querySelector('details').open)projectRead.enter();
});
intelligence.querySelector('details').addEventListener('toggle',event=>{
  if(selected==='web'&&event.currentTarget.open)projectRead.enter();
  else projectRead.leave();
});
document.addEventListener('panda-view',e=>switchView(e.detail));
const notifyNative = createNotifyInboxUI({ root: notifyView, menu: dash.querySelector('.menu-buttons [data-action="notify"]'), bridge: window.chrome?.webview, dateFormat });
const notifyStaging = createNotifyStagingUI({
  root: notifyView,
  menu: dash.querySelector('.menu-buttons [data-action="notify"]'),
  bridge: window.chrome?.webview,
  dateFormat
});
document.addEventListener('panda-view-changed', e => {
  if (e.detail === 'notify') { notifyStaging.refresh(); notifyNative.refresh(); }
});
function showNotifyStatus(message){
  const state=$('notifyState');
  state.textContent=message;
  state.hidden=false;
}
$('notifyOpen').onclick=()=>{
  if(!window.chrome?.webview?.postMessage){
    showNotifyStatus('PANDA Notify lässt sich aus der Windows-App öffnen.');
    return;
  }
  $('notifyState').hidden=true;
  send('menu',{action:'notify'});
};
window.chrome?.webview?.addEventListener('message',({data})=>{
  if(data?.type==='notifyOpenFailed')showNotifyStatus('PANDA Notify konnte nicht im Browser geöffnet werden.');
});
// Escape changes the content, never opens or closes an extra page.
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&selected!=='tactical'&&!document.querySelector('dialog[open]')){event.preventDefault();event.stopImmediatePropagation();switchView('tactical');dash.querySelector('[data-action="tactical"]').focus();}},true);
dash.querySelector('[data-action="tactical"]').setAttribute('aria-current','page');
async function initEarth(){if(epViewer){epViewer.resize();updateEpDetail();epViewer.scene.requestRender();return;}if(epLoading)return epLoading;epLoading=(async()=>{try{epViewer=new Cesium.Viewer('epGlobe',{baseLayer:false,baseLayerPicker:false,geocoder:false,homeButton:false,sceneModePicker:false,navigationHelpButton:false,animation:false,timeline:false,fullscreenButton:false,infoBox:false,selectionIndicator:false,requestRenderMode:true,maximumRenderTimeChange:Infinity});epViewer.resolutionScale=Math.min(window.devicePixelRatio||1,2);const controller=epViewer.scene.screenSpaceCameraController;controller.minimumZoomDistance=PandaZoom.min;controller.maximumZoomDistance=PandaZoom.max;controller.zoomEventTypes=[Cesium.CameraEventType.RIGHT_DRAG,Cesium.CameraEventType.PINCH];controller.inertiaZoom=.35;const imagery=await Cesium.TileMapServiceImageryProvider.fromUrl(Cesium.buildModuleUrl('Assets/Textures/NaturalEarthII'),{maximumLevel:2,credit:'Natural Earth · lokal'});const layer=epViewer.imageryLayers.addImageryProvider(imagery);layer.brightness=.86;layer.saturation=1.15;epViewer.scene.globe.showGroundAtmosphere=false;epViewer.scene.globe.enableLighting=false;epViewer.scene.backgroundColor=Cesium.Color.BLACK;createEpDetail();epViewer.camera.percentageChanged=.02;epViewer.camera.changed.addEventListener(updateEpDetail);epViewer.camera.moveEnd.addEventListener(updateEpDetail);epViewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(12,25,20_000_000)});epMarkers=new Cesium.PointPrimitiveCollection();epViewer.scene.primitives.add(epMarkers);renderMarkers();installEpInteraction();renderAurora();updateEpDetail();new ResizeObserver(()=>{if(epViewer&&selected==='earth-pulse'){epViewer.resize();epViewer.scene.requestRender();}}).observe($('epGlobe'));epViewer.scene.requestRender();}catch{ text('epMapStatus','Globus nicht verfügbar · WebGL prüfen'); if(epViewer){epViewer.destroy();epViewer=null;epDetailLayer=null;} }finally{epLoading=null;}})();return epLoading;}
function visibleQuakes(){return mergeEarthEvents($('epQuakes').getAttribute('aria-pressed')==='true'?quakes?.events:[], $('epGeo').getAttribute('aria-pressed')==='true'?geoQuakes?.events:[]);}
function renderMarkers(){if(!epMarkers||!epViewer)return;epMarkers.removeAll();for(const e of visibleQuakes()){epMarkers.add({id:{kind:"quake",event:e},position:Cesium.Cartesian3.fromDegrees(e.lon,e.lat,100),color:Cesium.Color.fromCssColorString(e.source==='GeoSphere Austria'?'#ef89df':e.mag>=6?'#ff7555':e.mag>=4.5?'#ffad43':'#8dd6ff'),pixelSize:Math.max(e.source==='GeoSphere Austria'?8:4,Math.min(16,e.mag*2)),outlineColor:Cesium.Color.BLACK,outlineWidth:1});}renderVolcanoMarkers();epViewer.scene.requestRender();}
function renderGeo(error=false){text('epGeoStatus','GeoSphere Austria · Alpenraum (24h) · '+stateLine(geoQuakes,15*60_000,error));if(geoQuakes){text('epGeoCount','GeoSphere · Alpenraum: '+geoQuakes.events.length+' Ereignisse');$('epGeoEvents').replaceChildren(...geoQuakes.events.slice(0,15).map(e=>{const li=document.createElement('li');li.textContent='M '+number.format(e.mag)+' · '+e.place+' · '+dateFormat.format(e.time);return li;}));}renderMarkers();}
function requestGeoSphere(force=false){if(!active('epGeo')||geoPending||(!force&&Date.now()-geoLastRequest<300000))return;geoLastRequest=Date.now();if(!window.chrome?.webview?.postMessage){renderGeo(true);return;}geoPending=true;geoTimeout=setTimeout(()=>{geoPending=false;renderGeo(true);},15000);send('geoSphereQuakes');}
window.chrome?.webview?.addEventListener('message',evt=>{const data=evt.data;if(data?.type!=='geoSphereQuakes')return;clearTimeout(geoTimeout);geoPending=false;try{if(data.text!==null&&typeof data.text==='string')geoQuakes=parseGeoSphereText(data);renderGeo(!!data.error||!geoQuakes);}catch{renderGeo(true);}});
$('epGeo').onclick=()=>{const on=!active('epGeo');$('epGeo').setAttribute('aria-pressed',String(on));closeEpInfo();if(on)requestGeoSphere(true);renderMarkers();};
function stateLine(data,max,failed){return data?`${failed?'Abruf fehlgeschlagen · ':''}${ageState(data.at,max)} · ${dateFormat.format(data.at)} Uhr Wien${data.source?' · '+data.source:''}`:failed?'Quelle nicht erreichbar · keine Daten':'Warte auf Daten';}
function renderQuakes(failed=false){text('epQuakeStatus','USGS · '+stateLine(quakes,15*60_000,failed));if(!quakes){text('epMapStatus','Keine bestätigten Erdbebendaten');return;}text('epCount',String(quakes.events.length));$('epDistribution').replaceChildren(...[[6,Infinity,'M ≥ 6,0'],[5,6,'M 5,0–5,9'],[4,5,'M 4,0–4,9'],[2.5,4,'M 2,5–3,9']].map(([min,max,label])=>{const row=document.createElement('div');row.className='ep-data-row';row.textContent=label;const count=document.createElement('b');count.textContent=String(quakes.events.filter(e=>e.mag>=min&&e.mag<max).length);row.append(count);return row;}));const biggest=quakes.events.reduce((a,b)=>!a||b.mag>a.mag?b:a,null);text('epLargest',biggest?`Stärkstes: M ${number.format(biggest.mag)} · ${biggest.place}`:'Keine Ereignisse im Feed');text('epMapStatus','USGS · '+stateLine(quakes,15*60_000,failed));$('epEvents').replaceChildren(...quakes.events.slice(0,15).map(e=>{const item=document.createElement('li');item.textContent=`M ${number.format(e.mag)} · ${e.place} · ${number.format(e.depth)} km · ${dateFormat.format(e.time)}`;return item;}));$('epEmpty').hidden=quakes.events.length>0;text('epEmpty','Keine Ereignisse im Feed');renderMarkers();}
async function request(url){const result=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});if(!result.ok)throw Error('HTTP '+result.status);return result.json();}
async function refreshEarth(force=false){if(fetching||selected!=='earth-pulse'||(!force&&Date.now()-lastFetch<120000))return;fetching=true;lastFetch=Date.now();requestGeoSphere(force);$('epRefresh').disabled=true;try{await Promise.all([request(feeds.quakes).then(data=>{quakes=parseQuakes(data);renderQuakes();}).catch(()=>renderQuakes(true)), ...[['plasma',['proton_speed','proton_density'],true,'epWindStatus',15*60_000],['mag',['bz_gsm'],true,'epMagStatus',15*60_000],['kp',['Kp'],false,'epKpStatus',4*3600_000]].map(async ([key,fields,active,status,max])=>{let failed=false;try{epData[key]=parseNoaa(await request(feeds[key]),fields,active);}catch{failed=true;}const d=epData[key];text(status,'NOAA · '+stateLine(d,max,failed));if(!d)return;if(key==='plasma'){text('epSpeed',number.format(d.values.proton_speed)+' km/s');text('epDensity',number.format(d.values.proton_density)+' p/cm³');}else if(key==='mag')text('epBz',number.format(d.values.bz_gsm)+' nT');else {const kp=d.values.Kp;text('epKp','Kp '+number.format(kp));text('epGeomagneticState',kp>=5?'Geomagnetischer Sturm · G'+Math.min(5,Math.floor(kp)-4):'Unter Sturmschwelle (Kp 5)');$('epKpGauge').value=kp;}})]);}finally{fetching=false;$('epRefresh').disabled=false;if($('epAurora').getAttribute('aria-pressed')==='true')loadAurora();if($('epVolcano').getAttribute('aria-pressed')==='true')loadVolcanoes();}}
$('epRefresh').onclick=()=>refreshEarth(true);$('epQuakes').onclick=()=>{const b=$('epQuakes');b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));renderMarkers();};$('epSolar').onclick=()=>{const b=$('epSolar'),active=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(active));$('epSolarPanel').hidden=!active;$('epKpPanel').hidden=!active;};
let epDetailLayer=null,epDetailFailed=false,epZoomTarget=null,epZoomFrame=0,epZoomTime=0;
function createEpDetail(){
 if(!epViewer)return;
 const index=epDetailLayer?epViewer.imageryLayers.indexOf(epDetailLayer):1;
 if(epDetailLayer)epViewer.imageryLayers.remove(epDetailLayer,true);
 epDetailFailed=false;
 const provider=new Cesium.OpenStreetMapImageryProvider({url:'https://tile.openstreetmap.org/',maximumLevel:19,credit:'© OpenStreetMap contributors'});
 epDetailLayer=epViewer.imageryLayers.addImageryProvider(provider,index);epDetailLayer.alpha=0;epDetailLayer.show=false;
 provider.errorEvent.addEventListener(()=>{epDetailFailed=true;updateEpDetail();});
}
function updateEpDetail(){
 if(!epViewer||!epDetailLayer)return;
 const h=epViewer.camera.positionCartographic.height,alpha=Math.max(0,Math.min(1,(2500000-h)/1800000));
 const visible=alpha>.001;
 if(epDetailLayer.show!==visible||Math.abs(epDetailLayer.alpha-alpha)>.01){epDetailLayer.show=visible;epDetailLayer.alpha=alpha;epViewer.scene.requestRender();}
 const height=h>10000?Math.round(h/1000).toLocaleString('de-AT')+' km':Math.round(h).toLocaleString('de-AT')+' m';
 text('epMapScale',height+' · '+(!visible?'ERDANSICHT':epDetailFailed?'DETAILKARTE NICHT ERREICHBAR · WELTKARTE':alpha>.6?'ORTSKARTE · OpenStreetMap':'ÜBERGANG · OpenStreetMap'));
}
window.addEventListener('panda-internet-restored',()=>{if(epViewer&&epDetailFailed){createEpDetail();updateEpDetail();}});
function stopEpZoom(){cancelAnimationFrame(epZoomFrame);epZoomFrame=0;epZoomTarget=null;}
function beginEpZoom(height){if(!epViewer||!Number.isFinite(height))return;closeEpInfo();pauseEp();epViewer.camera.cancelFlight();epZoomTarget=PandaZoom.clamp(height);if(!epZoomFrame){epZoomTime=performance.now();epZoomFrame=requestAnimationFrame(advanceEpZoom);}}
function advanceEpZoom(now){
 if(!epViewer||selected!=='earth-pulse'||epZoomTarget===null){stopEpZoom();return;}
 const camera=epViewer.camera,p=camera.positionCartographic;
 let height=PandaZoom.step(p.height,epZoomTarget,now-epZoomTime);epZoomTime=now;
 const done=Math.abs(height-epZoomTarget)<Math.max(.05,epZoomTarget*.0001);
 if(done)height=epZoomTarget;
 camera.setView({destination:Cesium.Cartesian3.fromRadians(p.longitude,p.latitude,height),orientation:{heading:camera.heading,pitch:camera.pitch,roll:camera.roll}});
 updateEpDetail();epViewer.scene.requestRender();
 if(done){epZoomFrame=0;epZoomTarget=null;pauseEp();}else epZoomFrame=requestAnimationFrame(advanceEpZoom);
}
function epZoom(factor){if(epViewer)beginEpZoom((epZoomTarget??epViewer.camera.positionCartographic.height)*factor);}
$('epZoomIn').onclick=()=>epZoom(.88);$('epZoomOut').onclick=()=>epZoom(1/.88);
function center(lon,lat,h){if(epViewer){stopEpZoom();pauseEp();closeEpInfo();epViewer.camera.cancelFlight();epViewer.camera.setView({destination:Cesium.Cartesian3.fromDegrees(lon,lat,PandaZoom.clamp(h)),orientation:{heading:0,pitch:-Cesium.Math.PI_OVER_TWO,roll:0}});updateEpDetail();epViewer.scene.requestRender();}}
$('epCenter').onclick=()=>center(12,25,20_000_000);$('epVienna').onclick=()=>center(16.3738,48.2082,160_000);
let drafts=0;
$('piForm').onsubmit=event=>{
  event.preventDefault();
  const input=$('piPrompt'),value=input.value.trim();
  if(!value)return;
  const draft=document.createElement('p');
  draft.className='pi-draft';
  draft.textContent=value;
  const history=$('piHistory');
  history.append(draft);
  input.value='';
  drafts++;
  text('piActivity',drafts===1?'1 Entwurf':`${drafts} Entwürfe`);
  history.scrollTop=history.scrollHeight;
  input.focus({preventScroll:true});
};
$('piClear').onclick=()=>{
  $('piHistory').querySelectorAll('.pi-draft').forEach(draft=>draft.remove());
  drafts=0;
  text('piActivity','0 Entwürfe');
  $('piPrompt').value='';
  $('piPrompt').focus();
};
$('piIdea').onclick=()=>{
  const input=$('piPrompt');
  if(!input.value.trim())input.value='Projekt: \nZiel: \nOffen: \nNächster Schritt: ';
  input.focus();
};
$('piPortal').onclick=()=>send('menu',{action:'web'});
window.pandaNavigation={get view(){return selected;},get earthRotationState(){return rotationState();},get earthHeight(){return epViewer?.camera.positionCartographic.height;},get earthDetail(){return epDetailLayer?{show:epDetailLayer.show,alpha:epDetailLayer.alpha,failed:epDetailFailed,maxLevel:epDetailLayer.imageryProvider.maximumLevel,resolutionScale:epViewer.resolutionScale}:null;},get earthZooming(){return epZoomTarget!==null;},get earthLongitude(){return epViewer?.camera.positionCartographic.longitude;},earthPoint(id){const e=visibleQuakes().find(x=>x.id===id||x.geoId===id);if(!e||!epViewer)return null;const q=Cesium.SceneTransforms.worldToWindowCoordinates(epViewer.scene,Cesium.Cartesian3.fromDegrees(e.lon,e.lat,100));return q&&{x:q.x,y:q.y};}};
// Earth Pulse interactive overlay; independent from the Tactical viewer.
const epMotion=new PandaEarthMotion();let epAuroraData=null,epAuroraLayer=null,epAuroraLoading=false,epAuroraGeneration=0,epVolcanoData=null,epVolcanoLoading=false;
let epInfoTimer=null;
function pauseEp(){epMotion.resumeAt=performance.now()+3000;epMotion.last=null;}
function closeEpInfo(){clearTimeout(epInfoTimer);epInfoTimer=null;$('epInfo').hidden=true;}

// At world scale separate source events can share the same screen pixels.
// Select nearest visible marker, and expose all neighboring hits as choices.
function epPickItems(position){
 const scene=epViewer.scene,ellipsoid=scene.globe.ellipsoid,occluder=new Cesium.EllipsoidalOccluder(ellipsoid,epViewer.camera.positionWC);
 const hits=[];const direct=scene.pick(position)?.id;
 for(let i=0;i<(epMarkers?.length||0);i++){
  const marker=epMarkers.get(i),id=marker.id;if(!marker.show||!id?.event||!occluder.isPointVisible(marker.position))continue;
  const point=Cesium.SceneTransforms.worldToWindowCoordinates(scene,marker.position);if(!point)continue;
  const distance=Math.hypot(point.x-position.x,point.y-position.y);
  if(distance<=Math.max(5,marker.pixelSize/2+marker.outlineWidth+3))hits.push({id,distance});
 }
 if(direct?.event&&!hits.some(x=>x.id===direct))hits.push({id:direct,distance:0});
 return hits.sort((a,b)=>a.distance-b.distance).slice(0,12).map(x=>x.id);
}
function showEpInfo(item,alternatives=[item]){
 if(!item)return closeEpInfo();closeEpInfo();const e=item.event,panel=$('epInfo'),detail=document.createElement('div');detail.id='epInfoDetail';
 if(item.kind==='quake')detail.textContent='ERDBEBEN · M '+number.format(e.mag)+'\n'+e.place+'\nTiefe '+(Number.isFinite(e.depth)?number.format(e.depth)+' km':'unbekannt')+' · '+dateFormat.format(e.time)+' Wien\nQuelle: '+(e.source||'USGS');
 else if(item.kind==='volcano')detail.textContent='VULKAN · '+e.name+'\n'+e.level+' / '+e.color+'\n'+(Number.isFinite(e.time)?dateFormat.format(e.time)+' Wien':'Alarmzeit unbekannt')+'\nQuelle: USGS · USA';else return;
 panel.replaceChildren(detail);
 if(alternatives.length>1){
  const choices=document.createElement('div');choices.className='ep-info-choices';const heading=document.createElement('small');heading.textContent=alternatives.length+' nahe Marker · Ereignis wählen';choices.append(heading);
  for(const choice of alternatives){
   const button=document.createElement('button');button.type='button';button.className='ep-info-choice';button.setAttribute('aria-pressed',String(choice===item));
   button.textContent=choice.kind==='quake'?'M '+number.format(choice.event.mag)+' · '+choice.event.place:choice.event.name;
   button.onclick=()=>showEpInfo(choice,alternatives);choices.append(button);
  }
  panel.append(choices);
 }
 panel.hidden=false;pauseEp();epInfoTimer=setTimeout(closeEpInfo,10000);
}
function installEpInteraction(){const c=epViewer.scene.canvas;const handler=new Cesium.ScreenSpaceEventHandler(c);handler.setInputAction(evt=>{const choices=epPickItems(evt.position);showEpInfo(choices[0],choices);},Cesium.ScreenSpaceEventType.LEFT_CLICK);c.addEventListener('pointerdown',()=>{stopEpZoom();epMotion.holding=true;pauseEp();closeEpInfo();},{passive:true});c.addEventListener('wheel',event=>{event.preventDefault();if(!Number.isFinite(event.deltaY))return;beginEpZoom(PandaZoom.target(epViewer.camera.positionCartographic.height,epZoomTarget,event.deltaY,event.deltaMode));},{passive:false});const release=()=>{if(epMotion.holding){epMotion.holding=false;pauseEp();}};window.addEventListener('pointerup',release,{passive:true});window.addEventListener('pointercancel',release);c.addEventListener('lostpointercapture',release);window.addEventListener('blur',release);for(const id of ['epZoomIn','epZoomOut','epCenter','epVienna'])$(id).addEventListener('click',()=>{closeEpInfo();pauseEp();});}
function rotationState(){if(!epMotion.enabled)return 'off';if(!epViewer||epLoading||selected!=='earth-pulse'||document.hidden||epMotion.holding||epZoomTarget!==null||!$('epInfo').hidden||performance.now()<epMotion.resumeAt)return 'paused';if(epViewer.camera.positionCartographic.height<=2600000)return 'near';return 'rotating';}
let lastRotationState='';setInterval(()=>{const state=rotationState();if(state!==lastRotationState){lastRotationState=state;text('epRotate',state==='off'?'DREHUNG AUS':state==='rotating'?'DREHUNG AN':'DREHUNG PAUSE');$('epRotate').title=state==='near'?'Automatik bei Nahzoom pausiert; herauszoomen oder CENTER':state==='paused'?'Automatische Fortsetzung nach Bedienpause':'Automatische Rotation ein/aus';}const angle=epMotion.step(performance.now(),state==='rotating');if(angle&&epViewer){epViewer.camera.rotate(Cesium.Cartesian3.UNIT_Z,angle);epViewer.scene.requestRender();}},33);
$('epRotate').onclick=()=>{epMotion.enabled=!epMotion.enabled;epMotion.resumeAt=0;epMotion.last=null;$('epRotate').setAttribute('aria-pressed',String(epMotion.enabled));};
function expandPlanet(){if(selected!=='earth-pulse')return;pauseEp();earth.classList.toggle('ep-expanded');mini.setAttribute('aria-expanded',String(earth.classList.contains('ep-expanded')));closeEpInfo();requestAnimationFrame(()=>{epViewer?.resize();epViewer?.scene.requestRender();});}mini.addEventListener('click',expandPlanet);mini.tabIndex=0;mini.addEventListener('keydown',e=>{if(selected==='earth-pulse'&&['Enter',' '].includes(e.key)){e.preventDefault();expandPlanet();}});mini.title='Planet Monitor vergrößern / zurück';
const active=id=>$(id).getAttribute('aria-pressed')==='true';
async function loadAurora(){if(epAuroraLoading)return;epAuroraLoading=true;try{epAuroraData=parseAurora(await request('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json'));text('epAuroraStatus','Polarlicht · NOAA OVATION Prognose · '+dateFormat.format(epAuroraData.at)+' Wien');renderAurora();}catch{text('epAuroraStatus','Polarlicht · Abruf fehlgeschlagen'+(epAuroraData?' · letzte Prognose '+dateFormat.format(epAuroraData.at)+' Wien':' · keine Daten'));}finally{epAuroraLoading=false;}}
async function renderAurora(){const gen=++epAuroraGeneration;if(!epViewer)return;if(epAuroraLayer){epViewer.imageryLayers.remove(epAuroraLayer,true);epAuroraLayer=null;}$('epAuroraLegend').hidden=true;if(!active('epAurora')||!epAuroraData)return;const canvas=document.createElement('canvas');canvas.width=360;canvas.height=181;const ctx=canvas.getContext('2d');for(const [lon,lat,v] of epAuroraData.points){const color=auroraStyle(v);if(!color)continue;ctx.fillStyle=color;ctx.fillRect((Math.round(lon)+180)%360,90-Math.round(lat),1,1);}try{const provider=await Cesium.SingleTileImageryProvider.fromUrl(canvas.toDataURL('image/png'),{rectangle:Cesium.Rectangle.MAX_VALUE,credit:'NOAA SWPC · OVATION Prognose'});if(gen!==epAuroraGeneration||!active('epAurora')||!epViewer)return;epAuroraLayer=epViewer.imageryLayers.addImageryProvider(provider);$('epAuroraLegend').hidden=false;epViewer.scene.requestRender();}catch{text('epAuroraStatus','NOAA Prognose geladen · Kartenebene konnte nicht gerendert werden');}}
$('epAurora').onclick=()=>{const on=!active('epAurora');$('epAurora').setAttribute('aria-pressed',String(on));if(on){renderAurora();loadAurora();}else{text('epAuroraStatus','Polarlicht · NOAA OVATION · aus');renderAurora();}};
async function loadVolcanoes(){if(epVolcanoLoading)return;epVolcanoLoading=true;try{const root='https://volcanoes.usgs.gov/hans-public/api/volcano/';const [alerts,locations]=await Promise.all([request(root+'getElevatedVolcanoes'),request(root+'getUSVolcanoes')]);epVolcanoData=parseVolcanoes(alerts,locations);text('epVolcanoStatus',`Vulkane · USGS USA · ${epVolcanoData.events.length} Warnmeldungen · Abruf ${dateFormat.format(epVolcanoData.at)} Wien`);renderMarkers();}catch{text('epVolcanoStatus','Vulkane · USGS USA · Abruf fehlgeschlagen'+(epVolcanoData?' · letzter Stand':' · keine Daten'));}finally{epVolcanoLoading=false;}}
function renderVolcanoMarkers(){if(!active('epVolcano')||!epVolcanoData||!epMarkers)return;for(const e of epVolcanoData.events)epMarkers.add({id:{kind:'volcano',event:e},position:Cesium.Cartesian3.fromDegrees(e.lon,e.lat,100),color:Cesium.Color.fromCssColorString(e.color==='RED'?'#ff2233':e.color==='ORANGE'?'#ff8f00':'#fff34e'),pixelSize:12,outlineColor:Cesium.Color.WHITE,outlineWidth:2});}
$('epVolcano').onclick=()=>{const on=!active('epVolcano');$('epVolcano').setAttribute('aria-pressed',String(on));closeEpInfo();if(on)loadVolcanoes();else{text('epVolcanoStatus','Vulkane · USGS USA · aus');renderMarkers();}};
