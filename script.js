const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");
const dateLabel = document.querySelector("#today-date");
const todayLabel = document.querySelector("#today-label");
const homeworkItems = [...document.querySelectorAll(".homework-item input")];
const calendarDays = document.querySelector("#calendar-days");
const calendarRange = document.querySelector("#calendar-range");
const agendaRow = document.querySelector("#agenda-row");
const planRevisionButton = document.querySelector("#plan-revision");
const nextSession = document.querySelector("#next-session");

const today = new Date();
let selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
let plannedRevisionDate = null;

const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const agenda = [
  ["Maths · exercices 12 & 14", "Révisions · les fractions"],
  ["Français · rédaction", "Relire son brouillon"],
  ["Anglais · verbes irréguliers"],
  ["Histoire-géo · la République"],
  ["Révisions · contrôle de maths"],
  ["Temps libre"],
  ["Préparer la semaine"]
];

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long"
});

if (dateLabel) {
  const formattedDate = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(today);
  dateLabel.textContent = formattedDate.toLocaleUpperCase("fr-FR");
}

if (todayLabel) {
  todayLabel.textContent = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(today);
}

const nextDeadlineDay = document.querySelector("#next-deadline-day");
if (nextDeadlineDay) nextDeadlineDay.textContent = String(today.getDate());

document.querySelectorAll(".due-tag[data-days-until]").forEach((tag) => {
  const daysUntil = Number(tag.getAttribute("data-days-until"));
  const dueDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysUntil);
  tag.textContent = daysUntil === 0
    ? "Aujourd'hui"
    : daysUntil === 1
      ? "Demain"
      : new Intl.DateTimeFormat("fr-FR", { weekday: "long" }).format(dueDate);
});

const daysUntilMonday = ((8 - today.getDay()) % 7) || 7;
const nextMonday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysUntilMonday);
const revisionDate = document.querySelector("#revision-date");
if (revisionDate) {
  revisionDate.textContent = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(nextMonday);
}

function updateHomeworkProgress() {
  const total = homeworkItems.length;
  const completed = homeworkItems.filter((item) => item.checked).length;
  const remaining = total - completed;
  const taskCount = document.querySelector("#task-count");
  const progress = document.querySelector("#task-progress");
  const progressLabel = document.querySelector("#task-progress-label");
  const remainingCount = document.querySelector("#remaining-count");
  const navCount = document.querySelector(".nav-count");

  if (taskCount) taskCount.textContent = String(remaining);
  if (progress) progress.style.width = `${total ? (completed / total) * 100 : 0}%`;
  if (progressLabel) progressLabel.textContent = `${completed} sur ${total} terminée${completed > 1 ? "s" : ""}`;
  if (remainingCount) remainingCount.textContent = remaining === 1 ? "1 devoir" : `${remaining} devoirs`;
  if (navCount) navCount.textContent = String(remaining);
}

function startOfWeek(date) {
  const monday = new Date(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function dateKey(date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function renderCalendar() {
  if (!calendarDays || !calendarRange || !agendaRow) return;

  const monday = startOfWeek(selectedDate);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const rangeStart = dateFormatter.format(monday);
  const rangeEnd = dateFormatter.format(sunday);
  calendarRange.textContent = monday.getMonth() === sunday.getMonth()
    ? `${monday.getDate()}–${rangeEnd}`
    : `${rangeStart} – ${rangeEnd}`;

  calendarDays.replaceChildren();
  for (let index = 0; index < 7; index += 1) {
    const day = new Date(monday);
    day.setDate(monday.getDate() + index);
    const button = document.createElement("button");
    button.className = "calendar-day";
    button.type = "button";
    button.setAttribute("aria-pressed", String(dateKey(day) === dateKey(selectedDate)));
    button.setAttribute("aria-label", new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long"
    }).format(day));
    if (dateKey(day) === dateKey(today)) button.classList.add("is-today");

    const name = document.createElement("span");
    name.className = "calendar-day-name";
    name.textContent = weekdays[index];
    const number = document.createElement("span");
    number.className = "calendar-day-number";
    number.textContent = String(day.getDate());
    const dot = document.createElement("span");
    dot.className = "calendar-day-dot";
    dot.setAttribute("aria-hidden", "true");
    button.append(name, number, dot);
    button.addEventListener("click", () => {
      selectedDate = day;
      renderCalendar();
    });
    calendarDays.append(button);
  }

  const weekdayIndex = (selectedDate.getDay() + 6) % 7;
  const selectedEvents = [...agenda[weekdayIndex]];
  if (plannedRevisionDate && dateKey(plannedRevisionDate) === dateKey(selectedDate)) {
    selectedEvents.push("17 h 00 · Révisions des fractions");
  }

  agendaRow.replaceChildren();
  const date = document.createElement("span");
  date.className = "agenda-date";
  date.textContent = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(selectedDate);
  const divider = document.createElement("span");
  divider.className = "agenda-divider";
  divider.setAttribute("aria-hidden", "true");
  const items = document.createElement("div");
  items.className = "agenda-items";
  selectedEvents.forEach((event) => {
    const item = document.createElement("span");
    item.className = "agenda-item";
    item.textContent = event;
    items.append(item);
  });
  agendaRow.append(date, divider, items);
}

homeworkItems.forEach((item) => item.addEventListener("change", updateHomeworkProgress));
updateHomeworkProgress();

document.querySelector("#previous-week")?.addEventListener("click", () => {
  selectedDate.setDate(selectedDate.getDate() - 7);
  renderCalendar();
});

document.querySelector("#next-week")?.addEventListener("click", () => {
  selectedDate.setDate(selectedDate.getDate() + 7);
  renderCalendar();
});

document.querySelector("#current-week")?.addEventListener("click", () => {
  selectedDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  renderCalendar();
});

planRevisionButton?.addEventListener("click", () => {
  plannedRevisionDate = new Date(selectedDate);
  planRevisionButton.textContent = "Session planifiée ✓";
  planRevisionButton.disabled = true;
  if (nextSession) {
    const sessionDate = new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long"
    }).format(plannedRevisionDate);
    nextSession.querySelector("small").textContent = `${sessionDate} · 17 h 00`;
  }
  renderCalendar();
});

if (menuButton && sidebar) {
  menuButton.addEventListener("click", () => {
    const isOpen = sidebar.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Fermer le menu" : "Ouvrir le menu");
  });

  sidebar.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      sidebar.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Ouvrir le menu");
      sidebar.querySelector(".nav-link.active")?.classList.remove("active");
      link.classList.add("active");
    });
  });
}

renderCalendar();
