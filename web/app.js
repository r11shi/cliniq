const $=s=>document.querySelector(s)
const copy={
en:`ClinIQ / Follow-up
Prepare for your next visit
For people already diagnosed with a selected condition. Research only. No diagnosis, treatment or emergency assessment. Use de-identified information.
Heart failure · Compare reports
What changed since your last visit?
Dictate
Clear all
Dictation may send audio to your browser provider. Type for privacy. Review the transcript.
Visit brief
Questions for my clinician
Prioritize with MedGemma 2
Print or save PDF
Research · 90-day mortality
Experimental model output for the current column. Never use for care. Requires all four inputs within training ranges.
Five-fold internal validation. Pair uses EF and creatinine. Lower Brier is better. No external validation.
Previous
Current
Age
Ejection fraction
Serum creatinine
Serum sodium
years
current values
Check units or values outside study range
Unavailable. Use the local MedGemma server.
Send de-identified notes and measurements to the configured MedGemma server?
Reviewing…
MedGemma selected the first question. Verify with your clinician.
Microphone unavailable. Type instead.
Which measurements should I bring to the next visit?
How does my ejection fraction compare with my last report?
What should we review about my kidney function?
What does my sodium result mean for my follow-up?
Which changes in my symptoms should we discuss today?
Allow your browser speech service to process audio?
eligible / events / excluded
Missing
Log-odds contributions relative to study means
Stop`,
hi:`ClinIQ / फ़ॉलो-अप
अगली मुलाकात की तैयारी
पहले से निदान वाले लोगों के लिए। केवल शोध हेतु। निदान, इलाज या आपातकालीन जाँच के लिए नहीं। पहचान की जानकारी न दें।
हृदय विफलता · रिपोर्ट की तुलना
पिछली मुलाकात से क्या बदला?
बोलें
सब हटाएँ
ब्राउज़र सेवा को आवाज़ भेजी जा सकती है। गोपनीयता के लिए टाइप करें। लिखे शब्द जाँचें।
मुलाकात का सार
डॉक्टर से सवाल
MedGemma 2 से प्राथमिकता चुनें
प्रिंट या PDF सहेजें
शोध · 90 दिन में मृत्यु
वर्तमान आँकड़ों पर प्रयोगात्मक परिणाम। इलाज के लिए उपयोग न करें। चारों मान प्रशिक्षण सीमा में चाहिए।
पाँच भागों में आंतरिक परीक्षण। Pair में EF और क्रिएटिनिन हैं। कम Brier बेहतर है। बाहरी परीक्षण नहीं हुआ।
पिछला
वर्तमान
उम्र
इजेक्शन फ्रैक्शन
सीरम क्रिएटिनिन
सीरम सोडियम
वर्ष
वर्तमान मान
इकाई और अध्ययन सीमा जाँचें
उपलब्ध नहीं। स्थानीय MedGemma सर्वर चलाएँ।
पहचान रहित नोट और मान MedGemma सर्वर को भेजें?
समीक्षा जारी है…
पहला सवाल MedGemma ने चुना। डॉक्टर से जाँचें।
माइक उपलब्ध नहीं। टाइप करें।
अगली बार कौन सी रिपोर्ट लाऊँ?
पिछली रिपोर्ट से मेरे EF में क्या बदलाव है?
गुर्दे की कार्यक्षमता पर क्या चर्चा करें?
सोडियम की रिपोर्ट का मेरे फ़ॉलो-अप पर क्या असर है?
लक्षणों में कौन से बदलाव पर आज बात करें?
ब्राउज़र सेवा को आवाज़ संसाधित करने दें?
पात्र / मृत्यु / बाहर रखे गए
उपलब्ध नहीं
अध्ययन औसत से लॉग-ऑड्स में योगदान
रोकें`,
mr:`ClinIQ / पुढील भेट
पुढील भेटीची तयारी
आधीच निदान झालेल्यांसाठी. फक्त संशोधनासाठी. निदान, उपचार किंवा आपत्कालीन तपासणीसाठी नाही. ओळख पटवणारी माहिती देऊ नका.
हृदय निकामी होणे · अहवालांची तुलना
मागील भेटीपासून काय बदलले?
बोला
सर्व पुसा
ब्राउझर सेवेला आवाज पाठवला जाऊ शकतो. गोपनीयतेसाठी टाइप करा. मजकूर तपासा.
भेटीचा सारांश
डॉक्टरांना प्रश्न
MedGemma 2 ने प्राधान्य ठरवा
प्रिंट किंवा PDF जतन करा
संशोधन · ९० दिवसांतील मृत्यू
सध्याच्या मूल्यांवरील प्रायोगिक निकाल. उपचारांसाठी वापरू नका. चारही मूल्ये प्रशिक्षण मर्यादेत हवीत.
पाच भागांत अंतर्गत चाचणी. Pair मध्ये EF आणि क्रिएटिनिन आहेत. कमी Brier चांगला. बाह्य चाचणी झालेली नाही.
मागील
सध्याचे
वय
इजेक्शन फ्रॅक्शन
सीरम क्रिएटिनिन
सीरम सोडियम
वर्षे
सध्याची मूल्ये
एकक व अभ्यासातील मर्यादा तपासा
उपलब्ध नाही. स्थानिक MedGemma सर्व्हर चालवा.
ओळख नसलेल्या नोंदी आणि मूल्ये MedGemma सर्व्हरला पाठवायची?
तपासत आहे…
पहिला प्रश्न MedGemma ने निवडला. डॉक्टरांकडून तपासून घ्या.
माइक उपलब्ध नाही. टाइप करा.
पुढच्या वेळी कोणते अहवाल आणू?
मागील अहवालापासून माझ्या EF मध्ये काय बदल झाला?
मूत्रपिंडाच्या कार्याबद्दल काय चर्चा करावी?
सोडियमच्या निकालाचा पुढील भेटीसाठी काय अर्थ आहे?
लक्षणांतील कोणत्या बदलांवर आज बोलावे?
ब्राउझर सेवेला आवाज प्रक्रिया करू द्यायची?
पात्र / मृत्यू / वगळलेले
उपलब्ध नाही
अभ्यासाच्या सरासरीपासून लॉग-ऑड्समधील योगदान
थांबा`
}
let t,revision=0,payload,rec
const units=['','%','mg/dL','mmol/L']
const inputs=Array.from({length:8},()=>{
 const e=document.createElement('input')
 e.type='number';e.step='any';e.min=0;e.placeholder='—';e.oninput=render
 return e
})
function line(parent,value,tag='div'){
 const el=document.createElement(tag);el.textContent=value;parent.append(el);return el
}
function translate(){
 const lang=$('#lang').value
 document.documentElement.lang=lang
 t=copy[lang].split('\n'); units[0]=t[21]
 document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t[e.dataset.i])
 const grid=$('#matrix');grid.replaceChildren()
 const head=line(grid,'');head.className='row'
 for(const label of ['',t[15],t[16]])line(head,label)
 study.fields.forEach((_,i)=>{
  const row=line(grid,'');row.className='row'
  line(line(row,t[17+i]),units[i],'span')
  for(let j=0;j<2;j++){
   const input=inputs[2*i+j];input.setAttribute('aria-label',t[15+j]+' '+t[17+i]+' '+units[i]);row.append(input)
  }
 })
 $('#cohort').textContent=t[35]+' · '+[study.n,study.events,study.excluded].join(' / ')
 intake();render()
}
function evaluate(x){
 if(x.some((v,i)=>v===null||v<study.bounds[i][0]||v>study.bounds[i][1]))return null
 const terms=x.map((v,i)=>(v-study.mean[i])/study.sd[i]*study.coef[i])
 return {terms,p:1/(1+Math.exp(-terms.reduce((a,b)=>a+b,study.intercept)))}
}
function questions(ids){
 $('#questions').replaceChildren()
 ids.forEach(i=>line($('#questions'),i<5?t[29+i]:extra[$('#lang').selectedIndex][i-5],'li'))
}
function render(){
 revision++;$('#status').textContent=''
 safetyCheck()
 const vals=inputs.map(e=>e.value===''?null:Number(e.value))
 const heart=topics.has(0);for(const el of document.querySelectorAll('#matrix,section>h2[data-i="3"],hr,details,#summary,#progress,progress'))el.hidden=!heart
 const current=vals.filter((_,i)=>i%2),previous=vals.filter((_,i)=>!(i%2))
 const n=current.filter(v=>v!==null).length
 $('#progress').textContent=n+' / 4 '+t[22];$('progress').value=n
 $('#summary').replaceChildren()
 current.forEach((v,i)=>{
  const a=previous[i],delta=a===null||v===null?'':' ('+(v>a?'+':'')+Number((v-a).toFixed(3))+')'
  line($('#summary'),t[17+i]+' · '+(a===null?'':a+' → ')+(v===null?t[36]:v+' '+units[i])+delta)
 })
 const note=$('#note').value.trim()
 $('#story').textContent=note
 if(!heart){current.fill(null);previous.fill(null)}
 const result=evaluate(current)
 $("#posterior").textContent="Bayes · "+bayes(current).map(([i,p])=>t[17+i]+" "+(100*p).toFixed(1)+"%").join(" → ")
 $('#score').textContent=result?(100*result.p).toFixed(1)+'%':n<4?t[36]:t[23]
 $('#why').replaceChildren()
 if(result){
  line($('#why'),t[37]);result.terms.forEach((v,i)=>line($('#why'),t[17+i]+' '+v.toFixed(3)))
 }else study.bounds.forEach(([lo,hi],i)=>line($('#why'),t[17+i]+' · '+lo+'–'+hi+' '+units[i]))
 const ids=[1,2,3].sort((a,b)=>result?Math.abs(result.terms[b])-Math.abs(result.terms[a]):0)
 if(!result)ids.unshift(0)
 if(!heart)ids.length=0
 for(const i of topics)if(i)ids.unshift(i+4)
 if(note||!ids.length)ids.unshift(4)
 questions(ids)
 payload={history:$("#answers").textContent,current,previous,note,ids,language:$('#lang').value,terms:result?.terms??null}
}
$('#ai').onclick=async()=>{
 if(!confirm(t[25]))return
 const rev=revision
 $('#status').textContent=t[26];$('#ai').disabled=true
 try{
  const r=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
  if(!r.ok)throw Error()
  const {id,quotes}=await r.json()
  if(rev!==revision)return
  if(!payload.ids.includes(id))throw Error()
  questions([id,...payload.ids.filter(x=>x!==id)])
  $('#status').textContent=t[27]+' '+quotes.filter(q=>payload.note.includes(q)).map(q=>'«'+q+'»').join(' ')
 }catch{if(rev===revision)$('#status').textContent=t[24]}
 finally{$('#ai').disabled=false}
}
function cancel(){const old=rec;rec=null;old?.abort();$('#voice').textContent=t[5]}
$('#voice').onclick=()=>{
 if(rec){rec.stop();return}
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech){$('#status').textContent=t[28];return}
 if(!confirm(t[34]))return
 const active=rec=new Speech();active.lang=$('#lang').value+'-IN'
 active.onresult=e=>{
  if(rec!==active)return
  $('#note').value=($('#note').value+' '+e.results[0][0].transcript).trim().slice(0,1200);render()
 }
 active.onerror=()=>{if(active===rec)$('#status').textContent=t[28]}
 active.onend=()=>{if(active===rec){rec=null;$('#voice').textContent=t[5]}}
 active.start();$('#voice').textContent=t[38]
}
$('#clear').onclick=()=>{cancel();responses.fill("");topics=new Set([0]);intake();inputs.forEach(e=>e.value='');$('#note').value='';render()}
$('#note').oninput=render
$('#lang').onchange=()=>{cancel();translate()}
$('#print').onclick=()=>window.print()
for(const [key,values] of Object.entries(study.metrics)){
 const row=line($('tbody'),'','tr')
 for(const v of [key,...values])line(row,v,'td')
}
$("#urgent").onchange=render;translate()
