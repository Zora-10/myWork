import { icon, bunny } from "./art";
type Status =
  | "To Do"
  | "In Progress"
  | "Waiting"
  | "Pending Confirmation"
  | "On Hold"
  | "Completed"
  | "Cancelled";
type Task = {
  repeat?: string;
  nextCreated?: boolean;
  bucket?: string;
  focus?: string;
  module?: string;
  id: string;
  title: string;
  date: string;
  status: Status;
  project: string;
  priority: string;
  private: boolean;
  created: string;
  completed?: string;
  description?: string;
  start?: string;
  due?: string;
  time?: string;
  tags?: string;
  contact?: string;
  nextFollow?: string;
  lastFollow?: string;
  contactType?: string;
  promised?: string;
  followHistory?: { at: string; note: string }[];
  deleted?: boolean;
  archived?: boolean;
  checklist?: { text: string; done: boolean }[];
  history?: { at: string; action: string }[];
};
type Project = {
  risks?: { title: string; resolved: boolean }[];
  modules?: string[];
  milestones?: { title: string; due: string; done: boolean }[];
  id: string;
  name: string;
  color?: string;
  description?: string;
  start?: string;
  due?: string;
};
type Entry = {
  id: string;
  kind: string;
  title: string;
  body: string;
  project: string;
  day: string;
  private: boolean;
  favorite: boolean;
  extra: string;
};
type State = {
  homeOrder?: string[];
  hiddenNav?: string[];
  theme?: string;
  reportLang?: string;
  reportTemplate?: string;
  entries?: Entry[];
  rollover?: boolean;
  workdays?: number[];
  views?: { name: string; values: string[] }[];
  version: 1;
  tasks: Task[];
  projects: Project[];
  lang: "en" | "cn";
  dark: boolean;
};
const key = "mywork.v1";
const initial: State = {
  version: 1,
  tasks: [],
  projects: [],
  lang: "en",
  dark: false,
};
let state: State = initial;
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    const parsed = JSON.parse(raw);
    if (
      parsed.version === 1 &&
      Array.isArray(parsed.tasks) &&
      Array.isArray(parsed.projects)
    )
      state = parsed;
  }
} catch {
  /* retain defaults */
}
let toastTimer: number | undefined;
function toast(message: string) {
  let el = document.querySelector("#toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = ui(message);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el?.classList.remove("show"), 2800);
}
let globalQuery = "";
let calendarMode = "month",
  reportPeriod = "week",
  entryQuery = "";
let page = "Home",
  filter = "All",
  month = new Date(),
  query = "",
  projectFilter = "",
  priorityFilter = "",
  dateFilter = "",
  contactFilter = "",
  sort = "smart";
let storageError = false;
let viewMode = "list",
  bucket = "",
  selecting = false,
  selected = new Set<string>(),
  projectDetail = "";
const statuses: Status[] = [
  "To Do",
  "In Progress",
  "Waiting",
  "Pending Confirmation",
  "On Hold",
  "Completed",
  "Cancelled",
];
import { chinese } from "./i18n";
const labels: Record<string, string> = {
  ...chinese,
  "Project detail": "项目详情",
  Home: "首页",
  Tasks: "待办",
  Calendar: "日历",
  Projects: "项目",
  More: "更多",
  Settings: "设置",
  "Follow-ups": "跟进",
  Meetings: "会议",
  Notes: "笔记",
  Glossary: "术语",
  Reports: "汇报",
  Analytics: "统计",
  "AI Assistant": "智能助手",
};
const tr = (a: string, b: string) => (state.lang === "cn" ? b : a);
function ui(key: string) {
  return state.lang === "cn" && Object.hasOwn(labels, key) ? labels[key] : key;
}
function connectionText(message: string) {
  if (state.lang !== "cn") return message;
  for (const [start, cn] of [
    ["Signed in · ", "已登录 · "],
    ["Synced · ", "已同步 · "],
    ["Uploaded selected snapshot. Revision ", "已上传快照，版本 "],
    ["Cloud request failed (", "云端请求失败（"],
  ]) {
    if (message.startsWith(start)) return cn + message.slice(start.length);
  }
  if (message.startsWith("Sync pending · "))
    return (
      "等待同步 · " +
      (ui(message.slice("Sync pending · ".length)) ===
      message.slice("Sync pending · ".length)
        ? "请检查网络和云端配置"
        : ui(message.slice("Sync pending · ".length)))
    );
  return ui(message) === message
    ? "云端操作失败，请检查账号、网络及配置"
    : ui(message);
}
const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const date = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = () => date();
const active = (t: Task) => !["Completed", "Cancelled"].includes(t.status);
const save = () => {
  automate();
  try {
    localStorage.setItem(key, JSON.stringify(state));
    storageError = false;
    schedule();
  } catch {
    storageError = true;
  }
  render();
};
const app = document.querySelector<HTMLDivElement>("#app")!;
// Native validation defaults to the browser locale, which may differ from myWork.
app.addEventListener(
  "invalid",
  (e) => {
    const field = e.target;
    if (!(
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement ||
      field instanceof HTMLSelectElement
    ))
      return;
    const v = field.validity;
    if (v.customError) return;
    if (v.valueMissing)
      field.setCustomValidity(tr("Please fill in this field.", "请填写此项。"));
    else if (v.typeMismatch && field.type === "email")
      field.setCustomValidity(
        tr("Enter a valid email address.", "请输入有效的电子邮箱地址。"),
      );
    else if (v.tooShort && "minLength" in field)
      field.setCustomValidity(
        tr(
          `Enter at least ${field.minLength} characters.`,
          `请至少输入 ${field.minLength} 个字符。`,
        ),
      );
    else field.setCustomValidity(tr("Check this value.", "请检查输入的内容。"));
    const clear = () => {
      field.setCustomValidity("");
      field.removeEventListener("input", clear);
      field.removeEventListener("change", clear);
    };
    field.addEventListener("input", clear);
    field.addEventListener("change", clear);
  },
  true,
);
function filePicker(restore: boolean) {
  return `<label class="pick-file">${ui(restore ? "Backup file" : "Restore backup")}<span>${icon("FolderOpen", 17)} ${tr("Choose file", "选择文件")}</span><input type="file" ${restore ? 'name="file" required' : 'id="import"'} accept=".json,application/json"><small>${tr("No file selected", "尚未选择文件")}</small></label>`;
}
app.addEventListener("change", (e) => {
  const input = e.target;
  if (
    input instanceof HTMLInputElement &&
    input.type === "file" &&
    input.nextElementSibling
  )
    input.nextElementSibling.textContent =
      input.files?.[0]?.name || tr("No file selected", "尚未选择文件");
});

const nav = ["Home", "Tasks", "Calendar", "Projects", "More"];
const extra = [
  "Follow-ups",
  "Meetings",
  "Notes",
  "Glossary",
  "Reports",
  "Analytics",
  "AI Assistant",
  "Search",
  "Notifications",
  "Timeline",
  "Archive",
  "Trash",
  "Settings",
];
function badge(name: string) {
  return `<i class="badge">${icon(name, 21)}</i>`;
}
function taskInfo(t: Task) {
  const late = active(t) && t.due && t.due < today();
  return `<small class="meta"><b class="state-tag s${statuses.indexOf(t.status)}">${esc(ui(t.status))}</b>
  ${t.date ? `<span>${icon("Calendar", 14)} ${t.date === today() ? tr("Today", "今天") : esc(t.date)}</span>` : ""}
  ${t.priority ? `<span class="rank-${["Urgent", "High", "Medium", "Low"].indexOf(t.priority)}">${icon("Flag", 14)} ${esc(ui(t.priority))}</span>` : ""}
  ${late ? `<span class="late">${icon("Clock3", 14)} ${tr("Overdue", "逾期")}</span>` : ""}
  ${t.private ? `<span>${icon("LockKeyhole", 14)} ${tr("Local only", "仅本地")}</span>` : ""}</small>`;
}
function rows(ts: Task[]) {
  return ts.length
    ? ts
        .map(
          (t) =>
            `<div class="task ${t.status === "Completed" ? "done" : ""}">${page === "Tasks" && selecting ? `<input type="checkbox" aria-label="${ui("Select")} ${esc(t.title)}" data-select="${esc(t.id)}" ${selected.has(t.id) ? "checked" : ""}>` : `<input type="checkbox" aria-label="${tr("Complete", "完成")} ${esc(t.title)}" data-toggle="${esc(t.id)}" ${t.status === "Completed" ? "checked" : ""}>`}<span>${esc(t.title)} ${t.focus === today() ? "★" : ""}${taskInfo(t)}</span><button data-edit="${esc(t.id)}" aria-label="${ui("Edit task")}">${icon("PenLine", 17)}</button></div>`,
        )
        .join("")
    : `<p class="muted">${tr("Nothing here yet. Add a task to get started.", "暂无任务，新增一项开始吧。")}</p>`;
}
function render() {
  document.body.classList.toggle("dark", state.dark);
  document.body.dataset.theme = state.theme || "mixed";
  document.title = page === "Home" ? "myWork" : ui(page) + " · myWork";
  document.documentElement.lang = state.lang === "cn" ? "zh-CN" : "en";
  const visible = state.tasks.filter((t) => !t.deleted && !t.archived),
    pending = visible.filter(active),
    completed = visible.filter((t) => t.status === "Completed"),
    todayTasks = visible.filter(
      (t) => t.date === today() && t.status !== "Cancelled",
    ),
    n = todayTasks.filter((t) => t.status === "Completed").length,
    pct = todayTasks.length ? Math.round((n / todayTasks.length) * 100) : 0;
  let body = "";
  if (page === "Home") {
    body = `<section class="welcome"><div><small>${icon("Calendar", 16)} ${esc(new Date().toLocaleDateString(state.lang === "cn" ? "zh-CN" : "en-US", { weekday: "long", month: "long", day: "numeric" }))}</small>
    <h1>${pct === 100 ? tr("You did it!", "今天的任务都完成啦！") : tr("Make today count", "让今天更有收获")}</h1>
    <div class="meter"><div class="progress"><b style="width:${pct}%"></b></div><strong>${pct}%</strong></div>
    <span>${n} / ${todayTasks.length} ${tr("tasks completed today", "今日任务已完成")}</span></div>${bunny}</section>
    <div class="cards stats">${[
      [tr("Today", "今日"), todayTasks.filter(active).length],
      [tr("Completed", "已完成"), completed.length],
      [
        tr("Waiting", "等待回复"),
        pending.filter((t) => t.status === "Waiting").length,
      ],
      [
        tr("Overdue", "逾期"),
        pending.filter((t) => t.due && t.due < today()).length,
      ],
    ]
      .map(
        ([a, b], i) =>
          `<div class="tile"><i>${icon(["Sun", "CheckCheck", "Clock3", "Flag"][i], 23)}</i><div>${a}<strong>${b}</strong></div></div>`,
      )
      .join(
        "",
      )} </div><div class="columns dashboard"><section class="panel agenda"><h2>${icon("Tasks")} ${tr("Today’s tasks", "今日待办")}<button data-page="Tasks">${tr("View all", "查看全部")} ${icon("ArrowUpRight", 15)}</button></h2>${todayTasks.length ? rows(todayTasks) : `<div class="quiet">${icon("Flower2", 40)}<strong>${tr("A fresh start", "全新的一天")}</strong><button data-quick>${icon("Plus", 16)}${tr("Add a task", "添加任务")}</button></div>`}</section>
    <section class="panel focus"><h2>${icon("Star")}${tr("Today’s Top 3", "今日重点")}</h2>${visible.some((t) => t.focus === today()) ? rows(visible.filter((t) => t.focus === today())) : `<button data-focus-task>${icon("Target")}${tr("Add a priority", "添加重点任务")}</button>`}</section>
    <section class="panel week"><h2>${icon("ChartColumn")} ${tr("Last 7 days", "最近七天")}</h2><div class="bars">${Array.from(
      { length: 7 },
      (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - 6 + i);
        const c = completed.filter((t) => t.completed === date(d)).length;
        const max = Math.max(
          1,
          ...Array.from({ length: 7 }, (_, j) => {
            const x = new Date();
            x.setDate(x.getDate() - j);
            return completed.filter((t) => t.completed === date(x)).length;
          }),
        );
        return `<div class="bar">${c}<b style="height:${Math.max(2, (c / max) * 90)}px"></b>${d.toLocaleDateString(state.lang === "cn" ? "zh-CN" : "en", { weekday: "short" })}</div>`;
      },
    ).join("")}</div></section></div>`;
  } else if (page === "Tasks" || page === "Follow-ups") {
    let ts = (
      page === "Follow-ups"
        ? pending.filter(
            (t) =>
              t.status === "Waiting" ||
              t.status === "Pending Confirmation" ||
              !!t.nextFollow,
          )
        : visible
    ).filter(
      (t) =>
        (filter === "All" ||
          (filter === "Today" ? t.date === today() : t.status === filter)) &&
        (!bucket || (t.bucket || "") === bucket) &&
        (!projectFilter || t.project === projectFilter) &&
        (!priorityFilter || t.priority === priorityFilter) &&
        (!contactFilter ||
          (t.contact || "")
            .toLowerCase()
            .includes(contactFilter.toLowerCase())) &&
        (!query ||
          [
            t.title,
            t.description,
            t.tags,
            t.contact,
            state.projects.find((p) => p.id === t.project)?.name,
          ]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase())) &&
        (!dateFilter ||
          (dateFilter === "overdue"
            ? !!t.due && t.due < today() && active(t)
            : t.date === dateFilter)),
    );
    const rank = ["Urgent", "High", "Medium", "Low"];
    ts.sort((a, b) =>
      sort === "name"
        ? a.title.localeCompare(b.title)
        : sort === "new"
          ? b.created.localeCompare(a.created)
          : (a.due || "9999").localeCompare(b.due || "9999") ||
            rank.indexOf(a.priority) - rank.indexOf(b.priority),
    );
    body = `<section class="panel tasklist"><form id="searchForm" class="searchbar"><input name="q" aria-label="${ui("Search tasks")}" placeholder="${ui("Search tasks, tags, projects…")}" value="${esc(query)}"><button class="primary">${ui("Search")}</button></form><details ${projectFilter || priorityFilter || dateFilter || contactFilter ? "open" : ""}><summary>${icon("SlidersHorizontal", 17)} ${ui("Filters & sorting")}</summary><div class="filtergrid"><label>${ui("Status")}<select id="filter">${["All", "Today", ...statuses].map((s) => `<option value="${s}" ${filter === s ? "selected" : ""}>${ui(s)}</option>`).join("")}</select></label><label>${ui("Project")}<select id="projectFilter"><option value="">${ui("All projects")}</option>${state.projects.map((p) => `<option value="${esc(p.id)}" ${projectFilter === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label><label>${ui("Priority")}<select id="priorityFilter"><option value="">${ui("All priorities")}</option>${rank.map((p) => `<option value="${p}" ${priorityFilter === p ? "selected" : ""}>${ui(p)}</option>`).join("")}</select></label><label>${ui("Planned date")}<input id="dateFilter" type="date" value="${dateFilter === "overdue" ? "" : esc(dateFilter)}"></label><label>${ui("Contact")}<input id="contactFilter" value="${esc(contactFilter)}"></label><label>${ui("Sort")}<select id="sort">${["smart", "name", "new"].map((p) => `<option value="${p}" ${sort === p ? "selected" : ""}>${ui(p)}</option>`).join("")}</select></label></div><button id="resetFilters">${ui("Clear filters")}</button> <button id="overdueFilter">${ui("Overdue only")}</button></details><div class="toolbar switches">${["all", "Inbox", "Someday"].map((x, i) => `<button data-bucket="${x}" aria-pressed="${(bucket || "all") === x}">${icon(["Tasks", "Inbox", "Clock3"][i], 17)} ${ui(i ? x : "All")}</button>`).join("")}<button id="switchView">${icon(viewMode === "list" ? "Columns3" : "Tasks", 17)} ${ui(viewMode === "list" ? "Board" : "List")}</button><button id="saveView">${icon("Bookmark", 17)} ${ui("Save view")}</button></div><div class="toolbar">${(state.views || []).map((v, i) => `<button data-view="${i}">${esc(v.name)}</button><button data-remove-view="${i}" aria-label="${ui("Delete saved view")}">×</button>`).join("")}</div>${page === "Tasks" && selected.size ? `<div class="toolbar"><small>${selected.size} ${ui("selected")}</small><button id="bulkComplete" ${selected.size ? "" : "disabled"}>${ui("Complete selected")}</button><button id="bulkTrash" ${selected.size ? "" : "disabled"}>${ui("Trash selected")}</button></div>` : ""}<div class="result-count">${icon(page, 17)} ${ts.length} ${page === "Tasks" ? tr("tasks", "个任务") : tr("follow-ups", "项跟进")}${page === "Tasks" ? `<button id="selectMode" aria-pressed="${selecting}">${icon(selecting ? "RotateCcw" : "CheckCheck", 15)} ${ui(selecting ? "Cancel selection" : "Select")}</button>` : ""}</div>${
      page === "Follow-ups"
        ? ts
            .map(
              (t) =>
                `<article class="followcard"><div class="line"><strong>${esc(t.title)}</strong><button data-edit="${esc(t.id)}">${ui("Edit")}</button></div><p>${icon("UserRound", 17)} ${esc(t.contact || ui("No contact"))} · ${esc(ui(t.contactType || "Unspecified"))}</p><p>${icon("Clock3", 17)} ${tr("Last contact:", "上次联系：")} ${esc(t.lastFollow || ui("Not recorded"))} · ${tr("Next:", "下次跟进：")} ${esc(t.nextFollow || ui("Not scheduled"))}</p>${t.lastFollow ? `<p>${ui("Days since contact:")} ${Math.max(0, Math.round((Date.parse(today()) - Date.parse(t.lastFollow)) / 86400000))}</p>` : ""}${t.nextFollow && t.nextFollow <= today() ? `<p class="notice">${ui("Follow-up due")}</p>` : ""}<button data-follow="${esc(t.id)}">${ui("Record follow-up")}</button><details><summary>${tr("History (", "跟进历史 (")}${t.followHistory?.length || 0})</summary>${(t.followHistory || []).map((h) => `<p>${esc(h.at)} — ${esc(h.note)}</p>`).join("")}</details></article>`,
            )
            .join("") || `<p>${ui("No matching follow-ups.")}</p>`
        : viewMode === "board"
          ? `<div class="board">${statuses
              .map(
                (st) =>
                  `<section><h3><b class="state-tag s${statuses.indexOf(st)}">${ui(st)}</b> ${ts.filter((t) => t.status === st).length}</h3>${ts
                    .filter((t) => t.status === st)
                    .map(
                      (t) =>
                        `<article class="boardcard"><button data-edit="${esc(t.id)}">${esc(t.title)}</button><select data-move="${esc(t.id)}" aria-label="${ui("Change status")}">${statuses.map((x) => `<option value="${x}" ${x === st ? "selected" : ""}>${ui(x)}</option>`).join("")}</select></article>`,
                    )
                    .join("")}</section>`,
              )
              .join("")}</div>`
          : rows(ts)
    }</section>`;
  } else if (page === "Calendar") {
    const first = new Date(month.getFullYear(), month.getMonth(), 1),
      count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
      week = new Date(month);
    week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
    const days =
      calendarMode === "month"
        ? Array.from(
            { length: count },
            (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1),
          )
        : calendarMode === "week"
          ? Array.from({ length: 7 }, (_, i) => shift(week, i))
          : [month];
    body = `<section class="panel"><div class="toolbar">${["month", "week", "day"].map((x, i) => `<button data-cal="${x}" class="${calendarMode === x ? "primary" : ""}">${icon(["Calendar", "CalendarRange", "CalendarCheck"][i], 16)} ${ui(x)}</button>`).join("")}<button id="calToday">${ui("Today")}</button>${calendarMode === "day" ? `<button class="primary" data-plan="${date(month)}">${icon("CalendarPlus", 17)} ${ui("Add task")}</button>` : ""}</div><div class="line"><button aria-label="${ui("Previous period")}" data-month="-1">${icon("ChevronLeft")}</button><h2>${month.toLocaleDateString(state.lang === "cn" ? "zh-CN" : "en", calendarMode === "month" ? { month: "long", year: "numeric" } : { dateStyle: "medium" })}</h2><button aria-label="${ui("Next period")}" data-month="1">${icon("ChevronRight")}</button></div><div class="${calendarMode === "day" ? "daylist" : "calendar"}">${calendarMode === "day" ? "" : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<small>${ui(x)}</small>`).join("")}${calendarMode === "month" ? `<div></div>`.repeat((first.getDay() + 6) % 7) : ""}${days
      .map((x) => {
        const d = date(x);
        return `<div class="day ${d === today() ? "today" : ""} ${workday(x) ? "" : "restday"}" data-drop-date="${d}">${calendarMode === "day" ? "" : `<button class="day-number" data-agenda="${d}" aria-label="${ui("Open")} ${d}" ${d === today() ? 'aria-current="date"' : ""}>${x.getDate()}</button>`}${holiday(d) ? `<small class="holiday">${ui(holiday(d))}</small>` : ""}${visible
          .filter((t) => t.date === d || t.due === d || t.nextFollow === d)
          .map(
            (t) =>
              `<button class="calendar-task ${t.due === d ? "deadline" : t.nextFollow === d ? "follow-date" : ""}" draggable="true" data-drag="${esc(t.id)}" data-edit="${esc(t.id)}">${t.due === d ? "⚑ " : t.nextFollow === d ? "↗ " : ""}${esc(t.title)}</button>`,
          )
          .join("")}${(state.entries || [])
          .filter((e) => e.day === d)
          .map(
            (e) =>
              `<button class="calendar-task event" data-entry="${esc(e.id)}">${esc(ui(e.kind))} · ${esc(e.title)}</button>`,
          )
          .join("")}</div>`;
      })
      .join(
        "",
      )}</div><p class="muted"><span class="legend">${ui("Planned")}</span><span class="legend deadline">${ui("Deadline")}</span><span class="legend follow-date">${ui("Follow-up")}</span><span class="legend event">${ui("Records")}</span></p><p class="muted hint">${ui("Tap a date to open its agenda. Drag tasks to reschedule. Fixed-date KL holidays only.")}</p></section>`;
  } else if (page === "Projects") {
    body = `<div class="collection-head"><strong>${icon("Projects")} ${state.projects.length} ${tr("projects", "个项目")}</strong><button class="primary" id="newProject">${icon("Plus", 18)} ${tr("New project", "新建项目")}</button></div>${!state.projects.length ? blank("FolderOpen", "Organize tasks into your first project") : ""}<div class="collections">${state.projects
      .map((p) => {
        const ts = visible.filter(
            (t) => t.project === p.id && t.status !== "Cancelled",
          ),
          n = ts.filter((t) => t.status === "Completed").length;
        const progress = ts.length ? Math.round((n / ts.length) * 100) : 0;
        return `<section class="panel project-tile"><div class="line"><h2>${badge("FolderOpen")}${esc(p.name)}</h2><strong class="ring" style="--pct:${progress}%">${progress}%</strong></div>
        <p class="meta"><span>${icon("CheckCheck", 16)} ${n}/${ts.length} ${ui("tasks")}</span><span>${icon("Clock3", 16)} ${ts.filter((t) => active(t) && t.due && t.due < today()).length} ${ui("overdue")}</span><span>${icon("TriangleAlert", 16)} ${p.risks?.filter((r) => !r.resolved).length || 0} ${ui("risks")}</span></p>
        <button data-project-detail="${esc(p.id)}">${ui("Project details")} ${icon("ArrowUpRight", 16)}</button>
        ${ts.length ? `<details><summary>${tr("Tasks (", "任务 (")}${ts.length})</summary>${rows(ts)}</details>` : ""}</section>`;
      })
      .join("")}</div>`;
  } else if (page === "Project detail") {
    const p = state.projects.find((x) => x.id === projectDetail);
    body = p
      ? `<section class="panel"><button data-page="Projects">${ui("← Projects")}</button><h2>${esc(p.name)}</h2><button id="editProject">${ui("Edit project")}</button><p>${esc(p.description)}</p><p>${esc(p.start || ui("No start"))} — ${esc(p.due || ui("No deadline"))}</p><h3>${ui("Modules")}</h3>${(p.modules || []).map((m) => `<p>${esc(m)}</p>${rows(visible.filter((t) => t.project === p.id && t.module === m))}`).join("")}<h3>${ui("Milestones")}</h3>${(p.milestones || []).map((m, i) => `<label class="checkline"><input type="checkbox" data-milestone="${i}" ${m.done ? "checked" : ""}>${esc(m.title)} · ${esc(m.due)}</label>`).join("")}<button id="addMilestone">${ui("+ Milestone")}</button>${riskPanel(p)}<h3>${ui("All project tasks")}</h3>${rows(visible.filter((t) => t.project === p.id))}</section>`
      : ui("Project not found");
  } else if (page === "Search") {
    body = globalSearch();
  } else if (page === "Timeline") {
    body = timeline();
  } else if (page === "More") {
    body = `<div class="cards">${extra.map((x) => `<button class="tile" data-page="${x}">${icon(x)}${tr(x, labels[x] || x)}</button>`).join("")}</div>`;
  } else if (page === "Trash" || page === "Archive") {
    body = `<section class="panel">${
      state.tasks
        .filter((t) =>
          page === "Trash" ? t.deleted : t.archived && !t.deleted,
        )
        .map(
          (t) =>
            `<div class="task"><span>${esc(t.title)}</span><button data-restore="${esc(t.id)}">${ui("Restore")}</button></div>`,
        )
        .join("") || `<p class="muted">${ui("Nothing here yet.")}</p>`
    }</section>`;
  } else if (page === "Notifications") {
    body = reminderPanel();
  } else if (page === "Settings") {
    body = `<section class="panel form"><h2>${icon("Flower2")} ${ui("Appearance")}</h2><label>${tr("Language", "语言")}<select id="lang"><option value="en" ${state.lang === "en" ? "selected" : ""}>${ui("English")}</option><option value="cn" ${state.lang === "cn" ? "selected" : ""}>简体中文</option></select></label><label><span>${ui("Dark appearance")} <input id="dark" type="checkbox" ${state.dark ? "checked" : ""}></span></label><label>${ui("Accent theme")}<select id="theme">${["mixed", "lavender", "mint", "peach", "sky"].map((x) => `<option value="${x}" ${x === (state.theme || "mixed") ? "selected" : ""}>${ui(x)}</option>`).join("")}</select></label><h2>${icon("Calendar")} ${ui("Work schedule")}</h2><p>${ui("Holiday region: Kuala Lumpur · fixed-date holidays only")}</p><label class="checkline"><input id="rollover" type="checkbox" ${state.rollover ? "checked" : ""}> ${ui("Automatically move overdue planned tasks to next workday")}</label><div class="toolbar">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((x, i) => `<label class="checkline"><input type="checkbox" data-workday="${i}" ${(state.workdays || [1, 2, 3, 4, 5]).includes(i) ? "checked" : ""}>${ui(x)}</label>`).join("")}</div>${advancedSettings()}<p>${ui("Changes are stored locally first.")}</p><button id="export">${ui("Export local JSON backup")}</button>${filePicker(false)}</section>`;
  } else if (
    ["Meetings", "Notes", "Glossary", "Reports", "AI Assistant"].includes(page)
  ) {
    body = workspace(page);
  } else if (page === "Analytics") {
    body = `<div class="cards metrics"><div class="tile">${ui("Total")}<strong>${visible.length}</strong></div><div class="tile">${ui("Overdue")}<strong>${pending.filter((t) => t.due && t.due < today()).length}</strong></div><div class="tile">${ui("Follow-ups due")}<strong>${pending.filter((t) => t.nextFollow && t.nextFollow <= today()).length}</strong></div><div class="tile">${ui("Completed")}<strong>${completed.length}</strong></div></div><section class="panel"><h2>${ui("Last 28 days")}</h2><div class="heatmap">${Array.from(
      { length: 28 },
      (_, i) => {
        const d = date(shift(new Date(), i - 27)),
          n = state.tasks.filter((t) => !t.deleted && t.completed === d).length;
        return `<span title="${d}: ${n}" style="--intensity:${Math.min(1, n / 5)}">${n}</span>`;
      },
    ).join("")}</div><h2>${ui("Project completion")}</h2>${state.projects
      .map((p) => {
        const ts = state.tasks.filter(
            (t) => !t.deleted && t.project === p.id && t.status !== "Cancelled",
          ),
          n = ts.filter((t) => t.status === "Completed").length;
        return `<p>${esc(p.name)} · ${n}/${ts.length}</p><div class="progress"><b style="width:${ts.length ? (n / ts.length) * 100 : 0}%"></b></div>`;
      })
      .join("")}</section>`;
  } else {
    body = `<section class="panel"><h2>${esc(page)}</h2><p class="notice">${ui("Planned module — not implemented in v0.9.0.")}</p></section>`;
  }
  app.innerHTML = `<aside><div class="brand">${icon("Flower2", 31)}myWork</div><p class="muted">${ui("Personal workspace")}</p>${[
    ...nav.slice(0, 4),
    ...extra,
  ]
    .filter((x) => !state.hiddenNav?.includes(x))
    .map(
      (x) =>
        `<button data-page="${x}" class="${page === x || (x === "Projects" && page === "Project detail") ? "active" : ""}">${icon(x)}${tr(x, labels[x] || x)}</button>`,
    )
    .join(
      "",
    )}<small>v1.0.0</small></aside><main data-screen="${esc(page)}"><div class="top"><div><small>myWork / ${tr(page, labels[page] || page)}</small><h1>${page === "Home" ? "" : badge(page)}${page === "Home" ? tr("My day", "我的一天") : tr(page, labels[page] || page)}</h1></div><button data-page="Notifications" aria-label="${ui("Notifications")}">${icon("Notifications")} ${reminders().length}</button><button data-page="Search" aria-label="${ui("Global search")}">${icon("Search")} ${tr("Search", "搜索")}</button><button class="primary" id="add">${icon("Plus")} ${tr("New task", "新建任务")}</button></div>${storageError ? `<p class="notice">${ui("Storage failed. Export a backup before closing.")}</p>` : ""}<div class="connection"><span>${icon("Cloud", 16)} ${tr("Local first", "本地优先")}</span><small id="connectionStatus">${esc(connectionText(cloudMessage))}</small></div>${body}</main><nav class="bottom">${nav
    .filter((x) => !state.hiddenNav?.includes(x))
    .map(
      (x) =>
        `<button data-page="${x}" class="${page === x || (x === "More" && extra.includes(page)) || (x === "Projects" && page === "Project detail") ? "active" : ""}">${icon(x)}${tr(x, labels[x] || x)}</button>`,
    )
    .join("")}</nav><dialog id="modal"></dialog>`;
  decorateWorkspace();
}
function modal(task?: Task) {
  const d = document.querySelector<HTMLDialogElement>("#modal")!;
  d.innerHTML = `<form class="form" id="taskForm"><h2>${icon("Tasks")} ${ui(task ? "Edit task" : "New task")}</h2><label>${ui("Title")}<input name="title" required maxlength="250" value="${esc(task?.title)}"></label><label>${ui("Description")}<textarea name="description" rows="3">${esc(task?.description)}</textarea></label><div class="field-grid"><label>${ui("Start date")}<input type="date" name="start" value="${esc(task?.start)}"></label><label>${ui("Due date")}<input type="date" name="due" value="${esc(task?.due)}"></label></div><label>${ui("Planned date")}<input name="date" type="date" value="${esc(task?.date ?? today())}"></label><label>${ui("Time")}<input type="time" name="time" value="${esc(task?.time)}"></label><label>${ui("Status")}<select name="status">${statuses.map((s) => `<option value="${s}" ${s === (task?.status || "To Do") ? "selected" : ""}>${ui(s)}</option>`).join("")}</select></label><label>${ui("Project")}<select name="project"><option value="">${ui("None")}</option>${state.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === task?.project ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label><label>${ui("Priority")}<select name="priority">${["Urgent", "High", "Medium", "Low"].map((s) => `<option value="${s}" ${s === (task?.priority || "Medium") ? "selected" : ""}>${ui(s)}</option>`).join("")}</select></label><details><summary>${ui("More task details")}</summary><label>${ui("Repeat")}<select name="repeat">${["None", "Daily", "Weekly", "Monthly"].map((x) => `<option value="${x}" ${x === (task?.repeat || "None") ? "selected" : ""}>${ui(x)}</option>`).join("")}</select></label><label>${ui("Collection")}<select name="bucket">${["", "Inbox", "Someday"].map((x) => `<option value="${x}" ${x === (task?.bucket || "") ? "selected" : ""}>${ui(x || "Regular")}</option>`).join("")}</select></label><label>${ui("Project module")}<input name="module" value="${esc(task?.module)}" list="modules"><datalist id="modules">${state.projects
    .flatMap((p) => p.modules || [])
    .map((m) => `<option value="${esc(m)}">`)
    .join(
      "",
    )}</datalist></label><label class="checkline"><input type="checkbox" name="focus" ${task?.focus === today() ? "checked" : ""}> ${ui("Today's Top 3")}</label><label>${ui("Tags (comma separated)")}<input name="tags" value="${esc(task?.tags)}"></label><label>${ui("Contact")}<input name="contact" value="${esc(task?.contact)}"></label><label>${ui("Contact type")}<select name="contactType">${["Client", "Manager", "Colleague", "Other department"].map((x) => `<option value="${x}" ${task?.contactType === x ? "selected" : ""}>${ui(x)}</option>`).join("")}</select></label><label>${ui("Last contact")}<input type="date" name="lastFollow" value="${esc(task?.lastFollow)}"></label><label>${ui("Promised delivery")}<input type="date" name="promised" value="${esc(task?.promised)}"></label><label>${ui("Next follow-up")}<input type="date" name="nextFollow" value="${esc(task?.nextFollow)}"></label><label>${ui("Checklist (one item per line)")}<textarea name="checklist" rows="3">${esc(task?.checklist?.map((x) => x.text).join("\n"))}</textarea></label></details>${task?.checklist?.length ? `<fieldset><legend>${ui("Checklist progress")}</legend>${task.checklist.map((x, i) => `<label class="checkline"><input type="checkbox" name="check${i}" ${x.done ? "checked" : ""}>${esc(x.text)}</label>`).join("")}</fieldset>` : ""}<label><span><input type="checkbox" name="private" ${task?.private ? "checked" : ""}> ${ui("Confidential · local only")}</span></label><div class="form-actions">${task ? `<button type="button" class="danger" id="delete">${ui("Delete")}</button><button type="button" id="archive">${ui("Archive")}</button><button type="button" id="duplicate">${ui("Duplicate")}</button>` : ""}<span class="spacer"></span><button type="button" id="cancel">${ui("Cancel")}</button><button class="primary">${ui("Save")}</button></div></form>`;
  d.showModal();
  d.querySelector("#cancel")!.addEventListener("click", () => d.close());
  d.querySelector("#delete")?.addEventListener("click", () => {
    if (task) {
      task.deleted = true;
      save();
      toast("Moved to Trash");
    }
  });
  d.querySelector("#duplicate")?.addEventListener("click", () => {
    if (task) {
      const copy = structuredClone(task);
      Object.assign(copy, {
        id: crypto.randomUUID(),
        title: task.title + tr(" (copy)", "（副本）"),
        nextCreated: false,
        created: new Date().toISOString(),
        status: "To Do",
        completed: undefined,
        focus: undefined,
        history: [],
        followHistory: [],
        deleted: false,
        archived: false,
      });
      state.tasks.push(copy);
      save();
      toast("Task duplicated");
    }
  });
  d.querySelector("#archive")?.addEventListener("click", () => {
    if (task) {
      task.archived = true;
      save();
      toast("Task archived");
    }
  });
  d.querySelector("form")!.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement),
      title = String(f.get("title")).trim();
    if (!title) return;
    const status = f.get("status") as Status;
    const start = String(f.get("start")),
      due = String(f.get("due"));
    if (start && due && start > due) {
      const input = d.querySelector<HTMLInputElement>("[name=due]")!;
      input.setCustomValidity(ui("Due date must be on or after start date"));
      input.reportValidity();
      input.oninput = () => input.setCustomValidity("");
      return;
    }
    if (
      f.has("focus") &&
      state.tasks.filter(
        (x) =>
          x.id !== task?.id && !x.deleted && !x.archived && x.focus === today(),
      ).length >= 3
    ) {
      toast("Top 3 is full");
      return;
    }
    const t: Task = {
      ...task,
      repeat: String(f.get("repeat")),
      bucket: String(f.get("bucket")),
      module: String(f.get("module")),
      focus: f.has("focus") ? today() : undefined,
      description: String(f.get("description")),
      start,
      due,
      time: String(f.get("time")),
      tags: String(f.get("tags")),
      contact: String(f.get("contact")),
      nextFollow: String(f.get("nextFollow")),
      lastFollow: String(f.get("lastFollow")),
      contactType: String(f.get("contactType")),
      promised: String(f.get("promised")),
      checklist: String(f.get("checklist"))
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((text) => ({
          text,
          done: !!task?.checklist?.some(
            (x, i) => x.text === text && f.has("check" + i),
          ),
        })),
      history: [
        ...(task?.history || []),
        { at: new Date().toISOString(), action: task ? "Edited" : "Created" },
      ],
      id: task?.id || crypto.randomUUID(),
      title,
      date: String(f.get("date")),
      status,
      project: String(f.get("project")),
      priority: String(f.get("priority")),
      private: f.has("private"),
      created: task?.created || new Date().toISOString(),
      completed:
        status === "Completed" ? task?.completed || today() : undefined,
    };
    state.tasks = task
      ? state.tasks.map((x) => (x.id === t.id ? t : x))
      : [...state.tasks, t];
    save();
    toast(task ? "Task updated" : "Task created");
  });
}
app.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  if (b.id === "selectMode") {
    selecting = !selecting;
    viewMode = "list";
    if (!selecting) selected.clear();
    render();
  } else if (b.dataset.bucket) {
    bucket = b.dataset.bucket === "all" ? "" : b.dataset.bucket;
    render();
  } else if (b.id === "switchView") {
    if (selecting) {
      selecting = false;
      selected.clear();
    }
    viewMode = viewMode === "list" ? "board" : "list";
    render();
  } else if (b.id === "saveView") {
    simpleDialog("Save view", "Name", (name) => {
      (state.views ??= []).push({
        name,
        values: [
          filter,
          query,
          projectFilter,
          priorityFilter,
          dateFilter,
          contactFilter,
          sort,
          bucket,
          viewMode,
        ],
      });
      save();
    });
  } else if (b.dataset.view !== undefined) {
    const v = state.views?.[Number(b.dataset.view)];
    if (v) {
      [
        filter,
        query,
        projectFilter,
        priorityFilter,
        dateFilter,
        contactFilter,
        sort,
        bucket,
        viewMode,
      ] = v.values;
      render();
    }
  } else if (b.dataset.removeView !== undefined) {
    state.views?.splice(Number(b.dataset.removeView), 1);
    save();
  } else if (b.id === "bulkComplete" || b.id === "bulkTrash") {
    for (const t of state.tasks.filter(
      (t) => selected.has(t.id) && !t.deleted && !t.archived,
    )) {
      if (b.id === "bulkTrash") t.deleted = true;
      else {
        t.status = "Completed";
        t.completed = t.completed || today();
      }
    }
    selected.clear();
    selecting = false;
    save();
    toast("Tasks updated");
  } else if (b.dataset.projectDetail) {
    projectDetail = b.dataset.projectDetail;
    page = "Project detail";
    render();
  } else if (b.id === "editProject" || b.id === "addMilestone") {
    const p = state.projects.find((x) => x.id === projectDetail);
    if (!p) return;
    const d = document.querySelector<HTMLDialogElement>("#modal")!;
    const milestone = b.id === "addMilestone";
    d.innerHTML = `<form class="form"><h2>${ui(milestone ? "New milestone" : "Edit project")}</h2><label>${ui("Name")}<input name="name" required value="${milestone ? "" : esc(p.name)}"></label>${milestone ? "" : `<label>${ui("Description")}<textarea name="description">${esc(p.description)}</textarea></label><label>${ui("Modules (one per line)")}<textarea name="modules">${esc((p.modules || []).join("\n"))}</textarea></label><label>${ui("Start")}<input type="date" name="start" value="${esc(p.start)}"></label>`}<label>${ui("Due")}<input type="date" name="due" value="${milestone ? "" : esc(p.due)}"></label><div class="form-actions"><button type="button" id="closeProject">${ui("Cancel")}</button><button class="primary">${ui("Save")}</button></div></form>`;
    d.showModal();
    d.querySelector("#closeProject")!.addEventListener("click", () =>
      d.close(),
    );
    d.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement),
        name = String(f.get("name")).trim(),
        due = String(f.get("due"));
      if (!name) return;
      if (milestone)
        (p.milestones ??= []).push({ title: name, due, done: false });
      else
        Object.assign(p, {
          name,
          due,
          start: String(f.get("start")),
          description: String(f.get("description")),
          modules: [
            ...new Set(
              String(f.get("modules"))
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean),
            ),
          ],
        });
      save();
    });
  } else if (b.id === "resetFilters") {
    filter = "All";
    query = projectFilter = priorityFilter = dateFilter = contactFilter = "";
    sort = "smart";
    bucket = "";
    render();
  } else if (b.id === "overdueFilter") {
    dateFilter = "overdue";
    render();
  } else if (b.dataset.follow) {
    const t = state.tasks.find((x) => x.id === b.dataset.follow);
    if (!t) return;
    const d = document.querySelector<HTMLDialogElement>("#modal")!;
    d.innerHTML = `<form class="form"><h2>${icon("Follow-ups")} ${ui("Record follow-up")}</h2><label>${ui("Contact date")}<input name="at" type="date" required value="${today()}"></label><label>${ui("Notes")}<textarea name="note" required></textarea></label><label>${ui("Next follow-up")}<input name="next" type="date" value="${esc(t.nextFollow)}"></label><div class="form-actions"><button type="button" id="closeFollow">${ui("Cancel")}</button><button class="primary">${ui("Save")}</button></div></form>`;
    d.showModal();
    d.querySelector("#closeFollow")!.addEventListener("click", () => d.close());
    d.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      t.lastFollow = String(f.get("at"));
      t.nextFollow = String(f.get("next"));
      (t.followHistory ??= []).push({
        at: t.lastFollow,
        note: String(f.get("note")),
      });
      save();
      toast("Follow-up recorded");
    });
  } else if (b.dataset.restore) {
    const t = state.tasks.find((x) => x.id === b.dataset.restore);
    if (t) {
      t.deleted = false;
      t.archived = false;
      save();
      toast("Task restored");
    }
  } else if (b.dataset.page) {
    if (page !== b.dataset.page) entryQuery = "";
    page = b.dataset.page;
    render();
  } else if (b.hasAttribute("data-focus-task")) {
    modal();
    document.querySelector<HTMLInputElement>(
      '#taskForm [name="focus"]',
    )!.checked = true;
  } else if (b.id === "add" || b.hasAttribute("data-quick")) modal();
  else if (b.dataset.edit)
    modal(state.tasks.find((t) => t.id === b.dataset.edit));
  else if (b.dataset.month) {
    month =
      calendarMode === "month"
        ? new Date(
            month.getFullYear(),
            month.getMonth() + Number(b.dataset.month),
            1,
          )
        : shift(
            month,
            Number(b.dataset.month) * (calendarMode === "week" ? 7 : 1),
          );
    render();
  } else if (b.id === "newProject") {
    const d = document.querySelector<HTMLDialogElement>("#modal")!;
    d.innerHTML = `<form class="form"><h2>${ui("New project")}</h2><label>${ui("Project name")}<input name="name" required maxlength="100"></label><div class="form-actions"><button type="button" id="cancelProject">${ui("Cancel")}</button><button class="primary">${ui("Create")}</button></div></form>`;
    d.showModal();
    d.querySelector("#cancelProject")!.addEventListener("click", () =>
      d.close(),
    );
    d.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = String(
        new FormData(e.target as HTMLFormElement).get("name"),
      ).trim();
      if (name) {
        state.projects.push({ id: crypto.randomUUID(), name });
        save();
        toast("Project created");
      }
    });
  } else if (b.id === "export") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }),
    );
    a.download = "mywork-backup.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
});
app.addEventListener("change", async (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.select) {
    if (el.checked) selected.add(el.dataset.select);
    else selected.delete(el.dataset.select);
    render();
  } else if (el.dataset.move) {
    const t = state.tasks.find((x) => x.id === el.dataset.move);
    if (t) {
      t.status = el.value as Status;
      t.completed =
        t.status === "Completed" ? t.completed || today() : undefined;
      save();
    }
  } else if (el.dataset.milestone !== undefined) {
    const m = state.projects.find((x) => x.id === projectDetail)?.milestones?.[
      Number(el.dataset.milestone)
    ];
    if (m) {
      m.done = el.checked;
      save();
    }
  } else if (el.dataset.toggle) {
    const t = state.tasks.find((x) => x.id === el.dataset.toggle);
    if (t) {
      t.status = el.checked ? "Completed" : "To Do";
      t.completed = el.checked ? today() : undefined;
      save();
      toast(el.checked ? "Task completed" : "Task reopened");
    }
  } else if (
    [
      "projectFilter",
      "priorityFilter",
      "dateFilter",
      "contactFilter",
      "sort",
    ].includes(el.id)
  ) {
    if (el.id === "projectFilter") projectFilter = el.value;
    if (el.id === "priorityFilter") priorityFilter = el.value;
    if (el.id === "dateFilter") dateFilter = el.value;
    if (el.id === "contactFilter") contactFilter = el.value;
    if (el.id === "sort") sort = el.value;
    render();
  } else if (el.id === "filter") {
    filter = el.value;
    render();
  } else if (el.id === "lang") {
    state.lang = el.value as State["lang"];
    state.reportLang = state.lang;
    document.querySelector("#toast")?.remove();
    save();
  } else if (el.id === "dark") {
    state.dark = el.checked;
    save();
  } else if (el.id === "import" && el.files?.[0]) {
    try {
      const x = JSON.parse(await el.files[0].text());
      if (
        x.version !== 1 ||
        !Array.isArray(x.tasks) ||
        !Array.isArray(x.projects) ||
        !x.tasks.every(
          (t: Task) =>
            typeof t.id === "string" &&
            typeof t.title === "string" &&
            statuses.includes(t.status),
        ) ||
        !x.projects.every(
          (p: Project) =>
            typeof p.id === "string" && typeof p.name === "string",
        ) ||
        !["en", "cn"].includes(x.lang) ||
        typeof x.dark !== "boolean"
      )
        throw Error();
      if (
        confirm(
          ui("Replace current local data with this backup? Sync will pause."),
        )
      ) {
        localStorage.removeItem(autoKey);
        state = x;
        save();
      }
    } catch {
      alert(ui("Invalid backup file"));
    }
  }
});
app.addEventListener("submit", (e) => {
  if ((e.target as HTMLElement).id === "searchForm") {
    e.preventDefault();
    query = String(new FormData(e.target as HTMLFormElement).get("q"));
    render();
  }
});
function shift(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function holiday(d: string) {
  return (
    (
      {
        "01-01": "New Year",
        "02-01": "Federal Territory Day",
        "05-01": "Labour Day",
        "08-31": "National Day",
        "09-16": "Malaysia Day",
        "12-25": "Christmas",
      } as Record<string, string>
    )[d.slice(5)] || ""
  );
}
function workday(d: Date) {
  return (
    (state.workdays || [1, 2, 3, 4, 5]).includes(d.getDay()) &&
    !holiday(date(d))
  );
}
function automate() {
  for (const t of [...state.tasks]) {
    if (t.deleted || t.archived) continue;
    if (
      t.status === "Completed" &&
      t.repeat &&
      t.repeat !== "None" &&
      !t.nextCreated &&
      t.date
    ) {
      const base = new Date(t.date + "T12:00:00"),
        next =
          t.repeat === "Monthly"
            ? new Date(
                base.getFullYear(),
                base.getMonth() + 1,
                Math.min(
                  base.getDate(),
                  new Date(
                    base.getFullYear(),
                    base.getMonth() + 2,
                    0,
                  ).getDate(),
                ),
              )
            : shift(base, t.repeat === "Weekly" ? 7 : 1);
      if (!Number.isFinite(+next)) continue;
      const delta = Math.round(
        (Date.parse(date(next)) - Date.parse(t.date)) / 86400000,
      );
      const move = (v?: string) =>
        v ? date(shift(new Date(v + "T12:00:00"), delta)) : v;
      t.nextCreated = true;
      state.tasks.push({
        ...structuredClone(t),
        id: crypto.randomUUID(),
        date: date(next),
        start: move(t.start),
        due: move(t.due),
        status: "To Do",
        created: new Date().toISOString(),
        completed: undefined,
        nextCreated: false,
        focus: undefined,
        followHistory: [],
        history: [],
        lastFollow: undefined,
        nextFollow: undefined,
        promised: undefined,
        checklist: t.checklist?.map((x) => ({ ...x, done: false })),
      });
    }
    if (
      state.rollover &&
      active(t) &&
      t.date &&
      t.date < today() &&
      (!t.bucket || t.bucket === "Regular") &&
      ["To Do", "In Progress"].includes(t.status)
    ) {
      let d = new Date();
      for (let i = 0; i < 14; i++, d = shift(d, 1)) {
        if (workday(d)) {
          t.date = date(d);
          break;
        }
      }
    }
  }
}
function simpleDialog(title: string, label: string, fn: (v: string) => void) {
  const d = document.querySelector<HTMLDialogElement>("#modal")!;
  d.innerHTML = `<form class="form"><h2>${esc(ui(title))}</h2><label>${esc(ui(label))}<input name="value" required></label><div class="form-actions"><button type="button" id="simpleCancel">${ui("Cancel")}</button><button class="primary">${ui("Save")}</button></div></form>`;
  d.showModal();
  d.querySelector("#simpleCancel")!.addEventListener("click", () => d.close());
  d.querySelector("form")!.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = String(
      new FormData(e.target as HTMLFormElement).get("value"),
    ).trim();
    if (v) fn(v);
  });
}
function report(lang = state.lang) {
  const start =
    reportPeriod === "day"
      ? today()
      : date(shift(new Date(), -((new Date().getDay() + 6) % 7)));
  const ts = state.tasks.filter((t) => !t.deleted && !t.private);
  return [
    reportPeriod === "day"
      ? lang === "cn"
        ? "日报"
        : "Daily report"
      : lang === "cn"
        ? "周报"
        : "Weekly report",
    `${lang === "cn" ? "日期范围：" : "Period: "}${start} — ${today()}`,
    "",
    lang === "cn" ? "已完成：" : "Completed:",
    ...ts
      .filter(
        (t) =>
          t.completed &&
          t.completed >= start &&
          t.completed <= today() &&
          t.status === "Completed",
      )
      .map((t) => "- " + t.title),
    "",
    lang === "cn" ? "进行中：" : "In progress:",
    ...ts
      .filter((t) => !t.archived && t.status === "In Progress")
      .map((t) => "- " + t.title),
    "",
    lang === "cn" ? "等待确认：" : "Waiting / pending:",
    ...ts
      .filter(
        (t) =>
          !t.archived && ["Waiting", "Pending Confirmation"].includes(t.status),
      )
      .map((t) => "- " + t.title),
    "",
    lang === "cn" ? "到期跟进：" : "Follow-ups due:",
    ...ts
      .filter(
        (t) =>
          active(t) && !t.archived && t.nextFollow && t.nextFollow <= today(),
      )
      .map((t) => "- " + t.title + " · " + t.nextFollow),
    lang === "cn" ? "会议和笔记：" : "Meetings and notes:",
    ...(state.entries || [])
      .filter(
        (x) =>
          x.private === false &&
          x.day >= start &&
          x.day <= today() &&
          x.kind !== "Glossary",
      )
      .map((x) => "- " + x.title),
    lang === "cn" ? "下一步：" : "Next steps:",
    ...ts
      .filter((t) => !t.archived && t.status === "To Do")
      .map((t) => "- " + t.title),
  ].join("\n");
}
function blank(name: string, title: string) {
  return `<div class="blank">${badge(name)}<strong>${esc(ui(title))}</strong></div>`;
}
function workspace(kind: string) {
  if (kind === "Reports" || kind === "AI Assistant") {
    const content = kind === "Reports" ? formattedReport() : aiPrompt();
    return `<section class="panel form"><div class="toolbar"><button aria-pressed="${reportPeriod === "day"}" data-period="day">${icon("CalendarCheck", 17)} ${tr("Daily", "日报")}</button><button aria-pressed="${reportPeriod === "week"}" data-period="week">${icon("CalendarRange", 17)} ${tr("Weekly", "周报")}</button></div>${kind === "Reports" ? `<label>${ui("Report language")}<select id="reportLang"><option value="en">${ui("English")}</option><option value="cn" ${(state.reportLang || state.lang) === "cn" ? "selected" : ""}>中文</option></select></label>` : ""}<p class="muted">${ui("Confidential tasks excluded.")} ${ui(kind === "AI Assistant" ? "Free prompt mode — no API call." : "Review before sharing.")}</p><textarea id="reportText" rows="16">${esc(content)}</textarea><button id="copyReport" class="primary">${ui("Copy text")}</button>${kind === "AI Assistant" ? `<a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">${ui("Open ChatGPT")}</a>` : ""}</section>`;
  }
  const entries = (state.entries || [])
    .filter(
      (x) =>
        x.kind === kind &&
        [x.title, x.extra, x.body]
          .join(" ")
          .toLowerCase()
          .includes(entryQuery.toLowerCase()),
    )
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));
  return `<section class="records"><div class="collection-head"><strong>${icon(page)} ${entries.length} ${tr(page, labels[page] || page)}</strong><button id="newEntry" class="primary">${icon("Plus", 17)} ${ui("New")} ${ui(kind === "Glossary" ? "term" : kind === "Meetings" ? "meeting" : "note")}</button></div><form id="entrySearch" class="searchbar"><input name="q" value="${esc(entryQuery)}" placeholder="${ui("Search titles and content")}" aria-label="${ui("Search records")}"><button>${ui("Search")}</button></form><div class="collections">${entries.map((x) => `<article class="panel record"><div class="line"><strong>${badge(x.kind)}${x.favorite ? icon("Star", 17) : ""}${esc(x.title)}</strong><button data-entry="${esc(x.id)}">${ui("Edit")}</button></div><small>${icon("Calendar", 15)} ${esc(x.day)} ${x.private ? tr("· 🔒 Local only", "· 🔒 仅本地") : ""} ${esc(state.projects.find((p) => p.id === x.project)?.name)}</small><p class="prewrap">${esc(x.extra)}</p><div class="prewrap">${x.kind === "Notes" ? markdown(x.body) : esc(x.body)}</div></article>`).join("") || blank(kind, entryQuery ? "No matching records" : "Your first record will appear here")}</div></section>`;
}
function entryModal(x?: Entry) {
  const d = document.querySelector<HTMLDialogElement>("#modal")!,
    kind = x?.kind || page;
  d.innerHTML = `<form class="form"><h2>${icon(kind)} ${ui(x ? "Edit" : "New")} ${esc(ui(kind))}</h2><label>${ui(kind === "Glossary" ? "Term" : "Title")}<input name="title" required value="${esc(x?.title)}"></label><label>${ui(kind === "Meetings" ? "Participants" : kind === "Glossary" ? "Chinese / English equivalent" : "Category")}<input name="extra" value="${esc(x?.extra)}"></label><label>${ui("Date")}<input type="date" name="day" value="${esc(x?.day || today())}"></label><label>${ui("Project")}<select name="project"><option value="">${ui("None")}</option>${state.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === x?.project ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label><label>${ui(kind === "Meetings" ? "Agenda / minutes / decisions" : kind === "Glossary" ? "Definition" : "Markdown source")}<textarea name="body" rows="8">${esc(x?.body)}</textarea></label>${kind === "Meetings" ? `<label>${ui("New action items (one per line, assigned to me)")}<textarea name="actions"></textarea></label>` : ""}<label class="checkline"><input name="private" type="checkbox" ${x?.private ? "checked" : ""}> ${ui("Confidential")}</label><label class="checkline"><input name="favorite" type="checkbox" ${x?.favorite ? "checked" : ""}> ${ui("Favorite")}</label><div class="form-actions">${x ? `<button type="button" id="deleteEntry" class="danger">${ui("Delete")}</button>` : ""}<button type="button" id="cancelEntry">${ui("Cancel")}</button><button class="primary">${ui("Save")}</button></div></form>`;
  d.showModal();
  d.querySelector("#cancelEntry")!.addEventListener("click", () => d.close());
  d.querySelector("#deleteEntry")?.addEventListener("click", () => {
    if (confirm(ui("Delete this record?"))) {
      state.entries = state.entries?.filter((y) => y.id !== x?.id);
      save();
    }
  });
  d.querySelector("form")!.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement),
      v = (k: string) => String(f.get(k) || "").trim();
    if (!v("title")) return;
    const item: Entry = {
      id: x?.id || crypto.randomUUID(),
      kind,
      title: v("title"),
      extra: v("extra"),
      day: v("day"),
      project: v("project"),
      body: v("body"),
      private: f.has("private"),
      favorite: f.has("favorite"),
    };
    state.entries = [
      ...(state.entries || []).filter((y) => y.id !== item.id),
      item,
    ];
    if (item.private)
      for (const t of state.tasks)
        if (t.description === "Meeting: " + item.id) t.private = true;
    for (const title of v("actions")
      .split("\n")
      .map((z) => z.trim())
      .filter(Boolean)) {
      if (
        !state.tasks.some(
          (t) => t.description === "Meeting: " + item.id && t.title === title,
        )
      )
        state.tasks.push({
          id: crypto.randomUUID(),
          title,
          description: "Meeting: " + item.id,
          date: today(),
          status: "To Do",
          project: item.project,
          priority: "Medium",
          private: item.private,
          created: new Date().toISOString(),
        });
    }
    save();
    toast("Record saved");
  });
}
app.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  if (b.dataset.agenda) {
    month = new Date(b.dataset.agenda + "T12:00:00");
    calendarMode = "day";
    render();
  } else if (b.dataset.plan) {
    modal();
    document.querySelector<HTMLInputElement>('#taskForm [name="date"]')!.value =
      b.dataset.plan;
  } else if (b.dataset.cal) {
    calendarMode = b.dataset.cal;
    render();
  } else if (b.id === "calToday") {
    month = new Date();
    render();
  } else if (b.dataset.period) {
    reportPeriod = b.dataset.period;
    render();
  } else if (b.id === "newEntry") entryModal();
  else if (b.dataset.entry)
    entryModal(state.entries?.find((x) => x.id === b.dataset.entry));
  else if (b.id === "copyReport") {
    const el = document.querySelector<HTMLTextAreaElement>("#reportText")!;
    el.select();
    if (navigator.clipboard)
      navigator.clipboard
        .writeText(el.value)
        .then(() => toast("Copied"))
        .catch(() => toast("Select and copy the text manually"));
    else toast("Select and copy the text manually");
  }
});
app.addEventListener("submit", (e) => {
  if ((e.target as HTMLElement).id === "entrySearch") {
    e.preventDefault();
    entryQuery = String(new FormData(e.target as HTMLFormElement).get("q"));
    render();
  }
});
app.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "rollover") {
    state.rollover = el.checked;
    save();
  } else if (el.dataset.workday !== undefined) {
    const days = new Set(state.workdays || [1, 2, 3, 4, 5]);
    if (el.checked) days.add(+el.dataset.workday);
    else days.delete(+el.dataset.workday);
    if (!days.size) {
      toast("Keep at least one workday");
      render();
      return;
    }
    state.workdays = [...days];
    save();
  }
});
app.addEventListener("dragstart", (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>("[data-drag]");
  if (t) e.dataTransfer?.setData("text/plain", t.dataset.drag || "");
});
app.addEventListener("dragover", (e) => {
  if ((e.target as HTMLElement).closest("[data-drop-date]")) e.preventDefault();
});
app.addEventListener("drop", (e) => {
  const d = (e.target as HTMLElement).closest<HTMLElement>("[data-drop-date]");
  if (!d) return;
  e.preventDefault();
  const t = state.tasks.find(
    (t) => t.id === e.dataTransfer?.getData("text/plain"),
  );
  if (t) {
    t.date = d.dataset.dropDate!;
    save();
    toast("Planned date updated");
  }
});
function globalSearch() {
  const q = globalQuery.trim().toLowerCase(),
    match = (v: string) => !!q && v.toLowerCase().includes(q);
  return `<section class="panel"><form id="globalSearch" class="searchbar"><input name="q" value="${esc(globalQuery)}" placeholder="${ui("Search tasks, projects, notes, meetings, terms")}"><button class="primary">${ui("Search")}</button></form><h3>${ui("Tasks")}</h3>${rows(state.tasks.filter((t) => !t.deleted && !t.archived && match([t.title, t.description, t.tags, t.contact].join(" "))))}<h3>${ui("Projects")}</h3>${
    state.projects
      .filter((p) => match(p.name + " " + (p.description || "")))
      .map(
        (p) =>
          `<p><button data-project-detail="${esc(p.id)}">${esc(p.name)}</button></p>`,
      )
      .join("") || `<p class="muted">${ui("No matches")}</p>`
  }<h3>${ui("Knowledge")}</h3>${
    (state.entries || [])
      .filter((x) => match([x.title, x.extra, x.body].join(" ")))
      .map(
        (x) =>
          `<p><button data-entry="${esc(x.id)}">${esc(x.title)}</button> · ${esc(ui(x.kind))}</p>`,
      )
      .join("") || `<p class="muted">${ui("No matches")}</p>`
  }</section>`;
}
function timeline() {
  const ts = state.tasks
    .filter((t) => !t.deleted && !t.archived && (t.start || t.date || t.due))
    .sort((a, b) =>
      (a.start || a.date || a.due || "").localeCompare(
        b.start || b.date || b.due || "",
      ),
    );
  return `<section class="panel"><h2>${ui("Task timeline")}</h2>${ts.map((t) => `<article class="timeline-item"><small>${esc(t.start || t.date || t.due)} → ${esc(t.due || t.date || t.start)}</small><div class="line"><strong>${esc(t.title)}</strong><button data-edit="${esc(t.id)}">${ui("Edit")}</button></div><small>${esc(ui(t.status))}</small></article>`).join("") || `<p>${ui("No scheduled tasks.")}</p>`}</section>`;
}
function riskPanel(p: Project) {
  return `<h3>${ui("Risks & issues")}</h3>${(p.risks || []).map((r, i) => `<div class="line"><label class="checkline"><input type="checkbox" data-risk="${i}" ${r.resolved ? "checked" : ""}>${esc(r.title)}</label><button data-risk-delete="${i}" aria-label="${ui("Delete risk")}">×</button></div>`).join("")}<button id="addRisk">${ui("+ Risk / issue")}</button>`;
}
function markdown(s: string) {
  return esc(s)
    .split("\n")
    .map((l) => {
      const m = l.match(/^(#{1,3}) (.*)$/);
      return m
        ? `<h${m[1].length + 2}>${m[2]}</h${m[1].length + 2}>`
        : `<div>${l.replace(/\*\*(.+?)\*\*/g, `<strong>$1</strong>`).replace(/^[-*] /, "• ") || "&nbsp;"}</div>`;
    })
    .join("");
}
function formattedReport() {
  const r = report(
    state.reportLang === "cn" || state.reportLang === "en"
      ? state.reportLang
      : state.lang,
  );
  return state.reportTemplate
    ? state.reportTemplate.replace(/\{report\}/g, r)
    : r;
}
function advancedSettings() {
  return `${cloudPanel()}${securityPanel()}<h2>${icon("Reports")} ${ui("Reports & files")}</h2><label>${ui("Report template (use {report} to insert task summary)")}<textarea id="reportTemplate" rows="3">${esc(state.reportTemplate || "")}</textarea></label><button id="csvExport">${ui("Export non-confidential tasks CSV")}</button>`;
}
app.addEventListener("submit", (e) => {
  if ((e.target as HTMLElement).id === "globalSearch") {
    e.preventDefault();
    globalQuery = String(new FormData(e.target as HTMLFormElement).get("q"));
    render();
  }
});
app.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  const p = state.projects.find((x) => x.id === projectDetail);
  if (b.id === "addRisk" && p)
    simpleDialog("New risk / issue", "Description", (v) => {
      (p.risks ??= []).push({ title: v, resolved: false });
      save();
    });
  else if (b.dataset.riskDelete !== undefined && p) {
    p.risks?.splice(Number(b.dataset.riskDelete), 1);
    save();
  } else if (b.id === "csvExport") {
    const cell = (v: unknown) =>
      '"' +
      String(v ?? "")
        .replace(/^[=+\-@\t\r]/, "'$&")
        .replace(/"/g, '""') +
      '"';
    const lines = [
      ["Title", "Status", "Priority", "Planned", "Due"].map(ui),
      ...state.tasks
        .filter((t) => !t.private && !t.deleted)
        .map((t) => [t.title, ui(t.status), ui(t.priority), t.date, t.due]),
    ]
      .map((r) => r.map(cell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\ufeff", lines], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "myWork-tasks.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
});
app.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "theme") {
    state.theme = el.value;
    save();
  } else if (el.id === "reportLang") {
    state.reportLang = el.value;
    save();
  } else if (el.id === "reportTemplate") {
    state.reportTemplate = el.value.includes("{report}") ? el.value : "";
    save();
  } else if (el.dataset.risk !== undefined) {
    const r = state.projects.find((x) => x.id === projectDetail)?.risks?.[
      Number(el.dataset.risk)
    ];
    if (r) {
      r.resolved = el.checked;
      save();
    }
  }
});

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  canonical,
  merge,
  empty,
  publicData,
  groups,
  type Snapshot,
} from "./sync";
const cloudUrl = "https://slqhibeqihdirlyjnbuq.supabase.co";
let cloudKey = localStorage.getItem("mywork.public") || "";
let client: SupabaseClient | undefined;
let cloudSession: { access_token: string; user: { id: string } } | null = null,
  cloudRevision: number | null = null,
  cloudBusy = false,
  cloudMessage = "Not connected";
