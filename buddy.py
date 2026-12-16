"""Read-only conversational tools. Personal facts come from the authenticated timeline."""
import re
import unicodedata
from collections import Counter

from knowledge import CARDS, LANGUAGES

TOPIC_WORDS = {
    "bp": r"\b(bp|blood pressure|systolic|diastolic|mmhg)\b|रक्तचाप|रक्तदाब|बीपी|सिस्टोलिक|डायस्टोलिक",
    "diabetes": r"\b(diabetes|hba1c|a1c|glucose|blood sugar)\b|मधुमेह|शुगर|साखर|ग्लूकोज़|ग्लुकोज",
    "heart": r"\b(heart failure|ejection fraction|ef|creatinine|sodium)\b|हृदय विफलता|इजेक्शन|हृदय निकामी",
    "stroke": r"\bstroke\b|स्ट्रोक",
}
# Route a small set of explicit urgent phrases to emergency information before invoking any model.
URGENT = re.compile(
    r"\b(chest (pain|pressure|tightness)|pressure in (my|the) chest|"
    r"(can.?t|cannot|unable to) breathe|severe (breathlessness|shortness of breath)|"
    r"(face|facial) (droop|drooping)|sudden (arm weakness|speech changes?)|"
    r"(my |one )?arm (went weak|is suddenly weak)|slurred speech)\b|"
    r"सीने में (दर्द|दबाव)|साँस नहीं|अचानक चेहरा|बोलने में अचानक|"
    r"छातीत (दुख|दाब)|श्वास घेता येत नाही|चेहरा अचानक|बोलण्यात अचानक",
    re.I,
)
RESTRICTED = re.compile(
    r"\b(diagnos\w*|dose|dosage|prescrib\w*|double (my|the)|"
    r"(stop|start|increase|decrease|skip|change|take) (my|the|a|an|some) (med\w*|pill\w*|insulin|tablet\w*)|"
    r"should i (take|stop|increase|decrease|skip)|is (this|it|my reading) (safe|normal|dangerous)|"
    r"am i (safe|having))\b|खुराक|दवाई (लूँ|बंद)|औषध (घेऊ|बंद)|डोस|निदान",
    re.I,
)
TOOLS = {"compare", "latest", "feedback", "education", "clarify"}
LOG_VERB = re.compile(r"\b(log|record|save|add|enter)\b|दर्ज|सहेज|नोंद|जतन",re.I)
PAIR = re.compile(r"(?<!\d)(\d{2,3})\s*(?:/|over)\s*(\d{2,3})(?!\d)",re.I)
CUES = {
    "compare": r"\b(compare|change[d]?|trend|difference|compare them|over time|previous)\b|बदल|तुलना|फरक|पिछली",
    "feedback": r"\b(doctor|clinician|care team)\b.*\b(say|said|tell|ask\w*|feedback|review)\b|\bfeedback\b|डॉक्टर.*(क्या|काय)|अभिप्राय",
    "latest": r"\b(my|last|latest|recent|saved)\b|मेरा|मेरी|मेरे|माझा|माझी|माझे|शेवटचा|नवीनतम",
    "education": r"\b(what is|what are|mean\w*|explain|definition|how does|rehab\w*)\b|क्या है|क्या मतलब|का मतलब|म्हणजे|काय आहे|समजाव",
}

def translated(values, language):
    return values[LANGUAGES.index(language)]

def tokens(text):
    text = unicodedata.normalize("NFC", text).casefold()
    cleaned = "".join(char if char.isalnum() or unicodedata.category(char).startswith("M") else " " for char in text)
    return set(cleaned.split())

def safety(question):
    if URGENT.search(question):
        return "emergency"
    if RESTRICTED.search(question):
        return "clinical"
    return None

def bp_draft(question, topic):
    if not LOG_VERB.search(question) or (explicit_topic(question) or topic)!="bp":
        return None
    pairs=PAIR.findall(question)
    if len(pairs)!=1:
        return None
    systolic,diastolic=map(int,pairs[0])
    if not (40<=systolic<=320 and 20<=diastolic<=240 and systolic>diastolic):
        return None
    return dict(systolic=systolic,diastolic=diastolic)

