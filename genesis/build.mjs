import {readFileSync as read,writeFileSync as write} from 'node:fs'
const page=read('view.html','utf8')
const local=['policy','engine'].map(name=>read(name+'.mjs','utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
write('Genesis.html',page.replace('// SOURCE',local+'\n'+`
$('kind').textContent='LOCAL SIMULATION'
$('note').textContent='Independent preview · Starts on day 30. Reopening restarts the simulation. Learned choices differ from the original rule ranking.'
let state=create()
function step(n){while(n--)tick(state);world=summary(state);paint()}
const play=button('controls','▶ Play',()=>{if(timer){clearInterval(timer);timer=null;play.textContent='▶ Play'}else{timer=setInterval(()=>step(1),1200);play.textContent='Pause'}})
button('controls','+1 day',()=>step(1))
button('controls','+30 days',()=>step(30))
button('controls','Reset',()=>{if(timer)play.click();state=create();site=0;step(0)})
step(30)
`))
write('page.mjs','export default '+JSON.stringify(page.replace('// SOURCE',`
$('kind').textContent='SHARED WORLD'
async function refresh(){
 try{
 const r=await fetch('/api/world',{cache:'no-store'})
 if(!r.ok)throw Error()
 world=await r.json();paint()
 $('note').textContent=world.lastSlot==null?'Waiting for first scheduled tick':'Last scheduled hour · '+new Date(world.lastSlot*3600000).toISOString()
 }catch{$('note').textContent='Refresh failed. Please try again.'}
}
button('controls','Refresh',refresh);refresh()
`))+';\n')
