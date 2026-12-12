// Each citizen learns a separate action value in each of four contexts.
// No inference requests, executable model output or user-supplied actions.
export function select(w,p,scores,random){
  const context=(p.food<4?1:0)+(p.energy<35?2:0)
  p.values??={}
  const row=p.values[context]??={}
  const options=Object.keys(scores).filter(a=>{
    if(a==='craft')return p.wood>=2 && p.goods<30
    if(a==='trade')return p.goods>0 && w.people.some(q=>q!==p&&q.alive&&q.site===p.site&&q.food>=3&&q.goods<2)
    if(a==='organise')return p.food>=3
    if(a==='migrate'||a==='research')return p.food>=2
    if(a==='forage')return w.sites[p.site].food>0
    return true
  })
  const ranked=options.map(action=>{
    const prior=scores[action]+random(w)*2.5
    return {action,prior,score:prior+3*(row[action]??0)}
  })
  const best=key=>ranked.reduce((a,b)=>a[key]>=b[key]?a:b)
  const base=best('prior').action
  const explore=random(w)<.07
  const action=explore?options[Math.floor(random(w)*options.length)]:best('score').action
  return {action,context,mode:explore?'explore':base===action?'agree':'learned',food:p.food,energy:p.energy}
}
export function learn(p,d,reward){
  const row=p.values[d.context]
  const old=row[d.action]??0
  const food=Math.min(6,p.food)-Math.min(6,d.food)
  const energy=Math.min(50,p.energy)-Math.min(50,d.energy)
  const outcome=Math.max(-1,Math.min(1,reward*2+food*.2+energy*.02))
  row[d.action]=Math.round((old+.2*(outcome-old))*1000)/1000
}
