// Runs src/rabbit-hole.uc.js against a mocked gBrowser / Zen (tabs, split
// groups, pinned + normal containers with fake geometry) and prints the tree
// after each scenario. `·` = one level, `[A|B]` = split view, and in the
// pinned scenarios `|` separates the pinned and normal trees.
//
//   node tests/scenarios.mjs [path/to/rabbit-hole.uc.js]
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const scriptPath = process.argv[2] ?? fileURLToPath(new URL("../src/rabbit-hole.uc.js", import.meta.url));
const src = fs.readFileSync(scriptPath, "utf8");
const H = 30; // tab height
class Tab {
  constructor(name) { this.name = name; this.classList = { contains: c => c === "tabbrowser-tab" }; this.documentGlobal = globalThis.window; this.a = { "zen-workspace-id": "s1" }; this.pinned = false; this.isConnected = true;
    this.style = { setProperty() {}, removeProperty() {} }; }
  getAttribute(k) { return k in this.a ? this.a[k] : null; } setAttribute(k, v) { this.a[k] = String(v); }
  removeAttribute(k) { delete this.a[k]; } hasAttribute(k) { return k in this.a; }
  toggleAttribute(k, on) { on ? (this.a[k] = "") : delete this.a[k]; } querySelector() { return null; }
  closest(sel) { return sel === ".tabbrowser-tab" ? this : null; }
  get selected() { return gBrowser.selectedTab === this; }
}
class Split {
  constructor(name, members) { this.name = name; this.a = { "split-view-group": "" }; this.tabs = members; this.group = null; this.isConnected = true;
    this.style = { setProperty() {}, removeProperty() {}, getPropertyValue() { return ""; } }; for (const t of members) t.group = this; }
  getAttribute(k) { return k in this.a ? this.a[k] : null; } setAttribute(k, v) { this.a[k] = String(v); }
  removeAttribute(k) { delete this.a[k]; } hasAttribute(k) { return k in this.a; }
  toggleAttribute(k, on) { on ? (this.a[k] = "") : delete this.a[k]; }
}
const groups = [];
const store = new Map(); let uid = 0;
const handlers = {}; const on = (t, f) => (handlers[t] ??= []).push(f);
const L = new Proxy({}, { get: (_, t) => ev => (handlers[t] ?? []).forEach(f => f({ type: t, isTrusted: true, ...ev })) });
const userInput = () => L.mousedown({ target: { closest: () => null }, button: 0 });
const realNow = Date.now; let clockShift = 0; Date.now = () => realNow() + clockShift;
const lastInputReset = () => (clockShift += 10000);
let restoreDone; const allRestored = new Promise(r => (restoreDone = r));
const tabs = [];
const indicator = { a: { orientation: "horizontal" }, style: { top: "", props: {}, setProperty(k, v) { this.props[k] = v; } },
  getAttribute(k) { return this.a[k] ?? null; }, setAttribute(k, v) { this.a[k] = String(v); }, removeAttribute(k) { delete this.a[k]; } };
const g = globalThis;
let fakeSplit = null; const container = { querySelectorAll: () => [] }; const pinnedBox = { querySelectorAll: () => [] }; const spaceEl = {}; const header = new (class { constructor() { this.a = {}; } getAttribute(k) { return this.a[k] ?? null; } setAttribute(k, v) { this.a[k] = v; } removeAttribute(k) { delete this.a[k]; } hasAttribute(k) { return k in this.a; } })();
g.window = { addEventListener: (t, f) => on(t, f),
  windowUtils: { getBoundsWithoutFlushing: el => {
    const pinRows = (() => { const r = []; for (const t of tabs) { const n = t.group ?? t; if (t.pinned && r.at(-1) !== n && !n.hasAttribute("rh-hidden")) r.push(n); } return r.length; })();
    if (el === pinnedBox) return { top: 0, bottom: pinRows * H, left: 0, right: 250, height: pinRows * H };
    if (el === container) return { top: pinRows * H, bottom: 1000, left: 0, right: 250, height: 1000 - pinRows * H };
    if (el === spaceEl) return { top: 0, bottom: 2000, left: 0, right: 250, height: 2000 };
    const rows = []; for (const t of tabs) { const n = t.group ?? t; if (rows.at(-1) !== n && !n.hasAttribute("rh-hidden")) rows.push(n); }
    const i = rows.indexOf(el); const depth = R.get(el)?.depth ?? 0;
    return i < 0 ? { top: -999, height: 0, left: 0, right: 0 } : { top: i * H, height: H, bottom: (i + 1) * H, left: 10 + depth * 14, right: 250 };
  }, loadSheetUsingURIString() {}, removeSheetUsingURIString() {}, AUTHOR_SHEET: 2 } };
