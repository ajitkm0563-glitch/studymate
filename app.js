const STORE_KEY = "studymate_data_v1";
const defaultData = { tasks: [], notes: [], focusMinutes: 0, streak: 0, lastFocusDate: null };
let data = loadData();
let activeFilter = "all";
let timerSeconds = 25 * 60;
let timerInterval = null;
let selectedMinutes = 25;

function loadData() {
  try { return { ...defaultData, ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; }
  catch { return { ...defaultData }; }
}
function saveData() { localStorage.setItem(STORE_KEY, JSON.stringify(data)); render(); }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[char]));
}
function todayISO() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message; toast.classList.add("show");
  clearTimeout(showToast.timeout); showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2200);
}
function openTaskDialog() {
  document.getElementById("taskForm").reset();
  document.getElementById("taskDate").value = todayISO();
  document.getElementById("taskDialog").showModal();
  document.getElementById("taskTitle").focus();
}
function addTask(event) {
  event.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  if (!title) return;
  data.tasks.unshift({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    title, subject: document.getElementById("taskSubject").value.trim(),
    due: document.getElementById("taskDate").value,
    priority: document.getElementById("taskPriority").value, done: false, created: Date.now()
  });
  document.getElementById("taskDialog").close();
  saveData(); showToast("Task added. One step at a time!");
}
function toggleTask(id) {
  const task = data.tasks.find(item => item.id === id);
  if (task) { task.done = !task.done; saveData(); showToast(task.done ? "Nicely done! ✦" : "Task moved back to to-do."); }
}
function deleteTask(id) { data.tasks = data.tasks.filter(item => item.id !== id); saveData(); showToast("Task deleted."); }
function taskMarkup(task) {
  const meta = [task.subject, task.due ? `Due ${new Date(`${task.due}T00:00:00`).toLocaleDateString(undefined,{month:"short",day:"numeric"})}` : ""].filter(Boolean).join(" · ");
  return `<div class="task-row ${task.done ? "done" : ""}">
    <button class="task-check" data-toggle="${escapeHTML(task.id)}" aria-label="${task.done ? "Mark incomplete" : "Mark complete"}">${task.done ? "✓" : ""}</button>
    <div class="task-main"><strong>${escapeHTML(task.title)}</strong><small>${escapeHTML(meta || "Personal task")}</small></div>
    <span class="priority ${task.priority}">${task.priority === "high" ? "High" : task.priority === "low" ? "Low" : "Normal"}</span>
    <button class="delete-task" data-delete="${escapeHTML(task.id)}" aria-label="Delete task">×</button>
  </div>`;
}
function renderTasks() {
  const today = todayISO();
  const todayTasks = data.tasks.filter(t => !t.done && (!t.due || t.due <= today)).slice(0,5);
  document.getElementById("todayTasks").innerHTML = todayTasks.map(taskMarkup).join("");
  document.getElementById("emptyTasks").classList.toggle("show", todayTasks.length === 0);
  const filtered = data.tasks.filter(t => activeFilter === "all" || (activeFilter === "done" ? t.done : !t.done));
  document.getElementById("allTasks").innerHTML = filtered.map(taskMarkup).join("");
  document.getElementById("allTasksEmpty").classList.toggle("show", filtered.length === 0);
  document.getElementById("navTaskCount").textContent = data.tasks.filter(t => !t.done).length;
  document.getElementById("pendingStat").textContent = data.tasks.filter(t => !t.done).length;
  document.getElementById("completedStat").textContent = data.tasks.filter(t => t.done).length;
}
function renderNotes() {
  document.getElementById("notesList").innerHTML = data.notes.map(note =>
    `<article class="note-card"><div><p>${escapeHTML(note.text)}</p></div><small>${new Date(note.created).toLocaleDateString()} <button data-note-delete="${escapeHTML(note.id)}" aria-label="Delete note">×</button></small></article>`
  ).join("");
  document.getElementById("emptyNotes").classList.toggle("show", data.notes.length === 0);
}
function renderProgress() {
  const total = data.tasks.length, done = data.tasks.filter(t => t.done).length;
  const percent = total ? Math.round(done / total * 100) : 0;
  document.getElementById("progressPercent").textContent = `${percent}%`;
  document.getElementById("progressNumber").textContent = `${percent}%`;
  document.getElementById("progressRing").style.background = `conic-gradient(var(--purple) ${percent}%, #f0eef6 ${percent}%)`;
  document.getElementById("progressCaption").textContent = total ? (percent === 100 ? "Everything on your list is complete. Amazing!" : `${done} of ${total} tasks completed. Keep going!`) : "Start with one task. You've got this!";
  document.getElementById("focusStat").textContent = data.focusMinutes;
  document.getElementById("focusTotalSide").textContent = data.focusMinutes;
  document.getElementById("streakStat").textContent = `${data.streak} days`;
}
function render() { renderTasks(); renderNotes(); renderProgress(); }
function navigate(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
  document.getElementById(`${view}View`).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  const names = { overview:"Overview", tasks:"My tasks", focus:"Focus timer", notes:"Notes" };
  document.getElementById("breadcrumbName").textContent = names[view];
  document.getElementById("pageTitle").innerHTML = ({ overview:'Good to see you<span class="purple-dot">.</span>', tasks:'Your tasks<span class="purple-dot">.</span>', focus:'Find your focus<span class="purple-dot">.</span>', notes:'Your notes<span class="purple-dot">.</span>' })[view];
  document.getElementById("pageSubtitle").textContent = ({ overview:"A clear plan makes room for better learning.", tasks:"Capture it, plan it, finish it.", focus:"Give one thing your full attention.", notes:"Save the thoughts you want to come back to." })[view];
  document.getElementById("quickAddButton").style.display = view === "focus" || view === "notes" ? "none" : "inline-block";
}
function addNote(event) {
  event.preventDefault();
  const input = document.getElementById("noteInput"), text = input.value.trim();
  if (!text) return;
  data.notes.unshift({ id: String(Date.now()), text, created: Date.now() });
  input.value = ""; saveData(); showToast("Note saved.");
}
function updateTimerDisplay() {
  const mins = Math.floor(timerSeconds / 60), secs = timerSeconds % 60;
  document.getElementById("timerDisplay").textContent = `${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}`;
}
function setTimer(minutes) {
  clearInterval(timerInterval); timerInterval = null; selectedMinutes = minutes; timerSeconds = minutes * 60;
  document.getElementById("timerStart").textContent = "Start focus";
  document.getElementById("timerMode").textContent = minutes === 25 ? "FOCUS SESSION" : "BREAK TIME";
  document.querySelectorAll(".preset").forEach(button => button.classList.toggle("active", Number(button.dataset.minutes) === minutes));
  updateTimerDisplay();
}
function startTimer() {
  const button = document.getElementById("timerStart");
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; button.textContent = "Resume"; return; }
  button.textContent = "Pause";
  timerInterval = setInterval(() => {
    timerSeconds--; updateTimerDisplay();
    if (timerSeconds <= 0) {
      clearInterval(timerInterval); timerInterval = null; button.textContent = "Start focus";
      if (selectedMinutes === 25) {
        data.focusMinutes += 25;
        const today = todayISO();
        if (data.lastFocusDate !== today) { data.streak += 1; data.lastFocusDate = today; }
        saveData();
      }
      showToast(selectedMinutes === 25 ? "Focus session complete. Great work! ✦" : "Break finished. Ready when you are!");
      if ("Notification" in window && Notification.permission === "granted") new Notification("StudyMate", { body: "Your timer has finished." });
    }
  }, 1000);
}
document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => navigate(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.go)));
document.getElementById("quickAddButton").addEventListener("click", openTaskDialog);
document.getElementById("taskPageAdd").addEventListener("click", openTaskDialog);
document.getElementById("closeDialog").addEventListener("click", () => document.getElementById("taskDialog").close());
document.getElementById("taskForm").addEventListener("submit", addTask);
document.getElementById("noteForm").addEventListener("submit", addNote);
document.getElementById("timerStart").addEventListener("click", startTimer);
document.getElementById("timerReset").addEventListener("click", () => setTimer(selectedMinutes));
document.querySelectorAll(".preset").forEach(button => button.addEventListener("click", () => setTimer(Number(button.dataset.minutes))));
document.querySelectorAll(".filter-chip").forEach(button => button.addEventListener("click", () => {
  activeFilter = button.dataset.filter;
  document.querySelectorAll(".filter-chip").forEach(chip => chip.classList.toggle("selected", chip === button));
  renderTasks();
}));
document.addEventListener("click", event => {
  const toggle = event.target.closest("[data-toggle]");
  const del = event.target.closest("[data-delete]");
  const noteDel = event.target.closest("[data-note-delete]");
  if (toggle) toggleTask(toggle.dataset.toggle);
  if (del) deleteTask(del.dataset.delete);
  if (noteDel) { data.notes = data.notes.filter(note => note.id !== noteDel.dataset.noteDelete); saveData(); showToast("Note deleted."); }
});
document.getElementById("themeButton").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("studymate_dark", document.body.classList.contains("dark") ? "1" : "0");
});
if (localStorage.getItem("studymate_dark") === "1") document.body.classList.add("dark");
document.getElementById("todayLabel").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
document.getElementById("greeting").textContent = `YOUR PERSONAL STUDY SPACE · ${new Date().toLocaleDateString(undefined,{weekday:"long"}).toUpperCase()}`;
document.getElementById("taskDate").value = todayISO();
render();
