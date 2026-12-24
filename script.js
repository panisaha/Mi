
const STORAGE_KEY = "daymark_data_v2";
const PERSIAN_MONTHS = ["ف","ا","خ","ت","م","ش","م","آ","آ","د","ب","ا"];
const REMINDERS = [
  "امروزت رو ثبت کردی؟ 🌱",
  "یه لحظه برای خودت وقت بذار.",
  "بیا ببین امروز چطور گذشت.",
  "امروز هم بخشی از مسیرته.",
  "دفتر امروزت منتظرته!",
  "وقتشه یه نگاهی به عملکرد امروزت بندازی.",
  "یادت نره امروزت رو ارزیابی کنی.",
  "یه روز دیگه، یه فرصت دیگه برای پیشرفت."
];

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

let data = loadData();
let currentPageId = null;
let activeTab = "table";
let editingPageId = null;
let cellTarget = null;
let colorTarget = null;
let chosenColor = "#334155";
let hsv = {h:215,s:.45,v:.35};
let toastTimer;

function uid(){
  return Math.random().toString(36).slice(2,10);
}

function loadData(){
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {
      pages: [],
      reminders: false
    };
  } catch {
    return {pages: [], reminders: false};
  }
}

function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function currentPage(){
  return data.pages.find(p => p.id === currentPageId);
}

function escapeHTML(s){
  return String(s).replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  }[c]));
}