g.gZenWorkspaces = g.window.gZenWorkspaces = { promiseInitialized: Promise.resolve(), activeWorkspace: "s1", activeWorkspaceElement: Object.assign(spaceEl, { tabsContainer: container, pinnedTabsContainer: pinnedBox, indicator: header }) };
g.window.gBrowserInit = { delayedStartupFinished: true };
let sineUnload; g.window.addUnloadListener = f => (sineUnload = f);
g.Components = { stack: { filename: "chrome://sine/content/rabbit-hole/src/rabbit-hole.uc.js" } };
g.Services = { prefs: { getStringPref: (n, d) => (n === "rabbit-hole.newtab-position" ? globalThis.NEWTAB ?? d : d), getBoolPref: (n, d) => d, prefHasUserValue: () => false, getDefaultBranch: () => ({ getBoolPref: n => defaults[n], setBoolPref: (n, v) => (defaults[n] = v) }) }, uuid: { generateUUID: () => `{u${++uid}}` } };
g.ChromeUtils = { importESModule: () => ({ SessionStore: { promiseAllWindowsRestored: allRestored,
  getCustomTabValue: (t, k) => store.get(t)?.[k], setCustomTabValue: (t, k, v) => ((store.get(t) ?? store.set(t, {}).get(t))[k] = v),
  deleteCustomTabValue: (t, k) => delete store.get(t)?.[k] } }) };
class El { constructor() { this.a = {}; this.kids = []; this.fns = {}; this.hidden = false; this.disabled = false; }
  setAttribute(k, v) { this.a[k] = v; } getAttribute(k) { return this.a[k] ?? null; } append(...c) { this.kids.push(...c); }
  insertBefore(c) { this.kids.push(c); } querySelector() { return null; } remove() { this.removed = true; }
  addEventListener(t, f) { this.fns[t] = f; } fire(t, ev = {}) { this.fns[t]?.({ target: this, ...ev }); } }
const ctxMenu = new El(); g.TabContextMenu = { contextTab: null };
let line = null; const defaults = { "zen.splitView.enable-drag-over-split": true };
g.gNavToolbox = { appendChild: el => (line = el) };
g.document = { querySelector: sel => (sel === "zen-split-fake-tab" ? fakeSplit : null), querySelectorAll: () => [...tabs, header].filter(x => x.hasAttribute("rh-drop-parent")), documentElement: { getAttribute: () => "true", setAttribute() {}, removeAttribute() {}, style: { setProperty() {} } },
  createXULElement: () => new El(), createElement: () => ({ style: {}, remove() { line = null; } }),
  getElementById: id => (id === "rh-drop-line" ? line : id === "tabContextMenu" ? ctxMenu : id === "zen-toast-container" ? { children: toasts } : null) };
const toasts = [];
g.gZenUIManager = { hideToast: id => { const i = toasts.findIndex(t => t._messageId === id); if (i >= 0) toasts.splice(i, 1); },
  showToast(id, { button }) { this.hideToast(id); const label = { textContent: "", removeAttribute() {} }, btn = { a: {}, setAttribute(k, v) { this.a[k] = v; } };
    toasts.push({ _messageId: id, label, btn, command: button.command, querySelector: s => (s === "label" ? label : btn), setAttribute() {}, style: { setProperty() {} } }); } };
