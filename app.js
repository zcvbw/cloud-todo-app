import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const FIREBASE_VERSION = "11.0.2";
const DEMO_STORAGE_KEY = "cloud_todo_demo_items_v1";
const THEME_STORAGE_KEY = "cloud_todo_theme";

const state = {
  mode: "uninitialized", // "firebase" | "demo"
  user: null,
  todos: [],
  filter: "all", // "all" | "active" | "completed"
  category: "all",
  search: "",
  editingId: null,
  unsubscribeTodos: null,
  fb: null
};

// DOM 元素
const els = {
  setupBanner: document.getElementById("setupBanner"),
  openSetupGuideBtn: document.getElementById("openSetupGuideBtn"),
  setupModal: document.getElementById("setupModal"),
  closeSetupModalBtn: document.getElementById("closeSetupModalBtn"),
  authSection: document.getElementById("authSection"),
  appSection: document.getElementById("appSection"),
  googleLoginBtn: document.getElementById("googleLoginBtn"),
  emailAuthForm: document.getElementById("emailAuthForm"),
  emailRegisterBtn: document.getElementById("emailRegisterBtn"),
  authEmail: document.getElementById("authEmail"),
  authPassword: document.getElementById("authPassword"),
  authError: document.getElementById("authError"),
  demoModeBtn: document.getElementById("demoModeBtn"),
  syncStatus: document.getElementById("syncStatus"),
  syncText: document.getElementById("syncText"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  userDisplay: document.getElementById("userDisplay"),
  logoutBtn: document.getElementById("logoutBtn"),
  addTodoForm: document.getElementById("addTodoForm"),
  todoInput: document.getElementById("todoInput"),
  todoCategory: document.getElementById("todoCategory"),
  todoDueDate: document.getElementById("todoDueDate"),
  statsText: document.getElementById("statsText"),
  progressFill: document.getElementById("progressFill"),
  filterTabs: document.querySelectorAll(".filter-tab"),
  searchInput: document.getElementById("searchInput"),
  categoryChips: document.querySelectorAll(".chip"),
  todoList: document.getElementById("todoList"),
  emptyState: document.getElementById("emptyState"),
  emptyMessage: document.getElementById("emptyMessage"),
  remainingCount: document.getElementById("remainingCount"),
  clearCompletedBtn: document.getElementById("clearCompletedBtn")
};

// 主題初始化
function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  applyTheme(theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  els.themeToggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

function showAuthError(message) {
  els.authError.textContent = message;
  els.authError.classList.remove("hidden");
}

function clearAuthError() {
  els.authError.textContent = "";
  els.authError.classList.add("hidden");
}

function formatFirebaseError(err) {
  const code = err?.code || "";
  const map = {
    "auth/invalid-email": "Email 格式不正確。",
    "auth/user-not-found": "找不到此帳號，請先註冊。",
    "auth/wrong-password": "密碼錯誤，請再試一次。",
    "auth/invalid-credential": "Email 或密碼錯誤。",
    "auth/email-already-in-use": "此 Email 已經註冊過了，請直接登入。",
    "auth/weak-password": "密碼強度不足，請輸入至少 6 個字元。",
    "auth/popup-closed-by-user": "登入視窗已關閉。",
    "auth/operation-not-allowed": "請先到 Firebase Console 啟用此登入方式。"
  };
  return map[code] || `操作失敗：${err?.message || "未知錯誤"}`;
}

// 切換畫面
function showAuthScreen() {
  els.authSection.classList.remove("hidden");
  els.appSection.classList.add("hidden");
}

function showAppScreen() {
  els.authSection.classList.add("hidden");
  els.appSection.classList.remove("hidden");
}

function updateSyncIndicator() {
  if (state.mode === "demo") {
    els.syncStatus.classList.add("offline");
    els.syncText.textContent = "本機展示模式（僅存於此裝置）";
    return;
  }
  if (navigator.onLine) {
    els.syncStatus.classList.remove("offline");
    els.syncText.textContent = "雲端即時同步中";
  } else {
    els.syncStatus.classList.add("offline");
    els.syncText.textContent = "離線暫存中（連線後自動同步）";
  }
}

// 載入 Firebase SDK（僅在已設定時載入）
async function loadFirebaseSDK() {
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`)
  ]);

  const app = appMod.initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  const db = fsMod.initializeFirestore(app, {
    localCache: fsMod.persistentLocalCache({
      tabManager: fsMod.persistentMultipleTabManager()
    })
  });

  return { app, auth, db, authMod, fsMod };
}

// 資料存取抽象層（支援 Firebase 與 Demo 模式）
function loadDemoTodos() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // 忽略解析錯誤
  }
  const initial = [
    {
      id: crypto.randomUUID(),
      text: "點擊左側方框即可勾選完成",
      completed: false,
      category: "一般",
      dueDate: "",
      createdAt: Date.now()
    },
    {
      id: crypto.randomUUID(),
      text: "設定 firebase-config.js 後即可電腦與手機即時同步",
      completed: false,
      category: "重要",
      dueDate: "",
      createdAt: Date.now() - 1000
    }
  ];
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveDemoTodos(todos) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(todos));
}

function startDemoMode() {
  state.mode = "demo";
  state.user = { displayName: "展示訪客", email: "本機展示模式" };
  state.todos = loadDemoTodos();
  els.userDisplay.textContent = "展示訪客";
  els.logoutBtn.textContent = "返回登入";
  els.setupBanner.classList.remove("hidden");
  updateSyncIndicator();
  showAppScreen();
  renderTodos();
}

function subscribeFirebaseTodos(uid) {
  if (state.unsubscribeTodos) {
    state.unsubscribeTodos();
  }
  const { db, fsMod } = state.fb;
  const colRef = fsMod.collection(db, "users", uid, "todos");
  const q = fsMod.query(colRef, fsMod.orderBy("createdAt", "desc"));

  state.unsubscribeTodos = fsMod.onSnapshot(
    q,
    (snapshot) => {
      state.todos = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));
      renderTodos();
    },
    (err) => {
      console.error("Firestore 同步錯誤：", err);
      els.syncStatus.classList.add("offline");
      els.syncText.textContent = "同步權限錯誤，請檢查 Firestore 規則";
    }
  );
}

async function addTodo(text, category, dueDate) {
  const cleanText = text.trim();
  if (!cleanText) return;

  if (state.mode === "demo") {
    state.todos.unshift({
      id: crypto.randomUUID(),
      text: cleanText,
      completed: false,
      category,
      dueDate,
      createdAt: Date.now()
    });
    saveDemoTodos(state.todos);
    renderTodos();
    return;
  }

  const { db, fsMod } = state.fb;
  const colRef = fsMod.collection(db, "users", state.user.uid, "todos");
  await fsMod.addDoc(colRef, {
    text: cleanText,
    completed: false,
    category,
    dueDate: dueDate || "",
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
}

async function toggleTodo(id, completed) {
  if (state.mode === "demo") {
    state.todos = state.todos.map((t) => (t.id === id ? { ...t, completed } : t));
    saveDemoTodos(state.todos);
    renderTodos();
    return;
  }

  const { db, fsMod } = state.fb;
  const docRef = fsMod.doc(db, "users", state.user.uid, "todos", id);
  await fsMod.updateDoc(docRef, {
    completed,
    updatedAt: Date.now()
  });
}

async function updateTodoText(id, newText) {
  const clean = newText.trim();
  state.editingId = null;
  if (!clean) {
    renderTodos();
    return;
  }

  if (state.mode === "demo") {
    state.todos = state.todos.map((t) => (t.id === id ? { ...t, text: clean } : t));
    saveDemoTodos(state.todos);
    renderTodos();
    return;
  }

  const { db, fsMod } = state.fb;
  const docRef = fsMod.doc(db, "users", state.user.uid, "todos", id);
  await fsMod.updateDoc(docRef, {
    text: clean,
    updatedAt: Date.now()
  });
}

async function deleteTodo(id) {
  if (state.mode === "demo") {
    state.todos = state.todos.filter((t) => t.id !== id);
    saveDemoTodos(state.todos);
    renderTodos();
    return;
  }

  const { db, fsMod } = state.fb;
  const docRef = fsMod.doc(db, "users", state.user.uid, "todos", id);
  await fsMod.deleteDoc(docRef);
}

async function clearCompletedTodos() {
  const completedIds = state.todos.filter((t) => t.completed).map((t) => t.id);
  if (completedIds.length === 0) return;

  if (state.mode === "demo") {
    state.todos = state.todos.filter((t) => !t.completed);
    saveDemoTodos(state.todos);
    renderTodos();
    return;
  }

  const { db, fsMod } = state.fb;
  const batch = fsMod.writeBatch(db);
  for (const id of completedIds) {
    batch.delete(fsMod.doc(db, "users", state.user.uid, "todos", id));
  }
  await batch.commit();
}

// 渲染列表與統計
function getFilteredTodos() {
  const keyword = state.search.trim().toLowerCase();
  return state.todos.filter((todo) => {
    if (state.filter === "active" && todo.completed) return false;
    if (state.filter === "completed" && !todo.completed) return false;
    if (state.category !== "all" && todo.category !== state.category) return false;
    if (keyword && !todo.text.toLowerCase().includes(keyword)) return false;
    return true;
  });
}

function isOverdue(dueDate, completed) {
  if (!dueDate || completed) return false;
  const today = new Date().toISOString().slice(0, 10);
  return dueDate < today;
}

function renderTodos() {
  const total = state.todos.length;
  const completedCount = state.todos.filter((t) => t.completed).length;
  const remaining = total - completedCount;
  const percent = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  els.statsText.textContent = `已完成 ${completedCount} / ${total} 項`;
  els.progressFill.style.width = `${percent}%`;
  els.remainingCount.textContent = `剩餘 ${remaining} 項未完成`;
  els.clearCompletedBtn.style.visibility = completedCount > 0 ? "visible" : "hidden";

  const filtered = getFilteredTodos();
  els.todoList.innerHTML = "";

  if (filtered.length === 0) {
    els.emptyState.classList.remove("hidden");
    els.emptyMessage.textContent =
      total === 0
        ? "目前沒有待辦事項，在上方新增一筆吧！"
        : "沒有符合目前篩選條件的待辦事項。";
    return;
  }

  els.emptyState.classList.add("hidden");

  for (const todo of filtered) {
    const li = document.createElement("li");
    li.className = `todo-item${todo.completed ? " completed" : ""}`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = Boolean(todo.completed);
    checkbox.setAttribute("aria-label", `標記「${todo.text}」為${todo.completed ? "未完成" : "已完成"}`);
    checkbox.addEventListener("change", () => toggleTodo(todo.id, checkbox.checked));

    const body = document.createElement("div");
    body.className = "todo-body";

    if (state.editingId === todo.id) {
      const editInput = document.createElement("input");
      editInput.type = "text";
      editInput.className = "edit-input";
      editInput.value = todo.text;
      editInput.maxLength = 200;
      editInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          updateTodoText(todo.id, editInput.value);
        } else if (e.key === "Escape") {
          state.editingId = null;
          renderTodos();
        }
      });
      editInput.addEventListener("blur", () => updateTodoText(todo.id, editInput.value));
      body.appendChild(editInput);
      queueMicrotask(() => editInput.focus());
    } else {
      const textEl = document.createElement("div");
      textEl.className = "todo-text";
      textEl.textContent = todo.text;
      textEl.title = "點擊可編輯";
      textEl.addEventListener("dblclick", () => {
        state.editingId = todo.id;
        renderTodos();
      });
      body.appendChild(textEl);
    }

    const meta = document.createElement("div");
    meta.className = "todo-meta";
    if (todo.category) {
      const catBadge = document.createElement("span");
      catBadge.className = "badge";
      catBadge.textContent = todo.category;
      meta.appendChild(catBadge);
    }
    if (todo.dueDate) {
      const dateBadge = document.createElement("span");
      const overdue = isOverdue(todo.dueDate, todo.completed);
      dateBadge.className = `badge${overdue ? " overdue" : ""}`;
      dateBadge.textContent = overdue ? `⚠️ 已逾期 (${todo.dueDate})` : `📅 ${todo.dueDate}`;
      meta.appendChild(dateBadge);
    }
    if (meta.childElementCount > 0) {
      body.appendChild(meta);
    }

    const actions = document.createElement("div");
    actions.className = "todo-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "action-btn";
    editBtn.title = "編輯";
    editBtn.textContent = "✏️";
    editBtn.addEventListener("click", () => {
      state.editingId = todo.id;
      renderTodos();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "action-btn delete";
    deleteBtn.title = "刪除";
    deleteBtn.textContent = "🗑️";
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

    actions.append(editBtn, deleteBtn);
    li.append(checkbox, body, actions);
    els.todoList.appendChild(li);
  }
}

// 事件綁定
function bindEvents() {
  els.themeToggleBtn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  els.openSetupGuideBtn.addEventListener("click", (e) => {
    e.preventDefault();
    els.setupModal.classList.remove("hidden");
  });

  els.closeSetupModalBtn.addEventListener("click", () => {
    els.setupModal.classList.add("hidden");
  });

  els.setupModal.addEventListener("click", (e) => {
    if (e.target === els.setupModal) {
      els.setupModal.classList.add("hidden");
    }
  });

  els.demoModeBtn.addEventListener("click", () => {
    clearAuthError();
    startDemoMode();
  });

  els.googleLoginBtn.addEventListener("click", async () => {
    clearAuthError();
    if (!state.fb) {
      showAuthError("尚未設定 Firebase，請先點選下方「本機展示模式」試用，或依 README 填入設定。");
      return;
    }
    const { auth, authMod } = state.fb;
    const provider = new authMod.GoogleAuthProvider();
    try {
      await authMod.signInWithPopup(auth, provider);
    } catch (err) {
      if (err?.code === "auth/popup-blocked") {
        await authMod.signInWithRedirect(auth, provider);
      } else {
        showAuthError(formatFirebaseError(err));
      }
    }
  });

  els.emailAuthForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAuthError();
    if (!state.fb) {
      showAuthError("尚未設定 Firebase，請先使用「本機展示模式」或填入 firebase-config.js。");
      return;
    }
    const { auth, authMod } = state.fb;
    try {
      await authMod.signInWithEmailAndPassword(
        auth,
        els.authEmail.value.trim(),
        els.authPassword.value
      );
    } catch (err) {
      showAuthError(formatFirebaseError(err));
    }
  });

  els.emailRegisterBtn.addEventListener("click", async () => {
    clearAuthError();
    if (!state.fb) {
      showAuthError("尚未設定 Firebase，請先使用「本機展示模式」或填入 firebase-config.js。");
      return;
    }
    const email = els.authEmail.value.trim();
    const password = els.authPassword.value;
    if (!email || password.length < 6) {
      showAuthError("請輸入有效的 Email 與至少 6 碼的密碼。");
      return;
    }
    const { auth, authMod } = state.fb;
    try {
      await authMod.createUserWithEmailAndPassword(auth, email, password);
    } catch (err) {
      showAuthError(formatFirebaseError(err));
    }
  });

  els.logoutBtn.addEventListener("click", async () => {
    if (state.mode === "demo") {
      state.mode = "uninitialized";
      showAuthScreen();
      return;
    }
    if (state.unsubscribeTodos) {
      state.unsubscribeTodos();
      state.unsubscribeTodos = null;
    }
    await state.fb.authMod.signOut(state.fb.auth);
  });

  els.addTodoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = els.todoInput.value;
    const category = els.todoCategory.value;
    const dueDate = els.todoDueDate.value;
    els.todoInput.value = "";
    await addTodo(text, category, dueDate);
    els.todoInput.focus();
  });

  els.filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      els.filterTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.filter = tab.dataset.filter;
      renderTodos();
    });
  });

  els.categoryChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      els.categoryChips.forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      state.category = chip.dataset.category;
      renderTodos();
    });
  });

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    renderTodos();
  });

  els.clearCompletedBtn.addEventListener("click", clearCompletedTodos);

  window.addEventListener("online", updateSyncIndicator);
  window.addEventListener("offline", updateSyncIndicator);
}

// 啟動應用程式
async function bootstrap() {
  initTheme();
  bindEvents();

  if (!isFirebaseConfigured()) {
    els.setupBanner.classList.remove("hidden");
    showAuthScreen();
    return;
  }

  try {
    state.fb = await loadFirebaseSDK();
    state.mode = "firebase";
    const { auth, authMod } = state.fb;

    authMod.onAuthStateChanged(auth, (user) => {
      if (user) {
        state.user = user;
        els.userDisplay.textContent = user.displayName || user.email || "已登入";
        els.logoutBtn.textContent = "登出";
        els.setupBanner.classList.add("hidden");
        updateSyncIndicator();
        showAppScreen();
        subscribeFirebaseTodos(user.uid);
      } else {
        state.user = null;
        state.todos = [];
        if (state.unsubscribeTodos) {
          state.unsubscribeTodos();
          state.unsubscribeTodos = null;
        }
        showAuthScreen();
      }
    });
  } catch (err) {
    console.error("Firebase 初始化失敗：", err);
    showAuthError("Firebase 初始化失敗，請確認 firebase-config.js 設定是否正確。");
    showAuthScreen();
  }
}

bootstrap();
