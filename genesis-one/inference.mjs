export const GEMMA='@cf/google/gemma-4-26b-a4b-it';
export const BACKUP='@cf/openai/gpt-oss-20b';
export const MAX_BYTES=3400, MAX_OUTPUT=448;
const shape=(value)=>value===null?'null':Array.isArray(value)?'array':typeof value;
const fault=(stage,code,details={})=>Object.assign(new Error(code),{stage,code,details});
export function failure(e){
 if(e?.stage)return {stage:e.stage,code:e.code,...e.details};
 const m=String(e?.message??'');
 const n=[e?.code,m.match(/(?:^|[^0-9])(\d{4})(?=[:\s]|$)/)?.[1]].find(x=>/^\d{4}$/.test(String(x)));
 const known={'5028':'model_deprecated','3036':'quota','5035':'billing','3040':'transient','3007':'transient','5007':'model_unavailable'};
 const code=known[String(n)]??(/quota|neuron|allocation|daily limit/i.test(m)?'quota':/billing|paid plan/i.test(m)?'billing':/response.format|guided|grammar|structured output|json.object/i.test(m)?'response_format':/max.completion.tokens|max_tokens/i.test(m)?'token_parameter':/not found|no such model|unknown model/i.test(m)?'model_unavailable':/timeout|busy|rate limit|overloaded/i.test(m)?'transient':'provider_error');
 return {stage:'provider',code,...(n?{providerCode:String(n)}:{})};
}
const keys=['action','target','label','name','goal','memory','note','content'];
export function parse(body,legacy=false){
 if(!body||typeof body!=='object')throw fault('decode','missing_envelope');
 const c=body.choices?.[0], msg=c?.message;
 const fields={responseType:shape(body.response),contentType:shape(msg?.content),reasoningPresent:!!(msg?.reasoning_content||body.reasoning_content||msg?.reasoning)};
 if(typeof c?.finish_reason==='string'&&['stop','length','content_filter','tool_calls'].includes(c.finish_reason))fields.finish=c.finish_reason;
 let raw=legacy?(body.response??msg?.content):(msg?.content||body.response);
 if(Array.isArray(raw)&&!legacy)raw=raw.filter(p=>p?.type==='text'&&typeof p.text==='string').map(p=>p.text).join('');
 if(!raw||typeof raw==='string'&&!raw.trim())throw fault('decode','missing_decision_content',fields);
 if(typeof raw==='string'){
  const s=raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi,'');
  try{raw=JSON.parse(s)}catch{throw fault('decode','invalid_json',fields);}
 }
 if(!raw||Array.isArray(raw)||typeof raw!=='object'||typeof raw.action!=='string')
  throw fault('validate','invalid_decision_schema',fields);
 const forbidden=new Set(['tool','tools','tool_calls','code','command','script','url','endpoint','arguments']);
 if(Object.keys(raw).some(k=>forbidden.has(k.toLowerCase())))throw fault('validate','non_world_operation',fields);
 const picked={action:raw.action.trim().toLowerCase()};
 for(const k of keys.slice(1)){
  if(raw[k]===undefined||raw[k]===null)continue;
  if(typeof raw[k]!=='string')throw fault('validate','invalid_optional_field',{...fields,field:k,fieldType:shape(raw[k])});
  picked[k]=(k==='target'?raw[k].trim().toLowerCase():raw[k]);
 }
 return picked;
}
export async function fingerprint(value){
 if(!value)return null;
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 return [...new Uint8Array(bytes)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');
}
export async function infer(ai,job){
 if(new TextEncoder().encode(JSON.stringify(job.messages)).length>MAX_BYTES)throw fault('request','context_limit');
 const args=job.legacy?{messages:job.messages,max_completion_tokens:384,temperature:0.7,response_format:{type:'json_object'}}:
 job.model===BACKUP?{messages:job.messages,max_tokens:MAX_OUTPUT,temperature:0.65,reasoning_effort:'low'}:{messages:job.messages,max_tokens:MAX_OUTPUT,temperature:0.65,chat_template_kwargs:{enable_thinking:false}};
 const body=await ai.run(job.model,args);
 const u=body.usage??{};
 const usage={};
 for(const k of ['prompt_tokens','completion_tokens','total_tokens'])if(Number.isInteger(u[k])&&u[k]>=0)usage[k]=u[k];
 try{return {decision:parse(body,job.legacy),usage};}catch(e){return {issue:failure(e),usage};}
}
