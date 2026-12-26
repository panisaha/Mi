
const STORAGE_KEY = "daymark_data_v2";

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

const uid = () => Math.random().toString(36).slice(2, 10);

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.pages)) return saved;
  } catch (e) {}

  return { pages: [], reminders: false };
}

let data = loadData();
let currentPageId = data.pages[0]?.id || null;
let activeTab = "table";
let editingPageId = null;
let cellTarget = null;
let toastTimer = null;

data.pages.forEach(p => {
  p.view = "monthly";
  p.grades ||= [];
  p.marks ||= {};
  p.notes ||= {};
  p.showPastNotes = !!p.showPastNotes;
});

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function currentPage() {
  return data.pages.find(p => p.id === currentPageId);
}

function escapeHTML(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function iconRefresh() {
  if (window.lucide) lucide.createIcons();
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    el.classList.remove("show");
  }, 2200);
}

function openModal(id) {
  $("#" + id).classList.add("open");
}

function closeModal(id) {
  $("#" + id).classList.remove("open");
}

function makePage(name) {
  return {
    id: uid(),
    name,
    view: "monthly",
    grades: [],
    marks: {},
    notes: {},
    showPastNotes: false
  };
}

// ---------------- PAGE RENDER ----------------

function render() {
  $("#pageList").innerHTML = data.pages.map(p => `
    <button
      class="page-item ${p.id === currentPageId ? "active" : ""}"
      data-page="${p.id}"
      title="${escapeHTML(p.name)}"
    >
      <i data-lucide="calendar-days"></i>
      <span class="page-initial">
        ${escapeHTML(p.name.slice(0, 1))}
      </span>
      <span class="page-name">
        ${escapeHTML(p.name)}
      </span>
    </button>
  `).join("");

  const p = currentPage();

  $("#emptyState").hidden = !!p;
  $("#workspace").hidden = !p;

  $("#settingsBtn").style.visibility =
    p ? "visible" : "hidden";

  if (!p) {
    $("#pageTitle").textContent = "Welcome to Daymark";
    $("#pageSubtitle").textContent =
      "A little progress, every day.";

    iconRefresh();
    return;
  }

  $("#pageTitle").textContent = p.name;

  $("#pageSubtitle").textContent =
    "Your monthly progress, one day at a time.";

  $("#tablePanel").hidden = activeTab !== "table";
  $("#writingPanel").hidden = activeTab !== "writing";

  $$(".tab").forEach(b => {
    b.classList.toggle(
      "active",
      b.dataset.tab === activeTab
    );
  });

  renderTable();
  renderLegend();
  renderWriting();
  iconRefresh();
}

// ---------------- COLOR ----------------

function hexRgb(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;

  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16)
  ];
}

function contrastText(hex) {
  const rgb = hexRgb(hex);

  if (!rgb) return "#101010";

  const [r, g, b] = rgb.map(v => {
    v /= 255;

    return v <= 0.04045
      ? v / 12.92
      : Math.pow((v + 0.055) / 1.055, 2.4);
  });

  return (
    0.2126 * r +
    0.7152 * g +
    0.0722 * b
  ) > 0.42 ? "#101010" : "#FFFFFF";
}

// ---------------- MONTHLY TABLE ----------------

function renderTable() {
  const p = currentPage();

  if (!p) return;

  let html = `
    <table class="eval-table">
      <thead>
        <tr>
          <th></th>
          <th>WEEK 1</th>
          <th>WEEK 2</th>
          <th>WEEK 3</th>
          <th>WEEK 4</th>
          <th>WEEK 5</th>
        </tr>
      </thead>
      <tbody>
  `;

  for (let day = 1; day <= 7; day++) {
    html += `<tr><th>DAY ${day}</th>`;

    for (let week = 0; week < 5; week++) {
      const n = week * 7 + day;

      if (n > 31) {
        html += '<td class="empty-cell"></td>';
        continue;
      }

      const g = p.grades.find(
        x => x.id === p.marks[String(n)]
      );

      const style = g
        ? `--cell-color:${g.color};--cell-text:${contrastText(g.color)}`
        : "";

      html += `
        <td
          class="${g ? "marked" : ""}"
          data-cell="${n}"
          title="Day ${n}"
          style="${style}"
        >
          <span class="day-num">${n}</span>
        </td>
      `;
    }

    html += "</tr>";
  }

  html += "</tbody></table>";

  $("#evaluationTable").innerHTML = html;
}

