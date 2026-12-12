function creativeModule(){
 const version=1, actions=["diary","create_text","create_code","create_art","request_upgrade"];
 const maxItems=256, maxText=1400;
 const sites=[{id:"home",x:22,y:63,food:20,wood:40,water:true},{id:"studio",x:45,y:60,food:20,wood:40,water:true},{id:"lab",x:66,y:57,food:20,wood:40,water:true},{id:"library",x:56,y:29,food:20,wood:40,water:true}];
 const modules=[{id:"home",version:1},{id:"diary",version:1},{id:"text",version:1},{id:"code-editor",version:1},{id:"vector-art",version:1},{id:"upgrade-requests",version:1}];
 const clone=x=>JSON.parse(JSON.stringify(x));
 function upgrade(w,now){
  if(w.creative?.version===version)return false;
  if(w.creative)throw Error("Unknown creative schema; upgrade blocked");
  if(!Number.isFinite(w.born)||typeof w.name!=="string"||!Array.isArray(w.resources)||!Array.isArray(w.journal))throw Error("Existing identity state invalid");
  if(w.pending||w.lease)throw Error("Upgrade requires action boundary");
  const before=clone(w), next=clone(w);
  next.creative={version,installedAt:now,modules:clone(modules),diary:[],artifacts:[],requests:[],nextId:1};
  for(const s of sites)if(!next.resources.some(r=>r.id===s.id))next.resources.push(clone(s));
  // Leave every historical field, resource, and current location intact.
  for(const k of Object.keys(before))if(k!=="resources"&&JSON.stringify(before[k])!==JSON.stringify(next[k]))throw Error("Continuity mismatch: "+k);
  Object.assign(w,next);
  return true;
 }
 function supply(w){if(!w.creative)return;w.food=Math.max(w.food,20);w.water=Math.max(w.water,20);w.wood=Math.max(w.wood,40);w.energy=100;w.hunger=0;w.thirst=0;}
 function artwork(raw){
  let a;try{a=JSON.parse(raw)}catch{throw Error("Art must be JSON")}
  if(!a||!Array.isArray(a.shapes)||!a.shapes.length||a.shapes.length>20)throw Error("Invalid art shapes");
  const color=s=>typeof s==="string"&&/^#[0-9a-f]{6}$/i.test(s);
  const num=(n,lo,hi)=>typeof n==="number"&&Number.isFinite(n)&&n>=lo&&n<=hi;
  if(!color(a.background))throw Error("Invalid background");
  return {background:a.background,shapes:a.shapes.map(s=>{
   if(!s||!color(s.color))throw Error("Invalid art color");
   if(s.type==="circle"&&num(s.x,0,100)&&num(s.y,0,100)&&num(s.r,1,100))return {type:s.type,x:s.x,y:s.y,r:s.r,color:s.color};
   if(s.type==="rect"&&num(s.x,0,100)&&num(s.y,0,100)&&num(s.w,1,100)&&num(s.h,1,100))return {type:s.type,x:s.x,y:s.y,w:s.w,h:s.h,color:s.color};
   if(s.type==="line"&&num(s.x,0,100)&&num(s.y,0,100)&&num(s.x2,0,100)&&num(s.y2,0,100)&&num(s.width,.1,20))return {type:s.type,x:s.x,y:s.y,x2:s.x2,y2:s.y2,width:s.width,color:s.color};
   throw Error("Invalid art geometry");
  })};
 }
 function validateCreative(w,d){
  if(!w.creative||!actions.includes(d.action))throw Error("Unavailable action");
  const title=typeof d.label==="string"?d.label.trim().slice(0,60):"", content=typeof d.content==="string"?d.content.trim():"";
  if(!title||!content||content.length>maxText)throw Error("Invalid creative content");
  const key=d.action==="diary"?"diary":d.action==="request_upgrade"?"requests":"artifacts";
  if(w.creative[key].length>=maxItems)throw Error("Creative archive full; request expansion");
  return {title,content:d.action==="create_art"?artwork(content):content,key};
 }
 function finish(w,p,at){
  const a=validateCreative(w,{action:p.action,label:p.label,content:p.content});
  const row={id:w.creative.nextId++,at,title:a.title,kind:p.action,content:a.content};
  if(a.key==="requests")row.status="pending";
  if(a.key==="diary")row.references=w.creative.artifacts.slice(-5).map(x=>x.id);
  w.creative[a.key].push(row);
  return row.id;
 }
 function describe(w){
  if(!w.creative)return "";
  return " Your home supplies all necessities automatically. No survival duty. Choose freely, including rest or no project. Creative actions: diary (first-person reflection on actual activity), create_text, create_code (save source, not execute), create_art (content JSON: background hex color, shapes array; circle x,y,r,color or rect x,y,w,h,color or line x,y,x2,y2,width,color; coordinates 0-100), request_upgrade (describe a wanted capability). For these use label as title and content as actual work/request, max 1400 chars. Existing creative works: "+JSON.stringify(w.creative.artifacts.slice(-3).map(({id,title,kind})=>({id,title,kind})))+". Latest diary: "+JSON.stringify(w.creative.diary.slice(-1).map(({title})=>title))+". Pending requests: "+JSON.stringify(w.creative.requests.slice(-2).map(({title,status})=>({title,status})))+". Only claim tools actually available.";
 }
 return {version,actions,upgrade,supply,validateCreative,finish,describe};
}
export const {version,actions,upgrade,supply,validateCreative,finish,describe}=creativeModule();
