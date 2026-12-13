// =====================================================================
// Goal Tracker — app logic
// =====================================================================
import * as F from "./firebase.js";

const auth = F.auth;
const db = F.db;

// ---------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const newId = () =>
  crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

const COLORS = ["#8b5cf6", "#3b82f6", "#06b6d4", "#14b8a6", "#22c55e", "#f59e0b", "#f97316", "#f43f5e", "#ec4899"];
const FX_COLORS = ["#fbbf24", "#f472b6", "#60a5fa", "#34d399", "#a78bfa"];

const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem("gt:" + k);
      return v == null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("gt:" + k, JSON.stringify(v));
    } catch {
      /* storage unavailable */
    }
  },
};

// Icons (Lucide-style paths)
const P = {
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  cols: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
  rows: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  notes: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
};
const icon = (n, s = 18, sw = 2) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

// Dates ---------------------------------------------------------------
const validDate = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
function parseDate(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function dueInfo(s) {
  const d = parseDate(s);
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  const diff = Math.round((d - today) / 864e5);
  const sameYear = d.getFullYear() === today.getFullYear();
  const short = d.toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
  let rel, cls;
  if (diff < -1) [rel, cls] = [`${-diff} days overdue`, "overdue"];
  else if (diff === -1) [rel, cls] = ["1 day overdue", "overdue"];
  else if (diff === 0) [rel, cls] = ["Due today", "today"];
  else if (diff === 1) [rel, cls] = ["Due tomorrow", "soon"];
  else if (diff <= 7) [rel, cls] = [`In ${diff} days`, "soon"];
  else [rel, cls] = [short, ""];
  const full = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return { rel, cls, diff, full, short };
}
function dueChip(s, muted = false) {
  const i = dueInfo(s);
  return `<span class="chip due ${muted ? "" : i.cls}" title="Due ${esc(i.full)}">${icon("calendar", 12)}${esc(i.rel)}</span>`;
}

// ---------------------------------------------------------------------
// State
// ---------------------------------------------------------------------
const state = {
  user: null,
  goals: [],
  layout: LS.get("layout", "vertical"),
  theme: document.documentElement.dataset.theme || "dark",
  unsub: null,
  firstData: true,
  needFit: true,
  pendingFocus: null,
};
const view = { x: 0, y: 0, k: 1 };
const MIN_K = 0.2;
const MAX_K = 2.5;
const drawer = { open: false, type: null, goalId: null, stepId: null };

const el = {
  splash: $("#splash"),
  setup: $("#setup"),
  auth: $("#auth"),
  app: $("#app"),
  viewport: $("#viewport"),
  world: $("#world"),
  empty: $("#empty"),
  drawer: $("#drawer"),
  upnext: $("#upnext"),
  upnextList: $("#upnext-list"),
  upnextBtn: $("#upnext-btn"),
  zoomPct: $("#zoom-pct"),
  toasts: $("#toasts"),
  modal: $("#modal"),
  fx: $("#fx"),
  seg: $("#layout-seg"),
  avatar: $("#avatar-btn"),
  menu: $("#user-menu"),
  stats: $("#stats"),
  hint: $("#hint"),
  authForm: $("#auth-form"),
  authMsg: $("#auth-msg"),
};

const getGoal = (id) => state.goals.find((g) => g.id === id);
const currentIndex = (g) => g.steps.findIndex((s) => !s.done);
function progress(g) {
  const n = g.steps.length;
  const d = g.steps.filter((s) => s.done).length;
  return { n, d, pct: n ? d / n : 0 };
}
const isComplete = (g) => g.steps.length > 0 && g.steps.every((s) => s.done);
const goalRef = (id) => F.doc(db, "users", state.user.uid, "goals", id);

function normalize(id, d) {
  const color =
    typeof d.color === "string" && /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : COLORS[0];
  return {
    id,
    title: String(d.title || "Untitled goal"),
    color,
    deadline: validDate(d.deadline),
    notes: typeof d.notes === "string" ? d.notes : "",
    order: typeof d.order === "number" ? d.order : 0,
    steps: Array.isArray(d.steps)
      ? d.steps.filter(Boolean).map((s, i) => ({
          id: String(s.id || `${id}-${i}`),
          title: String(s.title || "Untitled step"),
          done: !!s.done,
          doneAt: typeof s.doneAt === "number" ? s.doneAt : null,
          deadline: validDate(s.deadline),
          notes: typeof s.notes === "string" ? s.notes : "",
        }))
      : [],
  };
}

// ---------------------------------------------------------------------
// Screens & boot
// ---------------------------------------------------------------------
function show(name) {
  for (const s of ["splash", "setup", "auth", "app"]) el[s].hidden = s !== name;
}

function fillStaticIcons() {
  $("#empty [data-cmd=new-goal]").innerHTML = `${icon("plus", 18)} Create a goal`;
  el.seg.querySelector("[data-layout=vertical]").innerHTML = `${icon("cols", 17)}<span class="lbl">Vertical</span>`;
  el.seg.querySelector("[data-layout=horizontal]").innerHTML = `${icon("rows", 17)}<span class="lbl">Horizontal</span>`;
  el.upnextBtn.innerHTML = `${icon("target", 17)}<span class="lbl">Up next</span>`;
  $(".topbar [data-cmd=new-goal]").innerHTML = `${icon("plus", 17)}<span class="lbl">New goal</span>`;
  $(".panel-head [data-cmd=toggle-upnext]").innerHTML = icon("x", 18);
  $(".zoom [data-cmd=zoom-out]").innerHTML = icon("minus", 18);
  $(".zoom [data-cmd=zoom-in]").innerHTML = icon("plus", 18);
  $(".zoom [data-cmd=fit]").innerHTML = icon("fit", 17);
}

function boot() {
  fillStaticIcons();
  setLayout(state.layout, { persist: false, refit: false });
  toggleUpNext(LS.get("upnext", innerWidth > 1100), false);
  if (LS.get("hintSeen", false)) el.hint.classList.add("gone");
  else setTimeout(dismissHint, 9000);
  applyView();
  wireAuthUI();
  wireCanvas();
  wireChrome();
  wireDrawer();

  if (!F.config) {
    show("setup");
    return;
  }
  F.getRedirectResult(auth).catch(showAuthError);
  F.onAuthStateChanged(auth, onUser);
}

function onUser(user) {
  if (user) {
    state.user = user;
    show("app");
    setupUserUI();
    const saved = LS.get(viewKey(), null);
    if (saved && Number.isFinite(saved.k)) {
      Object.assign(view, saved);
      applyView();
      state.needFit = false;
    } else state.needFit = true;
    startListening();
    loadPrefs();
  } else {
    stopListening();
    resetWorld();
    state.user = null;
    setAuthMode("signin");
    show("auth");
  }
}

// ---------------------------------------------------------------------
// Auth UI
// ---------------------------------------------------------------------
const AUTH_ERRORS = {
  "auth/invalid-email": "That email address doesn't look right.",
  "auth/missing-email": "Please enter your email.",
  "auth/missing-password": "Please enter your password.",
  "auth/user-not-found": "No account found with that email.",
  "auth/wrong-password": "Incorrect email or password.",
  "auth/invalid-credential": "Incorrect email or password.",
  "auth/invalid-login-credentials": "Incorrect email or password.",
  "auth/email-already-in-use": "An account with this email already exists — try signing in.",
  "auth/weak-password": "Password should be at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
  "auth/network-request-failed": "Network error — check your connection.",
  "auth/operation-not-allowed": "This sign-in method isn't enabled in Firebase Authentication.",
  "auth/unauthorized-domain":
    "This domain isn't authorized. Add it in Firebase → Authentication → Settings → Authorized domains.",
  "auth/account-exists-with-different-credential":
    "An account already exists with this email using a different sign-in method.",
  "auth/invalid-oauth-client-id": "Apple sign-in isn't fully configured in Firebase yet.",
  "auth/invalid-oauth-provider": "This sign-in provider isn't configured correctly.",
};
const SILENT_AUTH = new Set(["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"]);

let authMode = "signin";
function setAuthMode(m) {
  authMode = m;
  el.authForm.dataset.mode = m;
  $(".auth-card").classList.toggle("reset", m === "reset");
  const copy = {
    signin: ["Welcome back", "Sign in to see where you are on every goal.", "Sign in"],
    signup: ["Create your account", "Start mapping your goals, one step at a time.", "Create account"],
    reset: ["Reset password", "We'll email you a link to set a new password.", "Send reset link"],
  }[m];
  $("#auth-title").textContent = copy[0];
  $("#auth-sub").textContent = copy[1];
  $("#auth-submit").innerHTML = `<span>${copy[2]}</span>`;
  const pw = el.authForm.elements.password;
  pw.disabled = m === "reset";
  pw.autocomplete = m === "signup" ? "new-password" : "current-password";
  el.authForm.elements.name.disabled = m !== "signup";
  el.authMsg.hidden = true;
}

function authMessage(text, ok = false) {
  el.authMsg.textContent = text;
  el.authMsg.classList.toggle("ok", ok);
  el.authMsg.hidden = false;
  // restart animation
  el.authMsg.style.animation = "none";
  void el.authMsg.offsetWidth;
  el.authMsg.style.animation = "";
}

function showAuthError(e) {
  if (!e || SILENT_AUTH.has(e.code)) return;
  console.error(e);
  if (state.user) toast(AUTH_ERRORS[e.code] || e.message, { error: true });
  else authMessage(AUTH_ERRORS[e.code] || "Something went wrong. Please try again.");
}

function setBusy(btn, busy) {
  btn.disabled = busy;
  if (busy) {
    btn.dataset.html = btn.innerHTML;
    btn.innerHTML = '<span class="spinner"></span>';
  } else if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
}

function wireAuthUI() {
  document.querySelectorAll("[data-auth-mode]").forEach((b) =>
    b.addEventListener("click", () => setAuthMode(b.dataset.authMode))
  );

  el.authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = el.authForm.elements;
    const email = f.email.value.trim();
    const password = f.password.value;
    const btn = $("#auth-submit");
    if (!email) return authMessage("Please enter your email.");
    if (authMode !== "reset" && password.length < 6) return authMessage("Password should be at least 6 characters.");
    setBusy(btn, true);
    try {
      if (authMode === "signin") {
        await F.signInWithEmailAndPassword(auth, email, password);
      } else if (authMode === "signup") {
        const cred = await F.createUserWithEmailAndPassword(auth, email, password);
        const name = f.name.value.trim();
        if (name) {
          await F.updateProfile(cred.user, { displayName: name });
          setupUserUI();
        }
      } else {
        await F.sendPasswordResetEmail(auth, email);
        authMessage("Check your inbox for a reset link.", true);
      }
    } catch (err) {
      showAuthError(err);
    } finally {
      setBusy(btn, false);
    }
  });

  document.querySelectorAll("[data-provider]").forEach((b) =>
    b.addEventListener("click", async () => {
      let provider;
      if (b.dataset.provider === "google") {
        provider = new F.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
      } else {
        provider = new F.OAuthProvider("apple.com");
        provider.addScope("email");
        provider.addScope("name");
      }
      try {
        await F.signInWithPopup(auth, provider);
      } catch (err) {
        if (["auth/popup-blocked", "auth/operation-not-supported-in-this-environment"].includes(err.code)) {
          return F.signInWithRedirect(auth, provider);
        }
        showAuthError(err);
      }
    })
  );
}

