const $ = (id) => document.getElementById(id);
let settings, question, score, revealed, remainingMs, lastTick, timer, state = "setup";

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

function validate() {
  const ok = PCP.choices(readSettings()).length > 0;
  $("start").disabled = !ok;
  $("setup-error").hidden = ok;
}

function start() {
  settings = readSettings();
  score = 0;
  revealed = 0;
  remainingMs = settings.seconds * 1000;
  $("score").textContent = score;
  show("game");
  nextQuestion();
  clearInterval(timer);
  timer = setInterval(tick, 100);
}

function tick() {
  const now = performance.now();
  if (state === "playing") remainingMs -= now - lastTick;
  lastTick = now;
  $("time").textContent = Math.max(0, Math.ceil(remainingMs / 1000));
  if (remainingMs <= 0) finish();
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
      value.textContent = v === question.unknown ? "?" : PCP.format(question.values[v]);
      tile.append(name, value);
      return tile;
    })
  );
  $("answer-label").textContent = `${PCP.label(question, question.unknown)} =`;
  $("answer").value = "";
  $("answer").readOnly = false;
  $("solution").hidden = true;
  $("reveal").textContent = "Show answer";
  state = "playing";
  lastTick = performance.now();
  $("answer").focus();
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
  document.querySelector(".tile.unknown strong").textContent = PCP.format(question.answer);
  $("answer").readOnly = true;
  $("reveal").textContent = "Next question (Enter)";
  $("reveal").focus();
}

function finish() {
  clearInterval(timer);
  state = "done";
  $("final-score").textContent = score;
  $("final-detail").textContent = `${settings.seconds} seconds, ${revealed} answer${revealed === 1 ? "" : "s"} shown`;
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
  $("score").textContent = ++score;
  nextQuestion();
});
$("reveal").addEventListener("click", () => (state === "revealed" ? nextQuestion() : reveal()));
$("setup").addEventListener("change", validate);
$("setup").addEventListener("submit", (event) => {
  event.preventDefault();
  start();
});
$("again").addEventListener("click", start);
$("quit").addEventListener("click", backToSetup);
$("change-settings").addEventListener("click", backToSetup);
validate();
