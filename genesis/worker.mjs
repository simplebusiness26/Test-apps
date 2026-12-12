import {create,tick,summary} from './engine.mjs';
const HTML="<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"color-scheme\" content=\"dark\"><title>GENESIS — The living world</title><style>\n*{box-sizing:border-box}body{background:#101716;color:#e9efea;margin:0;font:15px system-ui,sans-serif}main{max-width:1120px;padding:24px;margin:auto}header{border-bottom:1px solid #35443c;padding:24px 0 32px}.eyebrow{font-size:11px;letter-spacing:.23em;color:#a6c6af}h1{font:500 clamp(45px,10vw,100px) Georgia,serif;letter-spacing:-.06em;margin:12px 0}h2{font:500 26px Georgia,serif}p{color:#abc0b3;line-height:1.5}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}.card{border:1px solid #35443c;background:#18221e;padding:18px;border-radius:14px}.number{font:40px Georgia,serif;margin:8px 0}.tag{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:#a4bca8}.feed article{padding:14px 0;border-bottom:1px solid #35443c}.feed small{color:#a4bca8}button{background:#c6e7ac;color:#152316;border:0;padding:12px 20px;border-radius:20px;font-weight:bold;cursor:pointer}.map{position:relative;min-height:200px;background:radial-gradient(ellipse at 25% 35%,#335744,transparent 56%),radial-gradient(ellipse at 75% 65%,#304c3b,transparent 48%),#142c2d;border:1px solid #38594c;border-radius:14px;padding:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-around;gap:10px}.map div{background:#13251f;border:1px solid #94b69c;border-radius:20px;padding:10px 14px}footer{margin:30px 0;color:#a4bca8;font-size:12px}details{border-bottom:1px solid #35443c;padding:12px 0}summary{cursor:pointer}#status{color:#d9b384}\n</style></head><body><main><header><div class=\"eyebrow\">WORLD OBSERVATORY / EXPERIMENT 001</div><h1>Genesis.</h1><p>A persistent simulated civilisation. No prescribed end state. Observe the choices, discoveries and institutions that emerge.</p><button id=\"refresh\">Refresh observation</button> <span id=\"status\" role=\"status\"></span></header><section><h2>World state</h2><div id=\"metrics\" class=\"grid\"></div></section><section><h2>Territories</h2><div id=\"map\" class=\"map\"></div><div id=\"settlements\" class=\"grid\" style=\"margin-top:14px\"></div></section><section><h2>Institutions & discoveries</h2><div id=\"society\" class=\"grid\"></div></section><section><h2>The Chronicle</h2><div class=\"feed\" id=\"chronicle\"></div></section><section><h2>Citizens</h2><div id=\"citizens\"></div></section><footer>Simulated events only. This version uses adaptive rule-based agents, not conscious entities or a live language model. One world step per scheduled hour.</footer></main><script>\nconst el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=String(value);if(cls)n.className=cls;return n};\nfunction card(label,value,extra){const n=el('div',undefined,'card');n.append(el('div',label,'tag'),el('div',value,'number'));if(extra)n.append(el('p',extra));return n}\nfunction clear(id){const n=document.getElementById(id);n.replaceChildren();return n}\nasync function load(){const status=document.getElementById('status');status.textContent='Reading world…';try{const r=await fetch('/api/world',{cache:'no-store'});if(!r.ok)throw Error('Unavailable');const w=await r.json();clear('metrics').append(card('World day',w.day),card('Living citizens',w.population),card('Institutions',w.institutions.length),card('Discoveries',w.discoveries.length));const map=clear('map'),s=clear('settlements');for(const t of w.settlements){map.append(el('div',t.name+' · '+t.population));s.append(card(t.name,t.population+' citizens','Wild food '+t.food+' · Wood '+t.wood+' · Farms '+t.plots+' · Workshops '+t.workshops))}clear('society').append(card('Discoveries',w.discoveries.length,w.discoveries.join(' · ')||'None yet'),card('Associations',w.institutions.length,w.institutions.map(x=>x.name+' ('+x.members.length+')').join(' · ')||'None yet'));const f=clear('chronicle');for(const e of w.history){const a=el('article');a.append(el('small','DAY '+e.day+' / '+e.kind.toUpperCase()),el('p',e.text));f.append(a)}const citizens=clear('citizens');for(const p of w.people){const d=el('details');d.append(el('summary',p.name+' · '+p.site+' · '+(p.alive?'Alive':'Deceased')),el('p','Health '+p.health+' · Energy '+p.energy+' · Food '+p.food));for(const m of p.memory)d.append(el('p','Day '+m.day+': '+m.action+' — '+m.result));citizens.append(d)}status.textContent='Observation updated.'}catch(e){status.textContent='The observatory could not reach the world. Try refreshing.'}}document.getElementById('refresh').addEventListener('click',load);load();\n</script></body></html>";

const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
const json=(data,status=200)=>Response.json(data,{status,headers});
export class World {
  constructor(ctx,env){this.ctx=ctx;this.env=env;}
  async fetch(request){
    const url=new URL(request.url);
    if(request.method==='GET'&&url.pathname==='/world'){
      const w=await this.ctx.storage.get('world');
      return json(summary(w??create()));
    }
    if(request.method==='POST'&&url.pathname==='/tick'){
      const {slot}=await request.json();
      if(!Number.isSafeInteger(slot)||slot<0)return json({error:'Invalid slot'},400);
      const result=await this.ctx.storage.transaction(async tx=>{
        const w=await tx.get('world')??create();
        if(w.lastSlot!==null&&slot<=w.lastSlot)return {day:w.day,advanced:false};
        tick(w,slot);
        await tx.put('world',w);
        return {day:w.day,advanced:true};
      });
      return json(result);
    }
    return json({error:'Not found'},404);
  }
}
export default {
  async fetch(request,env){
    const u=new URL(request.url);
    if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'Read-only observatory'},405);
    if(u.pathname==='/')return new Response(request.method==='HEAD'?null:HTML,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
    if(u.pathname==='/health')return json({ok:true,version:1,engine:'adaptive-rule-based'});
    if(u.pathname==='/api/world')return env.GENESIS_WORLD.get(env.GENESIS_WORLD.idFromName('genesis-001')).fetch('https://internal/world');
    return json({error:'Not found'},404);
  },
  async scheduled(event,env){
    const slot=Math.floor(event.scheduledTime/3600000);
    const r=await env.GENESIS_WORLD.get(env.GENESIS_WORLD.idFromName('genesis-001')).fetch('https://internal/tick',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slot})});
    if(!r.ok)throw Error('Genesis tick failed: '+r.status);
  }
};
