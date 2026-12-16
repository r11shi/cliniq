const $ = selector => document.querySelector(selector);
const topics = {
  heart: ["age", "ef", "creatinine", "sodium"],
  stroke: [],
  bp: ["systolic", "diastolic"],
  diabetes: ["a1c", "glucose"],
};
const state = { user: null, signup: false, rows: [], selected: "", patient: "", agenda: null };
let speech;

function t(key) {
  return translations[key]?.[$("#language").selectedIndex] ?? key;
}

function node(tag, content, parent, className) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  parent?.append(element);
  return element;
}

function button(label, parent, action, className) {
  const element = node("button", label, parent, className);
  element.type = "button";
  element.onclick = () => run(action, element);
  return element;
}

function status(text = "") {
  $("#status").textContent = text;
  $("#status").hidden = !text;
}

async function run(action, control) {
  if (control) control.disabled = true;
  status();
  try {
    await action();
  } catch (error) {
    status(error.message || t("networkError"));
  } finally {
    if (control) control.disabled = false;
  }
}

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  };
  const response = await fetch("/api/" + path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(typeof data.detail === "string" ? data.detail : t("networkError"));
  return data;
}

function syncLabels() {
  document.documentElement.lang = $("#language").value;
  for (const el of document.querySelectorAll("[data-copy]")) el.textContent = t(el.dataset.copy);
  $("#auth-submit").textContent = t(state.signup ? "signup" : "login");
  $("#title").textContent = t(state.user?.role ?? "patient");
  $("#identity").textContent = state.user?.email ?? "";
  for (const option of $("#topic").options) option.textContent = t(option.value);
  for (const label of document.querySelectorAll("[data-field]")) label.textContent = t(label.dataset.field);
  if (state.user) renderTimeline();
  if (state.user?.role === "patient") updateChatLabels();
}

function showAuth() {
  $("#auth").hidden = false;
  $("#workspace").hidden = true;
  $("#logout").hidden = true;
  $("#auth-form").reset();
}

function setSignup(signup) {
  state.signup = signup;
  $("#sign-in").setAttribute("aria-pressed", !signup);
  $("#sign-up").setAttribute("aria-pressed", signup);
  $("#invite").hidden = !signup;
  $("#auth-form").elements.password.autocomplete = signup ? "new-password" : "current-password";
  syncLabels();
}

function fields() {
  const selected = topics[$("#topic").value];
  $("#measurements").hidden = selected.length === 0;
  const container = $("#fields");
  container.replaceChildren();
  for (const field of selected) {
    const label = node("label", "", container);
    node("span", t(field), label).dataset.field = field;
    const input = node("input", "", label);
    input.name = field;
    input.type = "number";
    input.step = "any";
    input.inputMode = "decimal";
  }
  $("#checkin textarea").placeholder = $("#topic").value === "diabetes" ? t("capture") : "";
}

function formatDate(value) {
  return new Date(value.slice(0,10) + "T12:00:00").toLocaleDateString($("#language").value,
    {year:"numeric",month:"short",day:"numeric"});
}

function renderTimeline() {
  const list = $("#timeline");
  list.replaceChildren();
  if (state.rows.length === 0) node("p", t("empty"), list, "caption");
  for (const row of state.rows) {
    const item = button(t(row.topic), list, () => {
      if (state.user.role === "patient") switchPatientView("records");
      return loadBrief(row.id);
    }, "list-entry");
    item.setAttribute("aria-pressed", row.id === state.selected);
    node("span", formatDate(row.date), item);
  }
  renderBrief();
}

async function loadBrief(id) {
  const result = await api("checkins/" + id + "/brief");
  if (!state.rows.some(row => row.id === id)) return;
  state.selected = id;
  state.summary = result;
  state.agenda = null;
  renderTimeline();
  $("#brief").scrollIntoView({ block: "nearest" });
}

async function loadRows(prefer = state.selected) {
  state.rows = state.user.role === "patient" ? await api("timeline") :
    state.patient ? await api("patient?email=" + encodeURIComponent(state.patient)) : [];
  state.rows.sort((a,b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created));
  state.selected = "";
  state.agenda = null;
  const id = state.rows.find(row => row.id === prefer)?.id;
  if (id) await loadBrief(id);
  else renderTimeline();
}

async function loadSharing() {
  const grants = await api("shares");
  $("#grants").replaceChildren();
  for (const email of grants) {
    const item = node("p", email + " ", $("#grants"), "caption");
    button(t("revoke"), item, async () => {
      await api("revoke", { email });
      await loadSharing();
      status(t("sharingUpdated"));
    });
  }
}

