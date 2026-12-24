
const DAYS = [
  "Monday", "Tuesday", "Wednesday", "Thursday",
  "Friday", "Saturday", "Sunday"
];

const REMINDER_MESSAGES = [
  "امروزت رو ثبت کردی؟ 🌱",
  "یه لحظه برای خودت وقت بذار.",
  "بیا ببین امروز چطور گذشت.",
  "امروز هم بخشی از مسیرته.",
  "دفتر امروزت منتظرته!",
  "وقتشه یه نگاهی به عملکرد امروزت بندازی.",
  "یادت نره امروزت رو ارزیابی کنی.",
  "یه روز دیگه، یه فرصت دیگه برای پیشرفت."
];

const STORAGE_KEY = "daymark_data_v1";

let data = loadData();
let activePageId = data.activePageId;
let activeTab = "table";
let selectedCell = null;
let editingPageId = null;
let reminderEnabled = false;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.pages)) return saved;
  } catch (error) {
    console.error("Could not load Daymark data:", error);
  }
  return { pages: [], activePageId: null, lastReminderDate: null };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function activePage() {
  return data.pages.find(page => page.id === activePageId);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2300);
}

function refreshIcons() {
  if (window.lucide) lucide.createIcons();
}

function showModal(id) {
  document.getElementById(id).classList.remove("hidden");
}

function hideModal(id) {
  document.getElementById(id).classList.add("hidden");
}

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => hideModal(button.dataset.close));
});

function render() {
  renderSidebar();

  const page = activePage();
  const workspace = document.getElementById("workspace");
  const emptyState = document.getElementById("emptyState");

  if (!page) {
    workspace.classList.add("hidden");
    emptyState.classList.remove("hidden");
    document.getElementById("pageTitle").textContent = "Welcome to Daymark";
    document.getElementById("pageSubtitle").textContent =
      "Your journey, one day at a time.";
  } else {
    workspace.classList.remove("hidden");
    emptyState.classList.add("hidden");
    document.getElementById("pageTitle").textContent = page.name;
    document.getElementById("pageSubtitle").textContent =
      "Your personal progress tracker.";

    renderTable();
    renderWriting();
  }

  refreshIcons();
}

function renderSidebar() {
  const list = document.getElementById("pageList");
  list.innerHTML = "";

  data.pages.forEach(page => {
    const button = document.createElement("button");
    button.className = "page-link" +
      (page.id === activePageId ? " active" : "");

    button.innerHTML = `<i data-lucide="folder"></i><span></span>`;
    button.querySelector("span").textContent = page.name;

    button.addEventListener("click", () => {
      activePageId = page.id;
      data.activePageId = page.id;
      saveData();
      render();
    });

    list.appendChild(button);
  });
}

function renderTable() {
  const page = activePage();
  if (!page) return;

  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");

  ["Week", ...page.days].forEach(day => {
    const th = document.createElement("th");
    th.textContent = day;
    headRow.appendChild(th);
  });

  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  for (let week = 1; week <= page.weeks; week++) {
    const row = document.createElement("tr");
    const label = document.createElement("td");
    label.textContent = `Week ${week}`;
    row.appendChild(label);

    page.days.forEach(day => {
      const cell = document.createElement("td");
      cell.className = "day-cell";

      const key = `${week}_${day}`;
      const colorId = page.evaluations[key];
      const color = page.colors.find(item => item.id === colorId);

      const dot = document.createElement("span");
      dot.className = "cell-dot";
      dot.style.backgroundColor = color ? color.hex : "white";

      cell.appendChild(dot);
      cell.addEventListener("click", () => openColorPicker(key));
      row.appendChild(cell);
    });

    tbody.appendChild(row);
  }

  table.appendChild(tbody);

  const container = document.getElementById("tableContainer");
  container.replaceChildren(table);
}

function renderWriting() {
  const page = activePage();
  if (!page) return;

  const container = document.getElementById("writingContainer");
  container.innerHTML = "";

  for (let week = 1; week <= page.weeks; week++) {
    page.days.forEach(day => {
      const key = `${week}_${day}`;

      const card = document.createElement("div");
      card.className = "note-card";

      const heading = document.createElement("h3");
      heading.textContent = `Week ${week} · ${day}`;

      const textarea = document.createElement("textarea");
      textarea.placeholder = "Write your thoughts about this day...";
      textarea.value = page.notes[key] || "";

      textarea.addEventListener("input", () => {
        page.notes[key] = textarea.value;
        saveData();
      });

      card.append(heading, textarea);
      container.appendChild(card);
    });
  }
}