const ownerKey = "mywork.owner",
  autoKey = "mywork.auto",
  baseKey = "mywork.base";
const automatic = () =>
  !!cloudSession && localStorage.getItem(autoKey) === cloudSession.user.id;
const native = location.hostname === "appassets.androidplatform.net";
const redirectTo = native
  ? "com.mywork.app://auth"
  : location.origin + location.pathname;
function cloudPanel() {
  return `<section class="panel cloud-panel"><h2>${ui("Cloud workspace")}</h2>
<p class="muted">${ui("Sync includes projects and all non-private tasks, meetings, notes and glossary records. Private items stay on this device. Disconnecting keeps local data. Use a separate browser profile on shared devices.")}</p>
<p id="syncStatus" role="status">${esc(connectionText(cloudMessage))}</p>
${
  cloudSession
    ? `<div class="toolbar"><button id="enableSync" class="primary">${ui(automatic() ? "Pause sync" : "Enable automatic sync")}</button><button id="syncNow">${ui("Sync now")}</button><button id="cloudLogout">${ui("Disconnect")}</button></div>
<details><summary>${ui("v0.9 manual snapshot")}</summary><p>${ui("Separate snapshot for selected public standalone tasks only.")}</p><div class="toolbar"><button id="cloudPull">${ui("Download cloud tasks")}</button><button id="cloudPush">${ui("Upload selected tasks")}</button></div></details>`
    : `<form id="cloudLogin" class="form"><label>${ui("Supabase publishable key")}<input name="key" required value="${esc(cloudKey)}" autocomplete="off"></label><label>${ui("Email")}<input name="email" type="email" autocomplete="email" required></label><label>${ui("Password")}<input name="password" type="password" autocomplete="current-password" required></label><div class="toolbar"><button class="primary">${ui("Sign in")}</button><button value="signup">${ui("Create account")}</button><button value="google" formnovalidate>${ui("Continue with Google")}</button></div></form>`
}</section>`;
}
function connect() {
  const sdk = createClient(cloudUrl, cloudKey, {
    auth: { flowType: "pkce", detectSessionInUrl: true },
  });
  client = sdk;
  sdk.auth.onAuthStateChange((event, session) => {
    if (client !== sdk) return;
    cloudSession = session;
    if (event === "TOKEN_REFRESHED") return;
    cloudMessage = session
      ? "Signed in · " + session.user.email
      : "Not connected";
    if (!document.querySelector("dialog[open]")) render();
    if (automatic()) schedule();
  });
  return sdk;
}
app.addEventListener("submit", (e) => {
  if ((e.target as HTMLElement).id !== "cloudLogin") return;
  e.preventDefault();
  const f = new FormData(e.target as HTMLFormElement),
    action = ((e as SubmitEvent).submitter as HTMLButtonElement)?.value;
  const value = String(f.get("key")).trim();
  let valid = /^sb_publishable_[\w-]+$/.test(value);
  try {
    valid ||=
      JSON.parse(
        atob(value.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      ).role === "anon";
  } catch {}
  if (!valid) return toast("Enter a public Supabase key only");
  if (client && value !== cloudKey) {
    client.auth.stopAutoRefresh();
    client = undefined;
  }
  cloudKey = value;
  localStorage.setItem("mywork.public", value);
  const sdk = client ?? connect();
  void cloudRun(async () => {
    const credentials = {
      email: String(f.get("email")),
      password: String(f.get("password")),
    };
    const { error } =
      action === "google"
        ? await sdk.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo },
          })
        : action === "signup"
          ? await sdk.auth.signUp({
              ...credentials,
              options: { emailRedirectTo: redirectTo },
            })
          : await sdk.auth.signInWithPassword(credentials);
    if (error) throw error;
    if (action === "signup" && !cloudSession)
      cloudMessage = "Check your email to confirm your account.";
  });
});
let timer: number,
  syncing = false;
