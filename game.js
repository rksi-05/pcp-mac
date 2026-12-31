const $ = (id) => document.getElementById(id);
let settings, question, score, revealed, elapsedMs, lastTick, timer, state = "setup";

function show(screen) {
  for (const id of ["setup", "game", "results"]) $(id).hidden = id !== screen;
}

function readSettings() {
  const checked = (name) => [...document.querySelectorAll(`input[name=${name}]:checked`)].map((el) => el.value);
  return {
    types: checked("type"),
    unknowns: checked("unknown"),
    negativeRc: $("negative-rc").checked,
    seconds: Number($("duration").value),
  };
}

// Links from the instructions preset the form, e.g. ?types=parity,box&solve=C,P&time=0
function applyLink() {
  const params = new URLSearchParams(location.search);
  const tick = (name, list) => {
    if (!list) return;
    const values = list.split(",");
    for (const box of document.querySelectorAll(`input[name=${name}]`)) {
      box.checked = list === "all" || values.includes(box.value);
    }
  };
  tick("type", params.get("types"));
  if (params.has("types")) tick("unknown", params.get("solve") || "all");
  const time = params.get("time");
  if ([...$("duration").options].some((option) => option.value === time)) $("duration").value = time;
}

// Each level's checkbox and count reflect the question types inside it.
function updateLevels() {
  for (const level of document.querySelectorAll(".level")) {
    const boxes = [...level.querySelectorAll("input[name=type]")];
    const on = boxes.filter((box) => box.checked).length;
    const toggle = level.querySelector(".level-toggle");
    toggle.checked = on === boxes.length;
    toggle.indeterminate = on > 0 && on < boxes.length;
    level.querySelector(".count").textContent = on ? `${on} of ${boxes.length} on` : "off";
  }
}

function validate() {
  updateLevels();
  const ok = PCP.choices(readSettings()).length > 0;
  $("start").disabled = !ok;
  $("setup-error").hidden = ok;
}

function start() {
  settings = readSettings();
  score = 0;
  revealed = 0;
  elapsedMs = 0;
  $("quit").textContent = settings.seconds ? "Quit" : "Finish";
  $("score").textContent = score;
  show("game");
  nextQuestion();
  showTime();
  clearInterval(timer);
  timer = setInterval(tick, 100);
}

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// Counts down to the limit, or up when there is no limit (seconds is 0).
function showTime() {
  $("time").textContent = settings.seconds
    ? Math.max(0, Math.ceil(settings.seconds - elapsedMs / 1000))
    : clock(Math.floor(elapsedMs / 1000));
}

function tick() {
  const now = performance.now();
  if (state === "playing") elapsedMs += now - lastTick;
  lastTick = now;
  showTime();
  if (settings.seconds && elapsedMs >= settings.seconds * 1000) finish();
}

function nextQuestion() {
  question = PCP.generateQuestion(settings);
  $("question-type").textContent = PCP.TYPES[question.type].name;
  $("values").replaceChildren(
    ...question.shown.map((v) => {
      const tile = document.createElement("div");
      tile.className = v === question.unknown ? "tile unknown" : "tile";
      const name = document.createElement("span");
      name.textContent = PCP.label(question, v);
      const value = document.createElement("strong");
      value.textContent = v === question.unknown ? "?" : PCP.display(question, v);
      tile.append(name, value);
      return tile;
    })
  );
  const isChoice = Boolean(question.options);
  $("entry").hidden = isChoice;
  $("choices").hidden = !isChoice;
  if (isChoice) {
    $("choices").replaceChildren(
      ...Object.entries(question.options).map(([value, text]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.value = value;
        button.textContent = `${text} (${text[0]})`;
        button.addEventListener("click", () => choose(value));
        return button;
      })
    );
  } else {
    $("answer-label").textContent = `${PCP.label(question, question.unknown)} =`;
  }
  $("answer").value = "";
  $("answer").readOnly = false;
  $("solution").hidden = true;
  $("reveal").textContent = "Show answer";
  state = "playing";
  lastTick = performance.now();
  if (isChoice) document.activeElement.blur();
  else $("answer").focus();
}

function scorePoint() {
  $("score").textContent = ++score;
  nextQuestion();
}

// A wrong choice shows the solution, because a second guess would always be right.
function choose(value) {
  if (state !== "playing") return;
  if (value === question.answer) scorePoint();
  else reveal();
}

function reveal() {
  tick();
  if (state !== "playing") return;
  state = "revealed";
  revealed++;
  const solution = PCP.explain(question);
  $("why").textContent = solution.why;
  $("symbols").textContent = solution.symbols;
  $("numbers").textContent = solution.numbers;
  $("solution").hidden = false;
  if (question.options) {
    for (const button of $("choices").children) {
      button.disabled = true;
      button.classList.toggle("correct", button.dataset.value === question.answer);
    }
  } else {
    document.querySelector(".tile.unknown strong").textContent = PCP.format(question.answer);
  }
  $("answer").readOnly = true;
  $("reveal").textContent = "Next question (Enter)";
  $("reveal").focus();
}

function finish() {
  clearInterval(timer);
  state = "done";
  $("final-score").textContent = score;
  const length = settings.seconds ? `${settings.seconds} seconds` : `No limit, ${clock(Math.floor(elapsedMs / 1000))} played`;
  $("final-detail").textContent = `${length}, ${revealed} answer${revealed === 1 ? "" : "s"} shown`;
  show("results");
  $("again").focus();
}

function backToSetup() {
  clearInterval(timer);
  state = "setup";
  show("setup");
}

$("answer").addEventListener("input", () => {
  if (state !== "playing" || !PCP.isCorrect($("answer").value, question.answer)) return;
  scorePoint();
});
document.addEventListener("keydown", (event) => {
  if (state !== "playing" || !question.options || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  const match = Object.entries(question.options).find(([, text]) => text[0].toLowerCase() === event.key.toLowerCase());
  if (!match) return;
  event.preventDefault();
  choose(match[0]);
});
$("reveal").addEventListener("click", () => (state === "revealed" ? nextQuestion() : reveal()));
for (const toggle of document.querySelectorAll(".level-toggle")) {
  toggle.addEventListener("change", () => {
    for (const box of toggle.closest(".level").querySelectorAll("input[name=type]")) box.checked = toggle.checked;
  });
}
$("setup").addEventListener("change", validate);
// Browsers can restore old checkbox states after this script has run.
window.addEventListener("pageshow", validate);
$("setup").addEventListener("submit", (event) => {
  event.preventDefault();
  start();
});
$("again").addEventListener("click", start);
$("quit").addEventListener("click", () => (settings.seconds ? backToSetup() : finish()));
$("change-settings").addEventListener("click", backToSetup);
applyLink();
validate();