g.requestAnimationFrame = f => f();
g.queueMicrotask = f => f();
g.setTimeout = f => f();
const move = (t, i) => { tabs.splice(tabs.indexOf(t), 1); tabs.splice(i, 0, t); L.TabMove?.({ target: t }); };
const elTabs = el => el.tabs ?? [el]; const lift = el => el.group ?? el;
const place = (el, i) => { el = lift(el); const ts = elTabs(el); for (const t of ts) tabs.splice(tabs.indexOf(t), 1); tabs.splice(i(), 0, ...ts); for (const t of ts) L.TabMove({ target: t }); };
g.gBrowser = { get tabs() { return tabs; }, get tabGroups() { return groups; }, isTab: el => el instanceof Tab, selectedTabs: [], selectedTab: null,
  tabContainer: { addEventListener: (t, f) => on(t, f), querySelectorAll: () => tabs.filter(t => t.hasAttribute("rh-drop-parent")) },
  pinTab: t => { if (t.pinned) return; t.pinned = true; const n = tabs.filter(x => x.pinned && x !== t).length; tabs.splice(tabs.indexOf(t), 1); tabs.splice(n, 0, t); L.TabPinned({ type: "TabPinned", target: t }); },
  unpinTab: t => { if (!t.pinned) return; t.pinned = false; tabs.splice(tabs.indexOf(t), 1); tabs.splice(tabs.filter(x => x.pinned).length, 0, t); L.TabUnpinned({ type: "TabUnpinned", target: t }); },
  moveTabAfter: (t, a) => place(t, () => tabs.indexOf(elTabs(lift(a)).at(-1)) + 1),
  moveTabsAfter: (ts, a) => { for (const t of [...ts].reverse()) g.gBrowser.moveTabAfter(t, a); },
  removeTabs: ts => { for (const t of ts) { t.closing = true; L.TabClose({ target: t, detail: { inMultiselection: true } }); tabs.splice(tabs.indexOf(t), 1); } },
  moveTabsBefore: (ts, b) => { for (const t of ts) place(t, () => tabs.indexOf(elTabs(lift(b))[0])); } };

const named = n => tabs.find(t => t.name === n);
let R;
const show = label => { ZT.render(); const rows = []; for (const t of tabs) { const n = t.group ?? t; if (rows.at(-1) !== n) rows.push(n); }
  console.log(label.padEnd(44), rows.map(n => `${"·".repeat(R.get(n)?.depth ?? 0)}${n.tabs ? "[" + n.tabs.map(t => t.name).join("|") + "]" : n.name}`).join(" ")); };
const open = (name, opener, at) => { const t = new Tab(name); tabs.splice(at ?? tabs.length, 0, t); t.openerTab = opener; L.TabOpen({ target: t }); return t; };

tabs.push(new Tab("P"), new Tab("R"));
eval(src); for (let i = 0; i < 10; i++) await null;
restoreDone(); for (let i = 0; i < 30; i++) await null;
const ZT = window.RabbitHole; R = ZT.rendered;
const P = named("P"); open("C1", P, 1); open("C2", P, 2); open("C1a", named("C1"), 2);
show("setup:");