function toast(msg){
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

function openModal(id){
  $("#"+id).classList.add("open");
}

function closeModal(id){
  $("#"+id).classList.remove("open");
}

function iconRefresh(){
  if(window.lucide) lucide.createIcons();
}

function makePage(name, view){
  return {
    id: uid(),
    name,
    view,
    grades: [],
    marks: {},
    notes: {}
  };
}

function render(){
  $("#pageList").innerHTML = data.pages.map(p => `
    <button class="page-item ${p.id===currentPageId?"active":""}" data-page="${p.id}">
      <i data-lucide="${p.view==="yearly"?"calendar-range":"calendar-days"}"></i>
      <span class="page-name">${escapeHTML(p.name)}</span>
    </button>
  `).join("");

  const p = currentPage();

  $("#emptyState").hidden = !!p;
  $("#workspace").hidden = !p;
  $("#settingsBtn").style.visibility = p ? "visible" : "hidden";

  if(!p){
    $("#pageTitle").textContent = "Welcome to Daymark";
    $("#pageSubtitle").textContent = "A little progress, every day.";
    iconRefresh();
    return;
  }

  $("#pageTitle").textContent = p.name;
  $("#pageSubtitle").textContent =
    p.view === "monthly"
      ? "Your monthly progress, one day at a time."
      : "A whole year of small steps.";

  $$("#viewSwitch button").forEach(b =>
    b.classList.toggle("active", b.dataset.view === p.view)
  );

  $("#tablePanel").hidden = activeTab !== "table";
  $("#writingPanel").hidden = activeTab !== "writing";

  $$(".tab").forEach(b =>
    b.classList.toggle("active", b.dataset.tab === activeTab)
  );

  renderTable();
  renderLegend();
  renderWriting();
  iconRefresh();
}

function renderTable(){
  const p = currentPage();
  if(!p) return;

  if(p.view === "monthly"){
    let html = '<table class="eval-table"><thead><tr><th></th>';

    html += [1,2,3,4,5]
      .map(n => `<th>WEEK ${n}</th>`)
      .join("");

    html += '</tr></thead><tbody>';

    for(let day=1; day<=7; day++){
      html += `<tr><th>DAY ${day}</th>`;

      for(let week=0; week<5; week++){
        const n = week*7+day;
        html += cellHTML(p, n, n<=31, `Day ${n}`);
      }

      html += "</tr>";
    }

    html += "</tbody></table>";
    $("#evaluationTable").innerHTML = html;

  } else {
    let html = '<table class="year-table"><thead><tr><th>DAY</th>';

    html += PERSIAN_MONTHS
      .map(m => `<th>${m}</th>`)
      .join("");

    html += '</tr></thead><tbody>';

    for(let day=1; day<=31; day++){
      html += `<tr><th class="day-label">${day}</th>`;

      for(let month=0; month<12; month++){
        const key = `${month+1}-${day}`;
        const grade = p.marks[key];
        const g = p.grades.find(x => x.id === grade);

        html += `
          <td data-cell="${key}" title="${month+1} / Day ${day}">
            ${g ? `<span class="grade-dot" style="background:${g.color}"></span>` : ""}
          </td>
        `;
      }

      html += "</tr>";
    }

    html += "</tbody></table>";
    $("#evaluationTable").innerHTML = html;
  }
}

function cellHTML(p, n, valid, label){
  if(!valid) return '<td class="empty-cell"></td>';

  const g = p.grades.find(x => x.id === p.marks[String(n)]);

  return `
    <td data-cell="${n}" title="${label}">
      <span class="day-num">${n}</span>
      ${g ? `<span class="grade-dot" style="background:${g.color}"></span>` : ""}
    </td>
  `;
}

function renderLegend(){
  const p = currentPage();
  if(!p) return;

  $("#gradeLegend").innerHTML = p.grades.length
    ? p.grades.map(g => `
        <div class="legend-item">
          <span class="legend-swatch" style="background:${g.color}"></span>
          <span class="legend-name">${escapeHTML(g.name)}</span>
        </div>
      `).join("")
    : '<p class="empty-grades">No grades yet.</p>';
}

function noteKeys(p){
  if(p.view === "monthly"){
    return Array.from({length:35}, (_,i) => ({
      key:`day-${i+1}`,
      title:`Day ${i+1}`,
      sub:`Week ${Math.floor(i/7)+1}`
    }));
  }

  return Array.from({length:372}, (_,i) => {
    const m = Math.floor(i/31);
    const d = i%31+1;

    return {
      key:`month-${m+1}-day-${d}`,
      title:`${[
        "Farvardin","Ordibehesht","Khordad","Tir",
        "Mordad","Shahrivar","Mehr","Aban",
        "Azar","Dey","Bahman","Esfand"
      ][m]} · Day ${d}`,
      sub:"Yearly notes"
    };
  });
}

function renderWriting(){
  const p = currentPage();
  if(!p) return;

  const keys = noteKeys(p);

  $("#writingContainer").innerHTML = keys.map(n => `
    <article class="writing-card">
      <h3>
        ${n.title}
        <span style="color:#a1a9b5;font-weight:500">· ${n.sub}</span>
      </h3>
      <textarea data-note="${n.key}" placeholder="Write your thoughts...">${escapeHTML(p.notes[n.key]||"")}</textarea>
    </article>
  `).join("");
}

function openGradeEditor(){
  const p = currentPage();
  if(!p) return;

  $("#gradeCount").value = Math.max(1, p.grades.length || 3);
  buildGradeEditor(p.grades);
  openModal("gradesModal");
}

function buildGradeEditor(existing=[]){
  let count = Math.max(1, Math.min(20, Number($("#gradeCount").value)||1));

  $("#gradeCount").value = count;

  $("#gradeEditor").innerHTML = Array.from({length:count}, (_,i) => {
    const g = existing[i] || {};

    return `
      <div class="grade-edit-row">
        <span class="grade-index">${i+1}</span>
        <input class="grade-name-input" maxlength="24"
          placeholder="Grade name" value="${escapeHTML(g.name||"")}">
        <button type="button" class="color-chip"
          data-grade-color="${i}"
          style="--chip:${g.color||"#334155"}"
          aria-label="Choose grade ${i+1} color"></button>
        <input type="hidden" class="grade-color-input" value="${g.color||""}">
      </div>
    `;
  }).join("");
}

function saveGrades(){
  const p = currentPage();
  if(!p) return;

  const rows = $$(".grade-edit-row");
  const grades = [];

  for(let i=0; i<rows.length; i++){
    const name = rows[i].querySelector(".grade-name-input").value.trim();
    const color = rows[i].querySelector(".grade-color-input").value;

    if(!name || !color){
      toast("Add a name and choose a color for every grade.");
      return;
    }

    grades.push({
      id: p.grades[i]?.id || uid(),
      name,
      color
    });
  }

  const keep = new Set(grades.map(g => g.id));

  Object.keys(p.marks).forEach(k => {
    if(!keep.has(p.marks[k])) delete p.marks[k];
  });

  p.grades = grades;
  save();
  closeModal("gradesModal");
  render();
  toast("Grades saved");
}

function openCell(key){
  const p = currentPage();
  if(!p) return;

  if(!p.grades.length){
    toast("Create your grades first.");
    openGradeEditor();
    return;
  }

  cellTarget = key;

  $("#cellModalTitle").textContent =
    p.view === "monthly"
      ? `Day ${key}`
      : `Month ${key.split("-")[0]} · Day ${key.split("-")[1]}`;

  $("#cellGradeChoices").innerHTML = p.grades.map(g => `
    <button class="cell-grade-choice" data-grade="${g.id}">
      <span class="legend-swatch" style="background:${g.color}"></span>
      ${escapeHTML(g.name)}
    </button>
  `).join("");

  openModal("cellModal");
}

function setCellGrade(id){
  const p = currentPage();
  if(!p || !cellTarget) return;

  if(id) p.marks[cellTarget] = id;
  else delete p.marks[cellTarget];

  save();
  closeModal("cellModal");
  renderTable();
}

function openPageModal(id=null){
  editingPageId = id;

  const p = id ? data.pages.find(x => x.id === id) : null;

  $("#pageModalTitle").textContent = p ? "Page settings" : "Create a page";
  $("#pageNameInput").value = p?.name || "";
  $("#pageViewInput").value = p?.view || "monthly";

  openModal("pageModal");
}

function deletePage(){
  const p = currentPage();
  if(!p) return;

  if(!confirm(`Delete "${p.name}" and all its evaluations and notes? This cannot be undone.`))
    return;

  data.pages = data.pages.filter(x => x.id !== p.id);
  currentPageId = data.pages[0]?.id || null;

  save();
  render();
}

function renderDate(){
  $("#todayLabel").textContent =
    new Intl.DateTimeFormat("en", {
      weekday:"short",
      month:"short",
      day:"numeric",
      year:"numeric"
    }).format(new Date());
}

function toggleReminder(on){
  data.reminders = on;
  save();

  if(on && "Notification" in window && Notification.permission === "default"){
    Notification.requestPermission().then(() => toast("Reminder setting saved."));
  } else {
    toast(on
      ? "Daily reminder enabled while Daymark is open."
      : "Daily reminder disabled."
    );
  }
}

let lastReminderDay = "";

function checkReminder(){
  if(!data.reminders) return;

  const now = new Date();
  const day = now.toDateString();

  if(now.getHours() === 21 &&
     now.getMinutes() === 0 &&
     lastReminderDay !== day){

    lastReminderDay = day;

    const msg = REMINDERS[Math.floor(Math.random()*REMINDERS.length)];

    if("Notification" in window && Notification.permission === "granted"){
      new Notification("Daymark", {body:msg});
    } else {
      toast(msg);
    }
  }
}

function hsvToRgb(h,s,v){
  let f = (n,k=(n+h/60)%6) =>
    v-v*s*Math.max(Math.min(k,4-k,1),0);

  return [
    Math.round(f(5)*255),
    Math.round(f(3)*255),
    Math.round(f(1)*255)
  ];
}

function rgbHex([r,g,b]){
  return "#" + [r,g,b]
    .map(x => x.toString(16).padStart(2,"0"))
    .join("")
    .toUpperCase();
}

function hexRgb(hex){
  let h = hex.replace("#","");

  if(h.length === 3){
    h = h.split("").map(x => x+x).join("");
  }

  if(!/^[0-9a-f]{6}$/i.test(h)) return null;

  return [0,2,4].map(i => parseInt(h.slice(i,i+2),16));
}

function rgbHsv([r,g,b]){
  r/=255;
  g/=255;
  b/=255;

  let max = Math.max(r,g,b);
  let min = Math.min(r,g,b);
  let d = max-min;
  let h = 0;
  let s = max===0 ? 0 : d/max;

  if(d){
    switch(max){
      case r:
        h = (g-b)/d+(g<b?6:0);
        break;
      case g:
        h = (b-r)/d+2;
        break;
      default:
        h = (r-g)/d+4;
    }

    h *= 60;
  }

  return {h,s,v:max};
}

function updateColorUI(){
  chosenColor = rgbHex(hsvToRgb(hsv.h,hsv.s,hsv.v));

  $("#colorPreview").style.background = chosenColor;
  $("#colorHexLabel").textContent = chosenColor;
  $("#hexInput").value = chosenColor;

  drawSpectrum();
}

function drawSpectrum(){
  const c = $("#spectrum");
  const ctx = c.getContext("2d");
  const w = c.width;
  const h = c.height;

  const grad = ctx.createLinearGradient(0,0,w,0);
  grad.addColorStop(0,"#fff");
  grad.addColorStop(1,`hsl(${hsv.h},100%,50%)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0,0,w,h);

  const white = ctx.createLinearGradient(0,0,0,h);
  white.addColorStop(0,"rgba(0,0,0,0)");
  white.addColorStop(1,"#000");

  ctx.fillStyle = white;
  ctx.fillRect(0,0,w,h);

  const x = hsv.s*w;
  const y = (1-hsv.v)*h;

  ctx.beginPath();
  ctx.arc(x,y,7,0,Math.PI*2);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x,y,8,0,Math.PI*2);
  ctx.strokeStyle = "#17243b";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHue(){
  const c = $("#hueBar");
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0,0,c.width,0);

  for(let i=0; i<=6; i++){
    g.addColorStop(i/6,`hsl(${i*60},100%,50%)`);
  }

  ctx.fillStyle = g;
  ctx.fillRect(0,0,c.width,c.height);
}

function openColorPicker(index){
  colorTarget = index;

  const input = $$(".grade-color-input")[index];

  if(input.value){
    hsv = rgbHsv(hexRgb(input.value));
  } else {
    hsv = {h:215,s:.45,v:.35};
  }

  updateColorUI();
  drawHue();
  openModal("colorModal");
}

function applyColor(){
  const val = $("#hexInput").value.trim();
  const rgb = hexRgb(val);

  if(!rgb){
    toast("Enter a valid HEX color.");
    return;
  }

  chosenColor = rgbHex(rgb);

  const input = $$(".grade-color-input")[colorTarget];
  input.value = chosenColor;

  const chip = $$("[data-grade-color]")[colorTarget];
  chip.style.setProperty("--chip", chosenColor);

  closeModal("colorModal");
}

function canvasPoint(e,canvas){
  const r = canvas.getBoundingClientRect();

  return {
    x:(e.clientX-r.left)*canvas.width/r.width,
    y:(e.clientY-r.top)*canvas.height/r.height
  };
}

function pickSpectrum(e){
  const p = canvasPoint(e,$("#spectrum"));

  hsv.s = Math.max(0,Math.min(1,p.x/$("#spectrum").width));
  hsv.v = 1-Math.max(0,Math.min(1,p.y/$("#spectrum").height));

  updateColorUI();
}

function pickHue(e){
  const p = canvasPoint(e,$("#hueBar"));

  hsv.h = Math.max(0,Math.min(359,p.x/$("#hueBar").width*360));

  updateColorUI();
}

// Page controls
$("#newPageBtn").addEventListener("click", () => openPageModal());
$("#emptyNewPage").addEventListener("click", () => openPageModal());

$("#pageList").addEventListener("click", e => {
  const b = e.target.closest("[data-page]");

  if(b){
    currentPageId = b.dataset.page;
    activeTab = "table";
    render();
  }
});

$("#pageForm").addEventListener("submit", e => {
  e.preventDefault();

  const name = $("#pageNameInput").value.trim();
  if(!name) return;

  if(editingPageId){
    const p = data.pages.find(x => x.id === editingPageId);
    p.name = name;
    p.view = $("#pageViewInput").value;
  } else {
    const p = makePage(name,$("#pageViewInput").value);
    data.pages.push(p);
    currentPageId = p.id;
  }

  save();
  closeModal("pageModal");
  render();
});

$("#settingsBtn").addEventListener("click", () => {
  const p = currentPage();
  if(!p) return;

  openPageModal(p.id);

  const form = $("#pageForm");

  if(!$("#deletePageBtn")){
    const b = document.createElement("button");

    b.type = "button";
    b.id = "deletePageBtn";
    b.className = "text-btn";
    b.textContent = "Delete page";
    b.addEventListener("click",deletePage);

    form.querySelector(".modal-actions").prepend(b);
  }
});

// View switch
$("#viewSwitch").addEventListener("click", e => {
  const b = e.target.closest("[data-view]");
  if(!b) return;

  const p = currentPage();

  if(p){
    p.view = b.dataset.view;
    save();
    render();
  }
});

// Tabs
$$(".tab").forEach(b => {
  b.addEventListener("click", () => {
    activeTab = b.dataset.tab;
    render();
  });
});

// Evaluation table
$("#evaluationTable").addEventListener("click", e => {
  const td = e.target.closest("[data-cell]");
  if(td) openCell(td.dataset.cell);
});

// Grades
$("#manageGradesBtn").addEventListener("click",openGradeEditor);
$("#addGradeBtn").addEventListener("click",openGradeEditor);

$("#gradeCount").addEventListener("change", () =>
  buildGradeEditor(currentPage()?.grades||[])
);

$("#countMinus").addEventListener("click", () => {
  $("#gradeCount").value = Math.max(1,Number($("#gradeCount").value)-1);
  buildGradeEditor(currentPage()?.grades||[]);
});

$("#countPlus").addEventListener("click", () => {
  $("#gradeCount").value = Math.min(20,Number($("#gradeCount").value)+1);
  buildGradeEditor(currentPage()?.grades||[]);
});

$("#gradeEditor").addEventListener("click", e => {
  const b = e.target.closest("[data-grade-color]");
  if(b) openColorPicker(Number(b.dataset.gradeColor));
});

$("#saveGradesBtn").addEventListener("click",saveGrades);

$("#cellGradeChoices").addEventListener("click", e => {
  const b = e.target.closest("[data-grade]");
  if(b) setCellGrade(b.dataset.grade);
});

$("#clearCellGrade").addEventListener("click", () => setCellGrade(null));

// Written evaluation
$("#writingContainer").addEventListener("input", e => {
  const t = e.target.closest("[data-note]");

  if(t){
    const p = currentPage();
    p.notes[t.dataset.note] = t.value;
    save();
  }
});

// Reminder
$("#reminderToggle").checked = !!data.reminders;

$("#reminderToggle").addEventListener("change", e =>
  toggleReminder(e.target.checked)
);

// Modal controls
$$(".close-modal").forEach(b => {
  b.addEventListener("click", () =>
    closeModal(b.dataset.close || b.closest(".modal-backdrop").id)
  );
});

$$(".modal-backdrop").forEach(m => {
  m.addEventListener("click", e => {
    if(e.target === m) closeModal(m.id);
  });
});

// Color picker
$("#spectrum").addEventListener("pointerdown", e => {
  e.currentTarget.setPointerCapture(e.pointerId);
  pickSpectrum(e);
});

$("#spectrum").addEventListener("pointermove", e => {
  if(e.buttons) pickSpectrum(e);
});

$("#hueBar").addEventListener("pointerdown", e => {
  e.currentTarget.setPointerCapture(e.pointerId);
  pickHue(e);
});

$("#hueBar").addEventListener("pointermove", e => {
  if(e.buttons) pickHue(e);
});

$("#hexInput").addEventListener("input", e => {
  const rgb = hexRgb(e.target.value);

  if(rgb){
    hsv = rgbHsv(rgb);
    chosenColor = rgbHex(rgb);
    $("#colorPreview").style.background = chosenColor;
    $("#colorHexLabel").textContent = chosenColor;
    drawSpectrum();
  }
});

$("#applyColorBtn").addEventListener("click",applyColor);

// Initialize
$("#todayLabel").textContent = "";
renderDate();

setInterval(checkReminder,15000);

if(data.pages.length){
  currentPageId = data.pages[0].id;
}

render();
drawHue();
iconRefresh();