function openColorPicker(key) {
  const page = activePage();
  if (!page) return;

  selectedCell = key;
  const container = document.getElementById("colorSwatches");
  container.innerHTML = "";

  if (!page.colors.length) {
    const message = document.createElement("p");
    message.textContent = "Add colors in Manage Colors first.";
    container.appendChild(message);
  }

  page.colors.forEach(color => {
    const button = document.createElement("button");
    button.className = "swatch";
    button.style.backgroundColor = color.hex;
    button.title = "Select color";
    button.setAttribute("aria-label", "Select color");

    button.addEventListener("click", () => {
      page.evaluations[key] = color.id;
      saveData();
      renderTable();
      hideModal("colorModal");
    });

    container.appendChild(button);
  });

  showModal("colorModal");
}

document.getElementById("clearCellBtn").addEventListener("click", () => {
  const page = activePage();
  if (page && selectedCell) {
    delete page.evaluations[selectedCell];
    saveData();
    renderTable();
  }
  hideModal("colorModal");
});

function openColorManager() {
  renderColorManager();
  showModal("colorsModal");
}

function renderColorManager() {
  const page = activePage();
  if (!page) return;

  const container = document.getElementById("colorManager");
  container.innerHTML = "";

  if (!page.colors.length) {
    const empty = document.createElement("p");
    empty.textContent = "No colors yet. Add your first color below.";
    container.appendChild(empty);
  }

  page.colors.forEach(color => {
    const item = document.createElement("div");
    item.className = "color-item";

    const name = document.createElement("span");
    name.className = "color-item-name";

    const dot = document.createElement("span");
    dot.className = "cell-dot";
    dot.style.backgroundColor = color.hex;

    const label = document.createElement("span");
    label.textContent = `${color.name} (${color.hex})`;
    name.append(dot, label);

    const remove = document.createElement("button");
    remove.className = "delete-color";
    remove.textContent = "Delete";

    remove.addEventListener("click", () => {
      const used = Object.values(page.evaluations).includes(color.id);

      const message = used
        ? "This color is currently used in your table. Delete it and clear those evaluations?"
        : "Delete this color?";

      if (!confirm(message)) return;

      Object.keys(page.evaluations).forEach(key => {
        if (page.evaluations[key] === color.id) {
          delete page.evaluations[key];
        }
      });

      page.colors = page.colors.filter(item => item.id !== color.id);
      saveData();
      renderColorManager();
      renderTable();
    });

    item.append(name, remove);
    container.appendChild(item);
  });
}

document.getElementById("colorValue").addEventListener("input", event => {
  document.getElementById("colorHex").value =
    event.target.value.toUpperCase();
});

document.getElementById("colorHex").addEventListener("input", event => {
  const value = event.target.value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(value)) {
    document.getElementById("colorValue").value = value;
  }
});

document.getElementById("colorForm").addEventListener("submit", event => {
  event.preventDefault();

  const page = activePage();
  const name = document.getElementById("colorName").value.trim();
  const hex = document.getElementById("colorHex").value.trim();

  if (!page || !name || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    showToast("Please enter a valid color name and HEX code.");
    return;
  }

  page.colors.push({ id: makeId(), name, hex });
  saveData();

  document.getElementById("colorName").value = "";
  renderColorManager();
  showToast("Color added!");
});

function openPageForm(page = null) {
  editingPageId = page ? page.id : null;

  document.getElementById("pageModalTitle").textContent =
    page ? "Edit Page" : "Create a Page";

  document.getElementById("pageName").value = page ? page.name : "";
  document.getElementById("weekCount").value = page ? page.weeks : 4;

  const choices = document.getElementById("dayChoices");
  choices.innerHTML = "";

  DAYS.forEach(day => {
    const label = document.createElement("label");
    label.className = "day-option";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = day;
    checkbox.checked = page ? page.days.includes(day) :
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].includes(day);

    label.append(checkbox, document.createTextNode(day.slice(0, 3)));
    choices.appendChild(label);
  });

  showModal("pageModal");
}

