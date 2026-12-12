import test from 'node:test';
import assert from 'node:assert/strict';
import {create,advance,decide,prompt} from './world.mjs';
import {upgrade,supply} from './creative.mjs';
import {parse,MAX_BYTES} from './inference.mjs';
import worker,{One} from './worker.mjs';

function existing(now){
 const w=create(now-3600000);
 Object.assign(w,{name:'Continuity fixture',goal:'Explore',memory:'Earlier experiences remain',site:'grove',x:32,y:32,successfulDecisions:3,legacyDiagnostic:{result:'accepted'},journal:[{at:now-3000,text:'An earlier model action'}],structures:[{site:'grove',label:'Original shelter'}]});
 return w;
}
test('Upgrade preserves identity, history, location, projects and original sites; idempotent',()=>{
 const w=existing(Date.now()), before=structuredClone(w);
 assert.equal(upgrade(w,Date.now()),true);
 for(const k of Object.keys(before))if(k!=='resources')assert.deepEqual(w[k],before[k],k);
 assert.deepEqual(w.resources.slice(0,before.resources.length),before.resources);
 assert.equal(upgrade(w,Date.now()),false);
 assert.equal(w.creative.modules.length,6);
 supply(w);assert.equal(w.hunger,0);assert.equal(w.energy,100);
 assert.equal(w.name,before.name);assert.equal(w.born,before.born);
});
test('Do not migrate during an activity or an inference lease',()=>{
 const now=Date.now(),w=existing(now);
 decide(w,{action:'observe'},now,1000);
 const before=structuredClone(w);assert.throws(()=>upgrade(w,now));assert.deepEqual(w,before);
 advance(w,now+1000);w.lease={id:1,until:now+5000};
 assert.throws(()=>upgrade(w,now+1000));
});
test('Actual model-authored artifacts, diary and requests persist; repeated advances cannot duplicate them',()=>{
 const now=Date.now(),w=existing(now);upgrade(w,now);supply(w);
 const choices=[
 {action:'create_code',label:'Example',content:'const a = 2 + 2;'},
 {action:'create_art',label:'Circle',content:JSON.stringify({background:'#ffffff',shapes:[{type:'circle',x:20,y:20,r:10,color:'#ff0000'}]})},
 {action:'diary',label:'Today',content:'I created code and a circle.'},
 {action:'request_upgrade',label:'Music',content:'I would like musical tools.'}
 ];
 choices.forEach((d,i)=>{const t=now+i*1000;decide(w,parse({response:JSON.stringify(d)}),t,1000);advance(w,t+1000);advance(w,t+1000);});
 assert.equal(w.creative.artifacts.length,2);assert.equal(w.creative.diary.length,1);assert.equal(w.creative.requests.length,1);assert.equal(w.creative.artifacts[0].content,choices[0].content);
 assert.deepEqual(w.creative.artifacts[1].content.shapes[0],{type:'circle',x:20,y:20,r:10,color:'#ff0000'});
 assert.equal(w.creative.requests[0].status,'pending');
 assert.throws(()=>decide(w,{action:'create_art',label:'bad',content:'{"background":"javascript:bad","shapes":[]}'},now+4000));
 assert.throws(()=>parse({response:{action:'create_code',content:'text',command:'run'}}));
 assert.ok(new TextEncoder().encode(JSON.stringify(prompt(w))).length<=MAX_BYTES);
});
test('Alarm checkpoints existing world, upgrades without a viewer, persists generated diary, public GET hides private state',async()=>{
 const now=Date.now(),old=existing(now),storage=new Map([['world',structuredClone(old)]]);
 const db={get:async k=>structuredClone(storage.get(k)),put:async(k,v)=>storage.set(k,structuredClone(v)),setAlarm:async()=>{},transaction:async f=>f(db)};
 const obj=new One({storage:db},{CREATIVE_ENABLED:'1',INFERENCE_ENABLED:'1',AI:{run:async()=>({response:JSON.stringify({action:'diary',label:'My day',content:'I remember the shelter.',memory:'The earlier shelter is still here.'})})}});
 await obj.alarm();const next=await db.get('world'),checkpoint=await db.get('checkpoint:pre-creative-v1');
 assert.equal(checkpoint.name,old.name);assert.equal(checkpoint.born,old.born);assert.equal(checkpoint.memory,old.memory);assert.deepEqual(checkpoint.structures,old.structures);assert.equal(checkpoint.creative,undefined);
 assert.equal(next.name,old.name);assert.equal(next.born,old.born);assert.equal(next.pending.action,'diary');
 next.pending.end=Date.now()-1;next.last=Date.now()-100;await db.put('world',next);
 await obj.alarm();const later=await db.get('world');assert.equal(later.creative.diary[0].content,'I remember the shelter.');
 assert.deepEqual(await db.get('checkpoint:pre-creative-v1'),checkpoint);
 const pub=await (await obj.fetch(new Request('https://test/api/world'))).json();assert.equal(pub.memory,undefined);assert.equal(pub.lease,undefined);assert.equal(pub.pending?.content,undefined);
 assert.equal((await worker.fetch(new Request('https://test/api/world',{method:'POST'}),{})).status,405);
});
