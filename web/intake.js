const paths=[
['Heart failure','Stroke','Blood pressure','Diabetes','Asthma'],
['हृदय विफलता','स्ट्रोक','रक्तचाप','मधुमेह','अस्थमा'],
['हृदय निकामी होणे','स्ट्रोक','रक्तदाब','मधुमेह','दमा']]
const followups=[
['When did breathlessness or swelling change, if at all?','When were you last at your usual baseline? Record previous stroke symptoms only.','What was the last blood pressure reading and when was it taken?','When was glucose checked, in what units, and was it before or after food?','How often have breathing symptoms disturbed your sleep?'],
['साँस या सूजन में बदलाव कब हुआ, यदि हुआ हो?','आखिरी बार सामान्य कब थे? केवल पुराने स्ट्रोक के लक्षण लिखें।','पिछला रक्तचाप कितना था और कब मापा?','शुगर कब और किस इकाई में मापी, खाने के पहले या बाद में?','साँस की परेशानी से कितनी बार नींद टूटी?'],
['धाप किंवा सूज यात बदल झाला असल्यास कधी?','शेवटचे नेहमीसारखे कधी वाटले? फक्त मागील स्ट्रोकची लक्षणे लिहा.','शेवटचा रक्तदाब किती व कधी मोजला?','साखर कधी आणि कोणत्या एककात मोजली, जेवणाआधी की नंतर?','श्वासाच्या त्रासाने किती वेळा झोप मोडली?']]
const safety=[
'Chest pressure, severe trouble breathing, sudden facial droop, arm weakness or speech change, even if recently resolved? Call local emergency services now (India 112). Do not wait for this app.',
'सीने में दबाव, साँस में गंभीर परेशानी, अचानक चेहरा झुकना, हाथ में कमज़ोरी या बोलने में बदलाव, भले अभी ठीक हो गया हो? तुरंत आपात सेवा बुलाएँ (भारत 112)। इंतज़ार न करें।',
'छातीत दाब, तीव्र श्वासाचा त्रास, अचानक चेहरा वाकणे, हातात अशक्तपणा किंवा बोलण्यात बदल, आता थांबला असला तरी? लगेच आपत्कालीन सेवेला फोन करा (भारत 112). वाट पाहू नका.']
let topics=new Set([0]),responses=['','','','','']
function intake(){
 const k=$('#lang').selectedIndex
 $('#flag span').textContent=safety[k]
 $('#paths').replaceChildren();$('#follow').replaceChildren()
 paths[k].forEach((label,i)=>{
  const button=line($('#paths'),label,'button')
  button.setAttribute('aria-pressed',topics.has(i))
  button.onclick=()=>{
   if(topics.has(i)){topics.delete(i);responses[i]=''}else topics.add(i)
   intake();render()
  }
  if(topics.has(i)){
   const input=line(line($('#follow'),followups[k][i],'label'),'','input')
   input.maxLength=240;input.value=responses[i]
   input.oninput=()=>{responses[i]=input.value;render()}
  }
 })
}
function safetyCheck(){
 const k=$('#lang').selectedIndex
 const blocked=$('#urgent').checked
 $('.layout').hidden=blocked
 $('#paths').hidden=blocked;$('#follow').hidden=blocked
 $('#warning').textContent=blocked?['Emergency · 112','आपातकाल · 112','आपत्कालीन मदत · 112'][k]:''
 if(blocked)cancel()
 $('#answers').textContent=[...topics].map(i=>paths[k][i]+' · '+followups[k][i]+'\n'+(responses[i]||t[36])).join('\n')
}
function bayes(x){
 const b=study.bayes
 let odds=Math.log(b.prior/(1-b.prior)),steps=[]
 for(const [i,v] of x.entries()){
  if(v===null)continue
  if(v<study.bounds[i][0]||v>study.bounds[i][1])return []
  const loglike=j=>-.5*(Math.log(b.var[j][i])+(v-b.mu[j][i])**2/b.var[j][i])
  odds+=loglike(1)-loglike(0)
  steps.push([i,1/(1+Math.exp(-odds))])
 }
 return steps
}
const extra=[
['What changes since the stroke should we review?','How should we review my blood pressure log?','Which glucose readings should I bring?','How should we review nighttime breathing symptoms?'],
['स्ट्रोक के बाद किन बदलावों पर चर्चा करें?','रक्तचाप का रिकॉर्ड कैसे देखें?','शुगर की कौन सी रीडिंग लाऊँ?','रात में साँस की समस्या पर क्या चर्चा करें?'],
['स्ट्रोकनंतर कोणत्या बदलांवर चर्चा करावी?','रक्तदाबाच्या नोंदी कशा तपासाव्यात?','साखरेच्या कोणत्या नोंदी आणाव्यात?','रात्रीच्या श्वासाच्या त्रासाबद्दल काय चर्चा करावी?']]