// ---------------- GRADE LEGEND ----------------

function renderLegend() {
  const p = currentPage();

  if (!p) return;

  $("#gradeLegend").innerHTML = p.grades.length
    ? p.grades.map(g => `
        <div class="legend-item">
          <span
            class="legend-swatch"
            style="background:${g.color}"
          ></span>

          <span class="legend-name">
            ${escapeHTML(g.name)}
          </span>
        </div>
      `).join("")
    : '<p class="history-empty">No grades yet.</p>';
}

// ---------------- TODAY ----------------

function todayInfo() {
  const now = new Date();

  const parts = new Intl.DateTimeFormat(
    "fa-IR-u-ca-persian",
    {
      day: "numeric",
      month: "long"
    }
  ).formatToParts(now);

  const get = type =>
    parts.find(p => p.type === type)?.value || "";

  const dayText = get("day");

  const day = Number(
    dayText.replace(/[۰-۹]/g, d =>
      "۰۱۲۳۴۵۶۷۸۹".indexOf(d)
    ).replace(/[٠-٩]/g, d =>
      "٠١٢٣٤٥٦٧٨٩".indexOf(d)
    )
  );

  const iso = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");

  return {
    day,
    dayText,
    month: get("month"),
    iso
  };
}

// ---------------- WRITTEN EVALUATION ----------------

function renderWriting() {
  const p = currentPage();

  if (!p) return;

  const today = todayInfo();
  const todayKey = `date-${today.iso}`;

  const oldNotes = Object.entries(p.notes || {})
    .map(([key, value]) => {
      if (key.startsWith("date-")) {
        return {
          key,
          value,
          date: key.slice(5),
          day: null
        };
      }

      const m = key.match(/^day-(\d+)$/);

      return {
        key,
        value,
        date: null,
        day: m ? Number(m[1]) : null
      };
    })
    .filter(n => {
      if (!String(n.value || "").trim()) return false;

      if (n.date) {
        return n.date < today.iso;
      }

      return (
        n.day !== null &&
        n.day >= 1 &&
        n.day < today.day
      );
    })
    .sort((a, b) => {
      if (a.date && b.date) {
        return b.date.localeCompare(a.date);
      }

      if (a.date) return -1;
      if (b.date) return 1;

      return b.day - a.day;
    });

  const history = p.showPastNotes
    ? `
      <div class="history-list">
        ${
          oldNotes.length
            ? oldNotes.map(n => `
                <article class="history-card">
                  <h3>
                    ${
                      n.date
                        ? escapeHTML(n.date)
                        : `روز ${n.day}`
                    }
                  </h3>

                  <p>${escapeHTML(n.value)}</p>
                </article>
              `).join("")
            : `
              <p class="history-empty">
                هنوز یادداشت قبلی‌ای ثبت نشده است.
              </p>
            `
        }
      </div>
    `
    : "";

  $("#writingContainer").innerHTML = `
    <article class="writing-card">
      <h3>
        ${today.dayText} ${today.month} · Today
      </h3>

      <textarea
        data-note="${todayKey}"
        placeholder="Write your thoughts..."
      >${escapeHTML(p.notes[todayKey] || "")}</textarea>
    </article>

    ${
      oldNotes.length
        ? `
          <button
            type="button"
            class="history-toggle"
            id="togglePastNotes"
          >
            <i data-lucide="${
              p.showPastNotes ? "eye-off" : "eye"
            }"></i>

            ${
              p.showPastNotes
                ? "Hide All Notes"
                : "Show All Notes"
            }
          </button>
        `
        : ""
    }

    ${history}
  `;

  const toggle = $("#togglePastNotes");

  if (toggle) {
    toggle.addEventListener("click", () => {
      p.showPastNotes = !p.showPastNotes;

      save();
      renderWriting();
      iconRefresh();
    });
  }
}

// ---------------- PAGE CREATE / EDIT ----------------

function openPageModal(id = null) {
  editingPageId = id;

  const p = id
    ? data.pages.find(x => x.id === id)
    : null;

  $("#pageModalTitle").textContent =
    p ? "Edit page" : "Create a page";

  $("#pageNameInput").value = p?.name || "";

  $("#deletePageBtn").hidden = !p;

  openModal("pageModal");
}

