import {GEMMA,BACKUP,MAX_OUTPUT,MAX_BYTES} from './inference.mjs';
export const FREE_NEURONS=10000;
export const OTHER_APPS_RESERVE=4500;
export const LAG_MARGIN=500;
// Elowen has a separate 4000-neuron partition; preserve the 4500 other-app reserve and 500 margin.
export const ONE_NEURONS=1000;
export const MIN=60000;
export const dayOf=t=>new Date(t).toISOString().slice(0,10);
export const midnight=t=>Date.parse(dayOf(t)+'T00:00:00Z')+86400000;
const rates={ [GEMMA]:[9091,27273], [BACKUP]:[18182,27273] };
const round=x=>Math.ceil(x*1000)/1000;
const price=(model,input,output)=>round((input*rates[model][0]+output*rates[model][1])/1000000);
export const ceiling=(model,bytes,output=MAX_OUTPUT)=>price(model,Math.min(bytes,MAX_BYTES)+256,output);
export function settled(model,usage,hold){
 const a=usage?.prompt_tokens,b=usage?.completion_tokens;
 if(!Number.isInteger(a)||a<=0||!Number.isInteger(b)||b<0||a>MAX_BYTES+256||b>MAX_OUTPUT||
    (Number.isInteger(usage?.total_tokens)&&usage.total_tokens>a+b))return {neurons:hold,source:'reserved_no_complete_usage'};
 return {neurons:price(model,a,b),source:'provider_tokens'};
}
export function remaining(b,shared,now){
 const project=Math.max(0,ONE_NEURONS-b.used);
 // The bridge may periodically seed a fresh account snapshot. Do not treat
 // unavailable/stale shared data as zero, and never borrow the protected share.
 if(!shared||shared.day!==dayOf(now)||now-shared.at>15*MIN||shared.at>now||!Number.isFinite(shared.used)||shared.used<0)return project;
 const unreflected=Math.max(0,b.used-(shared.oneUsed??0));
 return Math.max(0,Math.min(project,FREE_NEURONS-OTHER_APPS_RESERVE-LAG_MARGIN-shared.used-unreflected));
}
export function interval(b,shared,now,hold){
 const left=remaining(b,shared,now);
 if(left<hold)return Math.max(MIN,midnight(now)-now+10000);
 const avg=b.avg>0?b.avg:hold;
 return Math.max(90_000,Math.ceil((midnight(now)-now)*avg/Math.max(left,avg)));
}
export const setSpend=(b,n)=>({...b,used:round(b.used+n)});
