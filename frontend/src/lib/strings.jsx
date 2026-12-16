"use client";

import { createContext, useContext, useEffect, useState } from "react";

// Fixed UI and assistant wording. Safety text is never model-generated.
// Hindi and Marathi should be reviewed by a native speaker before a pilot.
export const STRINGS = {
  en: {
    navMenu: "Menu", navCheckup: "Check-up", navHistory: "My check-ups", navDoctor: "For doctors", navEvidence: "Evidence",
    lightMode: "Light mode", darkMode: "Dark mode",
    disclaimerShort: "ClinIQ prepares you for a doctor. It does not diagnose or prescribe. Emergency: 112 / 108.",
    disclaimer: "ClinIQ prepares you for a doctor visit. It does not diagnose or prescribe. In an emergency call 112 or 108.",
    hello: "Hi, I'm ClinIQ.",
    helloSub: "Tell me what's bothering you, or share a blood test report. I'll check for warning signs, explain what your values mean, ask the few questions a doctor would ask, and prepare a one-page brief for your visit.",
    s1: "My sugar report came, HbA1c is 7.2. What does it mean?",
    s2: "I get breathless when I climb stairs",
    s3: "My BP readings are around 150/95",
    s4: "I want to upload my blood test report",
    placeholder: "Type or speak in English, हिन्दी or मराठी…",
    attach: "Attach report",
    understood: "Here is what I understood",
    nothingExtracted: "I noted your words. Nothing measurable was mentioned.",
    aiOffline: "My AI reader is busy right now. I still checked your words for warning signs. You can continue with the buttons.",
    needProfile: "To compare you with people like you, I need a few basics.",
    age: "Age", sex: "Sex", male: "Male", female: "Female", height: "Height (cm)", weight: "Weight (kg)", save: "Continue",
    emergencyCheck: "Right now, do you have any of these?",
    reportAsk: "Do you have a recent blood test report? A PDF or a clear photo works. I'll show you every value I read before using it.",
    upload: "Upload report", noReport: "I don't have one", reading: "Reading your report…",
    confirmValues: "I read these values. Please check them against your report.", useValues: "Looks right",
    noValuesFound: "I couldn't find supported values in that file. You can type them instead.",
    questionIntro: "One quick question",
    whyAsked: "Why this question? It reduces uncertainty the most right now",
    yes: "Yes", no: "No", notSure: "Not sure",
    resultsIntro: "Here is your check-up summary",
    findings: "What your values show", estimates: "How common these conditions are for people like you",
    estimatesNote: "Calibrated estimates from models trained on 17,961 real adults (US NHANES survey). They are not a diagnosis.",
    flagged: "Discuss with doctor", notFlagged: "Not flagged", uncertain: "Uncertain", average: "average",
    drivers: "What influenced this most",
    explainTitle: "In simple words", explaining: "Writing an explanation and checking every sentence against your data…",
    briefTitle: "Brief for your doctor", makeBrief: "Prepare doctor brief", shareDoctor: "Share with doctor",
    shareText: "Show this QR to your doctor, or send the link. It opens a read-only brief where the doctor can add notes.",
    askMore: "You can ask me anything about these results.",
    emergencyTitle: "Get emergency help now", urgentTitle: "See a doctor today",
    clinicalState: "Clinical context", uncertainty: "Remaining uncertainty", bits: "bits", known: "inputs known",
    pipeline: "Engine", sources: "Sources", printBrief: "Print", newCheck: "New check-up",
    speak: "Speak", listening: "Listening…", deleteData: "Delete this check-up",
    historyTitle: "My check-ups", historyEmpty: "No check-ups yet on this device.",
    stored: "Stored on this device only. No name, phone or email is collected.",
    c_diabetes: "Diabetes", c_hypertension: "High blood pressure", c_heart_disease: "Heart disease", c_stroke: "Stroke (history)", c_asthma: "Asthma",
  },
  hi: {
    navMenu: "मेनू", navCheckup: "जांच", navHistory: "मेरी जांचें", navDoctor: "डॉक्टरों के लिए", navEvidence: "प्रमाण",
    lightMode: "लाइट मोड", darkMode: "डार्क मोड",
    disclaimerShort: "ClinIQ आपको डॉक्टर से मिलने के लिए तैयार करता है। यह निदान या दवा नहीं देता। आपातकाल: 112 / 108.",
    disclaimer: "ClinIQ आपको डॉक्टर से मिलने के लिए तैयार करता है। यह निदान या दवा नहीं देता। आपात स्थिति में 112 या 108 पर कॉल करें।",
    hello: "नमस्ते, मैं ClinIQ हूं।",
    helloSub: "बताइए क्या परेशानी है, या अपनी ब्लड टेस्ट रिपोर्ट दिखाइए। मैं ख़तरे के संकेत जांचूंगा, आपके मानों का मतलब समझाऊंगा, डॉक्टर जो कुछ सवाल पूछते हैं वो पूछूंगा, और आपकी विज़िट के लिए एक पेज का सारांश तैयार करूंगा।",
    s1: "मेरी शुगर रिपोर्ट आई है, HbA1c 7.2 है। इसका क्या मतलब है?",
    s2: "सीढ़ियां चढ़ते समय मेरी सांस फूलती है",
    s3: "मेरा BP लगभग 150/95 रहता है",
    s4: "मैं अपनी ब्लड टेस्ट रिपोर्ट अपलोड करना चाहता/चाहती हूं",
    placeholder: "हिन्दी, मराठी या English में लिखें या बोलें…",
    attach: "रिपोर्ट जोड़ें",
    understood: "मैंने यह समझा",
    nothingExtracted: "मैंने आपकी बात नोट कर ली। कोई माप नहीं बताया गया।",
    aiOffline: "मेरा AI अभी व्यस्त है। फिर भी मैंने आपके शब्दों में ख़तरे के संकेत जांचे। आप बटनों से आगे बढ़ सकते हैं।",
    needProfile: "आपकी तुलना आपके जैसे लोगों से करने के लिए कुछ बुनियादी जानकारी चाहिए।",
    age: "उम्र", sex: "लिंग", male: "पुरुष", female: "महिला", height: "लंबाई (सेमी)", weight: "वज़न (किलो)", save: "आगे बढ़ें",
    emergencyCheck: "क्या अभी आपको इनमें से कुछ है?",
    reportAsk: "क्या आपके पास हाल की ब्लड टेस्ट रिपोर्ट है? PDF या साफ़ फोटो चलेगी। इस्तेमाल से पहले मैं हर मान आपको दिखाऊंगी।",
    upload: "रिपोर्ट अपलोड करें", noReport: "मेरे पास नहीं है", reading: "रिपोर्ट पढ़ी जा रही है…",
    confirmValues: "मैंने ये मान पढ़े। कृपया अपनी रिपोर्ट से मिलाएं।", useValues: "सही है",
    noValuesFound: "इस फ़ाइल में समर्थित मान नहीं मिले। आप उन्हें टाइप कर सकते हैं।",
    questionIntro: "एक छोटा सवाल",
    whyAsked: "यह सवाल क्यों? इससे अभी अनिश्चितता सबसे ज़्यादा घटती है",
    yes: "हां", no: "नहीं", notSure: "पता नहीं",
    resultsIntro: "आपकी जांच का सारांश",
    findings: "आपके मान क्या दिखाते हैं", estimates: "आपके जैसे लोगों में ये स्थितियां कितनी आम हैं",
    estimatesNote: "17,961 असली वयस्कों (अमेरिकी NHANES सर्वे) पर प्रशिक्षित मॉडल के कैलिब्रेटेड अनुमान। यह निदान नहीं है।",
    flagged: "डॉक्टर से चर्चा करें", notFlagged: "संकेत नहीं", uncertain: "अनिश्चित", average: "औसत",
    drivers: "सबसे ज़्यादा असर किसका",
    explainTitle: "सरल शब्दों में", explaining: "व्याख्या लिखी जा रही है और हर वाक्य आपके डेटा से जांचा जा रहा है…",
    briefTitle: "डॉक्टर के लिए सारांश", makeBrief: "डॉक्टर सारांश बनाएं", shareDoctor: "डॉक्टर के साथ साझा करें",
    shareText: "यह QR अपने डॉक्टर को दिखाएं या लिंक भेजें। इससे एक सारांश खुलता है जिसमें डॉक्टर नोट जोड़ सकते हैं।",
    askMore: "इन परिणामों के बारे में आप मुझसे कुछ भी पूछ सकते हैं।",
    emergencyTitle: "अभी आपातकालीन मदद लें", urgentTitle: "आज ही डॉक्टर को दिखाएं",
    clinicalState: "क्लिनिकल जानकारी", uncertainty: "बची हुई अनिश्चितता", bits: "बिट", known: "जानकारियां ज्ञात",
    pipeline: "इंजन", sources: "स्रोत", printBrief: "प्रिंट", newCheck: "नई जांच",
    speak: "बोलें", listening: "सुन रहे हैं…", deleteData: "यह जांच मिटाएं",
    historyTitle: "मेरी जांचें", historyEmpty: "इस डिवाइस पर अभी कोई जांच नहीं।",
    stored: "सिर्फ़ इसी डिवाइस पर। नाम, फ़ोन या ईमेल नहीं लिया जाता।",
    c_diabetes: "डायबिटीज़ (शुगर)", c_hypertension: "हाई ब्लड प्रेशर", c_heart_disease: "दिल की बीमारी", c_stroke: "स्ट्रोक (पहले हुआ)", c_asthma: "अस्थमा (दमा)",
  },
  mr: {
    navMenu: "मेनू", navCheckup: "तपासणी", navHistory: "माझ्या तपासण्या", navDoctor: "डॉक्टरांसाठी", navEvidence: "पुरावे",
    lightMode: "लाइट मोड", darkMode: "डार्क मोड",
    disclaimerShort: "ClinIQ तुम्हाला डॉक्टरांच्या भेटीसाठी तयार करते. हे निदान किंवा औषध देत नाही. आपत्कालीन: 112 / 108.",
    disclaimer: "ClinIQ तुम्हाला डॉक्टरांच्या भेटीसाठी तयार करते. हे निदान किंवा औषध देत नाही. आपत्कालीन स्थितीत 112 किंवा 108 वर कॉल करा.",
    hello: "नमस्कार, मी ClinIQ.",
    helloSub: "काय त्रास होतोय ते सांगा, किंवा तुमचा रक्त तपासणी रिपोर्ट द्या. मी धोक्याची लक्षणे तपासेन, तुमच्या मूल्यांचा अर्थ समजावेन, डॉक्टर विचारतात ते काही प्रश्न विचारेन, आणि भेटीसाठी एका पानाचा सारांश तयार करेन.",
    s1: "माझा शुगर रिपोर्ट आला, HbA1c 7.2 आहे. याचा अर्थ काय?",
    s2: "जिना चढताना मला धाप लागते",
    s3: "माझा BP साधारण 150/95 असतो",
    s4: "मला माझा रक्त तपासणी रिपोर्ट अपलोड करायचा आहे",
    placeholder: "मराठी, हिन्दी किंवा English मध्ये लिहा किंवा बोला…",
    attach: "रिपोर्ट जोडा",
    understood: "मला हे समजले",
    nothingExtracted: "मी तुमचे म्हणणे नोंदवले. कोणतेही मोजमाप सांगितले नाही.",
    aiOffline: "माझे AI सध्या व्यस्त आहे. तरीही मी तुमच्या शब्दांत धोक्याची लक्षणे तपासली. तुम्ही बटणांनी पुढे जाऊ शकता.",
    needProfile: "तुमची तुलना तुमच्यासारख्या लोकांशी करण्यासाठी थोडी मूलभूत माहिती हवी.",
    age: "वय", sex: "लिंग", male: "पुरुष", female: "स्त्री", height: "उंची (सेमी)", weight: "वजन (किलो)", save: "पुढे",
    emergencyCheck: "आत्ता तुम्हाला यापैकी काही होत आहे का?",
    reportAsk: "तुमच्याकडे अलीकडचा रक्त तपासणी रिपोर्ट आहे का? PDF किंवा स्पष्ट फोटो चालेल. वापरण्यापूर्वी मी प्रत्येक मूल्य तुम्हाला दाखवेन.",
    upload: "रिपोर्ट अपलोड करा", noReport: "माझ्याकडे नाही", reading: "रिपोर्ट वाचत आहे…",
    confirmValues: "मी ही मूल्ये वाचली. कृपया तुमच्या रिपोर्टशी जुळवा.", useValues: "बरोबर आहे",
    noValuesFound: "या फाइलमध्ये समर्थित मूल्ये सापडली नाहीत. तुम्ही ती टाइप करू शकता.",
    questionIntro: "एक छोटा प्रश्न",
    whyAsked: "हा प्रश्न का? यामुळे आत्ता अनिश्चितता सर्वाधिक कमी होते",
    yes: "हो", no: "नाही", notSure: "माहीत नाही",
    resultsIntro: "तुमच्या तपासणीचा सारांश",
    findings: "तुमची मूल्ये काय दाखवतात", estimates: "तुमच्यासारख्या लोकांमध्ये हे आजार किती सामान्य आहेत",
    estimatesNote: "17,961 खऱ्या प्रौढांवर (अमेरिकन NHANES सर्वेक्षण) प्रशिक्षित मॉडेलचे कॅलिब्रेटेड अंदाज. हे निदान नाही.",
    flagged: "डॉक्टरांशी चर्चा करा", notFlagged: "संकेत नाही", uncertain: "अनिश्चित", average: "सरासरी",
    drivers: "सर्वाधिक प्रभाव कशाचा",
    explainTitle: "सोप्या शब्दांत", explaining: "स्पष्टीकरण लिहित आहे आणि प्रत्येक वाक्य तुमच्या माहितीशी तपासत आहे…",
    briefTitle: "डॉक्टरांसाठी सारांश", makeBrief: "डॉक्टर सारांश तयार करा", shareDoctor: "डॉक्टरांशी शेअर करा",
    shareText: "हा QR डॉक्टरांना दाखवा किंवा लिंक पाठवा. यातून एक सारांश उघडतो ज्यात डॉक्टर नोंदी जोडू शकतात.",
    askMore: "या निकालांबद्दल तुम्ही मला काहीही विचारू शकता.",
    emergencyTitle: "आत्ताच आपत्कालीन मदत घ्या", urgentTitle: "आजच डॉक्टरांना दाखवा",
    clinicalState: "क्लिनिकल माहिती", uncertainty: "उरलेली अनिश्चितता", bits: "बिट", known: "माहिती ज्ञात",
    pipeline: "इंजिन", sources: "स्रोत", printBrief: "प्रिंट", newCheck: "नवीन तपासणी",
    speak: "बोला", listening: "ऐकत आहे…", deleteData: "ही तपासणी हटवा",
    historyTitle: "माझ्या तपासण्या", historyEmpty: "या डिव्हाइसवर अजून तपासणी नाही.",
    stored: "फक्त याच डिव्हाइसवर. नाव, फोन किंवा ईमेल घेतला जात नाही.",
    c_diabetes: "मधुमेह (शुगर)", c_hypertension: "उच्च रक्तदाब", c_heart_disease: "हृदयविकार", c_stroke: "स्ट्रोक (पूर्वी झालेला)", c_asthma: "दमा",
  },
};


