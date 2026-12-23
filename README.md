# Rabbit Hole

**Tree tabs** built into [Zen Browser](https://zen-browser.app)'s own sidebar — no extension, no second tab list. Tabs nest under the tab they were opened from, subtrees collapse, and drag & drop lets you pick the nesting depth.

It's a userChrome.js mod (installed with the [Sine](https://github.com/CosmoCreeper/Sine) mod manager, or loaded with [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig) for development), so it works on Zen's real tab strip and plays along with spaces, split views, pinned tabs and folders.

Based on [tworekj/zen-tree-tabs](https://github.com/tworekj/zen-tree-tabs) by Jakub Tworek (MIT), renamed to Rabbit Hole. This copy packages it for Sine and fixes collapsing on Zen 1.27. Thanks to Jakub for the original mod.

## Features

- **Automatic nesting** — tabs opened from a link become children of that tab.
- **New tabs (Ctrl+T)** go right below the current tab, as its sibling (configurable: sibling / child / end).
- **Indentation & guide lines** — uses Zen's native indent (same step as its folders) plus thin per-level lines.
- **Collapse / expand** — hover a parent's favicon to get a chevron; collapsed parents show a badge with the number of hidden tabs. Selecting a hidden tab (Ctrl+Tab, search…) expands its branch.
- **Drag & drop with depth picking** — the drop line shows where the tab lands and at what level; drag sideways to nest deeper or pull out. The future parent is highlighted (or the space header, for a top-level drop). Subtrees move along with their root. Nesting into a collapsed tab expands it.
- **Split views are tree nodes** — a split nests, has children, and drags as one unit. Drag-onto-a-tab splitting still works (hover a tab's middle).
- **Pinned tabs have their own tree** per space. Pinning/unpinning a tab moves its whole subtree; you can drag between the pinned and normal trees at any depth.
- **Closing a parent** moves its children up one level, and a toast offers to close them too ("Close them"); closing a whole tree or several tabs at once doesn't ask. Undoing the close puts the children back.
- **Persistent** — the tree survives restarts and "undo close tab" (stored via SessionStore).

Zen's own folders and Essentials are left alone.

### Closing and reopening a parent

| Close "Trip to Lisbon": its children move up, and you can close them too | Undo the close: they're back under it |
| --- | --- |
| <img src="docs/images/close-parent.png" height="360" alt="Hotels and Flights are now top-level tabs; a toast next to the sidebar says Closed tab had 3 child tabs, with a Close them button"> | <img src="docs/images/reopen-parent.png" height="360" alt="Trip to Lisbon is back, with Hotels and Flights nested under it again"> |

### Dropping into a collapsed tab

| Drag "News" below collapsed "Recipes" and move right | Drop: it becomes the last child and "Recipes" expands |
| --- | --- |
| <img src="docs/images/drag-into-collapsed.png" height="360" alt="Recipes is highlighted as the future parent, with an indented drop line below it"> | <img src="docs/images/dropped-into-collapsed.png" height="360" alt="Recipes is expanded and News is its last child"> |

## Install

Requirements: Zen Browser (developed against **1.22.3b**, Firefox 156 base). Tested on **1.27.1b** with Sine 2.3.3 on macOS: nesting, collapse, drag & drop, disabling in Sine and restarts.

### With Sine

You need [Sine](https://github.com/CosmoCreeper/Sine) installed already.

> [!IMPORTANT]
> This mod isn't in Sine's store, so Sine treats it as unofficial and **won't run it** unless you turn on **Enable installing JS from unofficial sources** (the `sine.allow-unsafe-js` pref). It still shows as installed and enabled, with no error. That setting lets any mod you install from a GitHub link run with full browser access, so only install mods you trust.

1. Open Zen's settings → **Sine Mods**.
2. Click the gear next to the install field and turn on **Enable installing JS from unofficial sources**.
3. Enter `andrader/rabbit-hole` in the install field and click **Install**.
4. Restart Zen.

Sine updates the mod from this repository. You can disable or remove it from Sine's mod list without a restart; the tabs go back to flat, and the tree comes back when you turn it on again.

Don't install it together with another mod or add-on that also draws tab trees (e.g. Ludonope's Zen Tree Tabs): both would rewrite the same tabs.

### With fx-autoconfig (development)

`install.sh` assumes Linux paths.

```sh
git clone https://github.com/andrader/rabbit-hole.git
cd rabbit-hole
./install.sh                      # or: ./install.sh "/path/to/zen/profile"
```

The script:

1. clones fx-autoconfig into `vendor/`,
2. copies its loader files into your profile's `chrome/utils/`,
3. symlinks `src/rabbit-hole.uc.js` and `src/rabbit-hole.css` → `chrome/JS/`,
4. prints two `sudo cp` commands for the one-time program-side loader (`config.js`, `config-prefs.js` into the Zen install directory, e.g. `/opt/zen-browser-bin`). Run those yourself.

Restart Zen. In the Browser Console (Ctrl+Shift+J) you should see `[rabbit-hole] loaded, script saved …`. If nothing loads on the very first install, use **about:support → Clear startup cache…** once.

> A Zen update may replace its program directory. If the mod stops loading after an update, re-run the two `sudo cp` commands.

## Usage

| Action | How |
|---|---|
| Nest a tab | Open it from a link, or drag it and move the pointer **right** (one indent ≈ one level) |
| Un-nest | Drag and move the pointer **left** |
| Collapse / expand | Hover a parent's favicon → click the chevron |
| Move a whole branch | Drag its root tab |
| Pin a branch | Pin its root (context menu or drag into the pinned area) |
| Make a split | Drag a tab onto the middle of another tab and hold briefly |
| Reload the mod | **Ctrl+Alt+Shift+R** (picks up edits to the JS and CSS, no restart) |

### Tree menu and shortcuts

Right-click a tab and open **Tree** (not shown for essentials, folder tabs and other non-tree tabs):

- **Collapse Tree / Expand Tree**, **Close Tree** (the tab and everything below it), **Close Children**, **Close Siblings** (its siblings, each with their own children).
- **Nest Under Sibling Above**: becomes the last child of the sibling above it.
- **Move Out of Parent**: becomes the next sibling of its parent, after the parent's branch.
- **Collapse All Trees / Expand All Trees** in the current space.

Shortcuts on the selected tab (ignored while typing in a text field):

| Shortcut | Action |
|---|---|
| **Alt+Shift+Right** | Nest Under Sibling Above |
| **Alt+Shift+Left** | Move Out of Parent |
| **Alt+Shift+Down** | Collapse / expand the tab's branch |

Dragging several selected tabs works too: they land together at the previewed spot, each one with its children, and become siblings at that level.

## Settings (`about:config`)

| Pref | Type | Default | Meaning |
|---|---|---|---|
| `rabbit-hole.newtab-position` | string | `sibling` | Where Ctrl+T / new-tab-button tabs go: `sibling` (below the current tab, same level), `child` (last child of the current tab), `end` (end of the list) |
| `rabbit-hole.block-tab-split` | bool | `false` | Disable Zen's drag-onto-a-tab split view while dragging tree tabs |
| `rabbit-hole.debug` | bool | `false` | Log drag/drop and tree decisions to the Browser Console (takes effect immediately) |

Create a pref with the **+** button if it doesn't exist yet.

Look & feel lives in `src/rabbit-hole.css` (`--rh-guide-width`, `--rh-guide-color`, badge style…). The indent step is `INDENT_PX` in the script.

## Development

- Edit files in `src/` — they're symlinked into the profile — then press **Ctrl+Alt+Shift+R** in Zen.
- `node tests/scenarios.mjs` runs the tree logic against a mocked tab strip (no browser needed) and prints the resulting trees for nesting, drag/drop, splits, pinned tabs and new-tab placement.
- How it works and which Zen internals it relies on: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Known limitations

- Relies on Zen/Firefox internals (see the architecture doc); a Zen update can break it.
- Tabs inside Zen folders and Essentials are not part of the tree.
- Links and Ctrl+T from a pinned tab open normal tabs, which aren't nested (they're in the other section).
- Multi-selected tabs (other than the tabs of one split) are dragged by Zen without tree handling.
- Pinning a branch pins its tabs one by one, which can take a moment for large branches.

## License

[MIT](LICENSE)
