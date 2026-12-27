const STORAGE_KEY = "daymark_data_v2";

const $ = (id) => document.getElementById(id);

const today = new Date();

const dateKey = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const currentDate = dateKey(today);

let data = loadData();
let activePageId = data.pages[0]?.id || null;
let currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let activeTab = "table";
let showPastNotes = false;
let gradeDraft = [];

function defaultPage() {
  return {
    id: crypto.randomUUID(),
    name: "My page",
    title: "My daily progress",
    subtitle: "A little progress, every day.",
    grades: [],
    marks: {},
    notes: {}
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (saved && Array.isArray(saved.pages)) {
      if (saved.pages.length === 0) {
        saved.pages.push(defaultPage());
      }

      return saved;
    }
  } catch (error) {
    console.warn("Could not load Daymark data:", error);
  }

  return {
    pages: [defaultPage()],
    reminder: false
  };
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function activePage() {
  return data.pages.find(page => page.id === activePageId);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDate(date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric"
  });
}

function initDaymark() {
  $("todayLabel").textContent = formatDate(today);
  $("reminderToggle").checked = Boolean(data.reminder);

  bindEvents();
  renderAll();
  checkReminder();

  setInterval(checkReminder, 15000);
}

function bindEvents() {
  $("newPageBtn").addEventListener("click", createPage);
  $("emptyNewPage").addEventListener("click", createPage);
  $("settingsBtn").addEventListener("click", editPage);
  $("editGradesBtn").addEventListener("click", editGrades);

  $("prevMonth").addEventListener("click", () => changeMonth(-1));
  $("nextMonth").addEventListener("click", () => changeMonth(1));

  $("showNotesBtn").addEventListener("click", () => {
    showPastNotes = true;
    renderWriting();
  });

  $("hideNotesBtn").addEventListener("click", () => {
    showPastNotes = false;
    renderWriting();
  });

  $("reminderToggle").addEventListener("change", event => {
    data.reminder = event.target.checked;
    saveData();
    if (data.reminder) requestNotificationPermission();
  });

  document.querySelectorAll(".tab").forEach(button => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  $("closeModal").addEventListener("click", closeModal);

  $("modalBackdrop").addEventListener("click", event => {
    if (event.target === $("modalBackdrop")) closeModal();
  });

  $("dailyNote").addEventListener("input", event => {
    const page = activePage();
    if (!page) return;

    page.notes[currentDate] = event.target.value;
    saveData();
    $("saveStatus").textContent = "Saved automatically";
  });
}

function renderAll() {
  renderPages();
  renderWorkspace();
  renderIcons();
}

function renderIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function renderPages() {
  const list = $("pageList");
  list.innerHTML = "";

  data.pages.forEach(page => {
    const button = document.createElement("button");

    button.className = "page-item" +
      (page.id === activePageId ? " active" : "");

    button.innerHTML = `
      <i data-lucide="file-text"></i>
      <span>${escapeHTML(page.name)}</span>
    `;

    button.addEventListener("click", () => {
      activePageId = page.id;
      currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      showPastNotes = false;
      renderAll();
    });

    list.appendChild(button);
  });

  renderIcons();
}

function renderWorkspace() {
  const page = activePage();

  $("emptyState").hidden = Boolean(page);
  $("workspace").hidden = !page;

  if (!page) return;

  $("pageTitle").textContent = page.title || page.name;
  $("pageSubtitle").textContent =
    page.subtitle || "A little progress, every day.";

  renderPages();
  renderCalendar();
  renderLegend();
  renderWriting();
}

function switchTab(tab) {
  activeTab = tab;

  $("tablePanel").hidden = tab !== "table";
  $("writingPanel").hidden = tab !== "writing";

  document.querySelectorAll(".tab").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.tab === tab
    );
  });

  renderIcons();
}

function changeMonth(amount) {
  const next = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + amount,
    1
  );

  const firstAllowed = new Date(
    today.getFullYear(),
    today.getMonth(),
    1
  );

  if (next > firstAllowed) return;

  currentMonth = next;
  renderCalendar();
}

function renderCalendar() {
  const page = activePage();
  if (!page) return;

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  $("monthLabel").textContent =
    currentMonth.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const calendar = $("calendar");
  calendar.innerHTML = "";

  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    .forEach(day => {
      const cell = document.createElement("div");
      cell.className = "calendar-weekday";
      cell.textContent = day;
      calendar.appendChild(cell);
    });

  for (let i = 0; i < firstDay; i++) {
    const blank = document.createElement("div");
    calendar.appendChild(blank);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    const key = dateKey(date);
    const isFuture = date > today;

    const button = document.createElement("button");
    button.className = "calendar-day";
    button.textContent = day;

    if (isFuture) {
      button.disabled = true;
      button.style.visibility = "hidden";
    } else {
      const gradeId = page.marks[key];
      const grade = page.grades.find(g => g.id === gradeId);

      if (grade) {
        button.classList.add("marked");
        button.style.backgroundColor = grade.color;
        button.style.color = contrastText(grade.color);
      }

      if (key === currentDate) {
        button.classList.add("today");
      }

      button.addEventListener("click", () => {
        openDayGrade(key);
      });
    }

    calendar.appendChild(button);
  }

  $("prevMonth").disabled =
    year === 2000 && month === 0;

  $("nextMonth").disabled =
    year === today.getFullYear() &&
    month === today.getMonth();
}

