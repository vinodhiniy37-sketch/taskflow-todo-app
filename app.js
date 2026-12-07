/* ==========================================================================
   TaskFlow — Interactive To-Do List (Vanilla JavaScript + LocalStorage)
   ========================================================================== */

const STORAGE_KEY = "taskflow_todos_v1";

/* Single source-of-truth array storing all tasks as { id, text, done } */
let tasks = [];
let currentFilter = "all";
let idCounter = 0;

/* DOM References */
const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const formFeedback = document.getElementById("form-feedback");
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const emptyTitle = document.getElementById("empty-title");
const emptySubtitle = document.getElementById("empty-subtitle");
const remainingCountEl = document.getElementById("remaining-count");
const completedCountEl = document.getElementById("completed-count");
const totalCountEl = document.getElementById("total-count");
const remainingTextEl = document.getElementById("remaining-text");
const filterGroup = document.querySelector(".filter-group");
const filterButtons = document.querySelectorAll(".filter-btn");
const clearCompletedBtn = document.getElementById("clear-completed-btn");

/**
 * Generates a unique string identifier for each task.
 * Uses crypto.randomUUID when available, with a timestamp + counter fallback.
 */
function createTaskId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  idCounter += 1;
  return `task-${Date.now().toString(36)}-${idCounter}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Displays a status or validation message below the task composer.
 */
function showFeedback(message, type = "") {
  formFeedback.textContent = message;
  formFeedback.className = "feedback-message";
  if (type === "error") {
    formFeedback.classList.add("is-error");
  } else if (type === "warning") {
    formFeedback.classList.add("is-warning");
  }
}

/**
 * Loads tasks from browser LocalStorage using JSON.parse().
 * Safely handles corrupted or unexpected storage data using try/catch.
 */
function load() {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (rawData === null || rawData.trim() === "") {
      tasks = [];
      return;
    }

    const parsed = JSON.parse(rawData);
    if (!Array.isArray(parsed)) {
      throw new Error("Stored data is not a task list array.");
    }

    tasks = parsed
      .filter(
        (item) =>
          item !== null &&
          typeof item === "object" &&
          typeof item.text === "string" &&
          item.text.trim().length > 0
      )
      .map((item) => ({
        id: typeof item.id === "string" && item.id.trim() ? item.id : createTaskId(),
        text: item.text.trim(),
        done: Boolean(item.done),
      }));
  } catch (error) {
    tasks = [];
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* Ignore storage removal errors when storage is restricted */
    }
    showFeedback(
      "Saved task data was corrupted and has been safely reset.",
      "warning"
    );
  }
}

/**
 * Persists the current tasks array into LocalStorage using JSON.stringify().
 */
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    showFeedback("Unable to save tasks to browser LocalStorage.", "error");
  }
}

/**
 * Returns the subset of tasks matching the active filter ("all", "active", or "done").
 */
function getFilteredTasks() {
  if (currentFilter === "active") {
    return tasks.filter((task) => !task.done);
  }
  if (currentFilter === "done") {
    return tasks.filter((task) => task.done);
  }
  return tasks;
}

/**
 * Updates counters, remaining task label, filter states, and Clear Completed button.
 */
function updateSummaryUI() {
  const totalCount = tasks.length;
  const completedCount = tasks.filter((task) => task.done).length;
  const remainingCount = totalCount - completedCount;

  remainingCountEl.textContent = String(remainingCount);
  completedCountEl.textContent = String(completedCount);
  totalCountEl.textContent = String(totalCount);

  const noun = remainingCount === 1 ? "task" : "tasks";
  remainingTextEl.textContent = `${remainingCount} ${noun} remaining`;

  clearCompletedBtn.disabled = completedCount === 0;

  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

/**
 * Builds a single <li> task element using safe DOM manipulation and textContent.
 */
function createTaskElement(task) {
  const li = document.createElement("li");
  li.className = task.done ? "task-item is-done" : "task-item";
  li.dataset.id = task.id;

  const label = document.createElement("label");
  label.className = "task-toggle-wrap";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = task.done;
  checkbox.setAttribute(
    "aria-label",
    task.done ? `Mark "${task.text}" as incomplete` : `Mark "${task.text}" as completed`
  );

  const textSpan = document.createElement("span");
  textSpan.className = "task-text";
  textSpan.textContent = task.text;

  label.appendChild(checkbox);
  label.appendChild(textSpan);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "task-delete-btn";
  deleteBtn.setAttribute("aria-label", `Delete task "${task.text}"`);
  deleteBtn.title = "Delete task";

  /* Static decorative trash SVG icon */
  deleteBtn.innerHTML =
    '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="3 6 5 6 21 6"></polyline>' +
    '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>' +
    '<path d="M10 11v6"></path>' +
    '<path d="M14 11v6"></path>' +
    '<path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>' +
    "</svg>";

  li.appendChild(label);
  li.appendChild(deleteBtn);
  return li;
}

/**
 * Renders the filtered task list and summary metrics into the DOM.
 */
function render() {
  updateSummaryUI();

  const visibleTasks = getFilteredTasks();
  taskList.replaceChildren();

  if (visibleTasks.length === 0) {
    emptyState.hidden = false;

    if (tasks.length === 0) {
      emptyTitle.textContent = "No tasks yet";
      emptySubtitle.textContent = "Add your first task above to start tracking your day.";
    } else if (currentFilter === "active") {
      emptyTitle.textContent = "No active tasks";
      emptySubtitle.textContent = "Every task is completed! Switch to All or Done to review them.";
    } else {
      emptyTitle.textContent = "No completed tasks";
      emptySubtitle.textContent = "Check off a task to move it into your completed list.";
    }
    return;
  }

  emptyState.hidden = true;
  const fragment = document.createDocumentFragment();
  visibleTasks.forEach((task) => {
    fragment.appendChild(createTaskElement(task));
  });
  taskList.appendChild(fragment);
}

/**
 * Adds a new task after validating non-empty input, then saves and re-renders.
 */
function handleAddTask(event) {
  event.preventDefault();

  const trimmedText = taskInput.value.trim();
  if (!trimmedText) {
    taskInput.setAttribute("aria-invalid", "true");
    showFeedback("Please enter a task description before adding.", "error");
    taskInput.focus();
    return;
  }

  const newTask = {
    id: createTaskId(),
    text: trimmedText,
    done: false,
  };

  tasks.unshift(newTask);
  save();
  render();

  taskInput.value = "";
  taskInput.removeAttribute("aria-invalid");
  showFeedback("");
  taskInput.focus();
}

/**
 * Toggles the completed state of a task by ID.
 */
function toggleTask(taskId) {
  const target = tasks.find((task) => task.id === taskId);
  if (!target) return;

  target.done = !target.done;
  save();
  render();
}

/**
 * Deletes an individual task by ID.
 */
function deleteTask(taskId) {
  const previousLength = tasks.length;
  tasks = tasks.filter((task) => task.id !== taskId);

  if (tasks.length !== previousLength) {
    save();
    render();
  }
}

/**
 * Removes all completed tasks.
 */
function clearCompletedTasks() {
  const hasCompleted = tasks.some((task) => task.done);
  if (!hasCompleted) return;

  tasks = tasks.filter((task) => !task.done);
  save();
  render();
}

/* ==================== EVENT LISTENERS ==================== */

/* Form submit handles both clicking "Add Task" and pressing Enter */
taskForm.addEventListener("submit", handleAddTask);

/* Clear validation error state as soon as the user types */
taskInput.addEventListener("input", () => {
  if (taskInput.getAttribute("aria-invalid") === "true" && taskInput.value.trim()) {
    taskInput.removeAttribute("aria-invalid");
    showFeedback("");
  }
});

/* Event delegation for toggling task completion via checkbox */
taskList.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".task-checkbox");
  if (!checkbox) return;

  const taskItem = checkbox.closest(".task-item");
  if (taskItem && taskItem.dataset.id) {
    toggleTask(taskItem.dataset.id);
  }
});

/* Event delegation for deleting a task via delete button */
taskList.addEventListener("click", (event) => {
  const deleteBtn = event.target.closest(".task-delete-btn");
  if (!deleteBtn) return;

  const taskItem = deleteBtn.closest(".task-item");
  if (taskItem && taskItem.dataset.id) {
    deleteTask(taskItem.dataset.id);
  }
});

/* Event delegation for All / Active / Done filter buttons */
filterGroup.addEventListener("click", (event) => {
  const filterBtn = event.target.closest(".filter-btn");
  if (!filterBtn || !filterBtn.dataset.filter) return;

  currentFilter = filterBtn.dataset.filter;
  render();
});

/* Clear Completed button */
clearCompletedBtn.addEventListener("click", clearCompletedTasks);

/* Initial application bootstrap */
load();
render();