async function loadPanel() {
  const patients = await api("panel");
  const list = $("#patients");
  list.replaceChildren();
  if (!patients.length) node("p", t("empty"), list, "caption");
  for (const email of patients) {
    const row = button(email, list, async () => {
      state.patient = email;
      for (const entry of list.children) entry.setAttribute("aria-pressed", entry === row);
      await loadRows("");
    }, "list-entry");
    row.setAttribute("aria-pressed", email === state.patient);
  }
}

async function openWorkspace(user) {
  state.user = user;
  $("#workspace").dataset.role = user.role;
  state.rows = [];
  state.selected = "";
  state.patient = "";
  $("#auth").hidden = true;
  $("#workspace").hidden = false;
  $("#logout").hidden = false;
  const own = user.role === "patient";
  $("#patient-nav").hidden = !own;
  resetChat();
  if (own) {
    switchPatientView("chat");
    api("chat/config").then(result => {
      if (state.user === user) configureChatModel(result.medgemma);
    }).catch(() => {});
  } else {
    $("#checkin").hidden = true;
    $("#buddy").hidden = true;
  }
  $("#sharing").hidden = !own;
  $("#panel").hidden = own;
  syncLabels();
  if (own) await Promise.all([loadRows(), loadSharing()]);
  else await loadPanel();
}

function addMeasurements(container, row) {
  const values = Object.entries(row.measures);
  if (!values.length) return;
  node("p", t("dateCompare"), container, "caption");
  for (const [name, current] of values) {
    const previous = state.summary.comparison[name];
    const line = node("div", "", container, "record-line");
    node("span", t(name), line);
    node("strong", String(current), line);
    const past = node("span", previous ? previous.value + " · " + formatDate(previous.date) : "—", line, "caption");
    if (previous) {
      const delta = new Intl.NumberFormat($("#language").value, {signDisplay:"exceptZero",maximumFractionDigits:3});
      node("small", t("delta") + " " + delta.format(previous.delta), past, "delta");
    }
  }
}

function addAgenda(container, row) {
  node("h3", t("discussion"), container);
  const list = node("div", "", container);
  if (state.agenda) {
    for (const {kind, source, quote} of state.agenda.items) {
      const item = node("div", "", list, "agenda-item");
      node("strong", t(kind), item);
      if (quote) node("p", "“" + quote + "”", item);
      const entry = state.rows.find(record => record.id === source);
      const label = t("quoteEvidence") + " · " + formatDate(entry?.date ?? row.date);
      if (entry && source !== row.id) button(label, item, () => loadBrief(source));
      else node("p", label, item, "caption");
    }
    node("p", state.agenda.model, list, "caption");
    return;
  }
  for (const key of ["change", state.summary.missing.length ? "report" : "followup"]) {
    node("p", t(key), list);
  }
  if (state.summary.missing.length) {
    node("p", t("missing") + " · " + state.summary.missing.map(t).join(", "), list, "caption");
  }
}

function addFeedback(container, row) {
  if (!row.reviews.length && state.user.role === "patient") return;
  node("h3", t("feedback"), container);
  for (const review of row.reviews) {
    const item = node("div", "", container, "feedback");
    node("p", review.text, item, "text-note");
    node("p", review.author + " · " + formatDate(review.created), item, "caption");
  }
  if (state.user.role !== "clinician") return;
  const form = node("form", "", container);
  form.id = "feedback-form";
  const label = node("label", t("feedback"), form);
  const input = node("textarea", "", label);
  input.required = true;
  input.maxLength = 1600;
  const submit = node("button", t("addFeedback"), form);
  form.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      await api("checkins/" + row.id + "/feedback", {text: input.value});
      await loadRows(row.id);
      status(t("saved"));
    }, submit);
  };
}