function contrastText(hex) {
  const rgb = hexRgb(hex);
  if (!rgb) return "#ffffff";

  const brightness =
    (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;

  return brightness > 150 ? "#21191b" : "#ffffff";
}

function hexRgb(hex) {
  const value = String(hex || "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return null;

  return {
    r: parseInt(value.slice(0, 2), 16),
    g: parseInt(value.slice(2, 4), 16),
    b: parseInt(value.slice(4, 6), 16)
  };
}

function renderLegend() {
  const page = activePage();
  if (!page) return;

  const legend = $("gradeLegend");
  legend.innerHTML = "";

  if (!page.grades.length) {
    legend.innerHTML =
      '<p class="empty-legend">No grades yet. Click Edit to add grades.</p>';
    return;
  }

  page.grades.forEach(grade => {
    const item = document.createElement("div");
    item.className = "grade-item";

    item.innerHTML = `
      <span class="grade-color"
        style="background:${escapeHTML(grade.color)}"></span>
      <span>${escapeHTML(grade.name)}</span>
    `;

    legend.appendChild(item);
  });
}

function openDayGrade(key) {
  const page = activePage();
  if (!page) return;

  openModal(`
    <h2>Choose a grade</h2>
    <p class="modal-description">${escapeHTML(key)}</p>

    <div class="grade-choices">
      ${page.grades.map(grade => `
        <button
          class="grade-choice"
          data-grade="${escapeHTML(grade.id)}"
          style="background:${escapeHTML(grade.color)}"
          aria-label="Select ${escapeHTML(grade.name)}"
        ></button>
      `).join("")}
    </div>

    <div class="modal-actions">
      <button class="secondary-btn" id="clearGradeBtn">
        Clear grade
      </button>
    </div>
  `);

  document.querySelectorAll(".grade-choice").forEach(button => {
    button.addEventListener("click", () => {
      page.marks[key] = button.dataset.grade;
      saveData();
      closeModal();
      renderCalendar();
    });
  });

  $("clearGradeBtn").addEventListener("click", () => {
    delete page.marks[key];
    saveData();
    closeModal();
    renderCalendar();
  });
}

function renderWriting() {
  const page = activePage();
  if (!page) return;

  $("noteDate").textContent = formatDate(today);
  $("dailyNote").value = page.notes[currentDate] || "";

  $("pastNotes").hidden = !showPastNotes;

  const notesList = $("notesList");
  notesList.innerHTML = "";

  if (!showPastNotes) return;

  const previousNotes = Object.entries(page.notes)
    .filter(([key, value]) =>
      key < currentDate && value.trim()
    )
    .sort(([a], [b]) => b.localeCompare(a));

  if (!previousNotes.length) {
    notesList.innerHTML =
      '<p class="empty-legend">No previous notes yet.</p>';
    return;
  }

  previousNotes.forEach(([key, value]) => {
    const entry = document.createElement("article");
    entry.className = "note-entry";

    const date = document.createElement("strong");
    date.textContent = key;

    const content = document.createElement("p");
    content.textContent = value;

    entry.append(date, content);
    notesList.appendChild(entry);
  });
}

function createPage() {
  const page = defaultPage();

  page.name = `Page ${data.pages.length + 1}`;
  page.title = page.name;

  data.pages.push(page);
  activePageId = page.id;

  saveData();
  renderAll();
  editPage();
}

function editPage() {
  const page = activePage();
  if (!page) return;

  openModal(`
    <h2>Edit page</h2>

    <label for="pageNameInput">Tab name</label>
    <input id="pageNameInput"
      maxlength="30"
      value="${escapeHTML(page.name)}">

    <label for="pageTitleInput">Page title</label>
    <input id="pageTitleInput"
      maxlength="60"
      value="${escapeHTML(page.title)}">

    <label for="pageSubtitleInput">Subtitle</label>
    <input id="pageSubtitleInput"
      maxlength="100"
      value="${escapeHTML(page.subtitle)}">

    <div class="modal-actions">
      <button class="secondary-btn" id="deletePageBtn">
        Delete page
      </button>
      <button class="primary-btn" id="savePageBtn">
        Save changes
      </button>
    </div>
  `);

  $("savePageBtn").addEventListener("click", () => {
    page.name = $("pageNameInput").value.trim() || "Untitled";
    page.title = $("pageTitleInput").value.trim() || page.name;
    page.subtitle = $("pageSubtitleInput").value.trim();

    saveData();
    closeModal();
    renderAll();
  });

  $("deletePageBtn").addEventListener("click", () => {
    if (!confirm("Delete this page and all its data?")) return;

    data.pages = data.pages.filter(p => p.id !== page.id);

    if (!data.pages.length) {
      data.pages.push(defaultPage());
    }

    activePageId = data.pages[0].id;

    saveData();
    closeModal();
    renderAll();
  });
}

function editGrades() {
  const page = activePage();
  if (!page) return;

  gradeDraft = page.grades.map(grade => ({ ...grade }));

  renderGradeEditor();
}

function renderGradeEditor() {
  openModal(`
    <h2>Manage grades</h2>
    <p class="modal-description">
      Create your own grades and choose a color for each one.
    </p>

    <div id="gradeEditorList">
      ${gradeDraft.map((grade, index) => `
        <div class="grade-editor-row">
          <input
            class="grade-name-input"
            data-index="${index}"
            value="${escapeHTML(grade.name)}"
            placeholder="Grade name"
            maxlength="25"
          >

          <div class="custom-color-picker" data-index="${index}">
            <div
              class="color-preview"
              style="background:${escapeHTML(grade.color)}"
            ></div>

            <input
              type="text"
              class="grade-color-hex"
              data-index="${index}"
              value="${escapeHTML(grade.color)}"
              maxlength="7"
              placeholder="#800020"
            >

            <button
              type="button"
              class="copy-color"
              data-index="${index}"
            >
              Copy
            </button>
          </div>

          <button
            class="icon-btn remove-grade"
            data-index="${index}"
            aria-label="Remove grade"
          >×</button>
        </div>
      `).join("")}
    </div>

    <button class="secondary-btn" id="addGradeBtn">
      + Add grade
    </button>

    <div class="modal-actions">
      <button class="primary-btn" id="saveGradesBtn">
        Save grades
      </button>
    </div>
  `);

  document.querySelectorAll(".grade-name-input").forEach(input => {
    input.addEventListener("input", event => {
      gradeDraft[Number(event.target.dataset.index)].name =
        event.target.value;
    });
  });

  // HEX input: update the draft color and preview immediately.
  document.querySelectorAll(".grade-color-hex").forEach(input => {
    input.addEventListener("input", event => {
      const index = Number(event.target.dataset.index);
      const color = event.target.value.trim();

      if (!/^#[0-9a-fA-F]{6}$/.test(color)) return;

      gradeDraft[index].color = color;

      const preview = document.querySelector(
        `.custom-color-picker[data-index="${index}"] .color-preview`
      );

      if (preview) {
        preview.style.backgroundColor = color;
      }
    });
  });

  document.querySelectorAll(".remove-grade").forEach(button => {
    button.addEventListener("click", () => {
      gradeDraft.splice(Number(button.dataset.index), 1);
      renderGradeEditor();
    });
  });

  $("addGradeBtn").addEventListener("click", () => {
    gradeDraft.push({
      id: crypto.randomUUID(),
      name: "",
      color: "#82334b"
    });

    renderGradeEditor();
  });

  $("saveGradesBtn").addEventListener("click", saveGrades);
}

function saveGrades() {
  const page = activePage();
  if (!page) return;

  const cleaned = gradeDraft
    .map(grade => ({
      ...grade,
      name: grade.name.trim(),
      color: grade.color.trim()
    }))
    .filter(grade =>
      /^#[0-9a-f]{6}$/i.test(grade.color)
    );

  const allowedIds = new Set(cleaned.map(g => g.id));

  Object.keys(page.marks).forEach(key => {
    if (!allowedIds.has(page.marks[key])) {
      delete page.marks[key];
    }
  });

  page.grades = cleaned;

  saveData();
  closeModal();
  renderWorkspace();
}

function openModal(content) {
  $("modalContent").innerHTML = content;
  $("modalBackdrop").hidden = false;
  renderIcons();
}

function closeModal() {
  $("modalBackdrop").hidden = true;
  $("modalContent").innerHTML = "";
}

function requestNotificationPermission() {
  if (!("Notification" in window)) return;

  if (Notification.permission === "default") {
    Notification.requestPermission();
  }
}

function checkReminder() {
  if (!data.reminder) return;
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const now = new Date();

  if (now.getHours() !== 21 || now.getMinutes() !== 0) {
    return;
  }

  const reminderKey = "daymark-reminder-" + dateKey(now);

  if (localStorage.getItem(reminderKey)) return;

  const reminders = [
    "امروز برای خودت چه کار خوبی انجام دادی؟ 🌷",
    "هر قدم کوچکی هم ارزشمند است. ادامه بده! ✨",
    "امروز بابت چه چیزی خوشحالی؟ 💗",
    "به خودت فرصت رشد بده. 🌱",
    "امروز هم یک فرصت تازه برای بهتر شدن است.",
    "لازم نیست کامل باشی؛ فقط قدم بعدی را بردار. 🌸"
  ];

  const message =
    reminders[Math.floor(Math.random() * reminders.length)];

  new Notification("یادآوری روزانه Daymark", {
    body: message
  });

  localStorage.setItem(reminderKey, "shown");
}

document.addEventListener("DOMContentLoaded", initDaymark);
