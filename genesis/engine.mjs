import {select,learn} from './policy.mjs';
function genesisEngine(){
  const actions=["forage","farm","craft","trade","explore","research","rest","organise","migrate"];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function random(w){w.seed=(Math.imul(w.seed,1664525)+1013904223)>>>0;return w.seed/4294967296;}
  function event(w,kind,text){w.history.push({day:w.day,kind,text});if(w.history.length>180)w.history.shift();}
  function create(seed=20261212){
    const w={version:1,seed:seed>>>0,day:0,sites:[{name:"First Shore",food:120,wood:80,soil:1,plots:0,workshops:0},{name:"Highland",food:60,wood:120,soil:.7,plots:0,workshops:0},{name:"Riverbend",food:95,wood:55,soil:1.3,plots:0,workshops:0}],people:[],ideas:[],institutions:[],history:[],discoveries:[],lastSlot:null};
    for(let i=0;i<32;i++){w.people.push({id:i+1,name:"Citizen "+(i+1),site:0,food:6,wood:2,goods:0,energy:80,health:100,skills:{farm:0,craft:0,research:0},preferences:Object.fromEntries(actions.map(a=>[a,Math.round(random(w)*30)/10])),memory:[],choices:{},alive:true});}
    event(w,"origin","Thirty-two people arrive at First Shore. No government, currency or collective objective exists.");return w;
  }
  function choose(w,p){
    const s=w.sites[p.site],scores={...p.preferences};
    scores.forage+=(p.food<4?5:0)+(s.food>0?1:-10);
    scores.farm+=(p.food<6?3:0)+(s.plots>0?2:0);
    scores.craft+=(p.wood>=2?2:-7);
    scores.trade+=(p.goods>0||p.food>8||p.wood>4?2:-3);
    scores.explore+=s.food<15?3:0;
    scores.research+=p.food>4?1:-4;
    scores.rest+=(100-p.energy)/12;
    scores.organise+=p.food>4?1:-5;
    scores.migrate+=s.food<20?4:0;
    return select(w,p,scores,random);
  }
  function tick(w,slot=null){
    if(slot!==null&&w.lastSlot!==null&&slot<=w.lastSlot)return w;
    w.day++;if(slot!==null)w.lastSlot=slot;
    for(const s of w.sites){s.food=clamp(s.food+Math.floor(4*s.soil)+s.plots,0,300);s.wood=clamp(s.wood+2,0,300);}
    const order=w.people.filter(p=>p.alive).map(p=>({p,k:random(w)})).sort((a,b)=>a.k-b.k).map(x=>x.p);
    for(const p of order){
      if(p.food>0){p.food--;p.health=clamp(p.health+1,0,100);}else p.health-=9;
      if(p.health<=0){p.alive=false;p.health=0;event(w,"life",p.name+" died from hunger.");continue;}
      const s=w.sites[p.site],decision=choose(w,p),a=decision.action;p.choices[a]=(p.choices[a]||0)+1;let result="no gain",reward=-.08;
      if(a==="forage"){const n=Math.min(s.food,3+Math.floor(random(w)*3));s.food-=n;p.food+=n;const wood=Math.min(s.wood,1);s.wood-=wood;p.wood+=wood;result="gathered "+n+" food";reward=n>0?.12:-.3;}
      if(a==="farm"){if(p.wood>=2&&s.plots<20&&random(w)<.28){p.wood-=2;s.plots++;event(w,"building",p.name+" established a farm at "+s.name+".");}const n=Math.floor(s.soil*(2+p.skills.farm/5)+(s.plots?2:0));p.food+=n;p.skills.farm=clamp(p.skills.farm+.25,0,20);result="grew "+n+" food";reward=.1;}
      if(a==="craft"&&p.wood>=2){p.wood-=2;p.goods++;p.skills.craft=clamp(p.skills.craft+.3,0,20);result="made a tool";reward=.13;if(p.skills.craft>=3&&s.workshops===0){s.workshops++;event(w,"building",p.name+" established a workshop at "+s.name+".");}}
      if(a==="trade"){const q=order.find(q=>q!==p&&q.alive&&q.site===p.site&&q.food>=3&&p.goods>0&&q.goods<2);if(q){p.goods--;q.goods++;q.food-=2;p.food+=2;result="bartered a tool for food";reward=.16;}}
      if(a==="explore"){const n=Math.min(s.wood,2+Math.floor(random(w)*3));s.wood-=n;p.wood+=n;result="collected "+n+" wood";reward=n?.1:-.2;}
      if(a==="research"&&p.food>=2){p.food--;p.skills.research=clamp(p.skills.research+.5,0,20);result="investigated local resources";reward=.12;const concepts=["crop rotation","shared granaries","tool repair","water conservation","surveying"];const i=Math.floor(p.skills.research/2);if(i>=1&&i<=concepts.length&&!w.discoveries.includes(concepts[i-1])){w.discoveries.push(concepts[i-1]);event(w,"discovery",p.name+" discovered "+concepts[i-1]+".");}}
      if(a==="rest"){p.energy=clamp(p.energy+27,0,100);result="rested";reward=.08;}
      if(a==="migrate"){const target=w.sites.map((site,i)=>({i,n:site.food+site.plots*2})).filter(x=>x.i!==p.site).sort((a,b)=>b.n-a.n)[0];if(target&&p.food>=2){p.food--;p.site=target.i;result="moved to "+w.sites[p.site].name;reward=.1;event(w,"migration",p.name+" moved to "+w.sites[p.site].name+".");}}
      if(a==="organise"&&p.food>=3){const existing=w.institutions.find(g=>g.site===p.site);if(existing){if(!existing.members.includes(p.id)&&random(w)<.6){existing.members.push(p.id);result="voluntarily joined "+existing.name;reward=.12;}}else if(w.institutions.length<12&&random(w)<.15){const name=s.name+" mutual association";w.institutions.push({name,site:p.site,members:[p.id],founded:w.day});event(w,"society",p.name+" founded "+name+".");result="founded an association";reward=.15;}}
      if(a!=="rest")p.energy=clamp(p.energy-8,0,100);
      p.preferences[a]=clamp(p.preferences[a]+reward,-2,4);
      p.food=clamp(p.food,0,60);p.wood=clamp(p.wood,0,40);p.goods=clamp(p.goods,0,30);
      learn(p,decision,reward);
      p.memory.push({day:w.day,action:a,result,mode:decision.mode});if(p.memory.length>12)p.memory.shift();
    }
    for(const g of w.institutions){g.members=g.members.filter(id=>w.people.some(p=>p.id===id&&p.alive&&p.site===g.site));if(g.members.length>=3){const members=w.people.filter(p=>g.members.includes(p.id));const donor=members.find(p=>p.food>=12),recipient=members.find(p=>p.food<3);if(donor&&recipient){donor.food-=2;recipient.food+=2;event(w,"society",g.name+" shared food with a member.");}}}
    return w;
  }
  function summary(w){const alive=w.people.filter(p=>p.alive);return{lastSlot:w.lastSlot,day:w.day,population:alive.length,settlements:w.sites.map((s,i)=>({...s,population:alive.filter(p=>p.site===i).length})),discoveries:w.discoveries,institutions:w.institutions,history:w.history.slice(-40).reverse(),people:w.people.map(p=>({id:p.id,name:p.name,site:w.sites[p.site].name,alive:p.alive,food:p.food,energy:p.energy,health:p.health,goods:p.goods,choices:p.choices,memory:p.memory.slice(-5)}))};}
  return {create,tick,summary};
}
export const {create,tick,summary}=genesisEngine();