// Asha (the assistant character), accounts and the guided flow. Merged over the base strings.
const EXTRA = {
  en: {
    hello: "Hi, I'm Asha 👋",
    helloSub: "I help you get ready for your doctor visit. Tell me how you feel or share a blood report. In about 5 minutes you'll have a clear summary and a one-page brief for your doctor.",
    ashaRole: "Your visit-prep guide", online: "Online", thinking: "Asha is thinking",
    startHint: "Tap one to start, or type below",
    stepAbout: "About you", stepReport: "Report", stepQuestions: "Questions", stepResults: "Results", stepBrief: "Doctor brief",
    plan1: "Check for warning signs first", plan2: "Explain your report in plain words", plan3: "Ask only the questions that matter", plan4: "Prepare a brief for your doctor",
    navGuide: "How it works", signIn: "Sign in", signUp: "Create account", signOut: "Sign out", guest: "Continue as guest",
    name: "Your name", email: "Email", password: "Password (8+ characters)",
    authWhy: "Sign in to keep your check-ups private and open them on any device. You can also continue as a guest.",
    haveAccount: "Already have an account? Sign in", noAccount: "New here? Create an account",
    historyEmpty: "No check-ups yet.", stored: "Guest check-ups stay on this device. Sign in to keep them in your account.",
    signedInAs: "Signed in as",
  },
  hi: {
    hello: "नमस्ते, मैं आशा हूं 👋",
    helloSub: "मैं आपको डॉक्टर से मिलने के लिए तैयार करती हूं। बताइए आप कैसा महसूस कर रहे हैं या अपनी ब्लड रिपोर्ट दिखाइए। लगभग 5 मिनट में आपको साफ़ सारांश और डॉक्टर के लिए एक पेज का ब्रीफ़ मिलेगा।",
    ashaRole: "डॉक्टर विज़िट की तैयारी में आपकी साथी", online: "ऑनलाइन", thinking: "आशा सोच रही है",
    startHint: "शुरू करने के लिए एक चुनें, या नीचे लिखें",
    stepAbout: "आपके बारे में", stepReport: "रिपोर्ट", stepQuestions: "सवाल", stepResults: "नतीजे", stepBrief: "डॉक्टर ब्रीफ़",
    plan1: "पहले ख़तरे के संकेत जांचना", plan2: "आपकी रिपोर्ट आसान शब्दों में समझाना", plan3: "सिर्फ़ ज़रूरी सवाल पूछना", plan4: "डॉक्टर के लिए ब्रीफ़ तैयार करना",
    navGuide: "यह कैसे काम करता है", signIn: "साइन इन", signUp: "खाता बनाएं", signOut: "साइन आउट", guest: "गेस्ट के रूप में जारी रखें",
    name: "आपका नाम", email: "ईमेल", password: "पासवर्ड (8+ अक्षर)",
    authWhy: "अपनी जांचें निजी रखने और किसी भी डिवाइस पर खोलने के लिए साइन इन करें। आप गेस्ट के रूप में भी जारी रख सकते हैं।",
    haveAccount: "पहले से खाता है? साइन इन करें", noAccount: "नए हैं? खाता बनाएं",
    historyEmpty: "अभी कोई जांच नहीं।", stored: "गेस्ट जांचें इसी डिवाइस पर रहती हैं। उन्हें खाते में रखने के लिए साइन इन करें।",
    signedInAs: "साइन इन:",
  },
  mr: {
    hello: "नमस्कार, मी आशा 👋",
    helloSub: "मी तुम्हाला डॉक्टरांच्या भेटीसाठी तयार करते. तुम्हाला कसं वाटतंय ते सांगा किंवा रक्त तपासणीचा रिपोर्ट द्या. सुमारे 5 मिनिटांत तुम्हाला स्पष्ट सारांश आणि डॉक्टरांसाठी एका पानाचा ब्रीफ मिळेल.",
    ashaRole: "डॉक्टर भेटीच्या तयारीतील तुमची सोबती", online: "ऑनलाइन", thinking: "आशा विचार करत आहे",
    startHint: "सुरू करण्यासाठी एक निवडा, किंवा खाली लिहा",
    stepAbout: "तुमच्याबद्दल", stepReport: "रिपोर्ट", stepQuestions: "प्रश्न", stepResults: "निकाल", stepBrief: "डॉक्टर ब्रीफ",
    plan1: "आधी धोक्याची लक्षणे तपासणे", plan2: "तुमचा रिपोर्ट सोप्या शब्दांत समजावणे", plan3: "फक्त महत्त्वाचे प्रश्न विचारणे", plan4: "डॉक्टरांसाठी ब्रीफ तयार करणे",
    navGuide: "हे कसे काम करते", signIn: "साइन इन", signUp: "खाते तयार करा", signOut: "साइन आउट", guest: "गेस्ट म्हणून सुरू ठेवा",
    name: "तुमचे नाव", email: "ईमेल", password: "पासवर्ड (8+ अक्षरे)",
    authWhy: "तुमच्या तपासण्या खाजगी ठेवण्यासाठी आणि कोणत्याही डिव्हाइसवर उघडण्यासाठी साइन इन करा. तुम्ही गेस्ट म्हणूनही पुढे जाऊ शकता.",
    haveAccount: "आधीच खाते आहे? साइन इन करा", noAccount: "नवीन आहात? खाते तयार करा",
    historyEmpty: "अजून कोणतीही तपासणी नाही.", stored: "गेस्ट तपासण्या याच डिव्हाइसवर राहतात. खात्यात ठेवण्यासाठी साइन इन करा.",
    signedInAs: "साइन इन:",
  },
};
for (const l of Object.keys(EXTRA)) Object.assign(STRINGS[l], EXTRA[l]);

const Ctx = createContext({ lang: "en", setLang: () => {}, t: (k) => k });

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("en");
  useEffect(() => {
    const saved = localStorage.getItem("cliniq-lang");
    if (saved && STRINGS[saved]) setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = (l) => {
    if (STRINGS[l]) {
      setLangState(l);
      localStorage.setItem("cliniq-lang", l);
    }
  };
  const t = (k) => STRINGS[lang]?.[k] ?? STRINGS.en[k] ?? k;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);
