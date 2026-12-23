# Architecture

How Rabbit Hole works, and which Zen/Firefox internals it depends on. Read this before changing the script or when a Zen update breaks something.

## Loading

- Two loaders run the same file in every browser window:
  - **Sine** reads `theme.json`, downloads the repository and loads `chrome://sine/content/<mod id>/src/rabbit-hole.uc.js` once the window has loaded.
  - **fx-autoconfig** (development) loads `chrome/JS/rabbit-hole.uc.js`, a symlink into `src/`. The `// @ignorecache` header makes it read the file from disk at each start (no startup-cache clearing).
- The script takes its own URL from `Components.stack.filename`, waits for the window's `browser-delayed-startup-finished`, then for Zen's spaces. It uses nothing loader-specific; Sine's `window.addUnloadListener` is called only if present.
- The whole script is one async IIFE. It first calls `window.RabbitHole?.destroy()`, so loading it again replaces the running instance — that's how **Ctrl+Alt+Shift+R** hot-reloads: it loads its own URL with a `?<timestamp>` query (a `chrome:` URL; the subscript loader refuses `file:` URLs) and the new copy tears the old one down. If loading fails, the old instance keeps running.
- All listeners are registered with one `AbortController` signal; `destroy()` aborts it and removes the stylesheet. When Sine disables or removes the mod it calls `unload()`, which also clears indentation, hidden state and twisties from every tab.
- The CSS is `rabbit-hole.css` next to the script, loaded as an author sheet with a `?<timestamp>` query so a reload never gets a cached copy.

## Data model

