import {create,tick,summary} from './engine.mjs';
import HTML from './page.mjs';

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
    if(u.pathname==='/health')return json({ok:true,version:2,engine:'contextual-bandit'});
    if(u.pathname==='/api/world')return env.GENESIS_WORLD.get(env.GENESIS_WORLD.idFromName('genesis-001')).fetch('https://internal/world');
    return json({error:'Not found'},404);
  },
  async scheduled(event,env){
    const slot=Math.floor(event.scheduledTime/3600000);
    const r=await env.GENESIS_WORLD.get(env.GENESIS_WORLD.idFromName('genesis-001')).fetch('https://internal/tick',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slot})});
    if(!r.ok)throw Error('Genesis tick failed: '+r.status);
  }
};
