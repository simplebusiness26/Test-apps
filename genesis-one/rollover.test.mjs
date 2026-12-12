import test from 'node:test';
import assert from 'node:assert/strict';
import {One} from './worker.mjs';
import {create} from './world.mjs';
import {ONE_NEURONS} from './budget.mjs';
test('Production alarm schedules a UTC rollover and resumes with fresh budget',async(t)=>{
 const before=Date.parse('2026-12-12T23:59:00Z'),after=Date.parse('2026-12-13T00:00:11Z');
 t.mock.timers.enable({apis:['Date'],now:before});
 let world=create(before);
 Object.assign(world,{name:'Fable',goal:'See the ridge',memory:'First steps were on the shore',attempts:800,totalCalls:800,
   successfulDecisions:799,budget:{day:'2026-12-12',used:ONE_NEURONS-0.001,avg:3,measured:799}});
 let wake=0, calls=0;
 const db={get:async()=>structuredClone(world),put:async(_,v)=>{world=structuredClone(v)},setAlarm:async v=>{wake=v},transaction:async cb=>cb(db)};
 const obj=new One({storage:db},{INFERENCE_ENABLED:'1',AI:{run:async()=>{calls++;return {response:'{"action":"observe","note":"The shore is quiet."}',usage:{prompt_tokens:300,completion_tokens:100,total_tokens:400}}}}});
 await obj.alarm();assert.equal(calls,0);assert.equal(wake,after-1000);
 t.mock.timers.setTime(after);await (new One({storage:db},obj.env)).alarm();
 assert.equal(calls,1);assert.equal(world.attempts,1);assert.equal(world.budget.measured,1);
 assert.equal(world.name,'Fable');assert.match(world.memory,/First steps/);
});