function setupUserUI() {
  const u = auth.currentUser || state.user;
  if (!u) return;
  const initial = (u.displayName || u.email || "?").trim().charAt(0).toUpperCase();
  el.avatar.innerHTML = u.photoURL
    ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">`
    : esc(initial);
  el.avatar.title = u.displayName || u.email || "Account";
  renderMenu();
}

function renderMenu() {
  const u = auth.currentUser || state.user;
  if (!u) return;
  const dark = state.theme === "dark";
  el.menu.innerHTML = `
    <div class="menu-user"><b>${esc(u.displayName || "Signed in")}</b><span>${esc(u.email || "")}</span></div>
    <button class="menu-item" data-cmd="theme" role="menuitem">${icon(dark ? "sun" : "moon", 17)} ${dark ? "Light" : "Dark"} mode</button>
    <button class="menu-item" data-cmd="fit" role="menuitem">${icon("fit", 17)} Fit to screen <kbd>F</kbd></button>
    <button class="menu-item" data-cmd="layout-toggle" role="menuitem">${icon(state.layout === "vertical" ? "rows" : "cols", 17)} Switch layout <kbd>L</kbd></button>
    <button class="menu-item danger" data-cmd="signout" role="menuitem">${icon("logout", 17)} Sign out</button>`;
}

function toggleMenu(force) {
  const open = force ?? el.menu.hidden;
  if (open) renderMenu();
  el.menu.hidden = !open;
  el.avatar.setAttribute("aria-expanded", String(open));
}
const closeMenu = () => toggleMenu(false);

function applyTheme(t) {
  state.theme = t;
  document.documentElement.dataset.theme = t;
  LS.set("theme", t);
  $('meta[name="theme-color"]').content = t === "dark" ? "#0a0c11" : "#f4f5f9";
  renderMenu();
}

// ---------------------------------------------------------------------
// Firestore
// ---------------------------------------------------------------------
function startListening() {
  stopListening();
  const q = F.query(F.collection(db, "users", state.user.uid, "goals"), F.orderBy("order"));
  state.unsub = F.onSnapshot(
    q,
    (snap) => {
      state.goals = snap.docs.map((d) => normalize(d.id, d.data()));
      scheduleRender();
    },
    (err) => {
      console.error(err);
      toast(
        err.code === "permission-denied"
          ? "Can't read your goals — deploy the Firestore rules (see README)."
          : "Couldn't load goals: " + err.message,
        { error: true, duration: 8000 }
      );
    }
  );
}
function stopListening() {
  state.unsub?.();
  state.unsub = null;
}

function loadPrefs() {
  F.getDoc(F.doc(db, "users", state.user.uid))
    .then((snap) => {
      const p = snap.exists() ? snap.data() : null;
      if (p?.layout && p.layout !== state.layout) setLayout(p.layout, { persist: false });
    })
    .catch(() => {});
}

function onWriteError(e) {
  console.error(e);
  toast(
    e.code === "permission-denied"
      ? "Couldn't save — permission denied. Did you deploy the Firestore rules?"
      : "Couldn't save changes: " + e.message,
    { error: true, duration: 7000 }
  );
}

// Optimistically patch local state, re-render, and persist.
function write(goalId, patch) {
  const g = getGoal(goalId);
  if (!g) return;
  Object.assign(g, patch);
  scheduleRender();
  setSaveState("saved");
  return F.updateDoc(goalRef(goalId), { ...patch, updatedAt: F.serverTimestamp() }).catch(onWriteError);
}

function createGoal({ title, deadline, color, notes, steps }) {
  const ref = F.doc(F.collection(db, "users", state.user.uid, "goals"));
  const order = state.goals.reduce((m, g) => Math.max(m, g.order || 0), 0) + 1;
  state.pendingFocus = ref.id;
  F.setDoc(ref, {
    title,
    deadline: deadline || null,
    color,
    notes: notes || "",
    steps,
    order,
    createdAt: F.serverTimestamp(),
    updatedAt: F.serverTimestamp(),
  }).catch(onWriteError);
}

function toggleStep(goalId, stepId, originEl) {
  const g = getGoal(goalId);
  const s = g?.steps.find((x) => x.id === stepId);
  if (!s) return;
  const done = !s.done;
  if (done && originEl) {
    const r = originEl.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, g.color);
  }
  const steps = g.steps.map((x) => (x.id === stepId ? { ...x, done, doneAt: done ? Date.now() : null } : x));
  write(goalId, { steps });
  if (done) {
    if (steps.every((x) => x.done)) {
      celebrate(g.color);
      toast(`Goal achieved: ${g.title}`, { iconName: "trophy", duration: 5500 });
    } else {
      const nxt = steps.find((x) => !x.done);
      toast(`Nice! Up next: ${nxt.title}`, { action: "Undo", onAction: () => toggleStep(goalId, stepId) });
    }
  }
}

function moveStep(goalId, stepId, dir) {
  const g = getGoal(goalId);
  if (!g) return;
  const i = g.steps.findIndex((s) => s.id === stepId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= g.steps.length) return;
  const steps = [...g.steps];
  [steps[i], steps[j]] = [steps[j], steps[i]];
  write(goalId, { steps });
}

function addStep(goalId, title) {
  const g = getGoal(goalId);
  if (!g || !title.trim()) return;
  const step = { id: newId(), title: title.trim(), done: false, doneAt: null, deadline: null, notes: "" };
  write(goalId, { steps: [...g.steps, step] });
}

function deleteStep(goalId, stepId) {
  const g = getGoal(goalId);
  if (!g) return;
  const idx = g.steps.findIndex((s) => s.id === stepId);
  if (idx < 0) return;
  const removed = g.steps[idx];
  write(goalId, { steps: g.steps.filter((s) => s.id !== stepId) });
  if (drawer.open && drawer.type === "step" && drawer.stepId === stepId) openDrawer("goal", goalId);
  toast("Step deleted", {
    iconName: "trash",
    action: "Undo",
    onAction: () => {
      const g2 = getGoal(goalId);
      if (!g2) return;
      const steps = [...g2.steps];
      steps.splice(Math.min(idx, steps.length), 0, removed);
      write(goalId, { steps });
    },
  });
}

