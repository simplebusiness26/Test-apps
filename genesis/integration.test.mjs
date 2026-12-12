import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import worker,{World} from './worker.mjs'
import {create,tick} from './engine.mjs'

// Reconstruct the object on every request to test cold starts against serialised storage.
let saved=null,writes=0
let due=null
const storage={
 async getAlarm(){return due},async setAlarm(time){due=time},
 async get(){return JSON.parse(saved)},
 async put(k,w){assert.equal(k,'world');saved=JSON.stringify(w);writes++},
 transaction(fn){return fn(this)}
}
const env={GENESIS_WORLD:{idFromName:name=>name,get:()=>({
 fetch:(url,init)=>new World({storage},{}).fetch(new Request(url,init))
})}}
const get=(path,method='GET')=>worker.fetch(new Request('https://example.org'+path,{method}),env)
const read=async()=> (await get('/api/world')).json()
assert.equal((await read()).day,0)
assert.equal((await get('/tick','POST')).status,405)
assert.equal((await get('/tick')).status,404)
assert.equal(writes,0)
const realNow=Date.now
let now=due
Date.now=()=>now
const fire=()=>new World({storage},{}).alarm()
await fire()
assert.equal(due,now+60000)
await fire()
assert.equal(writes,1)
now=due
await fire()
assert.equal(due,now+3600000)
const scheduled=due
due=null
await read()
assert.equal(due,scheduled)
Date.now=realNow
assert.equal((await read()).day,2)
assert.equal((await read()).lastSlot,now)
assert.equal(writes,2)
const w=create()
let changed=0
for(let i=0;i<500;i++){
 tick(w,i)
 for(const p of w.people){
  const m=p.memory.at(-1)
  if(m?.day===w.day&&m.mode==='learned')changed++
  assert.ok(Object.values(p.values??{}).flatMap(Object.values).every(v=>Math.abs(v)<=1))
 }
}
assert.ok(changed>0)
console.log({changed,writes})
for(const local of [true,false]){
 const html=local?readFileSync('Genesis.html','utf8'):await (await get('/')).text()
 const nodes={}
 for(const [,key] of html.matchAll(/id="(\w+)"/g))nodes[key]={children:[],selectedIndex:0,
 replaceChildren(){this.children=[]},append(b){this.children.push(b)},add(){this.length=(this.length||0)+1}}
 const ctx={document:{getElementById:k=>nodes[k],createElement:()=>({setAttribute(){}})},Option:class{},fetch:path=>get(path)}
 vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],ctx)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(nodes.day.textContent,local?'Day 30':'Day 2')
 assert.equal(nodes.dots.innerHTML.match(/<circle/g).length,32)
 if(local){
  nodes.controls.children[2].onclick()
  assert.equal(nodes.day.textContent,'Day 60')
  nodes.person.selectedIndex=20
  nodes.person.onchange()
  nodes.controls.children[3].onclick()
  assert.equal(nodes.day.textContent,'Day 0')
 }
}
