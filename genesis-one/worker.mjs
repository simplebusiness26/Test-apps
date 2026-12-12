import {upgrade as installCreative,supply as maintainNecessities,version as creativeVersion} from './creative.mjs';
import {create,advance,decide,reserve,prompt} from './world.mjs';
import {GEMMA,BACKUP,MAX_BYTES,failure,fingerprint,infer} from './inference.mjs';
import {ONE_NEURONS,OTHER_APPS_RESERVE,MIN,dayOf,midnight,ceiling,settled,remaining,interval,setSpend} from './budget.mjs';
const HTML="<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Genesis: One</title><style>body{margin:0;background:#0b2027;color:#f3edda;font:16px system-ui}main{max-width:820px;margin:auto;padding:20px}h1{font:48px Georgia;margin:8px 0}small{color:#a8c5bc}canvas{width:100%;border-radius:18px;background:#163b49}section{border-top:1px solid #37535a;padding:14px 0}p{line-height:1.5}strong{color:#fbd58c}#journal{max-height:260px;overflow:auto}button{background:#fbd58c;color:#142b2b;border:0;border-radius:20px;padding:10px 18px} </style><main><small>GENESIS / EXPERIMENT 002</small><h1>One.</h1><p id=\"status\">Connecting to the world...</p><canvas id=\"map\" width=\"720\" height=\"430\" aria-label=\"Live world position and terrain\"></canvas><small>Stylised terrain · movement interpolated from saved actions</small><section><h2 id=\"name\">Inhabitant</h2><p id=\"goal\"></p><p id=\"needs\"></p><p id=\"action\"></p></section><section><h2>Field journal</h2><div id=\"journal\"></div></section><section id=\"creative\" hidden><h2>Creative life</h2><p id=\"modules\"></p><h3>Elias’s diary</h3><div id=\"diary\"></div><h3>Creations</h3><div id=\"creations\"></div><h3>Requests for his world</h3><div id=\"requests\"></div></section><small id=\"clock\"></small></main><script>\nconst $=id=>document.getElementById(id),c=$('map'),g=c.getContext('2d');let w=null,offset=0;\nconst project=(x,y)=>[360+(x-y)*4.1,30+(x+y)*1.95];\nfunction draw(){g.fillStyle='#17434e';g.fillRect(0,0,720,430);const corners=[[5,5],[95,5],[95,95],[5,95]].map(v=>project(...v));g.beginPath();corners.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fillStyle='#b0a877';g.fill();g.strokeStyle='#e2d39e';g.lineWidth=9;g.stroke();if(!w)return;\nconst n=Date.now()+offset;let x=w.x,y=w.y;const a=w.pending;if(a?.action==='move'){const t=Math.max(0,Math.min(1,(n-a.start)/(a.end-a.start)));x=a.fromX+(a.toX-a.fromX)*t;y=a.fromY+(a.toY-a.fromY)*t;}\nfor(const s of w.resources){const [x,y]=project(s.x,s.y);g.fillStyle=s.water?'#2a829b':'#466b47';g.beginPath();g.ellipse(x,y,30,13,0,0,7);g.fill();g.fillStyle='#102f30';g.font='15px system-ui';g.fillText(s.id,x-22,y+30);for(let i=0;i<Math.min(7,s.wood);i++){const a=i*2.4,xx=x+Math.cos(a)*25,yy=y+Math.sin(a)*12;g.fillStyle='#25583d';g.beginPath();g.moveTo(xx,yy-25);g.lineTo(xx-10,yy);g.lineTo(xx+10,yy);g.fill();}}\nfor(const b of w.structures){const s=w.resources.find(x=>x.id===b.site);const [x,y]=project(s.x,s.y);g.fillStyle='#895b42';g.fillRect(x+20,y-18,20,16);g.fillStyle='#653d31';g.beginPath();g.moveTo(x+16,y-18);g.lineTo(x+30,y-30);g.lineTo(x+44,y-18);g.fill();}\nconst [px,py]=project(x,y);g.fillStyle='#26342d';g.beginPath();g.ellipse(px,py+4,8,4,0,0,7);g.fill();g.fillStyle='#f7d58d';g.fillRect(px-4,py-17,8,19);g.beginPath();g.arc(px,py-21,6,0,7);g.fill();g.font='14px system-ui';g.fillStyle='#fff5d8';g.fillText(w.name||'Inhabitant',px+10,py-16);requestAnimationFrame(draw);}\nfunction showEntries(id,rows){const root=$(id);root.replaceChildren();for(const entry of rows.slice().reverse()){const article=document.createElement('article'),title=document.createElement('h4'),time=document.createElement('small');title.textContent=entry.title;time.textContent=new Date(entry.at).toLocaleString()+(entry.status?' · '+entry.status:'');article.append(title,time);if(entry.kind==='create_art'){const canvas=document.createElement('canvas');canvas.width=400;canvas.height=400;const ctx=canvas.getContext('2d'),a=entry.content;ctx.scale(4,4);ctx.fillStyle=a.background;ctx.fillRect(0,0,100,100);for(const shape of a.shapes){ctx.fillStyle=shape.color;ctx.strokeStyle=shape.color;if(shape.type==='circle'){ctx.beginPath();ctx.arc(shape.x,shape.y,shape.r,0,Math.PI*2);ctx.fill()}else if(shape.type==='rect')ctx.fillRect(shape.x,shape.y,shape.w,shape.h);else if(shape.type==='line'){ctx.lineWidth=shape.width;ctx.beginPath();ctx.moveTo(shape.x,shape.y);ctx.lineTo(shape.x2,shape.y2);ctx.stroke()}}article.append(canvas)}else{const content=document.createElement(entry.kind==='create_code'?'pre':'p');content.textContent=entry.content;content.style.whiteSpace='pre-wrap';content.style.overflowWrap='anywhere';article.append(content)}root.append(article)}if(!rows.length)root.textContent='Nothing created yet.'}\nfunction creativeView(w){if(!w.creative)return;$('creative').hidden=false;$('modules').textContent='Basic necessities provided · '+w.creative.modules.map(m=>m.id).join(' · ');showEntries('diary',w.creative.diary);showEntries('creations',w.creative.artifacts);showEntries('requests',w.creative.requests);}\nasync function refresh(){try{const r=await fetch('/api/world',{cache:'no-store'});if(!r.ok)throw Error();const first=!w;w=await r.json();offset=w.serverTime-Date.now();$('status').textContent=w.status;$('name').textContent=w.name||'Unnamed inhabitant';$('goal').textContent=w.goal?'Chosen goal: '+w.goal:'No goal chosen yet';$('needs').textContent='Food '+w.food+' · Water '+w.water+' · Wood '+w.wood+' · Energy '+Math.round(w.energy)+'% · Hunger '+Math.round(w.hunger)+'% · Thirst '+Math.round(w.thirst)+'%';$('action').textContent=w.pending?'Current activity: '+w.pending.action:'No current activity';$('journal').replaceChildren(...w.journal.slice().reverse().map(e=>{const p=document.createElement('p');p.textContent=new Date(e.at).toLocaleTimeString()+' · '+e.text;return p}));$('clock').textContent='Model calls today: '+w.attempts+(w.budget?' · Genesis compute: '+w.budget.used.toFixed(1)+' neurons':'')+' · Next wake '+new Date(w.nextDue).toLocaleString();creativeView(w);if(first)draw();}catch{$('status').textContent='Connection unavailable; showing last saved view.'}}refresh();setInterval(refresh,15000);\n</script></html>";
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const REV='one-creative-candidate-v1';
const RETRY_CEILING=20*MIN;
function accountSample(env){try{return JSON.parse(env.AI_QUOTA_SNAPSHOT??'null');}catch{return null;}}
const USAGE_QUERY='query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){aiInferenceAdaptiveGroups(limit:200,filter:{date:$d}){sum{totalNeurons}}}}}';
async function liveSample(db,env,now){
 const seed=accountSample(env);
 if(!env.GENESIS_ANALYTICS_READ||!/^[a-f0-9]{32}$/.test(env.GENESIS_AI_ACCOUNT??''))return seed;
 const last=await db.get('account-quota');
 if(last?.day===dayOf(now)&&now-last.checkedAt<5*MIN)return last.sample??seed;
 let sample;
 try{
  const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),headers:{Authorization:'Bearer '+env.GENESIS_ANALYTICS_READ,'Content-Type':'application/json'},body:JSON.stringify({query:USAGE_QUERY,variables:{a:env.GENESIS_AI_ACCOUNT,d:dayOf(now)}})});
  const x=await r.json(),rows=x.data?.viewer?.accounts?.[0]?.aiInferenceAdaptiveGroups;
  if(r.ok&&!x.errors?.length&&Array.isArray(rows)&&rows.length<200&&rows.every(v=>Number.isFinite(v.sum?.totalNeurons)&&v.sum.totalNeurons>=0))
   sample={day:dayOf(now),at:now,used:rows.reduce((n,v)=>n+v.sum.totalNeurons,0),oneUsed:(await db.get('world'))?.budget?.used??0};
 }catch{}
 const result=sample??last?.sample??seed;
 await db.put('account-quota',{day:dayOf(now),checkedAt:now,sample:result});
 return result;
}
const audit=(w,o)=>{w.inferenceAudit=[...(w.inferenceAudit??[]).slice(-15),o];};
export class One {
 constructor(ctx,env){this.db=ctx.storage;this.env=env;}
 async fetch(req){
  if(req.method==='POST'&&new URL(req.url).pathname==='/commission'){await this.commission();return json({ok:true});}
  if(req.method!=='GET')return json({error:'Read-only'},405);
  const now=Date.now();
  const w=await this.db.get('world');
  if(!w)return json({...create(now),status:'Awaiting authorised commissioning',serverTime:now});
  const copy=advance(structuredClone(w),now);delete copy.lease;delete copy.memory;if(copy.pending)delete copy.pending.content;
  return json({...copy,serverTime:now});
 }
 async alarm(){
  const db=this.db,now=Date.now();
  const shared=await liveSample(db,this.env,now);
  const job=await db.transaction(async tx=>{
   const w=await tx.get('world');if(!w)return null;
   advance(w,now);
   const save=async(t,status)=>{w.nextDue=Math.max(now+1000,t);if(status)w.status=status;await tx.put('world',w);await tx.setAlarm(w.nextDue);return null;};
   if(w.pending)return save(w.pending.end);
   if(w.lease?.until>now)return save(w.lease.until,'Waiting for in-flight inference');
   if(this.env.CREATIVE_ENABLED==='1'&&!w.creative){
    if(w.lease)w.lease=null; // Expired lease; no active call may be committed after this boundary.
    const backupKey='checkpoint:pre-creative-v'+creativeVersion;
    if(await tx.get(backupKey))return save(now+RETRY_CEILING,'Creative migration blocked: existing checkpoint requires review');
    const backup=structuredClone(w);
    try{installCreative(w,now);}catch{return save(now+RETRY_CEILING,'Creative migration blocked: continuity check failed');}
    await tx.put(backupKey,backup);
    maintainNecessities(w);
    await tx.put('world',w);
   }
   if(this.env.INFERENCE_ENABLED!=='1'||!this.env.AI)return save(now+RETRY_CEILING,'Inference disabled');
   const day=dayOf(now);
   if(w.throttledUntil>now)return save(w.throttledUntil,'Paused at the account inference limit');
   if(w.budget?.day!==day){
    const old=w.day===day?(w.reservedNeurons??(w.attempts??0)*53):0;
    w.budget={day,used:old,avg:0,measured:0};
   }
   const legacy=!w.legacyDiagnostic&&!w.successfulDecisions;
   const model=legacy?GEMMA:([GEMMA,BACKUP].includes(w.activeModel)?w.activeModel:((w.errorsInRow??0)>=2?BACKUP:GEMMA));
   const messages=prompt(w,legacy),bytes=new TextEncoder().encode(JSON.stringify(messages)).length;
   if(bytes>MAX_BYTES)return save(now+RETRY_CEILING,'Saved context exceeds the safe inference size');
   const hold=ceiling(model,bytes,legacy?384:undefined);
   if(remaining(w.budget,shared,now)<hold)return save(midnight(now)+10000,'Paused to protect the daily shared quota');
   if(!reserve(w,now))return save(now+RETRY_CEILING,'Waiting for in-flight inference');
   w.budget=setSpend(w.budget,hold);
   w.status='Requesting model decision';w.nextDue=w.lease.until;
   await tx.put('world',w);await tx.setAlarm(w.nextDue);
   return {id:w.lease.id,messages,model,legacy,memory:w.memory??'',at:now,day,hold};
  });
  if(!job)return;
  const memoryIn=await fingerprint(job.memory);
  let outcome,issue;
  try{outcome=await infer(this.env.AI,job);issue=outcome.issue;}catch(e){issue=failure(e);}
  const memoryOut=outcome?.decision?await fingerprint(outcome.decision.memory?.trim().slice(0,600)||job.memory):null;
  await db.transaction(async tx=>{
   const w=await tx.get('world');if(w?.lease?.id!==job.id)return;
   const at=Date.now();advance(w,at);w.lease=null;
   const meter=settled(job.model,outcome?.usage,job.hold);
   if(w.budget?.day===job.day){
    w.budget=setSpend(w.budget,meter.neurons-job.hold);
    if(meter.source==='provider_tokens'){
     w.budget.measured=(w.budget.measured??0)+1;
     w.budget.avg=w.budget.avg?w.budget.avg*.75+meter.neurons*.25:meter.neurons;
    }
   }
   w.sharedTelemetryFresh=!!(shared&&shared.day===dayOf(at)&&at-shared.at<=15*MIN);
   const cadence=interval(w.budget,shared,at,job.hold);
   let accepted=false;
   if(outcome?.decision){
    try{
     if(!w.name&&!outcome.decision.name?.trim()||!w.goal&&!outcome.decision.goal?.trim()||!w.memory&&!outcome.decision.memory?.trim())throw Error('Missing identity or memory');
     decide(w,outcome.decision,at,cadence);
     w.successfulDecisions=(w.successfulDecisions??0)+1;
     w.activeModel=job.model;w.errorsInRow=0;w.nextDue=w.pending.end;accepted=true;
    }catch(e){issue={stage:'validate',code:e.message==='Unavailable action'?'unavailable_action':e.message==='Invalid destination'?'invalid_destination':e.message==='Missing identity or memory'?'missing_identity_or_memory':'invalid_action'};}
   }
   if(job.legacy)w.legacyDiagnostic={at,result:accepted?'accepted':issue};
   if(!accepted){
    w.errorsInRow=(w.errorsInRow??0)+(job.legacy?0:1);
    if(!job.legacy&&w.errorsInRow>=2)w.activeModel=job.model===GEMMA?BACKUP:GEMMA;
    if(issue?.code==='quota'||issue?.code==='billing')w.throttledUntil=midnight(at)+10000;
    w.status=w.throttledUntil>at?'Paused at the account inference limit':'Model decision not usable; will retry';
    w.nextDue=w.throttledUntil>at?w.throttledUntil:at+(job.legacy?MIN:Math.min(RETRY_CEILING,MIN*2**Math.min(w.errorsInRow,5)));
   }
   audit(w,{call:job.id,trigger:'durable_object_alarm',startedAt:job.at,at,model:job.model,legacy:job.legacy,meter,
      ...(accepted?{action:w.pending.action,target:w.pending.target||null,memoryIn,memoryOut,usage:outcome.usage}:{error:issue,usage:outcome?.usage??{}})});
   await tx.put('world',w);await tx.setAlarm(w.nextDue);
  });
 }
 async commission(){const now=Date.now();await this.db.transaction(async tx=>{if(!(await tx.get('world'))){await tx.put('world',create(now));await tx.setAlarm(now+1000);}});}
}
export default {async fetch(req,env){const p=new URL(req.url).pathname;
 if(p==='/internal/commission'&&req.method==='POST'){
 const expiry=Number(env.COMMISSION_UNTIL);const token=req.headers.get('Authorization')?.replace(/^Bearer /,'')??'';
 if(!env.COMMISSION_HASH||!Number.isFinite(expiry)||Date.now()>expiry||!/^[a-f0-9]{64}$/.test(token))return json({error:'Not found'},404);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
 if(hash!==env.COMMISSION_HASH)return json({error:'Not found'},404);
 return env.ONE.get(env.ONE.idFromName('one-001')).fetch('https://internal/commission',{method:'POST'});
 }
 if(!['GET','HEAD'].includes(req.method))return json({error:'Read-only'},405);
 if(p==='/health')return json({ok:true,experiment:'genesis-one',model:GEMMA,fallback:BACKUP,revision:REV,creativeEnabled:env.CREATIVE_ENABLED==='1',dailyGenesisNeuronShare:ONE_NEURONS,protectedOtherAppsNeurons:OTHER_APPS_RESERVE,inferenceEnabled:env.INFERENCE_ENABLED==='1'});
 if(p==='/')return new Response(req.method==='HEAD'?null:HTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"}});
 if(p==='/api/world')return env.ONE.get(env.ONE.idFromName('one-001')).fetch(req);
 return json({error:'Not found'},404);
 },async scheduled(event,env){const r=await env.ONE.get(env.ONE.idFromName('one-001')).fetch('https://internal/commission',{method:'POST'});if(!r.ok)throw Error('Commissioning failed');}};

