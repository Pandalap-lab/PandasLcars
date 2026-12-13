import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createHandler} from './worker.mjs';
const token='A'.repeat(43), now=Date.parse('2026-12-13T12:00:00Z');
const env={LCARS_CLIENT_SHA256:createHash('sha256').update(token).digest('hex'),LCARS_CLIENT_EXPIRES_AT:'2026-12-13T14:00:00Z',NOTION_READ_TOKEN:'fixture_only'};
const root='https://fixture.invalid/v1/lcars-project', id='3f2846ad-f710-81cd-8da5-cf82ce617922';
const make=(url=root,method='GET',headers={Authorization:'Bearer '+token})=>new Request(url,{method,headers});
const text=s=>({type:'text',plain_text:s});
const fixture=()=>({object:'page',id,archived:false,properties:{Projekt:{type:'title',title:[text('LCARS Dashboard')]},Status:{type:'status',status:{name:'TESTSTATUS'}},'Nächster Schritt':{type:'rich_text',rich_text:[text('Synthetischer Testschritt')]},Text:{type:'rich_text',rich_text:[text('DO_NOT_RETURN')]}}});
const upstream=(data=fixture(),status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
const never=()=>{throw Error('should not fetch')};
test('fixed route and filtered properties, only five project fields',async()=>{
  let called=0;
  const h=createHandler(async(url,options)=>{called++;const u=new URL(url);assert.equal(u.origin,'https://api.notion.com');assert.equal(u.pathname,'/v1/pages/'+id);assert.deepEqual(u.searchParams.getAll('filter_properties'),['Projekt','Status','Nächster Schritt']);assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');assert.equal(options.headers.Authorization,'Bearer fixture_only');return upstream();},()=>now);
  const r=await h(make(),env);assert.equal(r.status,200);assert.equal(called,1);
  assert.equal(r.headers.get('cache-control'),'no-store');assert.equal(r.headers.get('access-control-allow-origin'),null);
  const j=await r.json();assert.deepEqual(Object.keys(j.project).sort(),['fetchedAt','nextStep','source','status','title']);assert.equal(j.project.title,'LCARS Dashboard');assert.equal(j.project.status,'TESTSTATUS');assert.equal(j.project.nextStep,'Synthetischer Testschritt');assert.equal(j.project.fetchedAt,new Date(now).toISOString());assert.ok(!JSON.stringify(j).includes('DO_NOT_RETURN'));
});
for(const [name,req,settings,status,state] of [
 ['no auth',make(root,'GET',{}),env,401,'auth_required'],
 ['invalid auth',make(root,'GET',{Authorization:'Bearer '+'B'.repeat(43)}),env,401,'auth_required'],
 ['expired auth',make(),{...env,LCARS_CLIENT_EXPIRES_AT:'2026-12-13T11:00:00Z'},401,'auth_expired'],
 ['unconfigured',make(),{...env,NOTION_READ_TOKEN:''},503,'not_configured'],
 ['unknown path',make(root+'/other'),env,404,'not_found'],
 ['client query',make(root+'?page=other'),env,404,'not_found'],
 ['write method',make(root,'POST'),env,405,'method_not_allowed'],
 ['browser origin',make(root,'GET',{Authorization:'Bearer '+token,Origin:'https://panda.local'}),env,403,'native_only'],
 ['browser fetch metadata',make(root,'GET',{Authorization:'Bearer '+token,'Sec-Fetch-Site':'same-site'}),env,403,'native_only']
])test(name,async()=>{let called=0;const h=createHandler(()=>{called++;return never()},()=>now);const r=await h(req,settings);assert.equal(r.status,status);assert.deepEqual(await r.json(),{state});assert.equal(called,0)});
for(const [up,status,state] of [[401,401,'source_auth_required'],[403,403,'source_forbidden'],[404,403,'source_forbidden'],[429,503,'rate_limited'],[500,503,'source_unavailable']])
 test('upstream '+up,async()=>{const r=await createHandler(()=>upstream({secret:'DO_NOT_RETURN'},up),()=>now)(make(),env);assert.equal(r.status,status);assert.deepEqual(await r.json(),{state})});
test('network unavailable, no error detail',async()=>{const r=await createHandler(()=>{throw Error('DO_NOT_RETURN')},()=>now)(make(),env);assert.equal(r.status,503);assert.deepEqual(await r.json(),{state:'source_unavailable'})});
for(const [name,modify] of [
 ['wrong page',p=>p.id='other'],['archived',p=>p.archived=true],['wrong title',p=>p.properties.Projekt.title=[text('Another')]],
 ['oversize',p=>p.properties['Nächster Schritt'].rich_text=[text('x'.repeat(1201))]],['wrong field type',p=>p.properties.Status.type='formula'],
 ['rich mentions rejected',p=>p.properties['Nächster Schritt'].rich_text=[{type:'mention',plain_text:'hidden'}]]
])test(name,async()=>{const p=fixture();modify(p);const r=await createHandler(()=>upstream(p),()=>now)(make(),env);assert.equal(r.status,503);assert.deepEqual(await r.json(),{state:'source_unavailable'})});
test('empty approved fields returned explicitly',async()=>{const p=fixture();p.properties.Status.status=null;p.properties['Nächster Schritt'].rich_text=[];const r=await createHandler(()=>upstream(p),()=>now)(make(),env);assert.equal(r.status,200);const j=await r.json();assert.equal(j.project.status,'');assert.equal(j.project.nextStep,'')});
test('oversize upstream body rejected',async()=>{const p=fixture();p.extra='x'.repeat(70000);const r=await createHandler(()=>upstream(p),()=>now)(make(),env);assert.equal(r.status,503);assert.deepEqual(await r.json(),{state:'source_unavailable'})});
test('real data-source status type select',async()=>{const p=fixture();p.properties.Status={type:'select',select:{name:'Aktiv'}};const r=await createHandler(()=>upstream(p),()=>now)(make(),env);assert.equal(r.status,200);assert.equal((await r.json()).project.status,'Aktiv');assert.equal(r.headers.get('X-LCARS-Diagnostic'),null)});
test('diagnostic does not exist without a valid credential',async()=>{const r=await createHandler(never,()=>now)(make(root,'GET',{}),env);assert.equal(r.status,401);assert.equal(r.headers.get('X-LCARS-Diagnostic'),null)});
test('diagnostic distinguishes upstream HTTP and never exposes response details',async()=>{const r=await createHandler(()=>upstream({private:'DO_NOT_RETURN'},400),()=>now)(make(),env);assert.equal(r.status,503);assert.equal(r.headers.get('X-LCARS-Diagnostic'),'notion_http_400');assert.deepEqual(await r.json(),{state:'source_unavailable'})});
test('diagnostic distinguishes transport without leaking exception',async()=>{const r=await createHandler(()=>{throw Error('DO_NOT_RETURN')},()=>now)(make(),env);assert.equal(r.headers.get('X-LCARS-Diagnostic'),'notion_transport');assert.deepEqual(await r.json(),{state:'source_unavailable'})});
test('diagnostic distinguishes invalid title and next-step schema without field values',async()=>{for(const [code,modify] of [['title_schema',p=>delete p.properties.Projekt],['next_step_schema',p=>delete p.properties['Nächster Schritt']]]){const p=fixture();modify(p);const r=await createHandler(()=>upstream(p),()=>now)(make(),env);assert.equal(r.status,503);assert.equal(r.headers.get('X-LCARS-Diagnostic'),code);assert.deepEqual(await r.json(),{state:'source_unavailable'})}});
for(const status of [301,302,303,307,308])test('redirect '+status+' rejected without a second request',async()=>{
  let calls=0;const h=createHandler((url,options)=>{calls++;assert.equal(options.redirect,'manual');assert.equal(new URL(url).origin,'https://api.notion.com');return new Response(null,{status,headers:{Location:'https://outside.invalid/'}})},()=>now);
  const r=await h(make(),env);assert.equal(calls,1);assert.equal(r.status,503);assert.equal(r.headers.get('X-LCARS-Diagnostic'),'notion_http_'+status);assert.deepEqual(await r.json(),{state:'source_unavailable'});
});