function schedule() {
  clearTimeout(timer);
  if (automatic()) timer = window.setTimeout(() => exchange(), 800);
}
function statusMessage(message: string) {
  cloudMessage = message;
  for (const node of document.querySelectorAll("#syncStatus,#connectionStatus"))
    node.textContent = connectionText(message);
}
// An open editor holds references to the current records. Wait for save or
// cancel before replacing them with a remote snapshot.
function editing() {
  return !!document.querySelector("dialog[open]");
}
app.addEventListener("close", schedule, true);
async function exchange(manual = false) {
  if (editing()) return;
  if (
    syncing ||
    cloudBusy ||
    storageError ||
    !client ||
    !cloudSession ||
    (!manual && !automatic())
  )
    return;
  if (!navigator.onLine)
    return statusMessage("Offline · changes saved locally");
  const owner = cloudSession.user.id;
  if (localStorage.getItem(ownerKey) !== owner) return;
  syncing = true;
  try {
    const { data, error } = await client
      .from("mywork_v1")
      .select("payload,revision")
      .eq("owner_id", owner)
      .maybeSingle();
    if (error) throw error;
    if (editing()) return;
    if (
      cloudSession?.user.id !== owner ||
      (!manual && !automatic()) ||
      storageError
    )
      return;
    const remote: Snapshot = data?.payload ?? empty();
    for (const g of groups)
      for (const r of remote[g]) {
        if (
          r.private !== false ||
          typeof r.id !== "string" ||
          typeof (g === "projects" ? r.name : r.title) !== "string" ||
          (g === "tasks" && !statuses.includes(r.status as Status))
        )
          throw Error("Invalid cloud record");
      }
    const before = JSON.stringify(state);
    if (localStorage.getItem(key) !== before)
      return statusMessage("Workspace changed in another tab · reload to sync");
    const device = {
      tasks: state.tasks,
      projects: state.projects,
      entries: state.entries || [],
    };
    const base = JSON.parse(localStorage.getItem(baseKey) || "null") ?? empty();
    const { result, conflicts } = merge(
      base,
      device,
      remote,
      tr(" (conflict copy)", "（冲突副本）"),
    );
    const candidate = { ...state };
    for (const g of groups) {
      const ids = new Set(publicData(device)[g].map((r) => r.id));
      Object.assign(candidate, {
        [g]: [...result[g], ...device[g].filter((r) => !ids.has(r.id))],
      });
    }
    const changed = canonical(result) !== canonical(remote);
    if (changed) {
      const { error } = await client.rpc("mywork_save", {
        expected: data?.revision ?? 0,
        snapshot: result,
      });
      if (error) throw error;
    }
    if (cloudSession?.user.id !== owner) return;
    if (
      editing() ||
      JSON.stringify(state) !== before ||
      localStorage.getItem(key) !== before
    ) {
      schedule();
      return;
    }
    if (JSON.stringify(candidate) !== before) {
      localStorage.setItem(key, JSON.stringify(candidate));
      state = candidate;
      if (!document.querySelector("dialog[open],input:focus,textarea:focus"))
        render();
    }
    localStorage.setItem(baseKey, JSON.stringify(result));
    if (conflicts.length)
      toast("Concurrent edits preserved · check conflict copies");
    statusMessage(
      "Synced · " +
        new Date().toLocaleTimeString(state.lang === "cn" ? "zh-CN" : "en"),
    );
  } catch (e) {
    statusMessage(
      "Sync pending · " +
        (e instanceof Error ? e.message : (e as { message: string }).message),
    );
  } finally {
    syncing = false;
  }
}
app.addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest("button")?.id;
  if (!cloudSession || !["enableSync", "syncNow"].includes(id || "")) return;
  if (editing()) return;
  const owner = cloudSession.user.id;
  if (id === "enableSync" && automatic()) {
    localStorage.removeItem(autoKey);
    cloudMessage = "Paused";
    render();
    return;
  }
  if (localStorage.getItem(ownerKey) !== owner) {
    if (localStorage.getItem(ownerKey))
      return toast(
        "Workspace linked to another account. Use a separate profile.",
      );
    if (
      !confirm(
        tr("Link this local workspace to ", "将本地工作区关联至 ") +
          cloudSession.user.id +
          tr(
            " and sync all projects and non-private records?",
            " 并同步所有项目和非私密记录吗？",
          ),
      )
    )
      return;
    localStorage.setItem(ownerKey, owner);
  }
  if (id === "enableSync") localStorage.setItem(autoKey, owner);
  render();
  void exchange(true);
});
window.addEventListener("online", schedule);
window.addEventListener("offline", () => statusMessage("Offline · local mode"));
window.setInterval(() => {
  if (automatic()) void exchange();
}, 30000);
function eligible(t: Task) {
  return t.private === false && !t.project && !t.deleted && !t.archived;
}
async function cloudRequest(
  path: string,
  method = "GET",
  body?: unknown,
  prefer?: string,
) {
  const r = await fetch(cloudUrl + path, {
    method,
    headers: {
      apikey: cloudKey,
      "Content-Type": "application/json",
      ...(cloudSession
        ? { Authorization: "Bearer " + cloudSession.access_token }
        : {}),
      ...(prefer ? { Prefer: prefer } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!r.ok) throw new Error("Cloud request failed (" + r.status + ")");
  return r.status === 204 ? null : r.json();
}
async function cloudRun(fn: () => Promise<void>) {
  if (cloudBusy) return;
  cloudBusy = true;
  render();
  try {
    await fn();
  } catch (e) {
    cloudMessage = e instanceof Error ? e.message : "Cloud request failed";
  } finally {
    cloudBusy = false;
    render();
  }
}
app.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b || !cloudSession) return;
  if (
    (b.id === "cloudPull" || b.id === "cloudPush") &&
    localStorage.getItem(ownerKey) &&
    localStorage.getItem(ownerKey) !== cloudSession.user.id
  )
    return toast("Workspace linked to another account");
  if (b.id === "cloudLogout") {
    cloudSession = null;
    localStorage.removeItem(autoKey);
    void client?.auth.signOut({ scope: "local" });
    cloudRevision = null;
    cloudMessage = "Disconnected";
    render();
    return;
  }
  if (b.id === "cloudPull")
    void cloudRun(async () => {
      const records = await cloudRequest(
        "/rest/v1/mywork_sync?select=revision,payload",
      );
      const row = records[0];
      if (row) {
        if (!Array.isArray(row.payload))
          throw new Error("Invalid cloud payload");
        if (
          !confirm(
            ui(
              "Merge cloud tasks? Existing local tasks with matching IDs will be kept.",
            ),
          )
        )
          return;
        for (const t of row.payload) {
          if (
            t &&
            typeof t.id === "string" &&
            typeof t.title === "string" &&
            typeof t.created === "string" &&
            typeof t.date === "string" &&
            statuses.includes(t.status) &&
            eligible(t) &&
            !state.tasks.some((x) => x.id === t.id)
          )
            state.tasks.push(t);
        }
        save();
      }
      cloudRevision = row?.revision ?? 0;
      cloudMessage = "Downloaded. Local matching records retained.";
    });
  if (b.id === "cloudPush") {
    if (cloudRevision === null) {
      toast("Download first");
      return;
    }
    const ids = new Set(selected);
    const tasks = state.tasks.filter((t) => ids.has(t.id) && eligible(t));
    if (!tasks.length) {
      toast("Select eligible standalone tasks on Tasks page first");
      return;
    }
    if (
      !confirm(
        tr("Upload ", "上传 ") +
          tasks.length +
          tr(
            " selected task titles and basic fields? This replaces the previous cloud snapshot.",
            " 个选中任务的标题和基本信息吗？这将替换之前的云端快照。",
          ),
      )
    )
      return;
    void cloudRun(async () => {
      const payload = tasks.map((t) => ({
        id: t.id,
        title: t.title,
        date: t.date,
        status: t.status,
        priority: t.priority,
        created: t.created,
        completed: t.completed,
        private: false,
        project: "",
      }));
      const result = await cloudRequest("/rest/v1/rpc/mywork_replace", "POST", {
        expected_revision: cloudRevision,
        new_payload: payload,
      });
      cloudRevision = Number(result);
      cloudMessage = "Uploaded selected snapshot. Revision " + cloudRevision;
    });
  }
});

