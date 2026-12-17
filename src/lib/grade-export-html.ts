import { CHECK_IN_LABELS, cycleLabel, type GradeExport } from "@/src/lib/grade-export";
import { CHECK_IN_STAGES } from "@/src/lib/package-stages";

/**
 * The backup grade viewer: one self-contained HTML file (no network, no Portal) holding a
 * GradeExport. An all-students table plus each student's gradebook: overall grade, every cycle's
 * final cut and check-ins, livestream, every week of participation day by day, and the portfolio.
 * Data rides in a JSON script tag; the page script renders it with textContent only.
 */

/** JSON that is safe inside a <script> element. */
function scriptJson(value: unknown) {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}

const STYLE = `
:root{color-scheme:dark;--bg:#0F110F;--card:#1A1D1A;--raised:#252925;--line:#2B302B;--text:#ECEFEA;--soft:#DCE2DE;--muted:#A3ABA6;--green:#2BB36E;--fill:#0B6E3E;--warn:#F2A516;--bad:#FF7A8A}
@media (prefers-color-scheme:light){:root{color-scheme:light;--bg:#F4F6F5;--card:#FFFFFF;--raised:#E9EEEB;--line:#D5DCD7;--text:#0F110F;--soft:#4B524D;--muted:#535A55;--green:#0B6E3E;--warn:#B45309;--bad:#C21F3A}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
.num{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums}
header{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px;padding:14px 20px;border-bottom:1px solid var(--line)}
header h1{margin:0;font-size:18px}
header p{margin:0;color:var(--muted);font-size:12px}
.app{display:grid;grid-template-columns:260px minmax(0,1fr);min-height:calc(100vh - 56px)}
aside{border-right:1px solid var(--line);display:flex;flex-direction:column;max-height:calc(100vh - 56px);position:sticky;top:0}
aside input{margin:12px;padding:8px 10px;border-radius:6px;border:1px solid #6B726D;background:transparent;color:var(--text);font:inherit}
aside ul{list-style:none;margin:0;padding:0;overflow-y:auto;flex:1}
aside button{all:unset;box-sizing:border-box;display:flex;justify-content:space-between;gap:8px;width:100%;padding:9px 14px;cursor:pointer;border-top:1px solid var(--line)}
aside button:hover{background:var(--raised)}
aside button[aria-current=true]{background:color-mix(in srgb,var(--green) 14%,transparent);box-shadow:inset 2px 0 var(--green)}
aside button:focus-visible{outline:2px solid var(--green);outline-offset:-2px}
aside .grade{color:var(--muted)}
main{padding:20px;min-width:0}
h2{margin:0 0 2px;font-size:20px}
h3{margin:24px 0 8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.sub{color:var(--muted);margin:0}
.big{font-size:28px;font-weight:600}
.cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-top:16px}
.cat{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:10px 12px}
.cat span{display:block;color:var(--muted);font-size:12px}
.bar{height:4px;border-radius:2px;background:var(--raised);margin-top:8px;overflow:hidden}
.bar i{display:block;height:100%;background:var(--green)}
.wrap{overflow-x:auto;border:1px solid var(--line);border-radius:6px;background:var(--card)}
table{border-collapse:collapse;width:100%}
th,td{padding:7px 10px;text-align:left;border-top:1px solid var(--line);white-space:nowrap}
thead th{border-top:0;color:var(--muted);font-size:12px;font-weight:500;position:sticky;top:0;background:var(--card)}
td.r,th.r{text-align:right}
td.note{white-space:normal;color:var(--soft);min-width:200px}
tr.week td{background:var(--raised);font-weight:600}
tr.click{cursor:pointer}tr.click:hover td{background:var(--raised)}
.miss{color:var(--bad)}.dim{color:var(--muted)}
.tabs{display:flex;gap:8px;margin-bottom:16px}
.tabs button{font:inherit;color:var(--text);background:transparent;border:1px solid #6B726D;border-radius:6px;padding:6px 12px;cursor:pointer}
.tabs button[aria-pressed=true]{background:var(--fill);border-color:var(--fill);color:#ECEFEA}
@media (max-width:760px){.app{grid-template-columns:1fr}aside{position:static;max-height:40vh;border-right:0;border-bottom:1px solid var(--line)}}
@media print{aside,.tabs{display:none}.app{display:block}}
`;

