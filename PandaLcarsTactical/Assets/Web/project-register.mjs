export const registryMarkup="<section class=\"panel pi-register\" aria-labelledby=\"registryHeading\"><h2 id=\"registryHeading\">Projektübersicht</h2><div class=\"pi-reg-controls\"><div role=\"group\" aria-label=\"Projektfilter\"><button type=\"button\" aria-pressed=\"true\" data-pr-filter=\"all\">Alle Projekte</button><button type=\"button\" aria-pressed=\"false\" data-pr-filter=\"live\">Live</button><button type=\"button\" aria-pressed=\"false\" data-pr-filter=\"test\">In Arbeit / Test</button><button type=\"button\" aria-pressed=\"false\" data-pr-filter=\"todo\">Mit offenem To-do</button></div><input id=\"registrySearch\" type=\"search\" aria-label=\"Projekt suchen\" placeholder=\"Projekt suchen …\"><button id=\"registryReload\" type=\"button\">Neu laden</button><button id=\"registryNotion\" type=\"button\">Notion öffnen</button></div><div class=\"pi-reg-table\" tabindex=\"0\" role=\"region\" aria-label=\"Projekttabelle\"><table><colgroup><col style=\"width:22%\"><col style=\"width:15%\"><col style=\"width:22%\"><col style=\"width:27%\"><col style=\"width:14%\"></colgroup><thead><tr><th scope=\"col\">Projekt</th><th scope=\"col\">Status</th><th scope=\"col\">Release</th><th scope=\"col\">Nächstes To-do</th><th scope=\"col\">Details</th></tr></thead><tbody id=\"registryRows\"></tbody></table></div><div class=\"pi-reg-footer\"><span id=\"registryCount\" role=\"status\">0 Einträge</span><span>Änderungen bleiben in Notion</span></div></section>";