- **Nodes.** The tree is made of nodes: a plain tab, or a whole split view (Zen's `tab-group[split-view-group]`).
- **State lives on tabs**, as attributes mirrored to SessionStore custom tab values:
  - `rh-id` — stable id per tab,
  - `rh-parent` — the parent's id (any tab id of the parent node),
  - `rh-collapsed`,
  - `rh-former-parent` — id of the closed tab whose child this was; set on a real close (not a move to another window or a folder join), used by undo-close to put children back and by the close-children toast. Each child remembers only its last former parent, so undoing nested closes in reverse order (close child C, then its parent A, undo A, undo C) leaves C's child under A.
  All tabs of a split carry the same parent/collapsed values (`syncNodeState`), and a child may point at either tab of a split, so a split keeps its children when one tab leaves.
- **Saved values win until a tab is claimed.** Firefox hands a restored tab its saved values *after* creating it (after `TabOpen`), and `SSTabRestoring` only fires once its content loads — never, for tabs that stay unloaded. So the mod treats SessionStore as the truth for any tab it hasn't `claim()`ed yet: claiming reads the saved values onto the tab first; only claimed tabs are ever written back. Nothing is claimed before `SessionStore.promiseAllWindowsRestored`, `SSWindowRestored` re-claims a window, and `TabOpen` decides "new vs restored" in a microtask (after Firefox applied any saved values). `SSTabRestoring` never deletes saved values.
- **Only your actions rewrite the tree.** Move repairs, pin/unpin subtree moves and folder exits run only within 1.5 s of trusted user input (mouse, key, menu command, drop) and after startup; Zen moves/pins tabs on its own during restore, sync and space changes.
- **Sections.** Each space has two independent trees: pinned tabs and normal tabs (`sectionOf()`). Tabs in Zen folders, Essentials, Glance and Zen's empty tab are not tree tabs (`isTreeTab()`).

## Rendering

`render()` is a pure function of tab order + parent ids (it never rewrites parent ids):

- Walk each section's nodes in order with a stack of open ancestors. A node nests only if its parent is on the stack, i.e. directly above its subtree; otherwise it renders at depth 0. A node without a parent clears the stack.
- Depth → `--zen-folder-indent` on the node element (Zen's own indent property — its CSS applies `margin-inline-start: var(--zen-folder-indent)` to tabs and split groups when the sidebar is expanded). The element gets `rh-indented` so we only ever remove indents we set (Zen folders use the same property).
- Guide lines are a `::before` on nested nodes, drawn in the indent margin with a repeating gradient (one line per level, centred in its column). Tabs sit edge to edge, so lines join up across a subtree.
- The collapse chevron and hidden-count badge are injected into the favicon's `.tab-icon-stack` (a stack, so they overlay the icon and take no width).
- Collapsed subtrees are hidden with `rh-hidden` → `display: none !important`, scoped under `#tabbrowser-tabs` so it outranks Zen's own `#tabbrowser-tabs .tabbrowser-tab { display: flex !important }` (Zen 1.27). Selecting a hidden tab expands its ancestors.

Renders are batched with `requestAnimationFrame` (`scheduleRender`).

## Placement rules

A slot is a gap between two nodes `prev` / `next` of a section. Valid depths for something dropped there:

- `maxDepth` = depth(prev) + 1 (child of prev; a collapsed prev expands when it gets the node),
- `minDepth` = min(depth(next), maxDepth) — shallower would cut `next` off from its parent.

The parent at depth *d* is prev's ancestor at depth *d − 1* (`parentAt`).

- **Opening:** links → last child of the opener; Ctrl+T → per `newtab-position` (sibling/child/end). The tab is moved right after the base's whole subtree.
- **Closing:** children re-link to another tab of the same split if one remains, otherwise to the closed tab's parent (one level up).
- **Foreign moves** (Zen, keyboard shortcuts, unpreviewed drops) go through `repair()`: keep the parent if still valid at the new spot, else take `minDepth`; the subtree is carried along.
- **Pin/unpin** from anywhere moves the node and its whole subtree to the other section's top level (`on_TabPinChanged` → `carrySubtree`, which pins/unpins descendants first). If Zen made it an Essential or put it in a folder instead, its children move up a level.

## Drag & drop

The mod owns the preview while a tree node is dragged over a tab list:

1. **Pickup:** `dragstart` finds the tab via `event.composedPath()` (drags can start on a text node or a split's frame). Fallback: the first `dragover` reads the dragged tab from Firefox's drag data (`application/x-moz-tabbrowser-tab`) and the start position from `tab._dragData.screenX`.
2. **Preview** (every `dragover`): the section comes from which container the pointer is over (`space.pinnedTabsContainer` / `space.tabsContainer` + the empty space below); the gap from the pointer's height (upper/lower half of the node under it); the depth from sideways distance since pickup (`DRAG_LEVEL_PX`, equal to the indent). We draw `#rh-drop-line`, hide Zen's `#zen-drag-indicator`, highlight the future parent (or the space header for depth 0), and `preventDefault()` so the drop always fires.
3. **Hand-off to Zen:** the preview clears when Zen shows its split preview (`zen-split-fake-tab` exists), when the pointer is over/next to a `zen-folder`, or outside the tab lists — Zen's own drop applies there.
4. **Drop:** after Zen's own drop handler has run (`setTimeout 0`), `applyDrop` pins/unpins as needed, moves the node + subtree to the previewed slot and sets the parent. If the drop made a split, the split takes the target tab's place in the tree.

**Several selected tabs:** if the dragged tab is among several selected tabs and all of them are tree tabs of the same section, `beginDrag` carries them all. Roots are the selected nodes with no selected ancestor; the carried set is the roots plus all their descendants (`drag.items`, in tab order). On drop they move together to the slot, each root gets the slot's parent, and everyone else keeps their parent. Any non-tree tab in the selection, or a selection in another section, means no tree drag.

**Tree menu:** a "Tree" submenu (`#rh-tree-menu`) is inserted into `#tabContextMenu` and removed in `destroy()`. Its items call the functions in `actions` (exposed as `window.RabbitHole.actions`) on `TabContextMenu.contextTab`'s node; labels and disabled state are set on `popupshowing`. The same actions run from a window `keydown` listener (Alt+Shift+Right/Left/Down) on `gBrowser.selectedTab`. Closing goes through `gBrowser.removeTabs`; Move Out of Parent moves the branch with `moveTabsAfter` inside `moveOurselves`.

Optional: `block-tab-split` turns Zen's drag-over split off while dragging by flipping the **default** of `zen.splitView.enable-drag-over-split` (never written to disk; skipped if the user set that pref).

## Zen / Firefox internals relied on

Checked against Zen 1.22.3b (Firefox 156). On Zen 1.27.1b, loading, link nesting, indentation, the twisty and badge, collapsing, drag & drop, Sine unload and restarts were tested; the rest of this table wasn't rechecked one by one. If something breaks after an update, start here.

| Internal | Used for |
|---|---|
| `gZenWorkspaces.promiseInitialized`, `.activeWorkspace`, `.activeWorkspaceElement` (`.tabsContainer`, `.pinnedTabsContainer`, `.indicator`) | waiting for Zen, drop areas, space header highlight |
| `zen-workspace` elements' `.pinnedTabsContainer` / `.tabsContainer` children | `allTabs()`: every space's tabs. **`gBrowser.tabs` only holds the active space's tabs** in Zen 1.22, so it can't be used for the tree |
| `zen-workspace-id`, `zen-essential`, `zen-glance-tab`, `zen-empty-tab` tab attributes | sections and exclusions |
| `--zen-folder-indent` + Zen's `margin-inline-start` rule | indentation |
| `tab-group[split-view-group]`, `group.tabs` | split nodes |
| `gBrowser.moveTabsAfter/Before`, `moveTabAfter` (Zen-patched to treat splits as units) | placing nodes |
| `gBrowser.pinTab/unpinTab` (Zen pins whole splits via `gZenFolders.handleTabPin`) | section moves |
| `tab.openerTab` (set before `TabOpen` fires) | link nesting |
| `SessionStore.get/set/deleteCustomTabValue`, `SSTabRestoring` | persistence |
| `#zen-drag-indicator`, `zen-split-fake-tab`, `zen-folder` | drag hand-off |
| `tab._dragData.screenX`, drag type `application/x-moz-tabbrowser-tab` | drag pickup fallback |
| `.tab-icon-stack` | twisty & badge |
| `gZenUIManager.showToast(id, { timeout, button: { id, command } })` / `.hideToast(id)`; the toast is an `hbox.zen-toast` (expando `_messageId`, `vbox > label`, the button) built synchronously inside `#zen-toast-container` | "Closed tab had N child tabs / Close them" prompt: labels are Fluent ids only, so we overwrite the label text and set the button's `label` right after `showToast` (Zen 1.27.1b) |
| Zen's `#tabbrowser-tabs .tabbrowser-tab { display: flex !important }` | the `rh-hidden` rule must outrank it |
| Sine's `window.addUnloadListener` (when loaded by Sine) | clean unload when the mod is disabled |

## Tests

`tests/scenarios.mjs` evaluates the script against a mocked `gBrowser`/Zen (tabs, split groups, pinned/normal containers with fake geometry, a fake drop line) and prints the resulting tree after each scenario (`·` = one level, `[A|B]` = split, `|` = pinned/normal boundary). It covers nesting, closing, drag depth picking, drops into the empty space, text-node drag starts, splits, split-by-drag, pinned trees, cross-section drags, new-tab placement and Sine's unload (tabs go flat). It doesn't assert — read the output against the scenario labels.