function pageScript(cycleLabels: Record<number, string>) {
  return `
const data = JSON.parse(document.getElementById("grade-data").textContent);
const STAGES = ${JSON.stringify(CHECK_IN_STAGES)};
const STAGE_LABELS = ${JSON.stringify(CHECK_IN_LABELS)};
const CYCLE_LABELS = ${scriptJson(cycleLabels)};
const list = document.getElementById("list");
const main = document.getElementById("main");
const search = document.getElementById("search");
let current = null;

function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (key === "class") node.className = value;
    else if (key === "onclick") node.addEventListener("click", value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}
const pct = (s) => (s && s.possible > 0 ? (s.earned / s.possible) * 100 : null);
const fmtPct = (v) => (v === null ? "—" : v.toFixed(1) + "%");
const round = (v) => Math.round(v * 100) / 100;
function score(value, max) {
  if (value === null || value === undefined) return el("span", { class: "dim" }, "—");
  if (typeof value === "string") return el("span", { class: "dim" }, value === "EXEMPT" ? "Exempt" : "Ungraded");
  return el("span", { class: value === 0 && max ? "miss num" : "num" }, max ? value + "/" + max : String(value));
}
function table(head, rows, rightFrom) {
  return el("div", { class: "wrap" }, el("table", {},
    el("thead", {}, el("tr", {}, head.map((h, i) => el("th", { class: i >= rightFrom ? "r" : "" }, h)))),
    el("tbody", {}, rows)));
}

function overview() {
  current = null;
  renderList();
  const head = ["Student", "Grade", "Packages", "Participation", "Portfolio"].concat(data.cycles.map((c) => CYCLE_LABELS[c.cycleNumber]), ["Livestream h"]);
  const rows = data.students.map((s) => el("tr", { class: "click", onclick: () => show(s.userId) },
    el("td", {}, s.name),
    el("td", { class: "r num" }, s.percentage === null ? "—" : s.percentage.toFixed(1) + "% " + (s.letter || "")),
    el("td", { class: "r num" }, fmtPct(pct(s.packages))),
    el("td", { class: "r num" }, fmtPct(pct(s.participation))),
    el("td", { class: "r" }, score(s.portfolio.points, s.portfolio.max)),
    data.cycles.map((c) => {
      const cycle = s.cycles.find((x) => x.cycleNumber === c.cycleNumber);
      return el("td", { class: "r" }, score(cycle ? cycle.finalCut : null, data.finalCutPoints));
    }),
    el("td", { class: "r num" }, s.livestream.hours + "/" + s.livestream.requiredHours)));
  main.replaceChildren(
    el("h2", {}, "All students"),
    el("p", { class: "sub" }, data.students.length + " students · click one for their full gradebook"),
    el("h3", {}, "Grades"),
    table(head, rows, 1));
}

function show(userId) {
  const s = data.students.find((x) => x.userId === userId);
  if (!s) return overview();
  current = userId;
  renderList();
  const cat = (label, weight, value, text) => el("div", { class: "cat" },
    el("span", {}, label + " · " + weight + "%"),
    el("div", { class: "num" }, fmtPct(value), " ", el("span", { class: "dim" }, text)),
    el("div", { class: "bar" }, el("i", { style: "width:" + Math.max(0, Math.min(100, value || 0)) + "%" })));

  const cycleRows = s.cycles.map((c) => el("tr", {},
    el("td", {}, CYCLE_LABELS[c.cycleNumber], c.focus ? el("span", { class: "dim" }, " · " + c.focus) : null),
    el("td", { class: "r" }, score(c.finalCut, data.finalCutPoints)),
    STAGES.map((stage) => el("td", { class: "r" }, score(c.checkIns[stage], data.checkInPoints))),
    el("td", { class: "r" }, c.checkInEarned === null ? score(null) : score(c.checkInEarned, c.checkInPossible))));

  const weekRows = [];
  for (const week of s.weeks) {
    weekRows.push(el("tr", { class: "week" },
      el("td", { colspan: "2" }, "Week of " + week.label),
      el("td", { class: "r num" }, week.graded ? week.earned + "/" + week.possible : "—"),
      el("td", {}, "")));
    for (const day of week.days) {
      weekRows.push(el("tr", {},
        el("td", {}, day.weekday + " " + day.date.slice(5).replace("-", "/")),
        el("td", { class: "dim" }, day.label || ""),
        el("td", { class: "r" }, day.maxPoints > 0 ? score(day.points, day.maxPoints) : el("span", { class: "dim" }, "No class")),
        el("td", { class: "note" }, day.notes || "")));
    }
  }

  const managed = s.livestream.managed === null ? null : el("div", { class: "sub" }, "Managed livestreams: " + s.livestream.managed);
  main.replaceChildren(
    el("h2", {}, s.name),
    el("p", { class: "sub" }, s.email || ""),
    el("div", { class: "big num", style: "margin-top:12px" }, s.percentage === null ? "No grade yet" : s.percentage.toFixed(1) + "% " + (s.letter || "")),
    el("div", { class: "cats" },
      cat("Packages", data.weights.packages, pct(s.packages), round(s.packages.earned) + "/" + round(s.packages.possible)),
      cat("Participation", data.weights.participation, pct(s.participation), s.participation.earned + "/" + s.participation.possible),
      cat("Portfolio", data.weights.portfolio, s.portfolio.points === null ? null : (s.portfolio.points / s.portfolio.max) * 100,
        s.portfolio.points === null ? "not graded" : s.portfolio.points + "/" + s.portfolio.max)),
    el("h3", {}, "Packages"),
    table(["Cycle", "Final cut"].concat(STAGES.map((st) => STAGE_LABELS[st]), ["Check-ins"]), cycleRows, 1),
    el("h3", {}, "Livestream"),
    el("div", { class: "num" }, s.livestream.hours + " of " + s.livestream.requiredHours + " hours · " + (s.livestream.points === null ? "no points yet" : s.livestream.points + " points")),
    managed,
    el("h3", {}, "Participation"),
    table(["Day", "Schedule", "Points", "Notes"], weekRows, 2),
    el("h3", {}, "Portfolio"),
    el("div", {}, score(s.portfolio.points, s.portfolio.max)),
    s.portfolio.feedback ? el("p", { class: "note" }, s.portfolio.feedback) : null,
    s.portfolio.link ? el("p", { class: "dim" }, s.portfolio.link) : null);
  main.scrollTop = 0;
  window.scrollTo(0, 0);
}

function renderList() {
  const needle = search.value.trim().toLowerCase();
  const items = [el("li", {}, el("button", { "aria-current": String(current === null), onclick: overview }, "All students"))];
  for (const s of data.students) {
    if (needle && !(s.name + " " + (s.email || "")).toLowerCase().includes(needle)) continue;
    items.push(el("li", {}, el("button", { "aria-current": String(current === s.userId), onclick: () => show(s.userId) },
      el("span", {}, s.name),
      el("span", { class: "grade num" }, s.percentage === null ? "—" : s.percentage.toFixed(0) + "%"))));
  }
  list.replaceChildren(...items);
}

search.addEventListener("input", renderList);
overview();
`;
}

/** The whole backup viewer page for one export. */
export function buildGradeExportHtml(data: GradeExport) {
  const cycleLabels = Object.fromEntries(data.cycles.map((cycle) => [cycle.cycleNumber, cycleLabel(cycle.cycleNumber)]));
  const generated = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Los_Angeles"
  }).format(new Date(data.generatedAt));
  const title = `InFocus grades · ${data.semesterLabel}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<header>
<h1>${escapeHtml(title)}</h1>
<p>Backup grade viewer · saved ${escapeHtml(generated)} Pacific · a snapshot, not live. The Portal has the current grades.</p>
</header>
<div class="app">
<aside><input id="search" type="search" placeholder="Find a student" aria-label="Find a student"><ul id="list" aria-label="Students"></ul></aside>
<main id="main"></main>
</div>
<script type="application/json" id="grade-data">${scriptJson(data)}</script>
<script>${pageScript(cycleLabels)}</script>
</body>
</html>
`;
}
