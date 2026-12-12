export const feeds=Object.freeze({quakes:'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',plasma:'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json',mag:'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json',kp:'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'});
const number=v=>v!==null&&v!==''&&v!==undefined&&Number.isFinite(Number(v))?Number(v):null;
export function parseQuakes(data){if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!Number.isFinite(data.metadata?.generated))throw Error('Ungültige USGS-Daten');return {at:data.metadata.generated,events:data.features.map(f=>{const p=f?.properties,c=f?.geometry?.coordinates;if(f?.geometry?.type!=='Point'||!Array.isArray(c)||c.length<3||!c.every(Number.isFinite)||Math.abs(c[0])>180||Math.abs(c[1])>90||!Number.isFinite(p?.mag)||p.mag<2.5||!Number.isFinite(p?.time)||typeof p.place!=='string')return null;return {id:String(f.id),lon:c[0],lat:c[1],depth:c[2],mag:p.mag,time:p.time,place:p.place.slice(0,180)};}).filter(Boolean).sort((a,b)=>b.time-a.time)};}
export function parseNoaa(data,fields,activeOnly=false){if(!Array.isArray(data))throw Error('Ungültige NOAA-Daten');let best=null;for(const row of data){if(!row||typeof row.time_tag!=='string'||(activeOnly&&(row.active!==true||row.overall_quality!==0)))continue;const time=Date.parse(row.time_tag.replace(' ','T')+(row.time_tag.endsWith('Z')?'':'Z'));const vals=fields.map(k=>number(row[k]));if(Number.isFinite(time)&&vals.every(v=>v!==null)&&(!best||time>best.at))best={at:time,source:typeof row.source==='string'?row.source:'NOAA',values:Object.fromEntries(fields.map((f,i)=>[f,vals[i]]))};}if(!best)throw Error('Keine gültigen NOAA-Werte');return best;}
export function ageState(at,max,now=Date.now()){return !Number.isFinite(at)||at>now+60_000?'unbekannt':now-at>max?'veraltet':'aktuell';}
export function parseAurora(data){const at=Date.parse(data?.['Forecast Time']);if(!Number.isFinite(at)||!Array.isArray(data?.coordinates))throw Error('Ungültige OVATION-Prognose');const points=[];for(const p of data.coordinates.slice(0,70000)){if(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<360&&Math.abs(p[1])<=90&&p[2]>=0&&p[2]<=100)points.push(p);}if(!points.length)throw Error('Keine OVATION-Rasterdaten');return {at,points};}
export function parseVolcanoes(alerts,locations,at=Date.now()){if(!Array.isArray(alerts)||!Array.isArray(locations))throw Error('Ungültige Vulkandaten');const lookup=new Map(locations.map(x=>[String(x.vnum),x]));return {at,events:alerts.flatMap(a=>{const p=lookup.get(String(a.vnum));if(!p||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180||!['YELLOW','ORANGE','RED'].includes(a.color_code)||typeof a.volcano_name!=='string')return [];return [{name:a.volcano_name.slice(0,160),lon:p.longitude,lat:p.latitude,level:a.alert_level||'–',color:a.color_code,time:Number(a.sent_unixtime)*1000}];})};}

export function parseGeoSphereText(payload){
 const at=Date.parse(payload?.fetchedAt),start=Date.parse(payload?.start),end=Date.parse(payload?.end);
 if(typeof payload?.text!=='string'||![at,start,end].every(Number.isFinite)||end<start)throw Error('Invalid GeoSphere response');
 const lines=payload.text.split(/\r?\n/).map(x=>x.trim()).filter(x=>x&&!x.startsWith('#'));
 const events=[];let valid=0;
 for(const line of lines){
  const c=line.split('|');if(c.length<13)continue;
  const time=Date.parse(c[1].match(/(?:Z|[+-]\d\d:\d\d)$/)?c[1]:c[1]+'Z'),lat=number(c[2]),lon=number(c[3]),depth=number(c[4]),mag=number(c[10]);
  if(!c[0]||!Number.isFinite(time)||[lat,lon,mag].some(v=>v===null)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
  valid++;if(lat<45.5||lat>49.5||lon<9||lon>18||time<start||time>end)continue;
  events.push({id:'geo-'+c[0],time,lat,lon,depth,mag,place:c.slice(12).join('|').trim().slice(0,180)||'Ort nicht angegeben',source:'GeoSphere Austria'});
 }
 if(lines.length&&!valid)throw Error('Invalid GeoSphere events');
 return {at,start,end,events:events.sort((a,b)=>b.time-a.time)};
}
export function mergeEarthEvents(usgs=[],geo=[]){
 const result=usgs.map(e=>({...e,source:'USGS'}));
 for(const g of geo){
  const match=result.find(e=>e.source==='USGS'&&Math.abs(e.time-g.time)<=120000&&Math.hypot((e.lon-g.lon)*111*Math.cos((e.lat+g.lat)*Math.PI/360),(e.lat-g.lat)*111)<=35);
  if(match){match.source='USGS / GeoSphere Austria';match.geoId=g.id;}
  else result.push(g);
 }
 return result;
}
export function auroraStyle(v){
 if(!Number.isFinite(v)||v<5||v>100)return null;
 const color=v<20?'32,255,120':v<40?'160,255,58':v<70?'255,195,51':'255,62,65';
 return `rgba(${color},${Math.min(.94,.30+v*.0064).toFixed(2)})`;
}
