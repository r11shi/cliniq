let chatEpoch = 0;
let chatReady = false;
let lastTopic = null;
let requestPending = false;
let chatSpeech;

function switchPatientView(view) {
  const chatting = view === "chat";
  $("#buddy").hidden = !chatting;
  $("#checkin").hidden = chatting;
  $("#show-chat").setAttribute("aria-pressed", chatting);
  $("#show-records").setAttribute("aria-pressed", !chatting);
  renderBrief();
}

function configureChatModel(enabled) {
  chatReady = enabled;
  $("#chat-consent").hidden = !enabled;
  $("#chat-mode").textContent = t(enabled ? "chatMode" : "offline");
}

function updateChatLabels() {
  const selected = $("#chat-topic").value;
  $("#chat-topic").replaceChildren();
  node("option", t("autoTopic"), $("#chat-topic")).value = "";
  for (const topic of Object.keys(topics)) node("option", t(topic), $("#chat-topic")).value = topic;
  $("#chat-topic").value = selected;
  $("#chat-topic").setAttribute("aria-label", t("condition"));
  $("#question").placeholder = t("chatPlaceholder");
  $("#chat-examples").replaceChildren();
  for (const sample of ["sampleCompare", "sampleA1c", "sampleFeedback"]) {
    button(t(sample), $("#chat-examples"), () => sendQuestion(t(sample)));
  }
  configureChatModel(chatReady);
}

function resetChat() {
  chatEpoch++;
  chatSpeech?.abort();
  lastTopic = null;
  requestPending = false;
  $("#chat-log").replaceChildren();
  $("#chat-empty").hidden = false;
  $("#clear-chat").hidden = true;
  $("#chat-progress").hidden = true;
  $("#send-question").disabled = false;
  $("#chat-form").reset();
  $("#chat-model").checked = false;
  configureChatModel(false);
}

function chatValues(parent, reply) {
  const byId = new Map(reply.sources.map(entry => [entry.id, entry]));
  const delta = new Intl.NumberFormat($("#language").value, {signDisplay:"exceptZero", maximumFractionDigits:3});
  for (const entry of reply.values) {
    const row = node("div", "", parent, "record-line");
    node("strong", t(entry.field), row);
    const value = node("div", String(entry.value) + " · " + formatDate(byId.get(entry.source).date), row);
    if (entry.previous) {
      const previous = entry.previous;
      node("div", previous.value + " · " + formatDate(byId.get(previous.source).date) +
        "  (" + t("delta") + " " + delta.format(previous.delta) + ")", value, "caption");
    }
  }
  if (reply.tool === "compare" && !reply.values.some(item => item.previous)) node("p", t("noPrevious"), parent, "caption");
}

function drawReply(reply) {
  const answer = node("div", "", $("#chat-log"), "chat-turn chat-answer");
  const copy = {
    emergency:"emergency", clinical:"clinicalReply", clarify:"askClarify",
    no_feedback:"noFeedback", no_records:"noRecords",
  };
  if (reply.tool === "education") {
    node("p", reply.card.text, answer);
    const link = node("a", reply.card.name + " ↗", node("div", "", answer, "chat-sources"));
    link.href = reply.card.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  } else if (reply.tool === "prepare_bp") {
    const {systolic, diastolic} = reply.draft;
    node("h3", systolic + "/" + diastolic + " mmHg", answer);
    node("p", t("checkDraft"), answer);
    button(t("reviewDraft"), answer, () => {
      const form = $("#checkin");
      switchPatientView("records");
      form.elements.topic.value = "bp";
      fields();
      form.elements.systolic.value = systolic;
      form.elements.diastolic.value = diastolic;
      form.scrollIntoView({block:"nearest"});
      form.elements.date.focus();
    });
  } else if (reply.tool === "compare" || reply.tool === "latest") {
    node("h3", t(reply.tool), answer);
    chatValues(answer, reply);
  } else if (reply.tool === "feedback") {
    node("h3", t("feedback"), answer);
    for (const note of reply.feedback) {
      const quote = node("div", note.text, answer, "text-note");
      node("p", formatDate(note.created), quote, "caption");
    }
  } else {
    node("p", t(copy[reply.tool] || "askClarify"), answer);
  }
  if (reply.suggested_topic) {
    button(t(reply.suggested_topic), answer, () => {
      $("#chat-topic").value = reply.suggested_topic;
      $("#question").focus();
    });
  }
  if (reply.sources.length) {
    const sources = node("div", "", answer, "chat-sources");
    for (const record of reply.sources) {
      button(t(record.topic) + " · " + formatDate(record.date), sources, async () => {
        switchPatientView("records");
        await loadRows(record.id);
      });
    }
  }
  if (reply.engine === "medgemma") node("p", t("medRoute"), answer, "caption");
  else if (reply.model_status) node("p", t("fallback"), answer, "caption");
}

async function sendQuestion(question) {
  const text = question.trim();
  if (!text || requestPending || state.user?.role !== "patient") return;
  const epoch = chatEpoch;
  requestPending = true;
  $("#chat-empty").hidden = true;
  $("#clear-chat").hidden = false;
  $("#question").value = "";
  $("#send-question").disabled = true;
  $("#chat-progress").hidden = false;
  $("#chat-progress").textContent = t("checking");
  node("div", text, $("#chat-log"), "chat-turn chat-question");
  $("#chat-log").scrollTop = $("#chat-log").scrollHeight;
  try {
    const reply = await api("chat", {
      question: text, language: $("#language").value, topic: $("#chat-topic").value || null,
      previous_topic: lastTopic, use_model: $("#chat-model").checked,
    });
    if (epoch !== chatEpoch) return;
    lastTopic = reply.topic || lastTopic;
    drawReply(reply);
  } catch (error) {
    if (epoch === chatEpoch) node("p", error.message || t("networkError"), $("#chat-log"), "chat-turn");
  } finally {
    if (epoch === chatEpoch) {
      requestPending = false;
      $("#send-question").disabled = false;
      $("#chat-progress").hidden = true;
      $("#chat-log").scrollTop = $("#chat-log").scrollHeight;
    }
  }
}

$("#show-chat").onclick = () => switchPatientView("chat");
$("#show-records").onclick = () => switchPatientView("records");
$("#clear-chat").onclick = () => {
  const enabled = chatReady;
  resetChat();
  configureChatModel(enabled);
  $("#question").focus();
};
$("#chat-form").onsubmit = event => {
  event.preventDefault();
  sendQuestion($("#question").value);
};
$("#question").onkeydown = event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $("#chat-form").requestSubmit();
  }
};
$("#chat-dictate").onclick = () => {
  if (chatSpeech) return chatSpeech.stop();
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return status(t("voiceUnavailable"));
  if (!window.confirm(t("voiceConsent"))) return;
  const voice = new Recognition();
  const epoch = chatEpoch;
  chatSpeech = voice;
  voice.lang = $("#language").value + "-IN";
  voice.onresult = event => {
    if (epoch === chatEpoch) $("#question").value = event.results[0][0].transcript.slice(0,1200);
  };
  voice.onerror = () => status(t("voiceUnavailable"));
  voice.onend = () => {
    chatSpeech = undefined;
    $("#chat-dictate").textContent = t("voice");
  };
  try {
    voice.start();
    $("#chat-dictate").textContent = "■ " + t("voice");
  } catch {
    chatSpeech = undefined;
    status(t("voiceUnavailable"));
  }
};