function reminders() {
  return state.tasks
    .filter((t) => active(t) && !t.deleted && !t.archived)
    .flatMap((t) => {
      const out: { task: Task; reason: string; day: string }[] = [];
      for (const [day, reason] of [
        [t.time ? t.date : undefined, tr("Scheduled · ", "已安排 · ") + t.time],
        [t.due, "Deadline"],
        [t.nextFollow, "Follow-up"],
        [t.promised, "Promised delivery"],
      ])
        if (day && day <= date(shift(new Date(), 2)))
          out.push({ task: t, reason: reason!, day });
      return out;
    })
    .sort((a, b) => a.day.localeCompare(b.day));
}
function reminderPanel() {
  return `<section class="panel"><h2>${ui("Reminder center")}</h2><p class="muted">${ui("Overdue and upcoming within two days. In-app only.")}</p>${
    reminders()
      .map(
        (r) =>
          `<div class="task reminder ${r.day < today() ? "late" : ""}">${badge(r.day < today() ? "TriangleAlert" : "Clock3")}<span><strong>${esc(r.task.title)}</strong><br><small>${esc(ui(r.reason))} · ${esc(r.day)} · ${ui(r.day < today() ? "Overdue" : r.day === today() ? "Today" : "Upcoming")}</small></span><button data-edit="${esc(r.task.id)}">${ui("Open")}</button></div>`,
      )
      .join("") || blank("Smile", "All caught up")
  }</section>`;
}
function aiPrompt() {
  return (
    tr(
      "Please suggest priorities, break tasks into actionable steps, identify missed follow-ups and blockers. Do not invent progress. Review all text for confidential information before sharing.\n",
      "请建议任务优先级，将任务拆解为可执行的步骤，并找出遗漏的跟进和阻碍。不要虚构进度。分享前请检查是否含有机密信息。\n",
    ) + report()
  );
}
function securityPanel() {
  return `<section class="panel"><h2>${ui("Encrypted backup")}</h2><p class="muted">${ui("Password-protected export only. Local storage remains unencrypted. Keep the password safe.")}</p><button id="encryptBackup">${ui("Export encrypted backup")}</button> <button id="decryptBackup">${ui("Restore encrypted backup")}</button></section><section class="panel"><h2>${icon("More")} ${ui("Navigation")}</h2><p class="muted">${ui("Choose optional modules to show. Settings and More always remain accessible.")}</p>${["Calendar", "Projects", "Follow-ups", "Meetings", "Notes", "Glossary", "Reports", "Analytics", "AI Assistant", "Timeline"].map((x) => `<label class="checkline"><input type="checkbox" data-nav-option="${x}" ${state.hiddenNav?.includes(x) ? "" : "checked"}>${icon(x, 16)} ${ui(x)}</label>`).join("")}</section>`;
}
const b64 = (a: Uint8Array) => {
  let s = "";
  for (const x of a) s += String.fromCharCode(x);
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
async function backupKey(password: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: new Uint8Array(salt),
      iterations: 600000,
      hash: "SHA-256",
    },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
function passwordDialog(
  title: string,
  fn: (p: string, file?: File) => Promise<void>,
  restore = false,
) {
  const d = document.querySelector<HTMLDialogElement>("#modal")!;
  d.innerHTML = `<form class="form"><h2>${ui(title)}</h2>${restore ? filePicker(true) : ""}<label>${ui("Password")}<input name="password" type="password" minlength="12" required autocomplete="off"></label>${restore ? "" : `<label>${ui("Confirm password")}<input name="confirm" type="password" required></label>`}<p role="alert" class="muted" id="backupError"></p><div class="form-actions"><button type="button" id="closeBackup">${ui("Cancel")}</button><button class="primary">${ui(restore ? "Restore" : "Export")}</button></div></form>`;
  d.showModal();
  d.querySelector("#closeBackup")!.addEventListener("click", () => d.close());
  d.querySelector("form")!.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target as HTMLFormElement),
      pw = String(f.get("password")),
      err = d.querySelector("#backupError")!,
      btn = d.querySelector<HTMLButtonElement>("button.primary")!;
    if (!restore && pw !== f.get("confirm")) {
      err.textContent = ui("Passwords do not match");
      return;
    }
    btn.disabled = true;
    try {
      await fn(pw, f.get("file") as File);
      d.close();
    } catch {
      err.textContent = ui(
        "Operation failed. Check password, file and browser security support.",
      );
    } finally {
      btn.disabled = false;
    }
  });
}
app.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (b?.id === "encryptBackup")
    passwordDialog("Encrypted backup", async (pw) => {
      const salt = crypto.getRandomValues(new Uint8Array(16)),
        iv = crypto.getRandomValues(new Uint8Array(12)),
        k = await backupKey(pw, salt),
        cipher = await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          k,
          new TextEncoder().encode(JSON.stringify(state)),
        );
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify({
              format: "mywork-encrypted-v1",
              salt: b64(salt),
              iv: b64(iv),
              cipher: b64(new Uint8Array(cipher)),
            }),
          ],
          { type: "application/json" },
        ),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "myWork-encrypted.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Encrypted backup generated");
    });
  if (b?.id === "decryptBackup")
    passwordDialog(
      "Restore encrypted backup",
      async (pw, file) => {
        if (!file || file.size > 20000000) throw Error();
        const x = JSON.parse(await file.text());
        if (x.format !== "mywork-encrypted-v1") throw Error();
        const salt = unb64(x.salt),
          iv = unb64(x.iv);
        if (salt.length !== 16 || iv.length !== 12) throw Error();
        const plain = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv },
          await backupKey(pw, salt),
          unb64(x.cipher),
        );
        const v = JSON.parse(new TextDecoder().decode(plain));
        if (
          v.version !== 1 ||
          !Array.isArray(v.tasks) ||
          !Array.isArray(v.projects) ||
          !v.tasks.every(
            (t: Task) =>
              typeof t.id === "string" &&
              typeof t.title === "string" &&
              statuses.includes(t.status),
          )
        )
          throw Error();
        if (!confirm(ui("Replace all local data with this backup?"))) return;
        localStorage.removeItem(autoKey);
        state = v;
        save();
        toast("Backup restored");
      },
      true,
    );
});
app.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.navOption) {
    const h = new Set(state.hiddenNav || []);
    if (el.checked) h.delete(el.dataset.navOption);
    else h.add(el.dataset.navOption);
    state.hiddenNav = [...h];
    save();
  }
});
automate();
try {
  localStorage.setItem(key, JSON.stringify(state));
} catch {
  storageError = true;
}
render();
if (cloudKey) connect();
let lastAlert = "";
function alertDue() {
  const now = new Date(),
    clock = now.toTimeString().slice(0, 5);
  const count = state.tasks.filter(
    (t) =>
      !t.archived &&
      !t.deleted &&
      active(t) &&
      t.date === today() &&
      t.time === clock,
  ).length;
  if (count && lastAlert !== today() + clock) {
    lastAlert = today() + clock;
    toast(count + tr(" scheduled task(s) due now", " 项任务已到时间"));
  }
}
setInterval(alertDue, 15000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    alertDue();
    schedule();
  }
});
if (
  document.querySelector("link[rel=manifest]") &&
  "serviceWorker" in navigator &&
  location.protocol !== "file:" &&
  location.hostname !== "appassets.androidplatform.net"
)
  navigator.serviceWorker.register("sw.js").catch(() => {});