// Drag: Zen draws the line at boundary index b (between visible tabs b-1 and b); then Zen moves the tab there.
function drag(name, b, dx, zenMovesTo, path = [], textStart = false) {
  const t = named(name);
  t.documentGlobal = window; t._dragData = { screenX: 100 };
  // textStart: the drag begins on a text node, so no tab is in the event path.
  L.dragstart({ target: t, screenX: 100, composedPath: () => (textStart ? [{}] : [{ classList: { contains: c => c === "tabbrowser-tab" } }].map(() => Object.assign(t, { classList: { contains: c => c === "tabbrowser-tab" } }))) });
  const splitDuring = defaults["zen.splitView.enable-drag-over-split"];
  // Optional wild pointer path first (fast moves, sideways while crossing rows).
  const dt = { dropEffect: "", mozGetDataAt: () => t }; const pd = () => {};
  for (const [x, y] of path) L.dragover({ clientX: x, clientY: y, screenX: x, dataTransfer: dt, preventDefault: pd });
  const ev = { clientX: 100 + dx, clientY: b * H, screenX: 100 + dx, dataTransfer: dt, preventDefault: pd };
  L.dragover(ev);
  const preview = drag_slot_depth(); const hl = [...tabs, ...groups].find(x => x.hasAttribute("rh-drop-parent")); const par = hl ? (hl.name ?? "?") : (header.hasAttribute("rh-drop-parent") ? "SPACE" : "-");
  g.setTimeout = f => { if (zenMovesTo != null) { const ts = elTabs(lift(t)); for (const x of ts) tabs.splice(tabs.indexOf(x), 1); tabs.splice(Math.min(zenMovesTo, tabs.length), 0, ...ts); } f(); };
  L.drop(ev); g.setTimeout = f => f(); L.dragend({});
  show(`drag ${name} @${b} dx=${dx} [line=${preview} parent=${par} split=${splitDuring}->${defaults["zen.splitView.enable-drag-over-split"]}]:`);
}
const drag_slot_depth = () => (line ? Math.round((parseFloat(line.style.left) - 6 - 10) / 14) : "none");
drag("R", 1, 0, 1);      // between P and C1 -> must become child of P (nest intact)
drag("R", 6, 0, 6);      // back to the end, root
drag("R", 6, 14, 5);     // end, one indent right -> sibling of C2
drag("R", 6, 28, 5);     // two indents right -> child of C2
drag("R", 6, -28, 5);    // dragged left out of the tree -> top level, space header highlighted
drag("C1a", 1, 0, 1);    // depth-2 tab dragged up between P and C1 with no sideways motion -> clamps to child of P
drag("C1", 6, 0, 5);     // C1 (with C1a) to the end -> root, C1a follows
drag("P", 2, 0, 1);      // P dropped inside its own subtree -> nothing breaks
drag("C2", 1, 14, 3, [[180, 150], [40, 20], [230, 90], [90, 10]]);
drag("C1a", 9, 14, null);  // below the last tab, in the empty space: still a tree drop
drag("R", 1, 0, 1, [], true); // drag started on title text: picked up from Firefox's drag data // fast zig-zag then settle: still picks depth

// Ctrl+T with C2 selected: nests under C2.
gBrowser.selectedTab = named("C2"); open("N", null); show("ctrl+t on C2:");
// A foreign move (e.g. keyboard move) of a root tab into P's subtree -> adopts a valid parent.
userInput(); move(named("C1"), 1); show("foreign move C1 between P and R:");
// Close a parent: children up a level.
const C2 = named("C2"); C2.closing = true; L.TabClose({ target: C2 }); tabs.splice(tabs.indexOf(C2), 1); show("close C2:");

console.log("--- split views ---");
tabs.length = 0; groups.length = 0;
const A = new Tab("A"); tabs.push(A); L.TabOpen({ target: A });
const B = open("B", A, 1); const X = open("X", A, 2); const Y = open("Y", X, 3); const Z = new Tab("Z"); tabs.push(Z); L.TabOpen({ target: Z });
show("setup (X opened from A, Y from X):");
const SP = new Split("XY", [X, Y]); groups.push(SP); L.TabGrouped({ type: "TabGrouped", target: X }); show("X+Y become a split (nested under A):");
const Q = open("Q", Y, tabs.indexOf(Y) + 1); show("link from Y -> child of the split:");
drag("X", 5, -14, 4);   show("drag split to the end, one level left:");
drag("Z", 3, 14, 3);    show("drag Z above the split (sibling of B):");
drag("Z", 4, 0, 4);     show("drag Z right below the split -> its child:");
X.closing = true; L.TabClose({ target: X }); tabs.splice(tabs.indexOf(X), 1); SP.tabs = [Y]; show("close X: children stay with the split:");

console.log("--- split by dragging onto a tab ---");
tabs.length = 0; groups.length = 0;
const M = new Tab("M"); tabs.push(M); L.TabOpen({ target: M });
const M1 = open("M1", M, 1); const K = new Tab("K"); tabs.push(K); L.TabOpen({ target: K }); const K1 = open("K1", K, 3);
show("setup:");
// Drag K onto M1's middle: Zen shows its split preview, then on drop makes [M1|K] where M1 was.
L.dragstart({ target: K, screenX: 100, composedPath: () => [K] });
fakeSplit = {}; const dt2 = { dropEffect: "", mozGetDataAt: () => K };
L.dragover({ clientX: 100, clientY: 45, screenX: 100, dataTransfer: dt2, preventDefault() { throw new Error("must not claim the drop during split preview"); } });
const line2 = document.getElementById("rh-drop-line");
g.setTimeout = f => { tabs.splice(tabs.indexOf(K), 1); tabs.splice(tabs.indexOf(M1) + 1, 0, K); const sp = new Split("M1K", [M1, K]); groups.push(sp); L.TabGrouped({ type: "TabGrouped", target: K }); fakeSplit = null; f(); };
L.drop({ clientX: 100, clientY: 45, screenX: 100, dataTransfer: dt2 }); g.setTimeout = f => f(); L.dragend({});
show(`split made (tree line during preview: ${line2 ? "shown" : "none"}):`);