function deletePage() {
  const p = currentPage();

  if (!p) return;

  if (!confirm(
    `Delete "${p.name}" and all its grades and notes? This cannot be undone.`
  )) return;

  data.pages = data.pages.filter(
    x => x.id !== p.id
  );

  currentPageId = data.pages[0]?.id || null;
  activeTab = "table";

  save();
  closeModal("pageModal");
  render();
}

// ---------------- GRADE EDITOR ----------------

function openGradeEditor() {
  const p = currentPage();

  if (!p) return;

  $("#gradeCount").value =
    Math.max(1, p.grades.length || 3);

  buildGradeEditor(p.grades);

  openModal("gradesModal");
}

function buildGradeEditor(existing = []) {
  const count = Math.max(
    1,
    Math.min(20, Number($("#gradeCount").value) || 1)
  );

  $("#gradeCount").value = count;

  $("#gradeEditor").innerHTML =
    Array.from({ length: count }, (_, i) => {
      const g = existing[i] || {};

      return `
        <div class="grade-edit-row">
          <span class="grade-index">${i + 1}</span>

          <input
            class="grade-name-input"
            maxlength="24"
            placeholder="Grade name"
            value="${escapeHTML(g.name || "")}"
          >

          <input
            type="color"
            class="grade-color-input"
            value="${
              /^#[0-9a-f]{6}$/i.test(g.color || "")
                ? g.color
                : "#87334D"
            }"
            aria-label="Grade color"
          >
        </div>
      `;
    }).join("");
}

function saveGrades() {
  const p = currentPage();

  if (!p) return;

  const rows = $$(".grade-edit-row");
  const grades = [];

  for (let i = 0; i < rows.length; i++) {
    const name = rows[i]
      .querySelector(".grade-name-input")
      .value.trim();

    const color = rows[i]
      .querySelector(".grade-color-input")
      .value;

    if (!name) {
      toast("Please enter a name for every grade.");
      return;
    }

    grades.push({
      id: p.grades[i]?.id || uid(),
      name,
      color
    });
  }

  const keep = new Set(
    grades.map(g => g.id)
  );

  Object.keys(p.marks).forEach(k => {
    if (!keep.has(p.marks[k])) {
      delete p.marks[k];
    }
  });

  p.grades = grades;

  save();
  closeModal("gradesModal");
  render();

  toast("Grades saved");
}

// ---------------- CELL GRADE SELECTION ----------------

function openCell(day) {
  const p = currentPage();

  if (!p) return;

  if (!p.grades.length) {
    toast("Create your grades first.");
    openGradeEditor();
    return;
  }

  cellTarget = String(day);

  $("#cellModalTitle").textContent =
    `Day ${day}`;

  $("#cellGradeChoices").innerHTML =
    p.grades.map(g => `
      <button
        class="cell-grade-choice"
        data-grade="${g.id}"
      >
        <span
          class="legend-swatch"
          style="background:${g.color}"
        ></span>

        ${escapeHTML(g.name)}
      </button>
    `).join("");

  openModal("cellModal");
}

function setCellGrade(id) {
  const p = currentPage();

  if (!p || !cellTarget) return;

  if (id) {
    p.marks[cellTarget] = id;
  } else {
    delete p.marks[cellTarget];
  }

  save();

  closeModal("cellModal");
  renderTable();
}

// ---------------- DATE ----------------

function renderDate() {
  $("#todayLabel").textContent =
    new Intl.DateTimeFormat("en", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    }).format(new Date());
}

// ---------------- REMINDERS ----------------

function toggleReminder(on) {
  data.reminders = on;

  save();

  if (
    on &&
    "Notification" in window &&
    Notification.permission === "default"
  ) {
    Notification.requestPermission().then(() => {
      toast("Reminder setting saved.");
    });
  } else {
    toast(
      on
        ? "Daily reminder enabled while Daymark is open."
        : "Daily reminder disabled."
    );
  }
}

let lastReminderDay = "";

function checkReminder() {
  if (!data.reminders) return;

  const now = new Date();
  const day = now.toDateString();

  if (
    now.getHours() === 21 &&
    now.getMinutes() === 0 &&
    lastReminderDay !== day
  ) {
    lastReminderDay = day;

    const msg = REMINDERS[
      Math.floor(Math.random() * REMINDERS.length)
    ];

    if (
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification("Daymark", {
        body: msg
      });
    } else {
      toast(msg);
    }
  }
}

// ---------------- EVENT LISTENERS ----------------

// New page
$("#newPageBtn").addEventListener("click", () => {
  openPageModal();
});