// Match only application controls. User-written Markdown stays untouched.
function decorateWorkspace() {
  const actions: Record<string, string> = {
    resetFilters: "RotateCcw",
    overdueFilter: "Clock3",
    bulkComplete: "CheckCheck",
    bulkTrash: "Trash",
    copyReport: "Copy",
    editProject: "PenLine",
    addMilestone: "Milestone",
    addRisk: "TriangleAlert",
    csvExport: "Download",
    export: "Download",
    encryptBackup: "LockKeyhole",
    decryptBackup: "RotateCcw",
    syncNow: "RefreshCw",
    enableSync: "Cloud",
    cloudPush: "CloudUpload",
    cloudPull: "CloudDownload",
  };
  const titles: Record<string, string> = {
    "Last 28 days": "CalendarRange",
    "Project completion": "Projects",
    Tasks: "Tasks",
    Projects: "Projects",
    Knowledge: "BookOpen",
    "Cloud workspace": "Cloud",
    "Encrypted backup": "ShieldCheck",
    "Task timeline": "Timeline",
    "Reminder center": "Notifications",
    Modules: "Layers",
    Milestones: "Milestone",
    "Risks & issues": "TriangleAlert",
  };
  const main = app.querySelector("main")!;
  main.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
    if (button.querySelector("svg")) return;
    const name =
      actions[button.id] ||
      (button.matches("[data-restore]")
        ? "RotateCcw"
        : button.matches("[data-follow]")
          ? "Follow-ups"
          : button.matches(".searchbar button")
            ? "Search"
            : button.matches("[data-edit],[data-entry]") &&
                button.textContent === ui("Edit")
              ? "PenLine"
              : "");
    if (name) button.insertAdjacentHTML("afterbegin", icon(name, 16) + " ");
  });
  main.querySelectorAll("h2,h3").forEach((h) => {
    const name = Object.entries(titles).find(
      ([key]) => ui(key) === h.textContent,
    )?.[1];
    if (name && !h.closest(".prewrap") && !h.querySelector("svg"))
      h.insertAdjacentHTML("afterbegin", icon(name, 19) + " ");
  });
  main
    .querySelectorAll(".metrics .tile")
    .forEach((el, i) =>
      el.insertAdjacentHTML(
        "afterbegin",
        badge(["Tasks", "Clock3", "Follow-ups", "CheckCheck"][i]),
      ),
    );
}