function moveGoal(goalId, dir) {
  const goals = [...state.goals].sort((a, b) => a.order - b.order);
  const i = goals.findIndex((g) => g.id === goalId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= goals.length) return;
  const a = goals[i];
  const b = goals[j];
  let oa = a.order;
  let ob = b.order;
  if (oa === ob) ob = oa + dir;
  a.order = ob;
  b.order = oa;
  state.goals.sort((x, y) => x.order - y.order);
  scheduleRender();
  const batch = F.writeBatch(db);
  batch.update(goalRef(a.id), { order: a.order });
  batch.update(goalRef(b.id), { order: b.order });
  batch.commit().catch(onWriteError);
}

async function deleteGoal(g) {
  const ok = await confirmDialog({
    title: "Delete this goal?",
    message: `“${g.title}” and its ${g.steps.length} step${g.steps.length === 1 ? "" : "s"} will be permanently deleted.`,
    confirm: "Delete goal",
  });
  if (!ok) return;
  closeDrawer();
  state.goals = state.goals.filter((x) => x.id !== g.id);
  scheduleRender();
  F.deleteDoc(goalRef(g.id)).catch(onWriteError);
  toast("Goal deleted", { iconName: "trash" });
}

// ---------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------
let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    renderAll();
  });
}

function renderAll() {
  if (!state.user) return;
  renderWorld();
  renderUpNext();
  renderStats();
  refreshDrawer();
  if (state.firstData) {
    state.firstData = false;
    // Fit if there's no saved camera, or the saved one shows nothing (e.g. window resized).
    if (state.needFit || !anyLaneVisible()) fitView(false);
  }
  if (state.pendingFocus) {
    const L = lanes.get(state.pendingFocus);
    if (L) {
      state.pendingFocus = null;
      setTimeout(() => {
        frameLane(L.el);
        (L.el.querySelector(".node.current") || L.el.querySelector(".goal-card")).classList.add("flash");
      }, 150);
    }
  }
}

function anyLaneVisible() {
  const s = safeRect();
  return [...lanes.values()].some(({ el: n }) => {
    const r = n.getBoundingClientRect();
    return r.right > s.l && r.left < s.r && r.bottom > s.t && r.top < s.b;
  });
}

// Bring a whole lane into view (zooming out a little if needed).
function frameLane(lane) {
  const s = safeRect();
  const w = lane.offsetWidth;
  const h = lane.offsetHeight;
  const k = clamp(Math.min((s.w - 80) / w, (s.h - 80) / h, Math.max(view.k, 0.8)), 0.45, 1.2);
  const r = lane.getBoundingClientRect();
  const lx = (r.left - view.x) / view.k;
  const ly = (r.top - view.y) / view.k;
  const x = w * k > s.w - 80 ? s.l + 40 - lx * k : s.l + (s.w - w * k) / 2 - lx * k;
  const y = h * k > s.h - 80 ? s.t + 40 - ly * k : s.t + (s.h - h * k) / 2 - ly * k;
  animateView({ x, y, k });
}

const lanes = new Map(); // goalId -> { el, items, track, fill, html, pct }
const seen = new Set();
const prevStatus = new Map();
const RING_C = 2 * Math.PI * 18;

function resetWorld() {
  lanes.clear();
  seen.clear();
  prevStatus.clear();
  el.world.innerHTML = "";
  state.goals = [];
  state.firstData = true;
  closeDrawer();
  el.empty.hidden = true;
  el.upnextList.innerHTML = "";
  el.stats.innerHTML = "";
}

function createLane(id) {
  const lane = document.createElement("section");
  lane.className = "lane";
  lane.dataset.goal = id;
  lane.innerHTML = '<div class="track"><div class="fill"></div></div><div class="lane-items"></div>';
  return { el: lane, track: lane.firstChild, fill: lane.firstChild.firstChild, items: lane.lastChild, html: "", pct: 0, fresh: true };
}

function ring(p) {
  return `<div class="ring" aria-hidden="true"><svg width="44" height="44" viewBox="0 0 44 44"><circle class="bg" cx="22" cy="22" r="18"/><circle class="fg" cx="22" cy="22" r="18" stroke-dasharray="${RING_C}" style="stroke-dashoffset:${RING_C * (1 - p)}"/></svg><b>${Math.round(p * 100)}%</b></div>`;
}

function laneHTML(g) {
  const ci = currentIndex(g);
  const { n, d, pct } = progress(g);
  const complete = n > 0 && d === n;
  const card = `
    <div class="goal-card" data-key="g:${g.id}" data-action="open-goal" role="button" tabindex="0" aria-label="Goal: ${esc(g.title)}">
      <div class="gc-head">
        <div>
          <span class="gc-badge">${complete ? icon("trophy", 13) + "Completed" : "Goal"}</span>
          <h3 class="gc-title">${esc(g.title)}</h3>
        </div>
        ${ring(pct)}
      </div>
      <div class="gc-meta">${g.deadline ? dueChip(g.deadline, complete) : ""}<span class="muted">${n ? `${d} of ${n} steps` : "No steps yet"}</span></div>
      ${g.notes ? `<p class="gc-notes">${esc(g.notes)}</p>` : ""}
    </div>`;
  const steps = g.steps.map((s, i) => nodeHTML(g, s, i, ci, n)).join("");
  const add = `
    <div class="node add" data-key="a:${g.id}">
      <button class="dot" data-action="add-step" aria-label="Add a step to ${esc(g.title)}">${icon("plus", 16)}</button>
      <div class="label" data-action="add-step" role="button" tabindex="0">Add step</div>
    </div>`;
  return `${card}<div class="steps">${steps}${add}</div>`;
}

function nodeHTML(g, s, i, ci, n) {
  const key = `data-key="s:${s.id}" data-step="${s.id}"`;
  const due = s.deadline && !s.done ? dueChip(s.deadline) : "";
  if (i === ci) {
    return `
      <div class="node current" ${key}>
        <button class="dot" data-action="toggle" title="Mark as done" aria-label="Mark “${esc(s.title)}” as done"><span class="num">${i + 1}</span><span class="ck">${icon("check", 18, 3)}</span></button>
        <div class="cur-body" data-action="open-step" role="button" tabindex="0">
          <span class="eyebrow">You are here · ${i + 1} of ${n}</span>
          <span class="t">${esc(s.title)}</span>
          ${s.notes ? `<span class="cur-notes">${esc(s.notes)}</span>` : ""}
          <span class="cur-meta">${due}<button class="done-btn" data-action="toggle">${icon("check", 14, 3)} Done</button></span>
        </div>
      </div>`;
  }
  const st = s.done ? "done" : "todo";
  return `
    <div class="node ${st}" ${key}>
      <button class="dot" data-action="toggle" title="${s.done ? "Mark as not done" : "Mark as done"}" aria-label="${s.done ? "Mark as not done" : "Mark as done"}: ${esc(s.title)}"><span class="num">${i + 1}</span><span class="ck">${icon("check", 16, 3)}</span></button>
      <div class="label" data-action="open-step" role="button" tabindex="0"><span class="t">${esc(s.title)}</span>${due}</div>
    </div>`;
}

function renderWorld() {
  const prev = captureRects();
  el.world.className = `world layout-${state.layout}`;
  const ids = new Set(state.goals.map((g) => g.id));
  for (const [id, L] of lanes) {
    if (!ids.has(id)) {
      L.el.remove();
      lanes.delete(id);
    }
  }
  state.goals.forEach((g, idx) => {
    let L = lanes.get(g.id);
    if (!L) {
      L = createLane(g.id);
      lanes.set(g.id, L);
    }
    L.el.style.setProperty("--c", g.color);
    L.el.classList.toggle("complete", isComplete(g));
    const html = laneHTML(g);
    if (html !== L.html) {
      L.items.innerHTML = html;
      L.html = html;
      const { pct } = progress(g);
      if (pct !== L.pct) {
        // animate the progress ring from its previous value
        const fg = L.items.querySelector(".ring .fg");
        fg.style.strokeDashoffset = RING_C * (1 - L.pct);
        getComputedStyle(fg).strokeDashoffset;
        fg.style.strokeDashoffset = RING_C * (1 - pct);
        L.pct = pct;
      }
    }
    if (el.world.children[idx] !== L.el) el.world.insertBefore(L.el, el.world.children[idx] || null);
  });
  el.empty.hidden = state.goals.length > 0;
  applySelection();
  updateTracks();
  playFlip(prev);
  markStatusChanges();
}

function captureRects() {
  const m = new Map();
  el.world.querySelectorAll("[data-key]").forEach((n) => m.set(n.dataset.key, n.getBoundingClientRect()));
  return m;
}

function playFlip(prev) {
  if (reduceMotion.matches) {
    el.world.querySelectorAll("[data-key]").forEach((n) => seen.add(n.dataset.key));
    return;
  }
  let enter = 0;
  const k = view.k;
  el.world.querySelectorAll("[data-key]").forEach((n) => {
    const key = n.dataset.key;
    const r0 = prev.get(key);
    if (r0) {
      const r1 = n.getBoundingClientRect();
      const dx = (r0.left - r1.left) / k;
      const dy = (r0.top - r1.top) / k;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
          duration: 600,
          easing: "cubic-bezier(.2,.8,.2,1)",
        });
      }
    } else if (!seen.has(key)) {
      n.animate(
        [
          { opacity: 0, transform: "translateY(16px) scale(.8)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 560, delay: Math.min(enter++ * 45, 900), easing: "cubic-bezier(.34,1.4,.64,1)", fill: "backwards" }
      );
    }
    seen.add(key);
  });
}