$("#emptyNewPage").addEventListener("click", () => {
  openPageModal();
});

// Switch between pages
$("#pageList").addEventListener("click", e => {
  const b = e.target.closest("[data-page]");

  if (!b) return;

  currentPageId = b.dataset.page;
  activeTab = "table";

  render();
});

// Save page name or create page
$("#pageForm").addEventListener("submit", e => {
  e.preventDefault();

  const name = $("#pageNameInput").value.trim();

  if (!name) return;

  if (editingPageId) {
    const p = data.pages.find(
      x => x.id === editingPageId
    );

    if (p) p.name = name;

  } else {
    const p = makePage(name);

    data.pages.push(p);
    currentPageId = p.id;
    activeTab = "table";
  }

  save();
  closeModal("pageModal");
  render();
});

// Edit page
$("#settingsBtn").addEventListener("click", () => {
  if (currentPage()) {
    openPageModal(currentPageId);
  }
});

// Delete page
$("#deletePageBtn").addEventListener(
  "click",
  deletePage
);

// Switch tabs
$$(".tab").forEach(b => {
  b.addEventListener("click", () => {
    activeTab = b.dataset.tab;
    render();
  });
});

// Select table cell
$("#evaluationTable").addEventListener("click", e => {
  const td = e.target.closest("[data-cell]");

  if (td && !td.classList.contains("empty-cell")) {
    openCell(td.dataset.cell);
  }
});

// Grade settings
$("#manageGradesBtn").addEventListener(
  "click",
  openGradeEditor
);

$("#addGradeBtn").addEventListener(
  "click",
  openGradeEditor
);

$("#gradeCount").addEventListener("change", () => {
  buildGradeEditor(currentPage()?.grades || []);
});

$("#countMinus").addEventListener("click", () => {
  $("#gradeCount").value = Math.max(
    1,
    Number($("#gradeCount").value) - 1
  );

  buildGradeEditor(currentPage()?.grades || []);
});

$("#countPlus").addEventListener("click", () => {
  $("#gradeCount").value = Math.min(
    20,
    Number($("#gradeCount").value) + 1
  );

  buildGradeEditor(currentPage()?.grades || []);
});

$("#saveGradesBtn").addEventListener(
  "click",
  saveGrades
);

// Choose grade for a cell
$("#cellGradeChoices").addEventListener("click", e => {
  const b = e.target.closest("[data-grade]");

  if (b) {
    setCellGrade(b.dataset.grade);
  }
});

// Clear cell
$("#clearCellGrade").addEventListener("click", () => {
  setCellGrade(null);
});

// Save today's note automatically
$("#writingContainer").addEventListener("input", e => {
  const t = e.target.closest("[data-note]");

  if (!t) return;

  const p = currentPage();

  if (!p) return;

  p.notes[t.dataset.note] = t.value;

  save();
});

// Reminder
$("#reminderToggle").checked = !!data.reminders;

$("#reminderToggle").addEventListener("change", e => {
  toggleReminder(e.target.checked);
});

// Close modals
$$(".close-modal").forEach(b => {
  b.addEventListener("click", () => {
    closeModal(
      b.dataset.close ||
      b.closest(".modal-backdrop").id
    );
  });
});

// Close modal by clicking outside
$$(".modal-backdrop").forEach(m => {
  m.addEventListener("click", e => {
    if (e.target === m) {
      closeModal(m.id);
    }
  });
});

// ---------------- START ----------------

renderDate();
render();
iconRefresh();

setInterval(checkReminder, 15000);

/* ===== Advanced Custom Color Picker ===== */

