const SUPABASE_URL = "https://mmswbhsfsmqrqnyqvjyj.supabase.co";
const SUPABASE_PUBLIC_KEY = "sb_publishable_4HOtgN2N1OMdYrkZUsomfA_ECByZWZT";
const authScreen = document.querySelector("#auth-screen");
const appShell = document.querySelector("#app-shell");
const authForm = document.querySelector("#auth-form");
const authToggle = document.querySelector("#auth-toggle");
const authMessage = document.querySelector("#auth-message");
const authSetup = document.querySelector("#auth-setup");
const usernameField = document.querySelector("#username-field");
const usernameInput = document.querySelector("#auth-username");
const authSubmit = document.querySelector("#auth-submit");
const appNotice = document.querySelector("#app-notice");
const homeworkList = document.querySelector("#homework-list");
const taskForm = document.querySelector("#task-form");
const homeworkItemsContainer = document.querySelector("#homework-list");
const calendarDays = document.querySelector("#calendar-days");
const calendarRange = document.querySelector("#calendar-range");
const agendaRow = document.querySelector("#agenda-row");
const planRevisionButton = document.querySelector("#plan-revision");
const nextSessionDetail = document.querySelector("#next-session-detail");
const menuButton = document.querySelector(".menu-button");
const sidebar = document.querySelector(".sidebar");

const today = new Date();
today.setHours(0, 0, 0, 0);
let selectedDate = new Date(today);
let tasks = [];
let revisionSessions = [];
let currentUser = null;
let studentRecord = null;
let supabaseClient = null;
let authMode = "login";
let activeUserId = null;
let loadingUserId = null;
let sessionRevision = 0;

const weekdays = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const dateFormatter = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const subjectStyles = {
  Mathématiques: ["math", "MA"],
  Français: ["french", "FR"],
  "Histoire-géo": ["history", "HG"],
  Anglais: ["english", "AN"],
  Sciences: ["science", "SC"],
  Autre: ["other", "·"]
};

function setAuthMessage(message, isError) {
  if (!authMessage) return;
  authMessage.textContent = message;
  authMessage.classList.toggle("is-error", Boolean(isError));
}

function setAppNotice(message, isError) {
  if (!appNotice) return;
  appNotice.textContent = message;
  appNotice.classList.toggle("is-error", Boolean(isError));
  appNotice.hidden = !message;
}

function dateValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromValue(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatLongDate(value) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(dateFromValue(value));
}