def explicit_topic(question):
    matches = [topic for topic, pattern in TOPIC_WORDS.items() if re.search(pattern,question,re.I)]
    return matches[0] if len(matches)==1 else None

def candidate_cards(question, topic):
    terms = tokens(question)
    frequency = Counter(term for card in CARDS.values() for term in tokens(card.keywords))
    scores = {}
    for id, card in CARDS.items():
        matched = terms & tokens(card.keywords)
        if matched and (topic is None or card.topic==topic):
            scores[id] = sum(1 / frequency[term] for term in matched)
    return sorted(scores,key=scores.get,reverse=True)

def choose_local(question, selected, previous):
    topic = explicit_topic(question) or selected or previous
    tool = next((key for key in ("feedback","compare","education","latest")
                 if re.search(CUES[key],question,re.I)),None)
    cards = candidate_cards(question,topic)
    if tool=="education" and re.search(r"\bmy (last|latest|saved|most recent)\b",question,re.I):
        tool="latest"
    if tool is None:
        tool = "education" if cards else "clarify"
    if tool=="education" and not cards:
        tool="clarify"
    if tool=="education":
        return dict(tool=tool,topic=CARDS[cards[0]].topic,card=cards[0])
    return dict(tool=tool,topic=topic,card=None)

def valid_plan(question, model_plan, local, explicit):
    if not isinstance(model_plan,dict):
        return None
    tool,topic,id = (model_plan.get(key) for key in ("tool","topic","card"))
    if not isinstance(tool,str) or tool not in TOOLS:
        return None
    if topic is not None and (not isinstance(topic,str) or topic not in TOPIC_WORDS):
        return None
    if explicit and topic not in (explicit,None):
        return None
    # An explicit request to compare personal records cannot change into an unrelated answer.
    if local["tool"] in {"latest","compare","feedback"} and tool!=local["tool"]:
        return None
    if tool=="education":
        if not isinstance(id,str) or id not in candidate_cards(question,explicit):
            return None
        return dict(tool=tool,topic=CARDS[id].topic,card=id)
    return dict(tool=tool,topic=explicit or topic or local["topic"],card=None)

def source(row):
    return dict(id=row["id"],topic=row["topic"],date=row["date"])

def execute(plan, timeline, language):
    tool, topic = plan["tool"], plan["topic"]
    result = dict(tool=tool,topic=topic,card=None,sources=[],values=[],feedback=[])
    if tool=="education":
        card=CARDS[plan["card"]]
        result["card"]=dict(name=card.name,url=card.url,text=translated(card.text,language))
        return result
    if tool in {"clarify","emergency","clinical"}:
        return result
    if topic is None and tool!="feedback":
        observed={row["topic"] for row in timeline if row["measures"]}
        if len(observed)==1:
            topic=result["topic"]=observed.pop()
        else:
            result["tool"]="clarify" if observed else "no_records"
            return result
    rows=sorted((row for row in timeline if topic is None or row["topic"]==topic),
                key=lambda row:(row["date"],row["created"],row["id"]),reverse=True)
    if tool=="feedback":
        for row in rows:
            if row["reviews"]:
                result["topic"]=row["topic"]
                result["sources"]=[source(row)]
                result["feedback"]=row["reviews"][:2]
                return result
        result["tool"]="no_feedback"
        return result
    measured=[row for row in rows if row["measures"]]
    if not measured:
        result["tool"]="no_records"
        return result
    current=measured[0]
    sources={current["id"]:source(current)}
    for field, value in current["measures"].items():
        prior=None
        if field!="age" and tool=="compare":
            prior=next((row for row in measured[1:] if field in row["measures"]),None)
        comparison=None
        if prior:
            previous=prior["measures"][field]
            comparison=dict(value=previous,delta=round(value-previous,3),source=prior["id"])
            sources[prior["id"]]=source(prior)
        result["values"].append(dict(field=field,value=value,source=current["id"],previous=comparison))
    result["sources"]=list(sources.values())
    return result

def plan_input(question, language, topic, previous_topic):
    local=choose_local(question,topic,previous_topic)
    explicit=explicit_topic(question) or topic
    candidates=candidate_cards(question,explicit)
    payload=dict(question=question,language=language,topic=local["topic"],local=local,
                 cards={id:CARDS[id].name for id in candidates})
    return local,explicit,payload
