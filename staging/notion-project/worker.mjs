// PRIVATE STAGING PROTOTYPE. No deployment or production bindings in this folder.
const PAGE_ID = '3f2846ad-f710-81cd-8da5-cf82ce617922';
const SOURCE = 'https://app.notion.com/p/3f2846adf71081cd8da5cf82ce617922';
const ROUTE = '/v1/lcars-project';
const API_VERSION = '2026-12-01';
const FIELDS = ['Projekt', 'Status', 'Nächster Schritt'];
const MAX_UPSTREAM = 65536;

function reply(status, payload, diagnostic) {
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
  // Only a fixed diagnostic category for an authenticated native request. Never
  // include Notion response bodies, identifiers, exception messages or tokens.
  if(diagnostic)headers['X-LCARS-Diagnostic']=diagnostic;
  return new Response(JSON.stringify(payload), {
    status, headers
  });
}
const problem = (status, state, diagnostic) => reply(status, {state}, diagnostic);
function validDigest(s) { return typeof s === 'string' && /^[a-f0-9]{64}$/.test(s); }
async function authorized(token, expected) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !validDigest(expected)) return false;
  const a = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)));
  let changed = 0;
  for(let i=0;i<32;i++) changed |= a[i] ^ parseInt(expected.slice(i*2,i*2+2),16);
  return changed===0;
}
function clean(s, max) {
  if(typeof s !== 'string') throw Error('schema');
  // Display only the designated plain-text field; never return markup or link objects.
  const v=s.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g,' ').trim();
  if(v.length>max) throw Error('oversize');
  return v;
}
function rich(p, expected, max) {
  if(!p || p.type!==expected || !Array.isArray(p[expected]) ||
       p[expected].length>25 || p[expected].some(x=>x?.type!=='text'||typeof x.plain_text!=='string')) throw Error('schema');
  return clean(p[expected].map(v=>v.plain_text).join(''),max);
}
function readProject(page, now) {
  if(page?.object!=='page'||page.id!==PAGE_ID||page.archived||page.in_trash) throw Error('page_identity');
  const p=page.properties;
  let title;
  try{title=rich(p?.Projekt,'title',120);}catch{throw Error('title_schema');}
  if(title!=='LCARS Dashboard') throw Error('title_mismatch');
  const statusType=p?.Status?.type;
  if(!['select','status'].includes(statusType)) throw Error('status_schema');
  let status,nextStep;
  try{status=clean(p.Status[statusType]?.name??'',80);}catch{throw Error('status_schema');}
  try{nextStep=rich(p['Nächster Schritt'],'rich_text',1200);}catch{throw Error('next_step_schema');}
  return {state:'ok',project:{title,status,nextStep,source:SOURCE,fetchedAt:new Date(now).toISOString()}};
}
async function boundedJson(response) {
  if(!response.body||!/^application\/json\b/i.test(response.headers.get('content-type')??'')) throw Error('response');
  const reader=response.body.getReader(), chunks=[]; let size=0;
  try {
    for(;;){const {done,value}=await reader.read(); if(done)break;
      size+=value.byteLength;if(size>MAX_UPSTREAM){await reader.cancel();throw Error('size');}chunks.push(value);}
  } finally {reader.releaseLock();}
  const bytes=new Uint8Array(size); let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function createHandler(fetcher=fetch, now=()=>Date.now()) {
  return async function handle(req, env) {
    const url=new URL(req.url);
    if(url.pathname!==ROUTE||url.search) return problem(404,'not_found');
    if(req.method!=='GET') return problem(405,'method_not_allowed');
    if(req.headers.has('origin')||req.headers.has('sec-fetch-site')) return problem(403,'native_only');
    const expiry=Date.parse(env.LCARS_CLIENT_EXPIRES_AT??'');
    if(!validDigest(env.LCARS_CLIENT_SHA256)||!Number.isFinite(expiry)||typeof env.NOTION_READ_TOKEN!=='string'||!env.NOTION_READ_TOKEN)
      return problem(503,'not_configured');
    const auth=req.headers.get('authorization')??'';
    if(!auth.startsWith('Bearer ')||!(await authorized(auth.slice(7),env.LCARS_CLIENT_SHA256))) return problem(401,'auth_required');
    if(now()>=expiry) return problem(401,'auth_expired');
    // One fixed GET; no page ID, URL, property, query or upstream identity comes from the client.
    const upstream=new URL('https://api.notion.com/v1/pages/'+PAGE_ID);
    for(const field of FIELDS)upstream.searchParams.append('filter_properties',field);
    let r;
    try {
      // Older Workers compatibility dates reject redirect:'error' before the
      // request is sent. Manual never follows a redirect; all non-2xx responses
      // below are rejected, keeping the Notion bearer on the one fixed origin.
      r=await fetcher(upstream.href,{method:'GET',redirect:'manual',cache:'no-store',
        signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+env.NOTION_READ_TOKEN,'Notion-Version':API_VERSION,Accept:'application/json'}});
    } catch {return problem(503,'source_unavailable','notion_transport');}
    const httpCode=Number.isInteger(r.status)&&r.status>=100&&r.status<=599?'notion_http_'+r.status:'notion_http_other';
    if(r.status===401) return problem(401,'source_auth_required',httpCode);
    if(r.status===403||r.status===404) return problem(403,'source_forbidden',httpCode);
    if(r.status===429) return problem(503,'rate_limited',httpCode);
    if(!r.ok) return problem(503,'source_unavailable',httpCode);
    let data;
    try{data=await boundedJson(r);}catch{return problem(503,'source_unavailable','notion_json_or_size');}
    try{return reply(200,readProject(data,now()));}
    catch(error){const code=['page_identity','title_schema','title_mismatch','status_schema','next_step_schema'].includes(error?.message)?error.message:'notion_schema_other';return problem(503,'source_unavailable',code);}
  };
}
export default {fetch: createHandler()};