function startOfWeek(date) {
  const monday = new Date(date);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function friendlyError(error) {
  const message = String(error?.message || "Erreur inconnue.");
  if (/invalid login credentials/i.test(message)) return "Adresse e-mail ou mot de passe incorrect.";
  if (/email not confirmed/i.test(message)) return "Confirme d’abord ton adresse e-mail avec le lien reçu.";
  if (/already registered|user already registered/i.test(message)) return "Cette adresse e-mail a déjà un compte. Connecte-toi plutôt.";
  if (/row-level security|permission denied/i.test(message)) return "La base bloque l’accès. Vérifie les règles de sécurité Supabase.";
  if (/failed to fetch|network/i.test(message)) return "Connexion impossible. Vérifie ta connexion Internet et l’URL Supabase.";
  return `Erreur : ${message}`;
}

function displayDateLabel(value) {
  if (!value) return "";
  const dueDate = dateFromValue(value);
  const offset = Math.round((dueDate - today) / 86400000);
  if (offset < 0) return "En retard";
  if (offset === 0) return "Aujourd'hui";
  if (offset === 1) return "Demain";
  return dateFormatter.format(dueDate);
}

function initialsFor(username) {
  return username.slice(0, 2).toUpperCase();
}

function updateProfile(username) {
  const profileName = document.querySelector("#profile-name");
  const profileAvatar = document.querySelector("#profile-avatar");
  const welcomeName = document.querySelector("#welcome-name");
  if (profileName) profileName.textContent = `@${username}`;
  if (profileAvatar) profileAvatar.textContent = initialsFor(username);
  if (welcomeName) welcomeName.textContent = username;
}

function updateHomeworkSummary() {
  const unfinished = tasks.filter((task) => !task.completed);
  const weekStart = dateValue(startOfWeek(today));
  const weekEndDate = new Date(startOfWeek(today));
  weekEndDate.setDate(weekEndDate.getDate() + 6);
  const weekEnd = dateValue(weekEndDate);
  const weekTasks = tasks.filter((task) => !task.dueDate || (task.dueDate >= weekStart && task.dueDate <= weekEnd));
  const completedThisWeek = weekTasks.filter((task) => task.completed).length;
  const openThisWeek = weekTasks.length - completedThisWeek;
  const taskCount = document.querySelector("#task-count");
  const progress = document.querySelector("#task-progress");
  const progressLabel = document.querySelector("#task-progress-label");
  const remainingCount = document.querySelector("#remaining-count");
  const navCount = document.querySelector(".nav-count");
  const headingCount = document.querySelector("#homework-heading-count");

  if (taskCount) taskCount.textContent = String(openThisWeek);
  if (progress) progress.style.width = `${weekTasks.length ? (completedThisWeek / weekTasks.length) * 100 : 0}%`;
  if (progressLabel) {
    progressLabel.textContent = weekTasks.length
      ? `${completedThisWeek} sur ${weekTasks.length} terminée${completedThisWeek > 1 ? "s" : ""}`
      : "Ajoute ton premier devoir";
  }
  if (remainingCount) remainingCount.textContent = openThisWeek === 1 ? "1 devoir" : `${openThisWeek} devoirs`;
  if (navCount) navCount.textContent = String(unfinished.length);
  if (headingCount) headingCount.textContent = String(tasks.length).padStart(2, "0");

  const nextTask = unfinished
    .filter((task) => task.dueDate)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate))[0];
  const deadlineSubject = document.querySelector("#next-deadline-subject");
  const deadlineCopy = document.querySelector("#next-deadline-copy");
  const deadlineDay = document.querySelector("#next-deadline-day");
  if (deadlineSubject) deadlineSubject.textContent = nextTask ? nextTask.subject : "Aucune";
  if (deadlineCopy) {
    deadlineCopy.textContent = nextTask
      ? `${displayDateLabel(nextTask.dueDate)} · ${nextTask.title}`
      : tasks.length ? "Ajoute une date à un devoir" : "Ajoute un devoir pour commencer";
  }
  if (deadlineDay) deadlineDay.textContent = nextTask ? String(dateFromValue(nextTask.dueDate).getDate()) : "—";
}

function updateRevisionCard() {
  const upcomingSessions = [...revisionSessions].sort();
  const nextSession = upcomingSessions.find((date) => date >= dateValue(today));
  if (nextSessionDetail) {
    nextSessionDetail.textContent = nextSession
      ? formatLongDate(nextSession)
      : "Aucune séance planifiée";
  }
  if (planRevisionButton) {
    const alreadyPlanned = revisionSessions.includes(dateValue(selectedDate));
    planRevisionButton.disabled = alreadyPlanned;
    planRevisionButton.innerHTML = alreadyPlanned
      ? "Séance déjà prévue ce jour-là <span>✓</span>"
      : "Ajouter une séance au jour sélectionné <span>→</span>";
  }
}

function dueTasksFor(date) {
  const key = dateValue(date);
  return tasks.filter((task) => task.dueDate === key);
}

