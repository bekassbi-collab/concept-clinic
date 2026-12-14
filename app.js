let quizStarted=false;const stepsSeen=new Set();function px(name,data){if(typeof fbq==='function')fbq('trackCustom',name,data||{})} // Meta Pixel quiz funnel events
// Order on the site (6 questions). Each one keeps its slot in the 8 answers the server expects.
const questions = [
 {slot:0,title:'Сколько зубов вы хотите восстановить?',options:['Один зуб','Несколько зубов','Все зубы на одной челюсти','Все зубы на обеих челюстях','Пока не знаю — нужна консультация']},
 {slot:1,title:'Как давно отсутствуют зубы, которые хотите восстановить?',options:['Меньше 3 месяцев','От 3 месяцев до года','Больше года','Зубы ещё на месте, хочу обсудить их восстановление','Сложно ответить']},
 {slot:3,title:'Что вас больше всего беспокоит?',type:'multi',hint:'Можно выбрать несколько вариантов.',options:['Неудобно жевать','Стесняюсь улыбаться','Протез мешает или натирает','Соседние зубы смещаются','Хочу надёжное решение надолго','Другое — расскажу на консультации']},
 {slot:4,title:'Чего вы больше всего опасаетесь в лечении?',options:['Стоимость лечения','Боль и сама процедура','Приживётся ли имплант','Сколько времени займёт','Пока опасений нет — хочу узнать варианты']},
 {slot:6,title:'Когда вам было бы удобно прийти на приём?',options:['В ближайшие несколько дней','В течение недели','Позже, до 10 января','Пока хочу уточнить детали']},
 {slot:7,title:'Сколько вам лет?',options:['До 25 лет','25–34 года','35–44 года','45–54 года','55–64 года','65 лет и старше']}
];
const NOT_ASKED='Не спрашивали на сайте — уточнить при звонке';
function serverAnswers(){const out=Array(8).fill(NOT_ASKED);questions.forEach((q,i)=>{out[q.slot]=answers[i]});return out}
const answers=Array(questions.length).fill(null);let step=0;const contact={name:'',phone:'',consent:false};
const content=document.getElementById('quiz-content'),form=document.getElementById('quiz-form'),error=document.getElementById('quiz-error'),back=document.getElementById('back'),next=document.getElementById('next');
function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
function wa(text){return 'https://wa.me/77067066772?text='+encodeURIComponent(text)}
document.querySelectorAll('[data-wa]').forEach(a=>a.href=wa('Здравствуйте! Хочу записаться на бесплатную диагностику в CONCEPT CLINIC.'));
function normalizePhone(value){let digits=String(value||'').replace(/\D/g,'');if((digits.startsWith('7')||digits.startsWith('8'))&&!(digits.length===10&&!String(value).trim().startsWith('+')))digits=digits.slice(1);return '+7'+digits.slice(0,10)}
function remember(){if(step<questions.length){const q=questions[step];if(q.type==='text')answers[step]=document.getElementById('answer-text').value;else{const vals=[...content.querySelectorAll('input:checked')].map(i=>i.value);answers[step]=q.type==='multi'?vals:(vals[0]||null)}}else{contact.name=document.getElementById('name').value;contact.phone=document.getElementById('phone').value;contact.consent=document.getElementById('consent').checked}}
function render(focus=false){if(quizStarted&&!stepsSeen.has(step)){stepsSeen.add(step);if(step>0)px(step<questions.length?'QuizStep':'QuizContacts',{step:step+1})}error.textContent='';content.replaceChildren();back.disabled=step===0;document.getElementById('step-label').textContent=step<questions.length?`Вопрос ${step+1} из ${questions.length}`:'Остался один шаг';document.getElementById('step-percent').textContent=step<questions.length?Math.round((step+1)/questions.length*100)+'%':'100%';document.getElementById('progress-bar').style.width=(step<questions.length?(step+1)/questions.length*100:100)+'%';next.textContent=step<questions.length?'Далее':'Получить скидку';const left=questions.length-step;document.getElementById('step-bonus').textContent=step>=questions.length?'Последний шаг — и скидка до 30% ваша':left===1?'Последний вопрос — и скидка до 30% ваша':'Ещё '+left+' '+(left<5?'вопроса':'вопросов')+' — и скидка до 30% ваша';
 if(step<questions.length){const q=questions[step];const heading=el('h3',q.title);heading.id='question-title';heading.tabIndex=-1;content.append(heading);if(q.hint)content.append(el('p',q.hint,'hint'));if(q.type==='text'){const t=el('textarea');t.id='answer-text';t.setAttribute('aria-labelledby','question-title');t.placeholder='Расскажите, что вас беспокоит…';t.maxLength=1200;t.value=answers[step]||'';t.required=true;content.append(t)}else{const group=el('div',null,'options');group.setAttribute('role','group');group.setAttribute('aria-labelledby','question-title');q.options.forEach((option,index)=>{const label=el('label',null,'option');const input=el('input');input.type=q.type==='multi'?'checkbox':'radio';input.name='answer';input.value=option;input.id='option-'+index;input.checked=q.type==='multi'?(answers[step]||[]).includes(option):answers[step]===option;label.append(input,el('span',option));group.append(label)});content.append(group)}}
 else{const heading=el('h3','Куда отправить вашу скидку?');heading.tabIndex=-1;content.append(heading,el('p','После отправки вы сразу крутите колесо и получаете скидку до 30%. Администратор подберёт удобное время бесплатной консультации.','hint'));[['name','Как к вам обращаться? *','text','Ваше имя'],['phone','Ваш номер WhatsApp *','tel','+7XXXXXXXXXX']].forEach(([id,title,type,placeholder])=>{const label=el('label',null,'field');label.append(el('span',title));const i=el('input');i.id=id;i.name=id;i.type=type;i.autocomplete=id==='name'?'given-name':'tel';i.required=true;i.placeholder=placeholder;i.setAttribute('aria-required','true');i.maxLength=id==='name'?80:12;i.value=id==='phone'?normalizePhone(contact.phone):contact.name;if(id==='name'){i.minLength=2}else{i.inputMode='tel';i.pattern='\\+7[0-9]{10}';i.addEventListener('input',()=>{i.value=normalizePhone(i.value);contact.phone=i.value});i.addEventListener('paste',event=>{const text=event.clipboardData?.getData('text');if(text){event.preventDefault();i.value=normalizePhone(text);contact.phone=i.value}});i.addEventListener('keydown',event=>{if(event.key==='Backspace'&&i.selectionStart<=2&&i.selectionEnd<=2){event.preventDefault()}if(event.key==='Delete'&&i.selectionStart<2&&i.selectionEnd<=2){event.preventDefault()}})}label.append(i);content.append(label)});const consent=el('label',null,'consent'),check=el('input');check.type='checkbox';check.id='consent';check.checked=contact.consent;consent.append(check,el('span','Согласен(на) на обработку и передачу указанных контактов и ответов CONCEPT CLINIC для связи по моей заявке.'));content.append(consent);}if(focus){content.querySelector('h3').focus({preventScroll:true});document.getElementById('quiz-dialog').scrollTo({top:0,behavior:'instant'})}}