console.log("--- pinned tabs (| = section boundary) ---");
const showS = label => { ZT.render(); const rows = []; for (const t of tabs) { const n = t.group ?? t; if (rows.at(-1) !== n) rows.push(n); }
  const fmt = n => `${"·".repeat(R.get(n)?.depth ?? 0)}${n.tabs ? "[" + n.tabs.map(t => t.name).join("|") + "]" : n.name}`;
  console.log(label.padEnd(50), rows.filter(n => (n.tabs?.[0] ?? n).pinned).map(fmt).join(" "), " | ", rows.filter(n => !(n.tabs?.[0] ?? n).pinned).map(fmt).join(" ")); };
tabs.length = 0; groups.length = 0;
const mk2 = (name, pinned, opener) => { const t = new Tab(name); t.pinned = pinned; tabs.splice(opener ? tabs.indexOf(opener) + 1 : tabs.length, 0, t); t.openerTab = opener; L.TabOpen({ target: t }); return t; };
const p1 = mk2("p1", true); const p2 = mk2("p2", true, p1); p2.setAttribute("rh-parent", p1.getAttribute("rh-id"));
const n1 = mk2("n1", false); const n1a = mk2("n1a", false, n1); const n1b = mk2("n1b", false, n1a); const m = mk2("m", false);
showS("setup:");
userInput(); gBrowser.pinTab(n1); showS("pin n1 (context menu): its subtree follows:");
userInput(); gBrowser.unpinTab(p1); showS("unpin p1: p1 and p2 move to normal, together:");
// Cross-section drag: m (normal) into the pinned tree, right under n1a, one level deeper than n1a.
{
  const t = m; L.dragstart({ target: t, screenX: 100, composedPath: () => [t] });
  const dt = { dropEffect: "", mozGetDataAt: () => t };
  const ev = { clientX: 100, clientY: 2 * H, screenX: 100 + 28, dataTransfer: dt, preventDefault() {}, target: {} };
  L.dragover(ev);
  g.setTimeout = f => { gBrowser.pinTab(t); f(); };   // Zen pins it as part of its drop
  L.drop(ev); g.setTimeout = f => f(); L.dragend({});
}
showS("drag m into pinned, under n1a (2 levels in):");
// And back: drag n1 (pinned, with subtree) into the normal tree as a child of p1.
{
  const t = n1; L.dragstart({ target: t, screenX: 100, composedPath: () => [t] });
  const dt = { dropEffect: "", mozGetDataAt: () => t };
  const rowsPinned = tabs.filter(x => x.pinned).length;
  const ev = { clientX: 100, clientY: (rowsPinned + 1) * H, screenX: 100 + 14, dataTransfer: dt, preventDefault() {}, target: {} };
  L.dragover(ev);
  g.setTimeout = f => { gBrowser.unpinTab(t); f(); };
  L.drop(ev); g.setTimeout = f => f(); L.dragend({});
}
showS("drag n1 tree back into normal, under p1:");

console.log("--- ctrl+t placement ---");
tabs.length = 0; groups.length = 0;
const T = new Tab("T"); tabs.push(T); L.TabOpen({ target: T });
const T1 = open("T1", T, 1); const T1a = open("T1a", T1, 2); const U = new Tab("U"); tabs.push(U); L.TabOpen({ target: U });
show("setup:");
for (const mode of ["sibling", "child", "end"]) {
  globalThis.NEWTAB = mode; gBrowser.selectedTab = T1; const t = open(`new-${mode}`, null);
  show(`ctrl+t on T1, mode=${mode}:`);
}
globalThis.NEWTAB = undefined; gBrowser.selectedTab = T; open("new-default", null); show("ctrl+t on T (root), default:");

