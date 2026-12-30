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
:root{color-scheme:dark;--bg:#0F110F;--card:#191C19;--well:#232723;--selected:#2D322D;--line:#2B302B;--field:#6B726D;--text:#ECEFEA;--soft:#C3CAC5;--muted:#A3ABA6;--accent:#2BB36E;--bad:#FF7A8A}
@media (prefers-color-scheme:light){:root{color-scheme:light;--bg:#F4F6F4;--card:#FFFFFF;--well:#EDF0EE;--selected:#E1E6E2;--line:#E1E6E2;--field:#7F8782;--text:#0F110F;--soft:#4B524D;--muted:#5A615C;--accent:#0B6E3E;--bad:#C21F3A}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:400 14px/1.5 Lexend,system-ui,-apple-system,"Segoe UI",sans-serif}
.num{font-family:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,monospace;font-variant-numeric:tabular-nums}
header{padding:24px 24px 16px}
header h1{margin:0;font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-.02em}
header p{margin:4px 0 0;color:var(--soft)}
.app{display:grid;grid-template-columns:264px minmax(0,1fr);gap:24px;align-items:start;padding:0 24px 48px}
aside{display:flex;flex-direction:column;max-height:calc(100vh - 32px);position:sticky;top:16px;padding:12px 6px 6px;border-radius:14px;background:var(--card)}
aside input{height:40px;margin:0 6px 10px;padding:0 12px;border-radius:8px;border:1px solid var(--field);background:transparent;color:var(--text);font:inherit}
aside ul{list-style:none;margin:0;padding:0;overflow-y:auto;flex:1}
aside button{all:unset;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;min-height:38px;padding:6px 12px;border-radius:8px;cursor:pointer}
aside button:hover{background:var(--well)}
aside button[aria-current=true]{background:var(--selected)}
aside button:focus-visible,aside input:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
aside .grade{color:var(--muted)}
main{min-width:0}
h2{margin:0 0 2px;font-size:22px;font-weight:600;line-height:1.25;letter-spacing:-.02em}
h3{margin:32px 0 12px;font-size:17px;font-weight:600;letter-spacing:-.01em}
.sub{color:var(--soft);margin:0}
.big{font-size:32px;font-weight:600;line-height:1.2;letter-spacing:-.02em}
.cats{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:16px;margin-top:16px}
.cat{background:var(--card);border-radius:14px;padding:16px}
.cat>span{display:block;margin-bottom:4px;color:var(--muted);font-size:13px;font-weight:500}
.bar{height:6px;border-radius:999px;background:var(--selected);margin-top:12px;overflow:hidden}
.bar i{display:block;height:100%;border-radius:999px;background:var(--accent)}
.wrap{overflow-x:auto;border-radius:14px;background:var(--card)}
table{border-collapse:collapse;width:100%}
th,td{padding:9px 12px;text-align:left;border-top:1px solid var(--line);white-space:nowrap}
th:first-child,td:first-child{padding-left:16px}
th:last-child,td:last-child{padding-right:16px}
thead th{border-top:0;padding-top:12px;color:var(--muted);font-size:13px;font-weight:500}
td.r,th.r{text-align:right}
td.note{white-space:normal;color:var(--soft);min-width:200px}
tr.week td{background:var(--well);font-weight:500}
tr.click{cursor:pointer}tr.click:hover td{background:var(--well)}
.miss{color:var(--bad)}.dim{color:var(--muted)}
@media (max-width:760px){header{padding:20px 16px 16px}.app{grid-template-columns:minmax(0,1fr);padding:0 16px 32px}aside{position:static;max-height:40vh}aside button{min-height:44px}aside input{height:44px;font-size:16px}}
@media print{aside{display:none}.app{display:block}}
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
    el("thead", {}, el("tr", {}, head.map((h, i) => el("th", { class: i >= rightFrom && h !== "Notes" ? "r" : "" }, h)))),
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
  // replaceChildren would write a missing part out as the word "null".
  main.replaceChildren(...[
    el("h2", {}, s.name),
    el("p", { class: "sub" }, s.email || ""),
    el("div", { class: "big", style: "margin-top:12px" }, s.percentage === null ? "No grade yet" : s.percentage.toFixed(1) + "% " + (s.letter || "")),
    el("div", { class: "cats" },
      cat("Packages", data.weights.packages, pct(s.packages), round(s.packages.earned) + "/" + round(s.packages.possible)),
      cat("Participation", data.weights.participation, pct(s.participation), s.participation.earned + "/" + s.participation.possible),
      cat("Portfolio", data.weights.portfolio, s.portfolio.points === null ? null : (s.portfolio.points / s.portfolio.max) * 100,
        s.portfolio.points === null ? "not graded" : s.portfolio.points + "/" + s.portfolio.max)),
    el("h3", {}, "Packages"),
    table(["Cycle", "Final cut"].concat(STAGES.map((st) => STAGE_LABELS[st]), ["Check-ins"]), cycleRows, 1),
    el("h3", {}, "Livestream"),
    el("div", {}, s.livestream.hours + " of " + s.livestream.requiredHours + " hours · " + (s.livestream.points === null ? "no points yet" : s.livestream.points + " points")),
    managed,
    el("h3", {}, "Participation"),
    table(["Day", "Schedule", "Points", "Notes"], weekRows, 2),
    el("h3", {}, "Portfolio"),
    el("div", {}, score(s.portfolio.points, s.portfolio.max)),
    s.portfolio.feedback ? el("p", { class: "note" }, s.portfolio.feedback) : null,
    s.portfolio.link ? el("p", { class: "dim" }, s.portfolio.link) : null].filter(Boolean));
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
