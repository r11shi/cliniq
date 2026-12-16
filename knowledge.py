"""ClinIQ's reviewed scope is a small set of source-linked education cards."""
from dataclasses import dataclass

LANGUAGES = ("en", "hi", "mr")

@dataclass(frozen=True)
class Card:
    topic: str
    name: str
    url: str
    text: tuple[str, str, str]
    keywords: str

CARDS = {
    "bp_numbers": Card(
        "bp", "American Heart Association · Blood Pressure Explained",
        "https://www.heart.org/en/health-topics/high-blood-pressure/blood-pressure-explained",
        (
            "A blood pressure reading has two numbers. The upper number, systolic pressure, measures pressure while your heart beats. The lower number, diastolic pressure, measures pressure between beats.",
            "रक्तचाप में दो संख्याएँ होती हैं। ऊपर की संख्या, सिस्टोलिक दबाव, दिल की धड़कन के समय का दबाव है। नीचे की संख्या, डायस्टोलिक दबाव, धड़कनों के बीच का दबाव है।",
            "रक्तदाबात दोन आकडे असतात. वरचा आकडा, सिस्टोलिक दाब, हृदय धडधडते तेव्हाचा दाब आहे. खालचा आकडा, डायस्टोलिक दाब, दोन ठोक्यांमधील दाब दर्शवतो.",
        ),
        "bp blood pressure systolic diastolic number numbers upper lower top bottom meaning mean mmhg "
        "रक्तचाप सिस्टोलिक डायस्टोलिक ऊपर नीचे संख्या बीपी रक्तदाब खालचा वरचा अंक दाब आकडा",
    ),
    "bp_log": Card(
        "bp", "American Heart Association · Home Blood Pressure Monitoring",
        "https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/monitoring-your-blood-pressure-at-home",
        (
            "A dated home blood pressure log helps your clinician review readings over time. Record both numbers and bring the log to the appointment. Ask your clinician how often they want you to measure.",
            "तारीख के साथ घर के रक्तचाप का रिकॉर्ड डॉक्टर को समय के साथ बदलाव देखने में मदद करता है। दोनों संख्याएँ लिखें और रिकॉर्ड मुलाकात में लाएँ। डॉक्टर से पूछें कि कितनी बार मापना है।",
            "तारखेसह घरच्या रक्तदाबाची नोंद डॉक्टरांना कालांतराने झालेले बदल पाहण्यास मदत करते. दोन्ही आकडे लिहून नोंद भेटीला आणा. किती वेळा मोजायचे ते डॉक्टरांना विचारा.",
        ),
        "bp blood pressure monitoring monitor home measure measurement cuff record log readings diary track "
        "घर माप रिकॉर्ड लॉग रीडिंग नोंद मोजणे घरी मोजमाप",
    ),
    "a1c": Card(
        "diabetes", "NIDDK · The A1C Test & Diabetes",
        "https://www.niddk.nih.gov/health-information/diagnostic-tests/a1c-test",
        (
            "An HbA1c test reflects average blood glucose over about three months. A finger-prick glucose reading measures glucose at the time you take it. Your clinician can explain how the two fit together.",
            "HbA1c लगभग तीन महीनों की औसत ब्लड शुगर बताता है। उंगली से ली गई रीडिंग उस समय का ग्लूकोज़ दिखाती है। डॉक्टर समझा सकते हैं कि दोनों को साथ कैसे देखें।",
            "HbA1c साधारण तीन महिन्यांतील रक्तातील साखरेची सरासरी दर्शवते. बोटातून घेतलेले मोजमाप त्या वेळची साखर दाखवते. दोन्ही अहवाल एकत्र कसे समजून घ्यायचे ते डॉक्टर सांगू शकतात.",
        ),
        "hba1c a1c glucose diabetes blood sugar finger prick test three months meaning average "
        "शुगर ग्लूकोज़ मधुमेह साखर ग्लुकोज औसत सरासरी महीने महिने",
    ),
    "ef": Card(
        "heart", "American Heart Association · Ejection Fraction",
        "https://www.heart.org/en/health-topics/heart-failure/diagnosing-heart-failure/ejection-fraction-heart-failure-measurement",
        (
            "Ejection fraction is the percentage of blood that the heart's main pumping chamber pushes out with each beat. It is one measurement your clinician considers alongside symptoms and other results.",
            "इजेक्शन फ्रैक्शन बताता है कि दिल का मुख्य पंपिंग कक्ष हर धड़कन में अपने अंदर के खून का कितना प्रतिशत बाहर भेजता है। डॉक्टर इसे लक्षणों और अन्य रिपोर्टों के साथ देखते हैं।",
            "इजेक्शन फ्रॅक्शन म्हणजे हृदयाचा मुख्य पंप करणारा कप्पा प्रत्येक ठोक्यात त्यातील किती टक्के रक्त बाहेर पाठवतो. डॉक्टर हा आकडा लक्षणे आणि इतर निकालांसोबत पाहतात.",
        ),
        "heart failure ef ejection fraction ventricle pumping echo echocardiogram meaning percentage "
        "हृदय दिल इजेक्शन फ्रैक्शन फ्रॅक्शन पंप",
    ),
    "stroke_rehab": Card(
        "stroke", "American Stroke Association · Stroke Rehabilitation",
        "https://www.stroke.org/en/life-after-stroke/stroke-rehab",
        (
            "Stroke rehabilitation can help people work on abilities affected by stroke. The rehabilitation plan depends on the person, so ask the care team which activities and follow-up visits are part of your plan.",
            "स्ट्रोक के बाद पुनर्वास प्रभावित क्षमताओं पर काम करने में मदद कर सकता है। योजना हर व्यक्ति के लिए अलग होती है, इसलिए देखभाल टीम से गतिविधियों और अगली मुलाकातों के बारे में पूछें।",
            "स्ट्रोकनंतर पुनर्वसनामुळे प्रभावित क्षमतांवर काम करता येते. प्रत्येक व्यक्तीची योजना वेगळी असते. तुमच्या योजनेतील उपक्रम आणि पुढील भेटींबद्दल उपचार पथकाला विचारा.",
        ),
        "stroke rehabilitation rehab recovery followup after care therapy discharge movement "
        "स्ट्रोक पुनर्वास पुनर्वसन सुधार ठीक फिजियो थेरपी",
    ),
}
