import assert from 'node:assert/strict';
import {create,tick,summary} from './engine.mjs';
const a=create(),b=create();
for(let i=1;i<=500;i++){
 tick(a,i);tick(b,i);
 assert.deepEqual(a,b);
 assert.ok(a.people.every(p=>p.food>=0&&p.wood>=0&&p.goods>=0&&p.health>=0&&p.energy>=0));
 assert.ok(a.history.length<=180);
 assert.ok(a.people.every(p=>p.memory.length<=12));
 assert.ok(new TextEncoder().encode(JSON.stringify(a)).length<131072);
}
const before=JSON.stringify(a);tick(a,500);assert.equal(JSON.stringify(a),before);
assert.equal(a.day,500);
assert.ok(a.discoveries.length>0);
assert.ok(a.institutions.length>0);
console.log(JSON.stringify({passed:true,day:a.day,population:summary(a).population,discoveries:a.discoveries,institutions:a.institutions.length,serializedBytes:new TextEncoder().encode(before).length},null,2));