(() => {
  const modal = document.getElementById("customColorPicker");
  if (!modal) return;

  const area = document.getElementById("saturationArea");
  const cursor = document.getElementById("saturationCursor");
  const preview = document.getElementById("colorPreview");
  const hueSlider = document.getElementById("hueSlider");
  const brightnessSlider = document.getElementById("brightnessSlider");
  const hexInput = document.getElementById("hexInput");
  const rgbInput = document.getElementById("rgbInput");

  let hue = 340;
  let saturation = 100;
  let brightness = 100;
  let selectedColor = "#8B1E3F";
  let applyCallback = null;

  function hsvToRgb(h, s, v) {
    s /= 100;
    v /= 100;

    const c = v * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;

    if (h < 60) [r,g,b] = [c,x,0];
    else if (h < 120) [r,g,b] = [x,c,0];
    else if (h < 180) [r,g,b] = [0,c,x];
    else if (h < 240) [r,g,b] = [0,x,c];
    else if (h < 300) [r,g,b] = [x,0,c];
    else [r,g,b] = [c,0,x];

    return [
      Math.round((r+m)*255),
      Math.round((g+m)*255),
      Math.round((b+m)*255)
    ];
  }

  function rgbToHex(r,g,b) {
    return "#" + [r,g,b]
      .map(n => Math.max(0, Math.min(255, n))
        .toString(16).padStart(2,"0"))
      .join("").toUpperCase();
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;

    return [
      parseInt(clean.slice(0,2),16),
      parseInt(clean.slice(2,4),16),
      parseInt(clean.slice(4,6),16)
    ];
  }

  function rgbToHsv(r,g,b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r,g,b);
    const min = Math.min(r,g,b);
    const d = max-min;

    let h = 0;

    if (d !== 0) {
      if (max === r) h = 60 * (((g-b)/d) % 6);
      else if (max === g) h = 60 * ((b-r)/d + 2);
      else h = 60 * ((r-g)/d + 4);
    }

    if (h < 0) h += 360;

    return {
      h,
      s: max === 0 ? 0 : d/max*100,
      v: max*100
    };
  }

  function updatePicker() {
    const rgb = hsvToRgb(hue, saturation, brightness);
    selectedColor = rgbToHex(...rgb);

    preview.style.background = selectedColor;
    area.style.background = `
      linear-gradient(to top, #000, transparent),
      linear-gradient(to right, #fff, transparent),
      hsl(${hue}, 100%, 50%)
    `;

    cursor.style.left = saturation + "%";
    cursor.style.top = (100-brightness) + "%";

    hexInput.value = selectedColor;
    rgbInput.value = rgb.join(", ");
    hueSlider.value = hue;
    brightnessSlider.value = brightness;
  }

  function setFromHex(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return false;

    const hsv = rgbToHsv(...rgb);
    hue = hsv.h;
    saturation = hsv.s;
    brightness = hsv.v;

    updatePicker();
    return true;
  }

  function moveOnArea(event) {
    const rect = area.getBoundingClientRect();

    saturation = Math.max(0, Math.min(100,
      ((event.clientX - rect.left) / rect.width) * 100
    ));

    brightness = Math.max(0, Math.min(100,
      (1 - (event.clientY - rect.top) / rect.height) * 100
    ));

    updatePicker();
  }

  area.addEventListener("pointerdown", event => {
    area.setPointerCapture(event.pointerId);
    moveOnArea(event);
  });

  area.addEventListener("pointermove", event => {
    if (event.buttons === 1) moveOnArea(event);
  });

  hueSlider.addEventListener("input", () => {
    hue = Number(hueSlider.value);
    updatePicker();
  });

  brightnessSlider.addEventListener("input", () => {
    brightness = Number(brightnessSlider.value);
    updatePicker();
  });

  hexInput.addEventListener("input", () => {
    const value = hexInput.value.trim();
    if (/^#?[0-9a-fA-F]{6}$/.test(value)) {
      setFromHex(value.startsWith("#") ? value : "#" + value);
    }
  });

  rgbInput.addEventListener("change", () => {
    const values = rgbInput.value.match(/\d+/g);

    if (!values || values.length !== 3) {
      updatePicker();
      return;
    }

    const rgb = values.map(Number);

    if (rgb.some(n => n < 0 || n > 255)) {
      updatePicker();
      return;
    }

    setFromHex(rgbToHex(...rgb));
  });

  function closePicker() {
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
  }

  window.openDaymarkColorPicker = function(initialColor, callback) {
    applyCallback = typeof callback === "function" ? callback : null;

    if (!setFromHex(initialColor || "#8B1E3F")) {
      setFromHex("#8B1E3F");
    }

    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
  };

  document.getElementById("closeColorPicker")
    .addEventListener("click", closePicker);

  document.getElementById("cancelColorPicker")
    .addEventListener("click", closePicker);

  document.getElementById("applyColorPicker")
    .addEventListener("click", () => {
      if (applyCallback) applyCallback(selectedColor);

      document.dispatchEvent(new CustomEvent("daymark-color-selected", {
        detail: { color: selectedColor }
      }));

      closePicker();
    });

  modal.addEventListener("click", event => {
    if (event.target === modal) closePicker();
  });

  updatePicker();
})();