function renderBrief() {
  const row = state.rows.find(record => record.id === state.selected);
  const container = $("#brief");
  container.hidden = !row || (state.user?.role === "patient" && !$("#buddy").hidden);
  container.replaceChildren();
  if (!row) return;
  node("p", t(row.topic) + " · " + formatDate(row.date), container, "eyebrow");
  node("h2", t("brief"), container);
  addMeasurements(container, row);
  if (row.note) node("p", row.note, container, "text-note");
  addAgenda(container, row);
  addFeedback(container, row);
  const actions = node("div", "", container, "actions");
  button(t("model"), actions, async () => {
    if (!window.confirm(t("consent"))) return;
    status(t("modelWorking"));
    const result = await api("checkins/" + row.id + "/agenda", {consent: true});
    status();
    if (state.selected === row.id) {
      state.agenda = result;
      renderBrief();
    }
  }, "primary");
  button(t("print"), actions, () => window.print());
  if (state.user.role === "patient") {
    button(t("delete"), actions, async () => {
      if (!window.confirm(t("deleteConfirm"))) return;
      await api("checkins/" + row.id + "/delete", {});
      await loadRows("");
    });
  }
  const survey = state.summary.survey;
  if (survey) {
    const details = node("details", "", container, "research");
    node("summary", t("survey"), details);
    node("p", t("surveyScope"), details);
    for (const [model, metrics] of Object.entries(survey.metrics)) {
      node("p", model + " · AUROC " + metrics[0] + " · AP " + metrics[1] + " · Brier " + metrics[2], details, "caption");
    }
    node("p", "UCI 891 · n = " + survey.n, details, "caption");
  }
  const result = state.summary.research;
  if (result) {
    const details = node("details", "", container, "research");
    node("summary", t("research"), details);
    node("p", t("researchOnly"), details);
    node("strong", (100 * result.estimate).toFixed(1) + "%", details);
    node("p", "AUROC " + result.metrics.full[0] + " · Brier " + result.metrics.full[2] + " · n = " + result.n, details, "caption");
  }
}

$("#sign-in").onclick = () => setSignup(false);
$("#sign-up").onclick = () => setSignup(true);
$("#auth-form").onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  run(async () => {
    const body = Object.fromEntries(new FormData(form));
    if (!state.signup) delete body.invite;
    const user = await api(state.signup ? "signup" : "login", body);
    form.reset();
    await openWorkspace(user);
  }, $("#auth-submit"));
};

$("#logout").onclick = () => run(async () => {
  await api("logout", {});
  state.user = null;
  resetChat();
  state.rows = [];
  state.selected = "";
  state.agenda = null;
  speech?.abort();
  $("#brief").replaceChildren();
  $("#timeline").replaceChildren();
  $("#patients").replaceChildren();
  $("#grants").replaceChildren();
  $("#checkin").reset();
  resetCheckin();
  showAuth();
});

$("#sharing-form").onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!window.confirm(t("shareConfirm"))) return;
  run(async () => {
    await api("shares", Object.fromEntries(new FormData(form)));
    form.reset();
    await loadSharing();
    status(t("sharingUpdated"));
  }, form.querySelector("button"));
};

function resetCheckin() {
  const date = new Date();
  $("#checkin").elements.date.value = new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0,10);
  $("#routine").hidden = false;
  fields();
}

$("#checkin").onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  run(async () => {
    const inputs = new FormData(form);
    const topic = inputs.get("topic");
    const measures = Object.fromEntries(topics[topic].filter(key => inputs.get(key) !== "")
      .map(key => [key, Number(inputs.get(key))]));
    const result = await api("checkins", {
      topic, measures, date: inputs.get("date"), note: inputs.get("note"),
      language: $("#language").value, urgent: $("#urgent").checked,
    });
    form.reset();
    resetCheckin();
    form.elements.topic.value = topic;
    fields();
    await loadRows(result.id);
    status(t("saved"));
  }, form.querySelector(".primary"));
};

$("#topic").onchange = fields;
$("#urgent").onchange = event => {
  $("#routine").hidden = event.target.checked;
  if (event.target.checked) speech?.abort();
};
$("#voice").onclick = () => {
  if (speech) return speech.stop();
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return status(t("voiceUnavailable"));
  if (!window.confirm(t("voiceConsent"))) return;
  const active = new Recognition();
  speech = active;
  active.lang = $("#language").value + "-IN";
  active.onresult = event => {
    if (!state.user || speech !== active) return;
    const note = $("#checkin textarea");
    note.value = (note.value + " " + event.results[0][0].transcript).trim().slice(0,2000);
  };
  active.onerror = () => status(t("voiceUnavailable"));
  active.onend = () => { speech = undefined; $("#voice").textContent = t("voice"); };
  try {
    active.start();
    $("#voice").textContent = "■ " + t("voice");
  } catch {
    speech = undefined;
    status(t("voiceUnavailable"));
  }
};
$("#language").onchange = () => {
  speech?.abort();
  syncLabels();
  if ($("#topic").value === "diabetes") $("#checkin textarea").placeholder = t("capture");
  if (state.user?.role === "patient") run(loadSharing);
};
for (const topic of Object.keys(topics)) node("option", "", $("#topic")).value = topic;
syncLabels();
resetCheckin();
window.addEventListener("DOMContentLoaded", () => {
  api("me").then(openWorkspace, showAuth).catch(error => status(error.message));
});