function renderHomework() {
  if (!homeworkList) return;
  homeworkList.replaceChildren();

  if (tasks.length === 0) {
    const empty = document.createElement("p");
    empty.className = "homework-empty";
    empty.textContent = "Aucun devoir pour l’instant. Ajoute le tien avec le bouton ci-dessus.";
    homeworkList.append(empty);
    updateHomeworkSummary();
    return;
  }

  tasks.forEach((task) => {
    const entry = document.createElement("div");
    entry.className = "homework-entry";
    const label = document.createElement("label");
    label.className = "homework-item";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute("aria-label", `${task.completed ? "Terminer" : "Marquer comme terminé"} : ${task.title}`);
    checkbox.addEventListener("change", () => {
      void setTaskCompleted(task.id, checkbox.checked);
    });

    const check = document.createElement("span");
    check.className = "custom-check";
    check.setAttribute("aria-hidden", "true");
    const subjectData = subjectStyles[task.subject] || subjectStyles.Autre;
    const subject = document.createElement("span");
    subject.className = `task-subject ${subjectData[0]}`;
    subject.textContent = subjectData[1];
    const details = document.createElement("span");
    details.className = "task-details";
    const title = document.createElement("strong");
    title.textContent = task.title;
    const subtitle = document.createElement("small");
    subtitle.textContent = task.subject;
    details.append(title, subtitle);
    label.append(checkbox, check, subject, details);

    if (task.dueDate) {
      const dueTag = document.createElement("span");
      dueTag.className = "due-tag";
      if (task.dueDate < dateValue(today)) dueTag.classList.add("due-overdue");
      if (task.dueDate === dateValue(today)) dueTag.classList.add("due-today");
      dueTag.textContent = displayDateLabel(task.dueDate);
      label.append(dueTag);
    }

    const remove = document.createElement("button");
    remove.className = "task-delete";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Supprimer le devoir : ${task.title}`);
    remove.addEventListener("click", () => {
      void removeTask(task.id);
    });
    entry.append(label, remove);
    homeworkList.append(entry);
  });

  updateHomeworkSummary();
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
    button.setAttribute("aria-pressed", String(dateValue(day) === dateValue(selectedDate)));
    button.setAttribute("aria-label", new Intl.DateTimeFormat("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long"
    }).format(day));
    if (dateValue(day) === dateValue(today)) button.classList.add("is-today");

    const name = document.createElement("span");
    name.className = "calendar-day-name";
    name.textContent = weekdays[index];
    const number = document.createElement("span");
    number.className = "calendar-day-number";
    number.textContent = String(day.getDate());
    const dot = document.createElement("span");
    dot.className = "calendar-day-dot";
    dot.setAttribute("aria-hidden", "true");
    const hasEvents = dueTasksFor(day).length > 0 || revisionSessions.includes(dateValue(day));
    dot.hidden = !hasEvents;
    button.append(name, number, dot);
    button.addEventListener("click", () => {
      selectedDate = day;
      renderCalendar();
      updateRevisionCard();
    });
    calendarDays.append(button);
  }

  agendaRow.replaceChildren();
  const date = document.createElement("span");
  date.className = "agenda-date";
  date.textContent = formatLongDate(dateValue(selectedDate));
  const divider = document.createElement("span");
  divider.className = "agenda-divider";
  divider.setAttribute("aria-hidden", "true");
  const items = document.createElement("div");
  items.className = "agenda-items";
  const events = dueTasksFor(selectedDate).map((task) =>
    `${task.completed ? "✓ " : ""}${task.subject} · ${task.title}`
  );
  if (revisionSessions.includes(dateValue(selectedDate))) events.push("Séance de révision");
  if (events.length) {
    events.forEach((event) => {
      const item = document.createElement("span");
      item.className = "agenda-item";
      item.textContent = event;
      items.append(item);
    });
  } else {
    const empty = document.createElement("span");
    empty.className = "agenda-empty";
    empty.textContent = "Rien de prévu : ajoute un devoir ou une séance.";
    items.append(empty);
  }
  agendaRow.append(date, divider, items);
}

async function fetchOrCreateStudentRecord(user) {
  const columns = "user_id, username, tasks, revision_sessions";
  const { data, error } = await supabaseClient
    .from("student_data")
    .select(columns)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  if (data) return data;

  const username = String(user.user_metadata?.username || "eleve").toLowerCase();
  const { data: created, error: insertError } = await supabaseClient
    .from("student_data")
    .insert({ user_id: user.id, username, tasks: [], revision_sessions: [] })
    .select(columns)
    .single();
  if (insertError) throw insertError;
  return created;
}

function applyStudentRecord(record) {
  studentRecord = record;
  tasks = Array.isArray(record.tasks) ? record.tasks : [];
  revisionSessions = Array.isArray(record.revision_sessions) ? record.revision_sessions : [];
  updateProfile(record.username || "eleve");
  renderHomework();
  renderCalendar();
  updateRevisionCard();
}

async function handleAuthSession(session) {
  if (!session) {
    sessionRevision += 1;
    activeUserId = null;
    loadingUserId = null;
    currentUser = null;
    studentRecord = null;
    tasks = [];
    revisionSessions = [];
    appShell.hidden = true;
    authScreen.hidden = false;
    return;
  }

  const user = session.user;
  if (activeUserId === user.id || loadingUserId === user.id) return;
  const requestNumber = ++sessionRevision;
  loadingUserId = user.id;
  setAuthMessage("Chargement de ton espace…", false);
  try {
    const record = await fetchOrCreateStudentRecord(user);
    if (requestNumber !== sessionRevision) return;
    currentUser = user;
    activeUserId = user.id;
    loadingUserId = null;
    authScreen.hidden = true;
    appShell.hidden = false;
    applyStudentRecord(record);
  } catch (error) {
    if (requestNumber !== sessionRevision) return;
    loadingUserId = null;
    activeUserId = null;
    appShell.hidden = true;
    authScreen.hidden = false;
    setAuthMessage(friendlyError(error), true);
    authSetup.hidden = false;
    authSetup.textContent = "Si c’est ton premier essai, vérifie que la table student_data et ses règles de sécurité sont créées dans Supabase.";
  }
}

async function saveStudentChanges(changes) {
  if (!currentUser) throw new Error("Connecte-toi avant d’enregistrer tes changements.");
  const { data, error } = await supabaseClient
    .from("student_data")
    .update(changes)
    .eq("user_id", currentUser.id)
    .select("user_id")
    .single();
  if (error) throw error;
  if (!data) throw new Error("Aucune donnée n’a été enregistrée.");
  studentRecord = { ...studentRecord, ...changes };
}

async function setTaskCompleted(taskId, completed) {
  const previousTasks = tasks;
  tasks = tasks.map((task) => task.id === taskId ? { ...task, completed } : task);
  renderHomework();
  renderCalendar();
  try {
    await saveStudentChanges({ tasks });
  } catch (error) {
    tasks = previousTasks;
    renderHomework();
    renderCalendar();
    setAppNotice(friendlyError(error), true);
  }
}

async function removeTask(taskId) {
  const previousTasks = tasks;
  tasks = tasks.filter((task) => task.id !== taskId);
  renderHomework();
  renderCalendar();
  try {
    await saveStudentChanges({ tasks });
  } catch (error) {
    tasks = previousTasks;
    renderHomework();
    renderCalendar();
    setAppNotice(friendlyError(error), true);
  }
}

function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === "signup";
  usernameField.hidden = !isSignup;
  usernameInput.required = isSignup;
  authSubmit.textContent = isSignup ? "Créer mon compte" : "Se connecter";
  authToggle.textContent = isSignup ? "J’ai déjà un compte" : "Créer un compte";
  document.querySelector("#auth-title").textContent = isSignup ? "Créer ton espace" : "Bienvenue sur Kairn";
  document.querySelector(".auth-intro").textContent = isSignup
    ? "Choisis un pseudo et crée ton espace personnel."
    : "Connecte-toi pour retrouver tes devoirs et tes révisions.";
  setAuthMessage("", false);
}

function initializeSupabase() {
  const isConfigured = SUPABASE_URL.startsWith("https://")
    && !SUPABASE_URL.includes("REMPLACE")
    && SUPABASE_PUBLIC_KEY.length > 20
    && !SUPABASE_PUBLIC_KEY.includes("REMPLACE");

  if (!isConfigured) {
    setAuthMessage("Connexion Supabase pas encore configurée.", false);
    authSetup.textContent = "Il faut créer un projet Supabase, configurer sa table sécurisée, puis ajouter son URL et sa clé publique dans script.js.";
    return;
  }
  if (!window.supabase?.createClient) {
    setAuthMessage("Le service de connexion n’a pas chargé. Vérifie ta connexion Internet.", true);
    return;
  }

  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
  authForm.hidden = false;
  authToggle.hidden = false;
  authSetup.hidden = true;
  setAuthMode("login");
  authToggle.addEventListener("click", () => {
    setAuthMode(authMode === "login" ? "signup" : "login");
  });

  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    authSubmit.disabled = true;
    setAuthMessage("Un instant…", false);
    const email = document.querySelector("#auth-email").value.trim();
    const password = document.querySelector("#auth-password").value;
    try {
      if (authMode === "signup") {
        const username = usernameInput.value.trim().toLowerCase();
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: {
            data: { username },
            emailRedirectTo: `${window.location.origin}${window.location.pathname}`
          }
        });
        if (error) throw error;
        if (data.session) {
          await handleAuthSession(data.session);
        } else {
          setAuthMessage("Compte créé ! Vérifie tes e-mails pour confirmer l’adresse et te connecter.", false);
        }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await handleAuthSession(data.session);
      }
    } catch (error) {
      setAuthMessage(friendlyError(error), true);
    } finally {
      authSubmit.disabled = false;
    }
  });

  document.querySelector("#sign-out").addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();
    if (error) setAppNotice(friendlyError(error), true);
  });

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    window.setTimeout(() => {
      void handleAuthSession(session);
    }, 0);
  });
  supabaseClient.auth.getSession()
    .then(({ data, error }) => {
      if (error) throw error;
      void handleAuthSession(data.session);
    })
    .catch((error) => setAuthMessage(friendlyError(error), true));
}

function renderCurrentDate() {
  const formattedDate = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long"
  }).format(today);
  const dateLabel = document.querySelector("#today-date");
  const todayLabel = document.querySelector("#today-label");
  if (dateLabel) dateLabel.textContent = formattedDate.toLocaleUpperCase("fr-FR");
  if (todayLabel) todayLabel.textContent = formattedDate;
}

document.querySelector("#previous-week").addEventListener("click", () => {
  selectedDate.setDate(selectedDate.getDate() - 7);
  renderCalendar();
  updateRevisionCard();
});

document.querySelector("#next-week").addEventListener("click", () => {
  selectedDate.setDate(selectedDate.getDate() + 7);
  renderCalendar();
  updateRevisionCard();
});

document.querySelector("#current-week").addEventListener("click", () => {
  selectedDate = new Date(today);
  renderCalendar();
  updateRevisionCard();
});

document.querySelector("#show-task-form").addEventListener("click", () => {
  taskForm.hidden = false;
  document.querySelector("#task-title").focus();
});

document.querySelector("#cancel-task-form").addEventListener("click", () => {
  taskForm.reset();
  taskForm.hidden = true;
});

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = document.querySelector("#task-title").value.trim();
  if (!title) return;
  const dueDate = document.querySelector("#task-due-date").value;
  const newTask = {
    id: crypto.randomUUID(),
    title,
    subject: document.querySelector("#task-subject").value,
    dueDate: dueDate || null,
    completed: false
  };
  const previousTasks = tasks;
  tasks = [...tasks, newTask];
  renderHomework();
  renderCalendar();
  try {
    await saveStudentChanges({ tasks });
    taskForm.reset();
    taskForm.hidden = true;
    setAppNotice("", false);
  } catch (error) {
    tasks = previousTasks;
    renderHomework();
    renderCalendar();
    setAppNotice(friendlyError(error), true);
  }
});

planRevisionButton.addEventListener("click", async () => {
  const selectedDateValue = dateValue(selectedDate);
  if (revisionSessions.includes(selectedDateValue)) return;
  const previousSessions = revisionSessions;
  revisionSessions = [...revisionSessions, selectedDateValue];
  renderCalendar();
  updateRevisionCard();
  try {
    await saveStudentChanges({ revision_sessions: revisionSessions });
    setAppNotice("", false);
  } catch (error) {
    revisionSessions = previousSessions;
    renderCalendar();
    updateRevisionCard();
    setAppNotice(friendlyError(error), true);
  }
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

renderCurrentDate();
initializeSupabase();