const safeUrl=url => typeof url==='string' && /^https:\/\/app\.notion\.com\/p\/[a-f0-9]{32}$/i.test(url)?url:null;
const projectName=name=>name.normalize('NFC').trim().toLocaleLowerCase('de');
const accessUnavailable=new Set(['auth_required','not_configured']);
const liveFailures=new Map([
 ['request_timeout','Zeitlimit beim Live-Abruf erreicht'],
 ['network_error','Netzwerkfehler beim Live-Abruf'],
 ['source_unavailable','Notion-Quelle derzeit nicht erreichbar'],
 ['local_access_error','Windows-Lesezugang nicht lesbar']
]);
function nativeRead(bridge,{request,result,source,timeout}){
 if(!bridge?.postMessage||!bridge?.addEventListener)return Promise.reject(Error('not_configured'));
 return new Promise((resolve,reject)=>{
  const id=crypto.randomUUID();
  const finish=(callback,value)=>{clearTimeout(timer);bridge.removeEventListener?.('message',onMessage);callback(value);};
  const onMessage=({data})=>{
   if(data?.type!==result||data.id!==id)return;
   if(data.state==='ok'&&data.data?.source===source)finish(resolve,data.data);
   else finish(reject,Error(data.state||'unavailable'));
  };
  const timer=setTimeout(()=>finish(reject,Error('unavailable')),timeout);
  bridge.addEventListener('message',onMessage);
  try{bridge.postMessage({type:request,id});}catch{finish(reject,Error('unavailable'));}
 });
}
function validateRegister(value,expectedSource){
 if(value?.source!==expectedSource||!Array.isArray(value.projects)||value.projects.length>250||
    typeof value.asOf!=='string'||!Number.isFinite(Date.parse(value.asOf)))throw Error('schema');
 const names=new Set();
 const projects=value.projects.map(row=>{
  if(!Array.isArray(row)||row.length!==6||!row.slice(0,5).every((v,i)=>typeof v==='string'&&v.length<=(i===4?250:120))||
     !row[0].trim()||!row[1].trim())throw Error('row');
  const name=projectName(row[0]);
  if(names.has(name))throw Error('duplicate');
  names.add(name);
  return [...row.slice(0,5),safeUrl(row[5])];
 });
 return {asOf:value.asOf,projects,editUrl:safeUrl(value.editUrl)};
}
async function loadSnapshot(bridge){
 try{
  const value=await nativeRead(bridge,{request:'projectRegisterSnapshotRead',result:'projectRegisterSnapshotResult',source:'snapshot',timeout:1500});
  return validateRegister(value,'snapshot');
 }catch{
  const response=await fetch('./project-register.snapshot.json',{cache:'no-store',signal:AbortSignal.timeout(6000)});
  if(!response.ok)throw Error('unavailable');
  return validateRegister(await response.json(),'snapshot');
 }
}
function mergeRegister(baseline,live){
 const remaining=new Set(live);
 const matches=new Map();
 // Match stable links before considering names, even if a different row appears first.
 for(const key of [row=>row[5]?.toLowerCase(),row=>projectName(row[0])]){
  for(const [index,row] of baseline.entries()){
   const identity=key(row);
   if(!identity||matches.has(index))continue;
   const match=[...remaining].find(candidate=>key(candidate)===identity);
   if(!match)continue;
   matches.set(index,match);
   remaining.delete(match);
  }
 }
 const projects=baseline.map((row,index)=>{
  const match=matches.get(index);
  return match?[row[0],...match.slice(1,5),row[5]??match[5]]:row;
 });
 return {projects,updated:matches.size};
}
export function createRegistry(root,{openNotion,dateFormat,bridge}){
 const q=id=>root.querySelector('#'+id),source=q('registrySource'),rows=q('registryRows'),search=q('registrySearch'),count=q('registryCount');
 const el=(name,value='',className='')=>{const e=document.createElement(name);e.textContent=value;e.className=className;return e};
 const category=status=>status==='Eingestellt'?'stopped':status==='Abgenommen'?'accepted':status==='Live'?'live':['Privater Test','In Arbeit'].includes(status)?'test':'other';
 const formatTime=value=>dateFormat.format(new Date(value));
 let projects=[],filter='all',state='idle',seq=0,editUrl=null;
 let snapshot=null,live=null,liveError=null,snapshotPending=false,livePending=false;
 function render(){
  const term=search.value.trim().toLocaleLowerCase('de');
  const matches=projects.filter(([name,status,release,candidate,todo])=>(filter==='all'||filter===category(status)||filter==='test'&&candidate.trim()!==''||filter==='todo'&&todo)&&[name,release,candidate,todo].some(x=>x.toLocaleLowerCase('de').includes(term)));
  rows.replaceChildren();
  for(const [name,status,release,candidate,todo,url] of matches){
   const tr=el('tr');tr.append(el('td',name,'pi-reg-name'));
   const st=el('td');st.append(el('span',status,'pi-reg-pill '+category(status)));tr.append(st);
   const v=el('td');v.append(el('strong',release||'Nicht dokumentiert'));if(candidate)v.append(el('small',candidate));tr.append(v);
   tr.append(el('td',todo||'—'));
   const detail=el('td');if(url){const a=el('button','In Notion ↗','pi-reg-open');a.type='button';a.setAttribute('aria-label',name+' in Notion öffnen');a.onclick=()=>openNotion(url);detail.append(a);}else detail.append(el('small','Kein Notion-Link'));
   tr.append(detail);rows.append(tr);
  }
  if(!matches.length){
   const tr=el('tr'),td=el('td',state==='loading'?'Projektliste wird geladen …':state==='error'?'Keine bestätigte Projektliste verfügbar.':state==='idle'?'Noch keine Projektliste geladen.':!projects.length?'Im Register sind keine Projekte erfasst.':'Keine passenden Projekte.','pi-reg-empty');
   td.colSpan=5;tr.append(td);rows.append(tr);
  }
  count.textContent=state==='error'?'Kein Abruf bestätigt':matches.length+' von '+projects.length+' Einträgen';
 }
 function renderSources(){
  const currentLive=livePending||liveError?null:live;
  const liveFailure=liveFailures.get(liveError)??'Live-Abruf fehlgeschlagen';
  if(snapshot){
   state='snapshot';
   editUrl=snapshot.editUrl;
   projects=snapshot.projects;
   let liveStatus=livePending?'Live-Abruf läuft …':accessUnavailable.has(liveError)?'Live-Zugang nicht verfügbar':liveFailure;
   if(currentLive){
    const merged=mergeRegister(snapshot.projects,currentLive.projects);
    projects=merged.projects;
    liveStatus=merged.updated+' live aktualisiert · '+formatTime(currentLive.asOf);
   }
   source.textContent='Notion-Momentaufnahme · '+formatTime(snapshot.asOf)+' · '+liveStatus;
  }else if(live){
   state='notion';
   editUrl=live.editUrl;
   projects=live.projects;
   source.textContent=currentLive
    ? 'Notion · Abruf bestätigt · '+formatTime(live.asOf)
    : 'Notion · Letzter bestätigter Abruf · '+formatTime(live.asOf)+' · '+(livePending?'Live-Abruf läuft …':liveFailure);
  }else{
   state=livePending||snapshotPending?'loading':'error';
   projects=[];
   editUrl=null;
   source.textContent=state==='loading'?'Projektliste wird geladen …':
    liveError==='not_configured'?'Vollständiges Notion-Register noch nicht verbunden':
    liveError==='auth_required'?'Notion-Register: Lesezugang nicht freigegeben':liveFailures.get(liveError)??'Projektquelle nicht verfügbar';
  }
  registerLink.textContent=editUrl?'Projektregister in Notion bearbeiten':'Notion öffnen';
  render();
 }
 function refresh(){
  const current=++seq;
  livePending=true;
  snapshotPending=true;
  liveError=null;
  renderSources();
  void loadSnapshot(bridge).then(value=>{
   if(current===seq)snapshot=value;
  }).catch(()=>{}).finally(()=>{
   if(current!==seq)return;
   snapshotPending=false;
   renderSources();
  });
  void nativeRead(bridge,{request:'projectRegisterRead',result:'projectRegisterResult',source:'notion',timeout:11000}).then(value=>{
   if(current===seq)live=validateRegister(value,'notion');
  }).catch(error=>{
   if(current!==seq)return;
   liveError=error.message;
   if(accessUnavailable.has(liveError))live=null;
  }).finally(()=>{
   if(current!==seq)return;
   livePending=false;
   renderSources();
  });
 }
 const registerLink=q('registryNotion');
 const filters=[...root.querySelectorAll('[data-pr-filter]')];
 filters.forEach(button=>button.onclick=()=>{filter=button.dataset.prFilter;filters.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));render();});
 search.addEventListener('input',render);q('registryReload').onclick=refresh;registerLink.onclick=()=>openNotion(editUrl??'https://www.notion.so/');
 render();return {enter(){if(!livePending&&!snapshotPending)refresh();}};
}