console.log("--- restart safety ---");
{
  tabs.length = 0; groups.length = 0;
  const A2 = new Tab("A2"); tabs.push(A2); L.TabOpen({ target: A2 });
  const B2 = open("B2", A2, 1);
  gBrowser.selectedTab = A2; const C3 = open("C3", null);
  show("setup (C3 via Ctrl+T on A2):");
  lastInputReset();                                   // no recent user input
  move(B2, 2); show("Zen moves B2 below C3 by itself -> flat, parent kept:");
  move(B2, 1); show("...Zen moves it back -> nested again:");

  // "Undo close tab": Firefox creates the tab (TabOpen), then hands it its
  // saved values in the same task. The saved id/parent must win, and the tab
  // must not be moved to where a Ctrl+T tab would go.
  gBrowser.selectedTab = C3;
  const X = new Tab("X"); tabs.splice(2, 0, X);      // restored at its old index, under A2
  globalThis.queueMicrotask = f => Promise.resolve().then(f);
  L.TabOpen({ target: X }); store.set(X, { "rh-id": "saved-x", "rh-parent": A2.getAttribute("rh-id") });
  await null; await null; globalThis.queueMicrotask = f => f();
  show(`undo-close X (saved under A2, while on C3), id=${X.getAttribute("rh-id")}:`);
}
{
  // Closing a parent promotes its children; undoing the close takes back those
  // still where the close put them (K2 is moved under S3 meanwhile).
  tabs.length = 0; groups.length = 0; store.clear(); gBrowser.selectedTab = null;
  const P3 = new Tab("P3"); tabs.push(P3); L.TabOpen({ target: P3 });
  const K1 = open("K1", P3, 1); open("K1d", K1, 2); const K2 = open("K2", P3, 3);
  const S3 = new Tab("S3"); tabs.push(S3); L.TabOpen({ target: S3 });
  gBrowser.selectedTab = S3;
  show("close-undo setup:");
  const closeTab = tab => { tab.closing = true; L.TabClose({ target: tab }); tabs.splice(tabs.indexOf(tab), 1); };
  const undoClose = async (tab, at) => {
    const back = new Tab(tab.name); tabs.splice(at, 0, back);
    globalThis.queueMicrotask = f => Promise.resolve().then(f);
    L.TabOpen({ target: back }); store.set(back, { ...store.get(tab) });
    await null; await null; globalThis.queueMicrotask = f => f();
    return back;
  };
  closeTab(P3); show("close P3: children move up:");
  let back = await undoClose(P3, 0); show("undo-close P3: K1(+K1d), K2 back under it:");
  closeTab(back); show("close P3 again:");
  userInput(); move(K2, 3); ZT.actions.nest(K2); show("move K2 under S3 meanwhile:");
  back = await undoClose(back, 0); show("undo-close P3: K1 back, K2 stays under S3:");
  globalThis.NEWTAB = "end";
  closeTab(back); await undoClose(back, 0); show("newtab-position=end: close + undo-close P3, K1 back:");
  globalThis.NEWTAB = undefined;
  tabs.length = 0; groups.length = 0; store.clear(); gBrowser.selectedTab = null;
  const P4 = new Tab("P4"); tabs.push(P4); L.TabOpen({ target: P4 });
  const K4 = open("K4", P4, 1);
  for (const n of ["S4", "S5"]) { const s = new Tab(n); tabs.push(s); L.TabOpen({ target: s }); }
  closeTab(P4); userInput(); move(K4, 2); show("close P4, then move K4 (root) to the end:");
  back = await undoClose(P4, 0); show("undo-close P4: K4 not re-adopted:");
}
console.log("--- close prompt ---");
{
  // Only a single, real close offers its children: bulk closes (removeTabs)
  // and a tab moving to another window don't.
  const A = ZT.actions;
  const build = () => {
    tabs.length = 0; groups.length = 0; store.clear(); gBrowser.selectedTab = null; toasts.length = 0;
    const p = new Tab("p"); tabs.push(p); L.TabOpen({ target: p });
    const c1 = open("c1", p, 1); open("c1a", c1, 2); open("c2", p, 3);
    const s = new Tab("s"); tabs.push(s); L.TabOpen({ target: s });
    show("setup:");
    return p;
  };
  const toast = () => (toasts[0] ? `"${toasts[0].label.textContent}" [${toasts[0].btn.a.label}]` : "none");
  let p = build(); userInput();
  const closeOne = (tab, detail) => { tab.closing = true; L.TabClose({ target: tab, detail }); tabs.splice(tabs.indexOf(tab), 1); };
  closeOne(p);
  show("user closes p:"); console.log("toast:", toast());
  toasts[0].command(); show("click 'Close them': c1(+c1a), c2 closed:"); console.log("toast:", toast());
  p = build(); userInput(); A.closeTree(p); show("Close Tree on p:"); console.log("toast:", toast());
  p = build(); userInput(); gBrowser.removeTabs(tabs.slice(0, 4)); show("close p and all its descendants together:"); console.log("toast:", toast());
  p = build(); userInput(); gBrowser.removeTabs(tabs.filter(t => t.name !== "c2")); show("Close Other Tabs keeps c2:"); console.log("toast:", toast());
  p = build(); userInput(); closeOne(p, { adoptedBy: {} }); show("p moved to another window:");
  console.log("toast:", toast(), "former-parent on c1:", named("c1").getAttribute("rh-former-parent"));
  p = build(); lastInputReset(); closeOne(p); console.log("closed without user input, toast:", toast());
}
{
  // Saved values that only become readable after startup (Zen settling a
  // space late): the tab nests once Zen reports its spaces restored.
  tabs.length = 0; groups.length = 0;
  const L1 = new Tab("L1"); const L2 = new Tab("L2"); tabs.push(L1, L2);
  store.set(L1, { "rh-id": "late-1" });
  L.AfterWorkspacesSessionRestore({}); show("before saved values arrive:");
  store.set(L2, { "rh-id": "late-2", "rh-parent": "late-1" });
  L.AfterWorkspacesSessionRestore({}); show("after Zen's spaces-restored event:");
}
console.log("--- tree menu actions ---");
{
  const A = ZT.actions;
  const build = () => {
    tabs.length = 0; groups.length = 0; store.clear(); gBrowser.selectedTab = null;
    const r = new Tab("r"); tabs.push(r); L.TabOpen({ target: r });
    const a = open("a", r, 1); const a1 = open("a1", a, 2); const a2 = open("a2", a, 3);
    const b = new Tab("b"); tabs.push(b); L.TabOpen({ target: b }); const b1 = open("b1", b, 5);
    const c = new Tab("c"); tabs.push(c); L.TabOpen({ target: c });
    show("setup:");
    return { r, a, a1, a2, b, b1, c };
  };
  let t = build();
  A.closeTree(t.a); show("close tree a:");
  t = build(); A.closeChildren(t.a); show("close children of a:");
  t = build(); A.closeSiblings(t.b); show("close siblings of b (top level):");
  t = build(); A.closeSiblings(t.a1); show("close siblings of a1:");
  t = build(); A.nest(t.b); show("nest b under the sibling above (a):");
  A.nest(t.r); show("nest r (nothing above): unchanged");
  t = build(); A.unnest(t.a1); show("move a1 out of a (after a's subtree):");
  A.unnest(t.r); show("move r out (top level): unchanged");
  t = build(); A.unnest(t.a); show("move a out of r (after r's subtree):");
  t = build(); gBrowser.selectedTab = t.a;
  L.keydown({ key: "ArrowDown", altKey: true, shiftKey: true, target: {}, preventDefault() {} });
  show("alt+shift+down on a (selected): collapsed");
  const items = Object.fromEntries(ctxMenu.kids[0].kids[0].kids.filter(k => k.id).map(k => [k.id, k]));
  const labels = () => Object.values(items).map(i => `${i.a.label}${i.disabled ? " (off)" : ""}`).join(" | ");
  TabContextMenu.contextTab = t.a; ctxMenu.fire("popupshowing"); console.log("menu on a:", labels());
  TabContextMenu.contextTab = t.r; ctxMenu.fire("popupshowing"); console.log("menu on r:", labels());
  gBrowser.selectedTab = null;
}