form.addEventListener('submit',event=>{event.preventDefault();remember();if(step<questions.length){if(!answers[step]||(Array.isArray(answers[step])&&!answers[step].length)||(typeof answers[step]==='string'&&!answers[step].trim())){error.textContent=questions[step].type==='text'?'Пожалуйста, опишите вашу ситуацию.':'Пожалуйста, выберите подходящий ответ.';return}step++;render(true);return}if(contact.name.trim().length<2||!/[\p{L}]/u.test(contact.name)){error.textContent='Укажите ваше имя.';document.getElementById('name').focus();return}const digits=contact.phone.replace(/\D/g,'');if(!/^7[0-9]{10}$/.test(digits)){error.textContent='Введите полный номер: +7 и ещё 10 цифр.';document.getElementById('phone').focus();return}if(!contact.consent){error.textContent='Подтвердите согласие на обработку заявки.';return}if(window.CONCEPT_API_BASE){submitLead();return}const message=['Здравствуйте! Хочу записаться на бесплатную диагностику в CONCEPT CLINIC.','Имя: '+contact.name.trim(),'WhatsApp: '+contact.phone.trim(),'',...questions.map((q,i)=>`${i+1}. ${q.title}\n${Array.isArray(answers[i])?answers[i].join(', '):answers[i].trim()}`)].join('\n');window.location.assign(wa(message));});
back.addEventListener('click',()=>{remember();if(step>0){step--;render(true)}});render();
content.addEventListener('change',event=>{if(step>=questions.length||questions[step].type||event.target.type!=='radio')return;remember();const current=step;setTimeout(()=>{if(step===current&&answers[step]){step++;render(true)}},280)});