document.getElementById("pageForm").addEventListener("submit", event => {
  event.preventDefault();

  const name = document.getElementById("pageName").value.trim();
  const weeks = Number(document.getElementById("weekCount").value);

  const days = [...document.querySelectorAll("#dayChoices input:checked")]
    .map(input => input.value);

  if (!name || !Number.isInteger(weeks) || weeks < 1 || weeks > 52) {
    showToast("Please enter a valid page name and week count.");
    return;
  }

  if (!days.length) {
    showToast("Please select at least one day.");
    return;
  }

  let page;

  if (editingPageId) {
    page = data.pages.find(item => item.id === editingPageId);

    const removedDays = page.days.filter(day => !days.includes(day));
    const removedWeeks = page.weeks > weeks;

    const hasData = Object.keys(page.notes).some(key =>
      removedDays.some(day => key.endsWith(`_${day}`)) ||
      (removedWeeks && Number(key.split("_")[0]) > weeks)
    ) || Object.keys(page.evaluations).some(key =>
      removedDays.some(day => key.endsWith(`_${day}`)) ||
      (removedWeeks && Number(key.split("_")[0]) > weeks)
    );

    if (hasData && !confirm(
      "Some existing entries belong to removed days or weeks. Continue and delete those entries?"
    )) return;

    page.name = name;
    page.weeks = weeks;
    page.days = days;

    [page.notes, page.evaluations].forEach(collection => {
      Object.keys(collection).forEach(key => {
        const [week, day] = key.split("_");
        if (!days.includes(day) || Number(week) > weeks) {
          delete collection[key];
        }
      });
    });

  } else {
    page = {
      id: makeId(),
      name,
      weeks,
      days,
      colors: [],
      evaluations: {},
      notes: {}
    };

    data.pages.push(page);
  }

  activePageId = page.id;
  data.activePageId = page.id;

  saveData();
  hideModal("pageModal");
  render();
  showToast("Page saved successfully!");
});

document.getElementById("settingsBtn").addEventListener("click", () => {
  const page = activePage();
  if (!page) return;

  if (!confirm("Edit this page's settings?")) return;
  openPageForm(page);
});

function deleteCurrentPage() {
  const page = activePage();
  if (!page) return;

  if (!confirm(`Delete "${page.name}" and all its data?`)) return;

  data.pages = data.pages.filter(item => item.id !== page.id);
  activePageId = data.pages[0]?.id || null;
  data.activePageId = activePageId;

  saveData();
  render();
}

document.getElementById("manageColorsBtn").addEventListener("click", openColorManager);

document.getElementById("newPageBtn").addEventListener("click", () => openPageForm());
document.getElementById("emptyNewBtn").addEventListener("click", () => openPageForm());

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    activeTab = button.dataset.tab;

    document.querySelectorAll(".tab").forEach(tab =>
      tab.classList.toggle("active", tab === button)
    );

    document.getElementById("tableSection").classList.toggle(
      "hidden", activeTab !== "table"
    );

    document.getElementById("writingSection").classList.toggle(
      "hidden", activeTab !== "writing"
    );
  });
});

// Persian daily reminders at 9 PM while this page is open.
document.getElementById("reminderBtn").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    showToast("Notifications are not supported in this browser.");
    return;
  }

  if (!window.isSecureContext) {
    showToast("Use HTTPS or localhost to enable notifications.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission === "granted") {
    reminderEnabled = true;
    showToast("Persian reminders enabled for when Daymark is open.");
    checkReminder();
  } else {
    showToast("Notification permission was not granted.");
  }
});

function checkReminder() {
  if (!reminderEnabled || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const now = new Date();
  const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

  if (now.getHours() === 21 &&
      now.getMinutes() === 0 &&
      data.lastReminderDate !== dateKey) {

    const message = REMINDER_MESSAGES[
      Math.floor(Math.random() * REMINDER_MESSAGES.length)
    ];

    new Notification("یادآوری Daymark 🌙", {
      body: message
    });

    data.lastReminderDate = dateKey;
    saveData();
  }
}

setInterval(checkReminder, 20000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) checkReminder();
});

if (!activePageId && data.pages.length) {
  activePageId = data.pages[0].id;
  data.activePageId = activePageId;
}

render();
