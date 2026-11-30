
const allowedDefault='https://bekassbi-collab.github.io';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function chooseDiscount(value){return value<0.6?10:value<0.95?20:30}
export function validateLead(b){
 if(!b||!uuid.test(b.id||'')||!/^\w{64}$/.test(b.receipt||''))throw new Error('invalid_request');
 const name=String(b.name||'').trim(),phone=String(b.phone||'').replace(/\D/g,'');
 if(name.length<2||name.length>80||!/[\p{L}]/u.test(name)||!/^7\d{10}$/.test(phone)||b.consent!==true)throw new Error('invalid_contact');
 if(!Array.isArray(b.answers)||b.answers.length!==8)throw new Error('invalid_answers');
 const answers=b.answers.map((a,i)=>{const value=Array.isArray(a)?a.join(', '):String(a||'');if(!value.trim()||value.length>1200)throw new Error('invalid_answers');return {question:i+1,answer:value.trim()}});
 return {id:b.id,receipt:b.receipt,name,phone,answers};
}
async function digest(s){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function telegram(env,text){
 const response=await fetch('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/sendMessage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:env.TELEGRAM_CHAT_ID,text,link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(12000)});
 const data=await response.json();if(!response.ok||!data.ok)throw new Error('telegram_unavailable');return data.result.message_id;
}
const titles=['Количество зубов','Как давно отсутствуют','Текущие конструкции','Что беспокоит и желаемый результат','Вопросы и опасения','Предыдущие обращения','Когда удобно прийти','Возраст'];
function leadText(row){const answers=JSON.parse(row.answers);return ['Новая заявка · CONCEPT CLINIC','Направление: Имплантация','ID: '+row.id,'Имя: '+row.name,'Телефон: +'+row.phone,'',...answers.map((a,i)=>titles[i]+': '+a.answer)].join('\n').slice(0,3900)}
function reply(data,status,origin){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'}})}
export default {async fetch(request,env){
 const origin=env.ALLOWED_ORIGIN||allowedDefault;
 if(request.headers.get('Origin')!==origin)return reply({error:'origin_not_allowed'},403,origin);
 if(request.method==='OPTIONS')return reply({},200,origin);
 if(request.method!=='POST')return reply({error:'method_not_allowed'},405,origin);
 if(!env.DB||!env.TELEGRAM_BOT_TOKEN||!env.TELEGRAM_CHAT_ID)return reply({error:'not_configured'},503,origin);
 if(!request.headers.get('Content-Type')?.includes('application/json'))return reply({error:'json_required'},415,origin);
 const raw=await request.text();if(raw.length>18000)return reply({error:'payload_too_large'},413,origin);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'invalid_json'},400,origin)}
 const path=new URL(request.url).pathname;
 try{
 if(path==='/api/leads'){
 let lead;try{lead=validateLead(b)}catch(e){return reply({error:e.message},400,origin)}
 const receiptHash=await digest(lead.receipt);
 await env.DB.prepare('INSERT INTO leads (id,receipt_hash,name,phone,answers,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(lead.id,receiptHash,lead.name,lead.phone,JSON.stringify(lead.answers),new Date().toISOString()).run();
 const row=await env.DB.prepare('SELECT * FROM leads WHERE id=? AND receipt_hash=?').bind(lead.id,receiptHash).first();if(!row)return reply({error:'conflict'},409,origin);
 if(!row.telegram_message_id){
  let messageId;try{messageId=await telegram(env,leadText(row))}catch{return reply({error:'delivery_pending',retryable:true},503,origin)}
  await env.DB.prepare('UPDATE leads SET telegram_message_id=? WHERE id=?').bind(messageId,row.id).run();
 }
 return reply({ok:true,id:row.id},200,origin);
 }
 if(path==='/api/discount'){
 if(!uuid.test(b.id||'')||!/^\w{64}$/.test(b.receipt||''))return reply({error:'invalid_request'},400,origin);
 const row=await env.DB.prepare('SELECT * FROM leads WHERE id=? AND receipt_hash=?').bind(b.id,await digest(b.receipt)).first();if(!row||!row.telegram_message_id)return reply({error:'lead_not_found'},404,origin);
 const random=new Uint32Array(1);crypto.getRandomValues(random);const discount=chooseDiscount(random[0]/4294967296),code='CC-'+crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
 await env.DB.prepare('INSERT INTO awards (phone,discount,code,lead_id,created_at) VALUES (?,?,?,?,?) ON CONFLICT(phone) DO NOTHING').bind(row.phone,discount,code,row.id,new Date().toISOString()).run();
 const award=await env.DB.prepare('SELECT * FROM awards WHERE phone=?').bind(row.phone).first();
 if(!award.notified){try{await telegram(env,['Скидка по заявке · CONCEPT CLINIC','Направление: Имплантация','ID: '+row.id,'Имя: '+row.name,'Телефон: +'+row.phone,'Скидка: '+award.discount+'%','Код: '+award.code].join('\n'));await env.DB.prepare('UPDATE awards SET notified=1 WHERE phone=?').bind(row.phone).run()}catch{return reply({error:'delivery_pending',retryable:true},503,origin)}}
 return reply({ok:true,discount:award.discount,code:award.code},200,origin);
 }
 return reply({error:'not_found'},404,origin);
 }catch{return reply({error:'server_error'},500,origin)}
}};