function markStatusChanges() {
  for (const g of state.goals) {
    const ci = currentIndex(g);
    g.steps.forEach((s, i) => {
      const st = s.done ? "done" : i === ci ? "current" : "todo";
      const p = prevStatus.get(s.id);
      if (p && p !== st && !reduceMotion.matches) {
        const node = el.world.querySelector(`[data-key="s:${s.id}"]`);
        if (node && st === "done") {
          node.querySelector(".dot").animate(
            [{ transform: "scale(.4)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }],
            { duration: 550, easing: "cubic-bezier(.34,1.56,.64,1)" }
          );
        } else if (node && st === "current") {
          node.animate([{ opacity: 0.3, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0)" }], {
            duration: 550,
            easing: "ease-out",
          });
        }
      }
      prevStatus.set(s.id, st);
    });
  }
}

// Layout box of `node` relative to `ancestor`, ignoring CSS transforms
// (so in-flight FLIP animations and the camera zoom don't skew it).
function boxIn(node, ancestor) {
  let x = 0;
  let y = 0;
  let n = node;
  while (n && n !== ancestor) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  const w = node.offsetWidth;
  const h = node.offsetHeight;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2, right: x + w, bottom: y + h };
}

// Position the connecting line and its progress fill for each lane.
function updateTracks() {
  const vert = state.layout === "vertical";
  const W = 3;
  for (const g of state.goals) {
    const L = lanes.get(g.id);
    if (!L) continue;
    const card = boxIn(L.items.querySelector(".goal-card"), L.el);
    const dots = L.items.querySelectorAll(".node .dot");
    const last = boxIn(dots[dots.length - 1], L.el);
    const ci = currentIndex(g);
    const tgtEl = ci >= 0 ? dots[ci] : g.steps.length ? dots[g.steps.length - 1] : null;
    const tgt = tgtEl ? boxIn(tgtEl, L.el) : null;
    const T = L.track.style;
    const Fs = L.fill.style;
    if (L.fresh) T.transition = "none";
    if (vert) {
      const y0 = card.bottom;
      T.left = last.cx - W / 2 + "px";
      T.top = y0 + "px";
      T.width = W + "px";
      T.height = Math.max(0, last.cy - y0) + "px";
      Fs.width = "100%";
      Fs.height = tgt ? Math.max(0, tgt.cy - y0) + "px" : "0px";
    } else {
      const x0 = card.right;
      T.top = last.cy - W / 2 + "px";
      T.left = x0 + "px";
      T.height = W + "px";
      T.width = Math.max(0, last.cx - x0) + "px";
      Fs.height = "100%";
      Fs.width = tgt ? Math.max(0, tgt.cx - x0) + "px" : "0px";
    }
    if (L.fresh) {
      L.track.offsetWidth;
      T.transition = "";
      L.fresh = false;
    }
  }
}

function applySelection() {
  el.world.querySelectorAll(".selected").forEach((n) => n.classList.remove("selected"));
  if (!drawer.open) return;
  const key = drawer.type === "step" ? `s:${drawer.stepId}` : `g:${drawer.goalId}`;
  el.world.querySelector(`[data-key="${key}"]`)?.classList.add("selected");
}

function renderUpNext() {
  const active = [];
  const done = [];
  const empty = [];
  for (const g of state.goals) {
    const ci = currentIndex(g);
    if (!g.steps.length) empty.push(g);
    else if (ci === -1) done.push(g);
    else active.push({ g, s: g.steps[ci], i: ci });
  }
  const dueKey = (x) => x.s.deadline || x.g.deadline || "9999-12-31";
  active.sort((a, b) => dueKey(a).localeCompare(dueKey(b)));

  let html = "";
  let j = 0;
  if (!state.goals.length) {
    html = `<div class="un-empty">Nothing here yet. Create a goal and the step you're on will show up here.</div>`;
  }
  if (active.length) {
    html += `<div class="un-section">Do next</div>`;
    html += active
      .map((x) => {
        const { n, pct } = progress(x.g);
        const due = x.s.deadline ? dueChip(x.s.deadline) : x.g.deadline ? dueChip(x.g.deadline) : "";
        return `<button class="un-item" style="--c:${x.g.color};animation-delay:${j++ * 40}ms" data-un-goal="${x.g.id}" data-un-step="${x.s.id}">
          <span class="un-dot"></span>
          <span class="un-body">
            <span class="un-goal">${esc(x.g.title)} · Step ${x.i + 1}/${n}</span>
            <span class="un-step">${esc(x.s.title)}</span>
            ${due ? `<span>${due}</span>` : ""}
            <span class="un-bar"><i style="width:${pct * 100}%"></i></span>
          </span>
        </button>`;
      })
      .join("");
  }
  if (empty.length) {
    html += `<div class="un-section">Needs steps</div>`;
    html += empty
      .map(
        (g) => `<button class="un-item" style="--c:${g.color};animation-delay:${j++ * 40}ms" data-un-goal="${g.id}">
          <span class="un-dot"></span>
          <span class="un-body"><span class="un-step">${esc(g.title)}</span><span class="un-goal">Add the first step →</span></span>
        </button>`
      )
      .join("");
  }
  if (done.length) {
    html += `<div class="un-section">Completed</div>`;
    html += done
      .map(
        (g) => `<button class="un-item complete" style="--c:${g.color};animation-delay:${j++ * 40}ms" data-un-goal="${g.id}">
          <span class="un-dot"></span>
          <span class="un-body"><span class="un-step">${esc(g.title)}</span><span class="un-goal">All ${g.steps.length} steps done</span></span>
        </button>`
      )
      .join("");
  }
  if (el.upnextList.dataset.html !== html) {
    el.upnextList.innerHTML = html;
    el.upnextList.dataset.html = html;
  }
}

function renderStats() {
  const total = state.goals.length;
  if (!total) {
    el.stats.innerHTML = "";
    return;
  }
  const complete = state.goals.filter(isComplete).length;
  let overdue = 0;
  for (const g of state.goals) {
    for (const s of g.steps) if (!s.done && s.deadline && dueInfo(s.deadline).diff < 0) overdue++;
    if (!isComplete(g) && g.deadline && dueInfo(g.deadline).diff < 0) overdue++;
  }
  el.stats.innerHTML = `<b>${total - complete}</b> active · <b>${complete}</b> completed${
    overdue ? ` · <span class="warn">${overdue} overdue</span>` : ""
  }`;
}

// ---------------------------------------------------------------------
// Camera (pan & zoom)
// ---------------------------------------------------------------------
const viewKey = () => `view:${state.user?.uid || "anon"}:${state.layout}`;
let saveViewTimer = 0;

function applyView() {
  el.world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`;
  const g = 24 * view.k * (view.k < 0.5 ? 2 : 1);
  el.viewport.style.backgroundSize = `${g}px ${g}px`;
  el.viewport.style.backgroundPosition = `${view.x}px ${view.y}px`;
  el.zoomPct.textContent = Math.round(view.k * 100) + "%";
  clearTimeout(saveViewTimer);
  saveViewTimer = setTimeout(() => state.user && LS.set(viewKey(), { x: view.x, y: view.y, k: view.k }), 300);
}

function zoomAt(cx, cy, nk) {
  nk = clamp(nk, MIN_K, MAX_K);
  const f = nk / view.k;
  view.x = cx - (cx - view.x) * f;
  view.y = cy - (cy - view.y) * f;
  view.k = nk;
  applyView();
}

let camAnim = 0;
function animateView(t, dur = 650) {
  cancelAnimationFrame(camAnim);
  if (reduceMotion.matches) {
    Object.assign(view, t);
    applyView();
    return;
  }
  const s = { ...view };
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 4);
    view.x = s.x + (t.x - s.x) * e;
    view.y = s.y + (t.y - s.y) * e;
    view.k = s.k + (t.k - s.k) * e;
    applyView();
    if (p < 1) camAnim = requestAnimationFrame(tick);
  };
  camAnim = requestAnimationFrame(tick);
}

// Visible area not covered by floating panels.
function safeRect() {
  const W = innerWidth;
  const H = innerHeight;
  const mobile = W <= 700;
  let l = 0;
  let r = W;
  let b = H;
  const t = mobile ? 66 : 80;
  if (!mobile) {
    if (el.upnext.classList.contains("open")) l = 344;
    if (drawer.open) r = W - 436;
  } else if (drawer.open) b = H - el.drawer.offsetHeight;
  return { l, t, r, b, w: Math.max(100, r - l), h: Math.max(100, b - t) };
}

function fitView(animate = true) {
  const w = el.world.offsetWidth;
  const h = el.world.offsetHeight;
  if (!w || !h) return;
  const s = safeRect();
  const pad = 16;
  const k = clamp(Math.min((s.w - pad * 2) / w, (s.h - pad * 2) / h, 1), 0.4, 1);
  const x = w * k > s.w ? s.l : s.l + (s.w - w * k) / 2;
  const y = h * k > s.h ? s.t : s.t + (s.h - h * k) / 2;
  const t = { x, y, k };
  if (animate) animateView(t);
  else {
    Object.assign(view, t);
    applyView();
  }
}

function zoomBy(f) {
  const s = safeRect();
  const cx = s.l + s.w / 2;
  const cy = s.t + s.h / 2;
  const nk = clamp(view.k * f, MIN_K, MAX_K);
  const r = nk / view.k;
  animateView({ x: cx - (cx - view.x) * r, y: cy - (cy - view.y) * r, k: nk }, 320);
}

function focusOn(node, { k } = {}) {
  if (!node) return;
  const r = node.getBoundingClientRect();
  const wx = (r.left + r.width / 2 - view.x) / view.k;
  const wy = (r.top + r.height / 2 - view.y) / view.k;
  const nk = clamp(k ?? Math.max(view.k, 0.9), MIN_K, 1.4);
  const s = safeRect();
  animateView({ x: s.l + s.w / 2 - wx * nk, y: s.t + s.h / 2 - wy * nk, k: nk });
}

function ensureVisible(node) {
  if (!node) return;
  const r = node.getBoundingClientRect();
  const s = safeRect();
  const m = 28;
  let dx = 0;
  let dy = 0;
  if (r.left < s.l + m || r.width > s.w - 2 * m) dx = s.l + m - r.left;
  else if (r.right > s.r - m) dx = s.r - m - r.right;
  if (r.top < s.t + m || r.height > s.h - 2 * m) dy = s.t + m - r.top;
  else if (r.bottom > s.b - m) dy = s.b - m - r.bottom;
  if (dx || dy) animateView({ x: view.x + dx, y: view.y + dy, k: view.k }, 520);
}

function dismissHint() {
  if (el.hint.classList.contains("gone")) return;
  el.hint.classList.add("gone");
  LS.set("hintSeen", true);
}

function wireCanvas() {
  const vp = el.viewport;
  const pointers = new Map();
  let gesture = null;
  let suppressClick = false;

  vp.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1) return;
    if (e.button === 1) e.preventDefault();
    suppressClick = false;
    cancelAnimationFrame(camAnim);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = {
        type: "pinch",
        d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
        v: { ...view },
      };
      suppressClick = true;
      vp.setPointerCapture(e.pointerId);
    } else if (pointers.size === 1) {
      gesture = {
        type: "maybe-pan",
        id: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        vx: view.x,
        vy: view.y,
        threshold: e.pointerType === "mouse" ? 4 : 8,
      };
    }
  });

  vp.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (!gesture) return;
    if (gesture.type === "pinch" && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const g = gesture;
      const k = clamp((g.v.k * d) / g.d, MIN_K, MAX_K);
      const wx = (g.mx - g.v.x) / g.v.k;
      const wy = (g.my - g.v.y) / g.v.k;
      view.k = k;
      view.x = mx - wx * k;
      view.y = my - wy * k;
      applyView();
      dismissHint();
      return;
    }
    if (gesture.id !== e.pointerId) return;
    if (gesture.type === "maybe-pan") {
      if (Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy) < gesture.threshold) return;
      gesture.type = "pan";
      vp.setPointerCapture(e.pointerId);
      vp.classList.add("panning");
      suppressClick = true;
      dismissHint();
    }
    if (gesture.type === "pan") {
      view.x = gesture.vx + e.clientX - gesture.sx;
      view.y = gesture.vy + e.clientY - gesture.sy;
      applyView();
    }
  });

  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 1 && gesture?.type === "pinch") {
      const [id, p] = [...pointers.entries()][0];
      gesture = { type: "pan", id, sx: p.x, sy: p.y, vx: view.x, vy: view.y };
    } else if (pointers.size === 0) {
      gesture = null;
      vp.classList.remove("panning");
    }
  };
  vp.addEventListener("pointerup", end);
  vp.addEventListener("pointercancel", end);

  // Swallow the click that ends a drag so nodes don't open.
  vp.addEventListener(
    "click",
    (e) => {
      if (suppressClick) {
        e.stopPropagation();
        e.preventDefault();
        suppressClick = false;
      }
    },
    true
  );

  vp.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cancelAnimationFrame(camAnim);
      dismissHint();
      if (e.ctrlKey || e.metaKey) {
        // trackpad pinch
        zoomAt(e.clientX, e.clientY, view.k * Math.exp(-e.deltaY * 0.01));
        return;
      }
      if (e.shiftKey || e.deltaX !== 0) {
        view.x -= e.deltaX || e.deltaY;
        if (!e.shiftKey) view.y -= e.deltaY;
        applyView();
        return;
      }
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      zoomAt(e.clientX, e.clientY, view.k * Math.exp(-clamp(dy, -120, 120) * 0.0022));
    },
    { passive: false }
  );

  // Canvas actions
  el.world.addEventListener("click", (e) => {
    const a = e.target.closest("[data-action]");
    if (!a) return;
    const goalId = a.closest(".lane")?.dataset.goal;
    const node = a.closest(".node");
    const stepId = node?.dataset.step;
    switch (a.dataset.action) {
      case "toggle":
        toggleStep(goalId, stepId, node.querySelector(".dot"));
        setTimeout(() => ensureVisible(lanes.get(goalId)?.el.querySelector(".node.current")), 450);
        break;
      case "open-step":
        openDrawer("step", goalId, stepId);
        break;
      case "open-goal":
        openDrawer("goal", goalId);
        break;
      case "add-step":
        openDrawer("goal", goalId);
        setTimeout(() => el.drawer.querySelector(".add-row input")?.focus({ preventScroll: true }), 380);
        break;
    }
  });
  el.world.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button][data-action]")) {
      e.preventDefault();
      e.target.click();
    }
  });

  addEventListener("resize", () => updateTracks());
}

// ---------------------------------------------------------------------
// Chrome: commands, layout, panels, keyboard
// ---------------------------------------------------------------------
function setLayout(l, { persist = true, refit = true } = {}) {
  if (l !== "vertical" && l !== "horizontal") return;
  const changed = l !== state.layout;
  state.layout = l;
  el.seg.dataset.v = l;
  el.seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.layout === l)));
  LS.set("layout", l);
  if (persist && state.user) {
    F.setDoc(F.doc(db, "users", state.user.uid), { layout: l }, { merge: true }).catch(() => {});
  }
  if (state.user && changed) {
    renderWorld();
    if (drawer.open) renderDrawer();
    renderMenu();
    if (refit) setTimeout(() => fitView(true), 140);
  }
}

function toggleUpNext(force, persist = true) {
  const open = force ?? !el.upnext.classList.contains("open");
  el.upnext.classList.toggle("open", open);
  el.upnextBtn.setAttribute("aria-pressed", String(open));
  if (persist) LS.set("upnext", open);
}

function runCmd(cmd) {
  switch (cmd) {
    case "new-goal":
      openNewGoal();
      break;
    case "toggle-upnext":
      toggleUpNext();
      break;
    case "zoom-in":
      zoomBy(1.25);
      break;
    case "zoom-out":
      zoomBy(1 / 1.25);
      break;
    case "zoom-reset":
      zoomBy(1 / view.k);
      break;
    case "fit":
      closeMenu();
      fitView(true);
      break;
    case "theme":
      applyTheme(state.theme === "dark" ? "light" : "dark");
      break;
    case "layout-toggle":
      closeMenu();
      setLayout(state.layout === "vertical" ? "horizontal" : "vertical");
      break;
    case "signout":
      closeMenu();
      F.signOut(auth);
      break;
  }
}

function wireChrome() {
  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-cmd]");
    if (c) runCmd(c.dataset.cmd);
  });

  el.seg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-layout]");
    if (b) setLayout(b.dataset.layout);
  });

  el.avatar.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMenu();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!el.menu.hidden && !e.target.closest(".avatar-wrap")) closeMenu();
  });

  el.upnextList.addEventListener("click", (e) => {
    const b = e.target.closest(".un-item");
    if (!b) return;
    const goalId = b.dataset.unGoal;
    const stepId = b.dataset.unStep;
    if (innerWidth <= 700) toggleUpNext(false, false);
    if (stepId) {
      openDrawer("step", goalId, stepId, { reveal: false });
      const node = el.world.querySelector(`[data-key="s:${stepId}"]`);
      setTimeout(() => {
        focusOn(node, { k: Math.max(view.k, 0.9) });
        node?.classList.remove("flash");
        void node?.offsetWidth;
        node?.classList.add("flash");
      }, 60);
    } else {
      openDrawer("goal", goalId, null, { reveal: false });
      setTimeout(() => focusOn(el.world.querySelector(`[data-key="g:${goalId}"]`), { k: Math.max(view.k, 0.9) }), 60);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!state.user) return;
    const t = e.target;
    const typing = t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable;
    if (e.key === "Escape") {
      if (!el.modal.hidden) return closeModal();
      if (!el.menu.hidden) return closeMenu();
      if (drawer.open) {
        if (typing) t.blur();
        return closeDrawer();
      }
      if (el.upnext.classList.contains("open") && innerWidth <= 700) return toggleUpNext(false);
      return;
    }
    if (typing || !el.modal.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case "+":
      case "=":
        zoomBy(1.25);
        break;
      case "-":
      case "_":
        zoomBy(1 / 1.25);
        break;
      case "0":
        zoomBy(1 / view.k);
        break;
      case "f":
      case "F":
        fitView(true);
        break;
      case "l":
      case "L":
        setLayout(state.layout === "vertical" ? "horizontal" : "vertical");
        break;
      case "n":
      case "N":
        e.preventDefault();
        openNewGoal();
        break;
      case "u":
      case "U":
        toggleUpNext();
        break;
      default:
        return;
    }
  });

  el.modal.addEventListener("mousedown", (e) => {
    if (e.target === el.modal) closeModal();
  });
}

// ---------------------------------------------------------------------
// Drawer (step & goal editor)
// ---------------------------------------------------------------------
const pending = new Map(); // key -> { target, field, value }
let pendingTimer = 0;
let saveStateTimer = 0;

function setSaveState(s) {
  const n = $("#save-state", el.drawer);
  if (!n) return;
  clearTimeout(saveStateTimer);
  if (s === "saving") {
    n.className = "save-state";
    n.textContent = "Saving…";
  } else {
    n.className = "save-state saved";
    n.innerHTML = `${icon("check", 13, 3)} Saved`;
    saveStateTimer = setTimeout(() => {
      n.textContent = "";
    }, 1800);
  }
}

const targetKey = (t, field) => `${t.type}:${t.goalId}:${t.stepId || ""}:${field}`;

function queueSave(field, value) {
  const target = { type: drawer.type, goalId: drawer.goalId, stepId: drawer.stepId };
  pending.set(targetKey(target, field), { target, field, value });
  setSaveState("saving");
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(flushSaves, 500);
}

function flushSaves() {
  clearTimeout(pendingTimer);
  const items = [...pending.values()];
  pending.clear();
  for (const { target, field, value } of items) commitField(target, field, value);
}

function commitField(t, field, value) {
  const g = getGoal(t.goalId);
  if (!g) return;
  if (field === "title") {
    value = value.replace(/\s+/g, " ").trim();
    if (!value) return; // never save an empty title
  }
  if (field === "deadline") value = validDate(value);
  if (t.type === "goal") {
    if (g[field] === value) return;
    write(g.id, { [field]: value });
  } else {
    const s = g.steps.find((x) => x.id === t.stepId);
    if (!s || s[field] === value) return;
    write(g.id, { steps: g.steps.map((x) => (x.id === t.stepId ? { ...x, [field]: value } : x)) });
  }
}

function openDrawer(type, goalId, stepId = null, { reveal = true } = {}) {
  flushSaves();
  const g = getGoal(goalId);
  if (!g) return;
  if (type === "step" && !g.steps.some((s) => s.id === stepId)) return;
  Object.assign(drawer, { open: true, type, goalId, stepId });
  renderDrawer();
  el.drawer.classList.add("open");
  el.app.classList.add("app-drawer-open");
  closeMenu();
  applySelection();
  const node = el.world.querySelector(`[data-key="${type === "step" ? "s:" + stepId : "g:" + goalId}"]`);
  if (reveal) setTimeout(() => ensureVisible(node), 80);
}

function closeDrawer() {
  if (!drawer.open) return;
  flushSaves();
  drawer.open = false;
  el.drawer.classList.remove("open");
  el.app.classList.remove("app-drawer-open");
  applySelection();
}

function autoGrow(t) {
  t.style.height = "auto";
  t.style.height = t.scrollHeight + 2 + "px";
}

function renderDrawer() {
  const g = getGoal(drawer.goalId);
  if (!g) return closeDrawer();
  el.drawer.style.setProperty("--c", g.color);
  if (drawer.type === "step") {
    const s = g.steps.find((x) => x.id === drawer.stepId);
    if (!s) return closeDrawer();
    el.drawer.innerHTML = stepDrawerHTML(g, s);
  } else {
    el.drawer.innerHTML = goalDrawerHTML(g);
  }
  refreshDrawer();
  requestAnimationFrame(() => el.drawer.querySelectorAll(".title-input").forEach(autoGrow));
}

function stepDrawerHTML(g, s) {
  return `
    <header class="dr-head">
      <button class="crumb" data-dr="to-goal" title="Open goal"><i></i><span class="crumb-title">${esc(g.title)}</span></button>
      <span class="save-state" id="save-state"></span>
      <button class="icon-btn" data-dr="close" aria-label="Close">${icon("x")}</button>
    </header>
    <div class="dr-body">
      <div class="dyn-top"></div>
      <label class="field"><span>Step</span>
        <textarea class="title-input" data-field="title" rows="1" maxlength="300" placeholder="What needs to happen?">${esc(s.title)}</textarea>
      </label>
      <div class="field"><span>Deadline <em>optional</em></span>
        <div class="date-row">
          <input type="date" data-field="deadline" value="${s.deadline || ""}" aria-label="Step deadline">
          <span class="dyn-due"></span>
          <button class="icon-btn" data-dr="clear-deadline" title="Clear deadline" aria-label="Clear deadline">${icon("x", 16)}</button>
        </div>
      </div>
      <label class="field"><span>Notes</span>
        <textarea data-field="notes" rows="7" maxlength="20000" placeholder="Details, links, what “done” looks like…">${esc(s.notes)}</textarea>
      </label>
      <div class="dyn-actions"></div>
    </div>`;
}

function goalDrawerHTML(g) {
  return `
    <header class="dr-head">
      <span class="crumb" style="pointer-events:none"><i></i><span>Goal</span></span>
      <span class="save-state" id="save-state"></span>
      <button class="icon-btn" data-dr="close" aria-label="Close">${icon("x")}</button>
    </header>
    <div class="dr-body">
      <div class="dyn-progress"></div>
      <label class="field"><span>Goal</span>
        <textarea class="title-input" data-field="title" rows="1" maxlength="200" placeholder="Name your goal">${esc(g.title)}</textarea>
      </label>
      <div class="field"><span>Steps</span>
        <ul class="st-list dyn-steps"></ul>
        <form class="add-row" data-dr-form="add-step" autocomplete="off">
          <input type="text" placeholder="Add a step and press Enter" maxlength="300" enterkeyhint="done" aria-label="New step">
          <button class="btn ghost" type="submit" aria-label="Add step">${icon("plus", 16)}</button>
        </form>
      </div>
      <div class="field"><span>Deadline <em>optional</em></span>
        <div class="date-row">
          <input type="date" data-field="deadline" value="${g.deadline || ""}" aria-label="Goal deadline">
          <span class="dyn-due"></span>
          <button class="icon-btn" data-dr="clear-deadline" title="Clear deadline" aria-label="Clear deadline">${icon("x", 16)}</button>
        </div>
      </div>
      <div class="field"><span>Color</span>
        <div class="swatches">${COLORS.map(
          (c) => `<button class="swatch ${c === g.color ? "sel" : ""}" style="--sw:${c}" data-dr="color" data-color="${c}" aria-label="Color ${c}"></button>`
        ).join("")}</div>
      </div>
      <label class="field"><span>Notes</span>
        <textarea data-field="notes" rows="5" maxlength="20000" placeholder="Why this matters, resources, ideas…">${esc(g.notes)}</textarea>
      </label>
      <div class="dyn-actions"></div>
    </div>`;
}

// Update the parts of the drawer that depend on live data without
// disturbing whatever the user is typing.
function refreshDrawer() {
  if (!drawer.open) return;
  const g = getGoal(drawer.goalId);
  if (!g) return closeDrawer();
  el.drawer.style.setProperty("--c", g.color);
  const ci = currentIndex(g);
  const n = g.steps.length;

  if (drawer.type === "step") {
    const i = g.steps.findIndex((x) => x.id === drawer.stepId);
    if (i < 0) return closeDrawer();
    const s = g.steps[i];
    const st = s.done ? "done" : i === ci ? "current" : "todo";
    const crumb = $(".crumb-title", el.drawer);
    if (crumb) crumb.textContent = g.title;

    const path = g.steps
      .map((x, j) => {
        const seg = j ? `<span class="${g.steps[j - 1].done ? "done" : ""}"></span>` : "";
        const cls = `${x.done ? "done" : j === ci ? "current" : ""} ${x.id === s.id ? "sel" : ""}`;
        return `${seg}<button class="${cls}" data-dr="goto" data-step="${x.id}" title="${esc(x.title)}">${x.done ? icon("check", 11, 3.5) : j + 1}</button>`;
      })
      .join("");
    const badge =
      st === "done"
        ? `<span class="badge done">${icon("check", 12, 3)} Done</span>`
        : st === "current"
        ? `<span class="badge current">Current step</span>`
        : `<span class="badge todo">Upcoming</span>`;
    let primary;
    if (s.done) {
      primary = `<button class="btn ghost" data-dr="toggle">${icon("undo", 16)} Mark not done</button>${
        ci >= 0 ? `<button class="btn tinted" data-dr="goto" data-step="${g.steps[ci].id}">Current step ${icon("arrowRight", 16)}</button>` : ""
      }`;
    } else {
      primary = `<button class="btn tinted" data-dr="toggle">${icon("check", 18, 2.5)} Mark as done</button>`;
    }
    setHTML(".dyn-top", `
      <div class="dr-kicker">Step ${i + 1} of ${n} ${badge}</div>
      <div class="mini-path">${path}</div>
      <div class="dr-primary">${primary}</div>`);
    setHTML(".dyn-actions", `
      <div class="dr-actions">
        <button class="btn ghost sm" data-dr="move" data-dir="-1" ${i === 0 ? "disabled" : ""}>${icon("up", 15)} Earlier</button>
        <button class="btn ghost sm" data-dr="move" data-dir="1" ${i === n - 1 ? "disabled" : ""}>${icon("down", 15)} Later</button>
        <span class="grow"></span>
        <button class="btn danger sm" data-dr="delete-step">${icon("trash", 15)} Delete step</button>
      </div>`);
    setHTML(".dyn-due", s.deadline && !s.done ? dueChip(s.deadline) : "");
    syncFields(s);
  } else {
    const { d, pct } = progress(g);
    const now =
      ci >= 0
        ? `<div class="now">Now: <b>${esc(g.steps[ci].title)}</b></div>`
        : n
        ? `<div class="now">${icon("trophy", 14)} All steps done — goal achieved!</div>`
        : `<div class="now">Add your first step below to get started.</div>`;
    const hero = $(".dyn-progress", el.drawer);
    if (!hero.firstElementChild) {
      hero.innerHTML = `<div class="progress-hero"><div class="row"></div><div class="pbar"><i style="width:0%"></i></div><div class="now-wrap"></div></div>`;
      getComputedStyle(hero.querySelector(".pbar i")).width;
    }
    hero.querySelector(".row").innerHTML = `<span><b>${Math.round(pct * 100)}%</b> complete</span><span>${d} of ${n} steps</span>`;
    hero.querySelector(".pbar i").style.width = pct * 100 + "%";
    hero.querySelector(".now-wrap").innerHTML = now;

    setHTML(".dyn-steps", g.steps
      .map((s, i) => {
        const cls = s.done ? "done" : i === ci ? "current" : "";
        const sub = i === ci ? "Current step" : s.deadline && !s.done ? dueInfo(s.deadline).rel : "";
        return `<li class="${cls}">
          <button class="chk" data-dr="toggle-step" data-step="${s.id}" aria-label="${s.done ? "Mark not done" : "Mark done"}">${icon("check", 13, 3.5)}</button>
          <button class="st-title" data-dr="goto" data-step="${s.id}"><span>${esc(s.title)}</span>${sub ? `<small>${esc(sub)}</small>` : ""}</button>
          <div class="st-tools">
            <button class="icon-btn" data-dr="move-step" data-step="${s.id}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Move up">${icon("up", 15)}</button>
            <button class="icon-btn" data-dr="move-step" data-step="${s.id}" data-dir="1" ${i === n - 1 ? "disabled" : ""} aria-label="Move down">${icon("down", 15)}</button>
            <button class="icon-btn danger" data-dr="del-step" data-step="${s.id}" aria-label="Delete step">${icon("trash", 15)}</button>
          </div>
        </li>`;
      })
      .join(""));

    const goals = [...state.goals].sort((a, b) => a.order - b.order);
    const gi = goals.findIndex((x) => x.id === g.id);
    const vert = state.layout === "vertical";
    setHTML(".dyn-actions", `
      <div class="dr-actions">
        <button class="btn ghost sm" data-dr="move-goal" data-dir="-1" ${gi <= 0 ? "disabled" : ""}>${icon(vert ? "left" : "up", 15)} Move ${vert ? "left" : "up"}</button>
        <button class="btn ghost sm" data-dr="move-goal" data-dir="1" ${gi >= goals.length - 1 ? "disabled" : ""}>${icon(vert ? "right" : "down", 15)} Move ${vert ? "right" : "down"}</button>
        <span class="grow"></span>
        <button class="btn danger sm" data-dr="delete-goal">${icon("trash", 15)} Delete goal</button>
      </div>`);
    setHTML(".dyn-due", g.deadline && !isComplete(g) ? dueChip(g.deadline) : "");
    el.drawer.querySelectorAll(".swatch").forEach((b) => b.classList.toggle("sel", b.dataset.color === g.color));
    syncFields(g);
  }
}

function setHTML(sel, html) {
  const n = $(sel, el.drawer);
  if (n && n.dataset.html !== html) {
    n.innerHTML = html;
    n.dataset.html = html;
  }
}

function syncFields(obj) {
  const t = { type: drawer.type, goalId: drawer.goalId, stepId: drawer.stepId };
  el.drawer.querySelectorAll("[data-field]").forEach((inp) => {
    const f = inp.dataset.field;
    if (inp === document.activeElement || pending.has(targetKey(t, f))) return;
    const v = obj[f] ?? "";
    if (inp.value !== v) {
      inp.value = v;
      if (inp.classList.contains("title-input")) autoGrow(inp);
    }
  });
}

function wireDrawer() {
  const d = el.drawer;
  d.addEventListener("input", (e) => {
    const f = e.target.dataset.field;
    if (!f) return;
    if (e.target.classList.contains("title-input")) autoGrow(e.target);
    if (f !== "deadline") queueSave(f, e.target.value);
  });
  d.addEventListener("change", (e) => {
    if (e.target.dataset.field === "deadline") {
      commitField({ type: drawer.type, goalId: drawer.goalId, stepId: drawer.stepId }, "deadline", e.target.value);
    }
  });
  d.addEventListener("keydown", (e) => {
    if (e.target.classList.contains("title-input") && e.key === "Enter") {
      e.preventDefault();
      e.target.blur();
    }
  });
  d.addEventListener("focusout", (e) => {
    if (e.target.dataset?.field) flushSaves();
  });
  d.addEventListener("submit", (e) => {
    const form = e.target.closest("[data-dr-form=add-step]");
    if (!form) return;
    e.preventDefault();
    const inp = form.querySelector("input");
    if (!inp.value.trim()) return;
    addStep(drawer.goalId, inp.value);
    inp.value = "";
    inp.focus({ preventScroll: true });
  });
  d.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dr]");
    if (!b) return;
    const g = getGoal(drawer.goalId);
    if (!g) return;
    switch (b.dataset.dr) {
      case "close":
        closeDrawer();
        break;
      case "to-goal":
        openDrawer("goal", g.id);
        break;
      case "goto": {
        openDrawer("step", g.id, b.dataset.step);
        break;
      }
      case "toggle":
        toggleStep(g.id, drawer.stepId, b);
        break;
      case "toggle-step":
        toggleStep(g.id, b.dataset.step, b);
        break;
      case "move":
        moveStep(g.id, drawer.stepId, Number(b.dataset.dir));
        break;
      case "move-step":
        moveStep(g.id, b.dataset.step, Number(b.dataset.dir));
        break;
      case "delete-step":
        deleteStep(g.id, drawer.stepId);
        break;
      case "del-step":
        deleteStep(g.id, b.dataset.step);
        break;
      case "clear-deadline": {
        const inp = $("[data-field=deadline]", d);
        inp.value = "";
        commitField({ type: drawer.type, goalId: g.id, stepId: drawer.stepId }, "deadline", null);
        break;
      }
      case "color":
        write(g.id, { color: b.dataset.color });
        break;
      case "move-goal":
        moveGoal(g.id, Number(b.dataset.dir));
        break;
      case "delete-goal":
        deleteGoal(g);
        break;
    }
  });
}

// ---------------------------------------------------------------------
// Modals
// ---------------------------------------------------------------------
let modalResolve = null;

function openModal(html, onMount) {
  closeMenu();
  el.modal.innerHTML = html;
  el.modal.classList.remove("closing");
  el.modal.hidden = false;
  el.modal.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", () => closeModal()));
  onMount?.(el.modal);
}

function closeModal(result = false) {
  if (el.modal.hidden || el.modal.classList.contains("closing")) return;
  el.modal.classList.add("closing");
  const r = modalResolve;
  modalResolve = null;
  r?.(result);
  setTimeout(() => {
    el.modal.hidden = true;
    el.modal.innerHTML = "";
    el.modal.classList.remove("closing");
  }, 190);
}

function confirmDialog({ title, message, confirm = "Confirm" }) {
  return new Promise((resolve) => {
    openModal(
      `<div class="modal-card sm" role="alertdialog" aria-modal="true">
        <div class="modal-head"><h2>${esc(title)}</h2></div>
        <div class="modal-body"><p class="muted" style="margin:0;line-height:1.55">${esc(message)}</p></div>
        <div class="modal-foot">
          <button class="btn ghost" data-modal-close type="button">Cancel</button>
          <button class="btn danger" data-ok type="button">${icon("trash", 16)} ${esc(confirm)}</button>
        </div>
      </div>`,
      (root) => {
        modalResolve = resolve;
        const ok = root.querySelector("[data-ok]");
        ok.addEventListener("click", () => closeModal(true));
        ok.focus();
      }
    );
  });
}

function openNewGoal() {
  if (!state.user) return;
  let color = COLORS[state.goals.length % COLORS.length];
  const swatches = COLORS.map(
    (c) => `<button type="button" class="swatch ${c === color ? "sel" : ""}" style="--sw:${c}" data-color="${c}" aria-label="Color ${c}"></button>`
  ).join("");
  openModal(
    `<div class="modal-card" style="--c:${color}" role="dialog" aria-modal="true" aria-labelledby="ng-title">
      <div class="modal-head">
        <h2 id="ng-title">New goal</h2>
        <button class="icon-btn" data-modal-close type="button" aria-label="Close">${icon("x")}</button>
      </div>
      <form id="ng-form" autocomplete="off" novalidate>
        <div class="modal-body">
          <label class="field"><span>What's the goal?</span>
            <input type="text" name="title" placeholder="e.g. Launch my portfolio website" maxlength="200">
          </label>
          <div class="field"><span>Steps <em>— in order, you can change them later</em></span>
            <ol class="builder"></ol>
            <div><button type="button" class="add-line" data-add-row>${icon("plus", 15)} Add step</button><span class="hint-text">or press Enter</span></div>
          </div>
          <div class="two-col">
            <label class="field"><span>Deadline <em>optional</em></span><input type="date" name="deadline"></label>
            <div class="field"><span>Color</span><div class="swatches">${swatches}</div></div>
          </div>
          <label class="field"><span>Notes <em>optional</em></span>
            <textarea name="notes" rows="3" maxlength="20000" placeholder="Why does this matter to you?"></textarea>
          </label>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn ghost" data-modal-close>Cancel</button>
          <button type="submit" class="btn primary">${icon("check", 16, 2.5)} Create goal</button>
        </div>
      </form>
    </div>`,
    (root) => {
      const card = root.querySelector(".modal-card");
      const form = root.querySelector("#ng-form");
      const list = root.querySelector(".builder");
      const renumber = () =>
        list.querySelectorAll("input").forEach((inp, i) => (inp.placeholder = i === 0 ? "First step" : `Step ${i + 1}`));
      const addRow = (after, value = "") => {
        const li = document.createElement("li");
        li.innerHTML = `<input type="text" maxlength="300" enterkeyhint="next" aria-label="Step"><button type="button" class="icon-btn" tabindex="-1" aria-label="Remove step">${icon("x", 15)}</button>`;
        li.querySelector("input").value = value;
        if (after) after.after(li);
        else list.appendChild(li);
        renumber();
        return li.querySelector("input");
      };
      for (let i = 0; i < 3; i++) addRow();

      root.querySelector("[data-add-row]").addEventListener("click", () => addRow().focus());
      list.addEventListener("click", (e) => {
        const b = e.target.closest(".icon-btn");
        if (!b) return;
        const li = b.closest("li");
        if (list.children.length > 1) li.remove();
        else li.querySelector("input").value = "";
        renumber();
      });
      list.addEventListener("keydown", (e) => {
        const inp = e.target;
        if (inp.tagName !== "INPUT") return;
        const li = inp.closest("li");
        if (e.key === "Enter") {
          e.preventDefault();
          const next = li.nextElementSibling?.querySelector("input");
          if (next && !next.value) next.focus();
          else addRow(li).focus();
        } else if (e.key === "Backspace" && !inp.value && list.children.length > 1) {
          e.preventDefault();
          const prev = li.previousElementSibling?.querySelector("input") || li.nextElementSibling?.querySelector("input");
          li.remove();
          renumber();
          prev?.focus();
        }
      });
      // Pasting several lines creates several steps.
      list.addEventListener("paste", (e) => {
        const text = e.clipboardData?.getData("text") || "";
        const lines = text.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(Boolean);
        if (lines.length < 2) return;
        e.preventDefault();
        let li = e.target.closest("li");
        e.target.value = lines[0];
        for (const l of lines.slice(1)) li = addRow(li, l).closest("li");
      });
      root.querySelector(".swatches").addEventListener("click", (e) => {
        const b = e.target.closest(".swatch");
        if (!b) return;
        color = b.dataset.color;
        card.style.setProperty("--c", color);
        root.querySelectorAll(".swatch").forEach((s) => s.classList.toggle("sel", s === b));
      });
      const fe = form.elements;
      fe.title.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          list.querySelector("input")?.focus();
        }
      });
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const title = fe.title.value.replace(/\s+/g, " ").trim();
        if (!title) {
          fe.title.focus();
          fe.title.animate(
            [{ transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(-4px)" }, { transform: "none" }],
            { duration: 320 }
          );
          return;
        }
        const steps = [...list.querySelectorAll("input")]
          .map((i) => i.value.trim())
          .filter(Boolean)
          .map((t) => ({ id: newId(), title: t, done: false, doneAt: null, deadline: null, notes: "" }));
        createGoal({
          title,
          deadline: validDate(fe.deadline.value),
          color,
          notes: fe.notes.value.trim(),
          steps,
        });
        closeModal();
        toast(`Goal created${steps.length ? ` with ${steps.length} step${steps.length > 1 ? "s" : ""}` : ""}`, {
          iconName: "target",
        });
      });
      setTimeout(() => fe.title.focus(), 60);
    }
  );
}

// ---------------------------------------------------------------------
// Toasts & celebration effects
// ---------------------------------------------------------------------
function toast(msg, { action, onAction, error = false, duration = 4200, iconName } = {}) {
  const t = document.createElement("div");
  t.className = "toast" + (error ? " error" : "");
  t.setAttribute("role", error ? "alert" : "status");
  t.innerHTML = `<span class="t-ico">${icon(iconName || (error ? "alert" : "check"), 18)}</span><span>${esc(msg)}</span>${
    action ? `<button class="t-act" type="button">${esc(action)}</button>` : ""
  }`;
  el.toasts.appendChild(t);
  while (el.toasts.children.length > 3) el.toasts.firstElementChild.remove();
  const close = () => {
    if (t.classList.contains("out")) return;
    t.classList.add("out");
    setTimeout(() => t.remove(), 300);
  };
  if (action) {
    t.querySelector(".t-act").addEventListener("click", () => {
      onAction?.();
      close();
    });
  }
  setTimeout(close, duration);
}

function burst(x, y, color, n = 18, power = 1) {
  if (reduceMotion.matches) return;
  const shock = document.createElement("span");
  shock.className = "shock";
  shock.style.cssText = `left:${x}px;top:${y}px;--c:${color}`;
  el.fx.appendChild(shock);
  shock.animate(
    [
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
      { transform: "translate(-50%,-50%) scale(4.5)", opacity: 0 },
    ],
    { duration: 650, easing: "cubic-bezier(.2,.8,.2,1)" }
  ).onfinish = () => shock.remove();

  for (let i = 0; i < n; i++) {
    const p = document.createElement("i");
    p.className = "particle";
    const a = Math.random() * Math.PI * 2;
    const v = (45 + Math.random() * 70) * power;
    const w = 5 + Math.random() * 5;
    const h = Math.random() < 0.5 ? w : w * 2;
    p.style.cssText = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;background:${
      Math.random() < 0.45 ? color : FX_COLORS[i % FX_COLORS.length]
    };border-radius:${Math.random() < 0.4 ? "50%" : "2px"}`;
    el.fx.appendChild(p);
    const dx = Math.cos(a) * v;
    const dy = Math.sin(a) * v;
    p.animate(
      [
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${(Math.random() - 0.5) * 400}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx * 1.15}px,${dy * 1.15 + 50 * power}px) rotate(${(Math.random() - 0.5) * 720}deg) scale(.5)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: "cubic-bezier(.15,.7,.3,1)" }
    ).onfinish = () => p.remove();
  }
}

function celebrate(color) {
  for (let i = 0; i < 6; i++) {
    setTimeout(
      () => burst(innerWidth * (0.12 + 0.76 * Math.random()), innerHeight * (0.18 + 0.35 * Math.random()), color, 26, 2.2),
      i * 170
    );
  }
}

// ---------------------------------------------------------------------
boot();