console.log("--- drag into a collapsed tab ---");
{
  tabs.length = 0; groups.length = 0; store.clear(); gBrowser.selectedTab = null;
  const q = new Tab("q"); tabs.push(q); L.TabOpen({ target: q }); open("q1", q, 1);
  const s = new Tab("s"); tabs.push(s); L.TabOpen({ target: s });
  const collapsed = () => console.log("q collapsed:", q.hasAttribute("rh-collapsed"));
  const realQSA = document.querySelectorAll;
  document.querySelectorAll = sel => (sel === "zen-workspace" ? [] : realQSA(sel)); // the mock would see the drop highlight as spaces
  ZT.toggleCollapsed(q); show("setup, q collapsed:");
  drag("s", 1, 0, null); collapsed();   // straight below q -> stays its sibling
  drag("s", 1, 14, null); collapsed();  // one indent right -> last child of q, which expands
  document.querySelectorAll = realQSA;
}

console.log("--- multi-select drag ---");
{
  tabs.length = 0; groups.length = 0; store.clear(); gBrowser.selectedTab = null;
  const d = new Tab("d"); tabs.push(d); L.TabOpen({ target: d });
  const e = new Tab("e"); tabs.push(e); L.TabOpen({ target: e }); open("e1", e, 2);
  const f = new Tab("f"); tabs.push(f); L.TabOpen({ target: f });
  const h = new Tab("h"); tabs.push(h); L.TabOpen({ target: h });
  show("setup:");
  const realQSA = document.querySelectorAll;
  document.querySelectorAll = sel => (sel === "zen-workspace" ? [] : realQSA(sel)); // the mock would see the drop highlight as spaces
  gBrowser.selectedTabs = [e, f]; gBrowser.selectedTab = e;
  L.dragstart({ target: e, screenX: 100, composedPath: () => [e] });
  const evm = { clientX: 114, clientY: H, screenX: 114, dataTransfer: { dropEffect: "", mozGetDataAt: () => e }, preventDefault() {}, target: {} };
  L.dragover(evm);
  L.drop(evm); L.dragend({});
  show("drag e(+e1) and f below d as its children:");
  document.querySelectorAll = realQSA;
  gBrowser.selectedTabs = []; gBrowser.selectedTab = null;
}

