import {create,advance,decide,reserve,prompt} from './world.mjs';
const HTML="<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Genesis: One</title><style>body{margin:0;background:#0b2027;color:#f3edda;font:16px system-ui}main{max-width:820px;margin:auto;padding:20px}h1{font:48px Georgia;margin:8px 0}small{color:#a8c5bc}canvas{width:100%;border-radius:18px;background:#163b49}section{border-top:1px solid #37535a;padding:14px 0}p{line-height:1.5}strong{color:#fbd58c}#journal{max-height:260px;overflow:auto}button{background:#fbd58c;color:#142b2b;border:0;border-radius:20px;padding:10px 18px} </style><main><small>GENESIS / EXPERIMENT 002</small><h1>One.</h1><p id=\"status\">Connecting to the world...</p><canvas id=\"map\" width=\"720\" height=\"430\" aria-label=\"Live world position and terrain\"></canvas><small>Stylised terrain · movement interpolated from saved actions</small><section><h2 id=\"name\">Inhabitant</h2><p id=\"goal\"></p><p id=\"needs\"></p><p id=\"action\"></p></section><section><h2>Field journal</h2><div id=\"journal\"></div></section><small id=\"clock\"></small></main><script>\nconst $=id=>document.getElementById(id),c=$('map'),g=c.getContext('2d');let w=null,offset=0;\nconst project=(x,y)=>[360+(x-y)*4.1,30+(x+y)*1.95];\nfunction draw(){g.fillStyle='#17434e';g.fillRect(0,0,720,430);const corners=[[5,5],[95,5],[95,95],[5,95]].map(v=>project(...v));g.beginPath();corners.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fillStyle='#b0a877';g.fill();g.strokeStyle='#e2d39e';g.lineWidth=9;g.stroke();if(!w)return;\nconst n=Date.now()+offset;let x=w.x,y=w.y;const a=w.pending;if(a?.action==='move'){const t=Math.max(0,Math.min(1,(n-a.start)/(a.end-a.start)));x=a.fromX+(a.toX-a.fromX)*t;y=a.fromY+(a.toY-a.fromY)*t;}\nfor(const s of w.resources){const [x,y]=project(s.x,s.y);g.fillStyle=s.water?'#2a829b':'#466b47';g.beginPath();g.ellipse(x,y,30,13,0,0,7);g.fill();g.fillStyle='#102f30';g.font='15px system-ui';g.fillText(s.id,x-22,y+30);for(let i=0;i<Math.min(7,s.wood);i++){const a=i*2.4,xx=x+Math.cos(a)*25,yy=y+Math.sin(a)*12;g.fillStyle='#25583d';g.beginPath();g.moveTo(xx,yy-25);g.lineTo(xx-10,yy);g.lineTo(xx+10,yy);g.fill();}}\nfor(const b of w.structures){const s=w.resources.find(x=>x.id===b.site);const [x,y]=project(s.x,s.y);g.fillStyle='#895b42';g.fillRect(x+20,y-18,20,16);g.fillStyle='#653d31';g.beginPath();g.moveTo(x+16,y-18);g.lineTo(x+30,y-30);g.lineTo(x+44,y-18);g.fill();}\nconst [px,py]=project(x,y);g.fillStyle='#26342d';g.beginPath();g.ellipse(px,py+4,8,4,0,0,7);g.fill();g.fillStyle='#f7d58d';g.fillRect(px-4,py-17,8,19);g.beginPath();g.arc(px,py-21,6,0,7);g.fill();g.font='14px system-ui';g.fillStyle='#fff5d8';g.fillText(w.name||'Inhabitant',px+10,py-16);requestAnimationFrame(draw);}\nasync function refresh(){try{const r=await fetch('/api/world',{cache:'no-store'});if(!r.ok)throw Error();const first=!w;w=await r.json();offset=w.serverTime-Date.now();$('status').textContent=w.status;$('name').textContent=w.name||'Unnamed inhabitant';$('goal').textContent=w.goal?'Chosen goal: '+w.goal:'No goal chosen yet';$('needs').textContent='Food '+w.food+' · Water '+w.water+' · Wood '+w.wood+' · Energy '+Math.round(w.energy)+'% · Hunger '+Math.round(w.hunger)+'% · Thirst '+Math.round(w.thirst)+'%';$('action').textContent=w.pending?'Current activity: '+w.pending.action:'No current activity';$('journal').replaceChildren(...w.journal.slice().reverse().map(e=>{const p=document.createElement('p');p.textContent=new Date(e.at).toLocaleTimeString()+' · '+e.text;return p}));$('clock').textContent='Model calls today: '+w.attempts+' · Next wake '+new Date(w.nextDue).toLocaleString();if(first)draw();}catch{$('status').textContent='Connection unavailable; showing last saved view.'}}refresh();setInterval(refresh,15000);\n</script></html>";
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const MODEL='@cf/google/gemma-4-26b-a4b-it';
const SLOT=900000;
export class One {
 constructor(ctx,env){this.db=ctx.storage;this.env=env;}
 async fetch(req){
  if(req.method==='POST'&&new URL(req.url).pathname==='/commission'){await this.commission();return json({ok:true});}
  if(req.method!=='GET')return json({error:'Read-only'},405);
  const now=Date.now();
  const w=await this.db.get('world');
  if(!w)return json({...create(now),status:'Awaiting authorised commissioning',serverTime:now});
  const copy=advance(structuredClone(w),now);delete copy.lease;delete copy.memory;
  return json({...copy,serverTime:now});
 }
 async alarm(){
  const db=this.db,now=Date.now();
  await db.setAlarm(now+180000);
  const job=await db.transaction(async tx=>{
   const w=await tx.get('world')??create(now);advance(w,now);
   if(w.pending){w.nextDue=w.pending.end;await tx.put('world',w);return {next:w.nextDue};}
   if(this.env.INFERENCE_ENABLED!=='1'||!this.env.AI){w.status='Inference disabled: awaiting free-plan verification';w.nextDue=now+SLOT;await tx.put('world',w);return {next:w.nextDue};}
   if(!reserve(w,now,24)){w.status='Waiting for quota or previous inference';w.nextDue=now+SLOT;await tx.put('world',w);return {next:w.nextDue};}
   w.status='Requesting model decision';w.nextDue=now+SLOT;
   await tx.put('world',w);return {id:w.lease.id,messages:prompt(w),next:w.nextDue};
  });
  if(!job.id){await db.setAlarm(job.next);return;}
  let decision=null,error='Model unavailable or invalid response';
  try{
   if(new TextEncoder().encode(JSON.stringify(job.messages)).length>4000)throw Error('Context limit');
   const response=await this.env.AI.run(MODEL,{messages:job.messages,max_completion_tokens:384,temperature:0.7,response_format:{type:'json_object'}});
   const raw=response.response??response.choices?.[0]?.message?.content;
   decision=typeof raw==='string'?JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g,'')):raw;
  }catch{}
  const next=await db.transaction(async tx=>{
   const w=await tx.get('world');if(w.lease?.id!==job.id)return w.nextDue;
   const at=Date.now();advance(w,at);w.lease=null;
   try{if(!decision)throw Error();decide(w,decision,at);w.nextDue=w.pending.end;}
   catch{w.status=error;w.nextDue=at+SLOT;}
   await tx.put('world',w);return w.nextDue;
  });await db.setAlarm(next);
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
 if(p==='/health')return json({ok:true,experiment:'genesis-one',model:MODEL,inferenceEnabled:env.INFERENCE_ENABLED==='1'});
 if(p==='/')return new Response(req.method==='HEAD'?null:HTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"}});
 if(p==='/api/world')return env.ONE.get(env.ONE.idFromName('one-001')).fetch(req);
 return json({error:'Not found'},404);
 },async scheduled(event,env){const r=await env.ONE.get(env.ONE.idFromName('one-001')).fetch('https://internal/commission',{method:'POST'});if(!r.ok)throw Error('Commissioning failed');}};
