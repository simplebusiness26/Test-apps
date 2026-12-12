import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{One} from './worker.mjs';
import {create,validate} from './world.mjs';
import {parse,failure} from './inference.mjs';
const pick={name:'Alder',goal:'Find a camp',memory:'My first view was the shore',action:'move',target:'grove',note:'I chose the grove.'};
test('Native and chat-completions forms, strict schema and reasoning exclusion',()=>{
 assert.deepEqual(parse({response:JSON.stringify(pick)}),pick);
 assert.deepEqual(parse({response:{},choices:[{message:{content:[{type:'text',text:JSON.stringify(pick)}]}}]}),pick);
 assert.throws(()=>parse({choices:[{finish_reason:'length',message:{reasoning_content:'{}'}}]}),e=>e.code==='missing_decision_content'&&e.details.finish==='length');
 assert.throws(()=>parse({response:{...pick, tool:'shell'}}),e=>e.code==='non_world_operation');
 assert.deepEqual(parse({response:{action:' MOVE ',target:'GROVE',label:null,detail:'display-only'}}),{action:'move',target:'grove'});
 assert.equal(failure(Error('5028: model retired')).code,'model_deprecated');
 assert.equal(failure(Error('3036: account is limited')).code,'quota');
 assert.equal(failure(Error('3059: response_format unsupported')).providerCode,'3059');
 assert.throws(()=>validate(create(Date.now()),{action:'collect_water'}),/Unavailable/);
});
function harness(ai){
 const at=Date.now();let w=create(at),wake=at;
 const db={get:async()=>structuredClone(w),put:async(_,x)=>{w=structuredClone(x)},setAlarm:async t=>{wake=t},transaction:async cb=>cb(db)};
 return {obj:new One({storage:db},{INFERENCE_ENABLED:'1',AI:{run:ai}}),db,get wake(){return wake}};
}
test('Alarm retries rejected legacy input, persists identity and reuses private memory without a viewer',async()=>{
 let calls=0;
 const h=harness(async(model,input)=>{
  if(++calls===1){assert.equal(input.response_format.type,'json_object');throw Error('3059: response_format unsupported');}
  if(calls===2)return {choices:[{message:{content:JSON.stringify(pick)}}]};
  assert.match(input.messages[0].content,/My first view was the shore/);
  return {response:JSON.stringify({action:'gather_food',note:'The grove has food.',memory:'I arrived in the grove.'})};
 });
 await h.obj.alarm();assert.equal((await h.db.get()).legacyDiagnostic.result.code,'response_format');
 await h.obj.alarm();let a=await h.db.get();assert.equal(a.name,'Alder');assert.equal(a.pending.action,'move');
 a.pending.start-=300000;a.pending.end=Date.now()-10;a.last=Date.now()-100;await h.db.put('world',a);
 await h.obj.alarm();const state=await h.db.get();
 assert.equal(state.site,'grove');assert.equal(state.pending.action,'gather_food');
 assert.equal(state.inferenceAudit[2].memoryIn,state.inferenceAudit[1].memoryOut);
 const published=await (await h.obj.fetch(new Request('https://world/api/world'))).json();
 assert.equal(published.memory,undefined);assert.equal(published.lease,undefined);
 assert.equal(calls,3);
 assert.equal((await worker.fetch(new Request('https://one/api/world',{method:'POST'}),{})).status,405);
});
test('Quota pauses to midnight, rather than trying other models',async()=>{
 let calls=0;const h=harness(async()=>{calls++;throw Error('Daily neuron quota exceeded');});
 await h.obj.alarm();await h.obj.alarm();assert.equal(calls,1);assert.equal(new Date(h.wake).getUTCHours(),0);
});

import {ceiling,settled,remaining,interval,midnight,ONE_NEURONS} from './budget.mjs';
import {GEMMA} from './inference.mjs';
test('Provider usage controls cadence; missing usage is charged at reservation',()=>{
 const now=Date.parse('2026-12-12T06:00:00Z'),day='2026-12-12',hold=ceiling(GEMMA,1700);
 const cost=settled(GEMMA,{prompt_tokens:670,completion_tokens:130,total_tokens:800},hold);
 assert.equal(cost.source,'provider_tokens');
 assert.ok(cost.neurons<hold);
 assert.equal(settled(GEMMA,{prompt_tokens:670},hold).neurons,hold);
 assert.ok(interval({used:500,avg:cost.neurons},null,now,hold)<interval({used:500,avg:hold},null,now,hold));
 assert.equal(remaining({used:800},{day,at:now,used:4800,oneUsed:800},now),200);
 assert.equal(remaining({used:800},{day,at:now-1000000,used:4800},now),ONE_NEURONS-800);
 assert.equal(interval({used:ONE_NEURONS-1,avg:10},null,now,hold),midnight(now)-now+10000);
});