console.log("--- inactive spaces (Zen 1.22: gBrowser.tabs = active space only) ---");
{
  tabs.length = 0; groups.length = 0;
  const mkIn = (name, space) => { const t = new Tab(name); t.a["zen-workspace-id"] = space; return t; };
  const a1 = mkIn("a1", "s1"), a2 = mkIn("a2", "s1"), b1 = mkIn("b1", "s2"), b2 = mkIn("b2", "s2"), b3 = mkIn("b3", "s2");
  store.set(a1, { "rh-id": "a1" }); store.set(a2, { "rh-id": "a2", "rh-parent": "a1" });
  store.set(b1, { "rh-id": "b1" }); store.set(b2, { "rh-id": "b2", "rh-parent": "b1" }); store.set(b3, { "rh-id": "b3", "rh-parent": "b2" });
  const spaceEls = [
    { pinnedTabsContainer: { children: [] }, tabsContainer: { children: [a1, a2] } },
    { pinnedTabsContainer: { children: [] }, tabsContainer: { children: [b1, b2, b3] } },
  ];
  tabs.push(a1, a2);                                  // only the active space is in gBrowser.tabs
  const realQSA = document.querySelectorAll;
  document.querySelectorAll = sel => (sel === "zen-workspace" ? spaceEls : realQSA(sel));
  L.AfterWorkspacesSessionRestore({});
  const d = t => R.get(t)?.depth ?? 0;
  console.log(`active s1: a1(${d(a1)}) a2(${d(a2)})   inactive s2: b1(${d(b1)}) b2(${d(b2)}) b3(${d(b3)})`);
  document.querySelectorAll = realQSA;
  console.log("--- Sine disables the mod ---");
  const drawn = t => ["rh-nested", "rh-indented", "rh-hidden", "rh-has-children"].filter(k => t.hasAttribute(k)).join(",") || "none";
  console.log(`before: a1=${drawn(a1)} a2=${drawn(a2)}`);
  sineUnload();
  console.log(`after:  a1=${drawn(a1)} a2=${drawn(a2)} running=${!!window.RabbitHole}`);
}
