import test from 'node:test';
import assert from 'node:assert/strict';
import {createProjectUI} from '../Assets/Web/project-ui.mjs';
const now=Date.parse('2026-12-13T12:00:00Z');
function harness(connected=true){
  const listeners=new Set(), sent=[], states=[], title={},status={},nextStep={},source={};
  const bridge={postMessage:m=>sent.push(m),addEventListener:(t,f)=>listeners.add(f),removeEventListener:(t,f)=>listeners.delete(f)};
  const ui=createProjectUI({bridge:connected?bridge:null,title,status,nextStep,source,onState:s=>states.push(s),now:()=>now,timeoutMs:15});
  const result=(state='ok',project={title:'LCARS Dashboard',status:'SYNTHETIC',nextStep:'<img src=x onerror=alert(1)>',source:'https://app.notion.com/p/11111111111111111111111111111111',fetchedAt:new Date(now).toISOString()},id=sent.at(-1)?.id)=>{for(const f of listeners)f({data:{type:'notionProjectResult',id,state,project}})};
  return {ui,sent,states,title,status,nextStep,source,result};
}
test('fixed request, literal text and source',()=>{const h=harness();h.ui.enter();assert.deepEqual(Object.keys(h.sent[0]).sort(),['id','type']);assert.equal(h.sent[0].type,'notionProjectRead');h.result();assert.equal(h.status.textContent,'SYNTHETIC');assert.equal(h.nextStep.textContent,'<img src=x onerror=alert(1)>');assert.equal(h.source.title,'https://app.notion.com/p/11111111111111111111111111111111');h.ui.dispose()});
for(const s of ['auth_required','auth_expired','source_auth_required','forbidden','offline','unavailable'])test('clears old data for '+s,()=>{const h=harness();h.ui.enter();h.result();h.ui.enter();h.result(s);assert.equal(h.states.at(-1),s);assert.equal(h.nextStep.textContent,'Kein bestätigter Projektabruf');assert.equal(h.source.title,'');h.ui.dispose()});
test('wrong id and late response cannot populate after navigation',()=>{const h=harness();h.ui.enter();const id=h.sent[0].id;h.ui.leave();h.result('ok',undefined,id);assert.equal(h.states.at(-1),'cancelled');h.ui.enter();h.result('ok',undefined,id);assert.equal(h.states.at(-1),'waiting');h.result();assert.equal(h.states.at(-1),'ok');h.ui.dispose()});
test('reject wrong source',()=>{const h=harness();h.ui.enter();h.result('ok',{title:'LCARS Dashboard',status:'X',nextStep:'X',source:'https://evil.invalid',fetchedAt:new Date(now).toISOString()});assert.equal(h.states.at(-1),'invalid_response');h.ui.dispose()});
test('reject stale timestamp',()=>{const h=harness();h.ui.enter();h.result('ok',{title:'LCARS Dashboard',status:'X',nextStep:'X',source:'https://app.notion.com/p/11111111111111111111111111111111',fetchedAt:new Date(now-9999999).toISOString()});assert.equal(h.states.at(-1),'invalid_response');h.ui.dispose()});
test('no native bridge does not fabricate data',()=>{const h=harness(false);h.ui.enter();assert.equal(h.states.at(-1),'not_configured');assert.equal(h.sent.length,0);h.ui.dispose()});
test('timeout offline and no repeat',async()=>{const h=harness();h.ui.enter();await new Promise(r=>setTimeout(r,30));assert.equal(h.states.at(-1),'offline');assert.equal(h.sent.length,1);h.ui.dispose()});