const quizDialog=document.getElementById('quiz-dialog');
let quizOpener=null,previousOverflow='';
function openQuiz(event){if(event)event.preventDefault();if(quizDialog.open)return;if(!quizStarted){quizStarted=true;px('QuizStart')}quizOpener=event?.currentTarget||document.activeElement;previousOverflow=document.body.style.overflow;render();quizDialog.showModal();document.body.style.overflow='hidden';quizDialog.scrollTop=0;document.getElementById('quiz-close').focus();}
document.querySelectorAll('a[href="#quiz"]').forEach(link=>{link.setAttribute('aria-haspopup','dialog');link.addEventListener('click',openQuiz)});
document.getElementById('quiz-close').addEventListener('click',()=>quizDialog.close());
quizDialog.addEventListener('close',()=>{remember();document.body.style.overflow=previousOverflow;if(quizOpener?.isConnected)quizOpener.focus({preventScroll:true})});
quizDialog.addEventListener('click',event=>{if(event.target!==quizDialog)return;const r=quizDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)quizDialog.close()});
// Open the quiz only after a visitor clicks a quiz button.


let sendingLead=false;
async function submitLead(){
 if(sendingLead)return;sendingLead=true;next.disabled=true;back.disabled=true;next.textContent='Отправляем…';error.textContent='';
 try{
  let pending;try{pending=JSON.parse(sessionStorage.getItem('concept-pending-lead'))}catch{}
  if(!pending?.id||!pending?.receipt){const b=new Uint8Array(32);crypto.getRandomValues(b);pending={id:crypto.randomUUID(),receipt:[...b].map(x=>x.toString(16).padStart(2,'0')).join('')};sessionStorage.setItem('concept-pending-lead',JSON.stringify(pending))}
  const response=await fetch(window.CONCEPT_API_BASE.replace(/\/$/,'')+'/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...pending,name:contact.name.trim(),phone:contact.phone,answers:serverAnswers(),consent:contact.consent}),signal:AbortSignal.timeout(25000)});
  const result=await response.json();if(!response.ok||!result.ok)throw Error('delivery_failed');
  sessionStorage.setItem('concept-submitted-lead',JSON.stringify({...pending,api:window.CONCEPT_API_BASE}));sessionStorage.removeItem('concept-pending-lead');
  location.assign('thank-you.html');
 }catch{error.textContent='Не удалось подтвердить отправку заявки. Ваши ответы остались в форме. Попробуйте ещё раз или напишите нам в WhatsApp.';next.disabled=false;back.disabled=false;next.textContent='Получить скидку';sendingLead=false}
}

// Mobile button: shown once the first screen's button is scrolled away, hidden near the quiz block and contacts.
(function(){
 const bar=document.getElementById('mobile-bar');if(!bar||!('IntersectionObserver' in window))return;
 const visible=new Set();
 const observer=new IntersectionObserver(entries=>{entries.forEach(e=>e.isIntersecting?visible.add(e.target):visible.delete(e.target));bar.hidden=visible.size>0},{threshold:0.15});
 ['.hero2-actions','.doctor-copy .button','.implants-section .button','.reviews-section .button','.quiz-section','.contact-section'].forEach(sel=>{const el=document.querySelector(sel);if(el)observer.observe(el)});
})();
// Reveal sections on scroll; content stays visible without JS or with reduced motion.
(function(){
 if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const els=document.querySelectorAll('main section:not(.hero2) h2, .section-intro, .approach-grid article, .doctor-photo, .doctor-copy > *, .video-card, .review-card, .implant-card, .passport-band, .rating-badge, .faq details, .quiz-launch-card, .contact-section .wrap > *');
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
 els.forEach((el,i)=>{const r=el.getBoundingClientRect();if(r.top<innerHeight)return;el.classList.add('reveal');el.style.transitionDelay=(i%3)*80+'ms';io.observe(el)});
})();
// Keep the hero video quiet for visitors who prefer less motion.
(function(){const v=document.querySelector('.hero2-video');if(v&&matchMedia('(prefers-reduced-motion: reduce)').matches){v.removeAttribute('autoplay');v.pause()}})();
