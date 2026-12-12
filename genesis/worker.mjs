import {create,tick,summary} from './engine.mjs';
import HTML from './page.mjs';

const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'};
const json=(data,status=200)=>Response.json(data,{status,headers});
export class World {
  constructor(ctx,env){this.ctx=ctx;this.env=env;}
  async ensureClock(){
    const db=this.ctx.storage
    if(await db.getAlarm()===null){
      const w=await db.get('world')
      await db.setAlarm(Math.max(Date.now()+1000,w?.nextDue??Date.now()+30000))
    }
  }
  async alarm(){
    const db=this.ctx.storage
    // Pre-arm recovery before attempting the state transaction.
    await db.setAlarm(Date.now()+300000)
    const next=await db.transaction(async tx=>{
      const w=await tx.get('world')??create()
      const now=Date.now()
      if(w.nextDue>now)return w.nextDue
      tick(w,now)
      // Two short commissioning intervals, then one hour per simulated day.
      w.nextDue=now+(w.day===1?60000:3600000)
      await tx.put('world',w)
      return w.nextDue
    })
    await db.setAlarm(next)
  }
  async fetch(request){
    if(request.method!=='GET'||new URL(request.url).pathname!=='/world')return json({error:'Not found'},404)
    await this.ensureClock()
    const w=await this.ctx.storage.get('world')??create()
    return json({...summary(w),nextDue:await this.ctx.storage.getAlarm(),clock:'alarm-v1'})
  }
}
export default {
  async fetch(request,env){
    const u=new URL(request.url);
    if(request.method!=='GET'&&request.method!=='HEAD')return json({error:'Read-only observatory'},405);
    if(u.pathname==='/')return new Response(request.method==='HEAD'?null:HTML,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
    if(u.pathname==='/health')return json({ok:true,version:3,engine:'contextual-bandit'});
    if(u.pathname==='/api/world')return env.GENESIS_WORLD.get(env.GENESIS_WORLD.idFromName('genesis-001')).fetch('https://internal/world');
    return json({error:'Not found'},404);
  }
};
