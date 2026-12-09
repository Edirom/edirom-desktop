# Edirom Desktop

Desktop shell for Edirom Online as web components: `<edirom-desktop>`, `<edirom-topbar>` and `<edirom-taskbar>`. It replaces the ExtJS desktop (`app/view/desktop/*`) of Edirom-Online-Frontend. Windows and the navigator are not part of this package; they are placed into slots and register with the desktop.

## Usage

```html
<script type="module" src="path/to/edirom-core-web-components/src/edirom-icon.js"></script>
<script type="module" src="path/to/edirom-desktop/edirom-desktop.js"></script>

<edirom-desktop works='[{"id":"w1","title":"Der Freischütz"}]' active-work="w1">
  <div slot="workspace"><!-- windows --></div>
  <edirom-navigator slot="navigator"></edirom-navigator>
  <edirom-connected-workspace slot="topbar-actions"></edirom-connected-workspace>
</edirom-desktop>
```

The bars can also be used on their own (`<edirom-topbar>`, `<edirom-taskbar>`).

`<edirom-icon>` from [edirom-core-web-components](https://github.com/Edirom/edirom-core-web-components) must be loaded by the host page; this package does not import it.

All events are `CustomEvent`s with `bubbles` and `composed`, so they can be handled on any ancestor or on `document`. The elements never change application state themselves; they request it and expect the host to update their attributes and properties.

## Development

Node 20 or newer. The ARIA contract test needs the `jsdom` dev dependency.

```sh
npm install
npm test                          # unit tests
python3 -m http.server 8090       # then open http://localhost:8090/demo/
```

The demo loads `<edirom-icon>` from jsDelivr, pinned to the commit used by Edirom-Online-Frontend. The bar icons are CSS masks that need the app's theme; the demo does not load it, so it shows them as `<edirom-icon>` ligatures instead (the icons the app used before). It plays the host role for an `<edirom-desktop>` with fake windows and a fake navigator. Every event and the latest `desktop-resize` metrics are shown in a side panel.

## `<edirom-desktop>`

The shell: `<edirom-topbar>` at the top, the desktop surface (background, wallpaper, workspace, navigator column) in the middle and `<edirom-taskbar>` at the bottom. It owns the window registry and derives the task buttons and the pressed state of the concordance navigator button from it.

Window content is never moved into the shadow DOM. Windows live in the light-DOM element in the `workspace` slot, so ExtJS windows keep their global styles. The host renders and moves windows and reports their state through the registry methods; the desktop does not touch window elements.

| Attribute | Property | Description |
|---|---|---|
| `wallpaper` | `wallpaper` | Image URL drawn over the background. Tiled unless `wallpaper-stretch` is set. Without it the default gradient of the Edirom theme shows. |
| `wallpaper-stretch` | `wallpaperStretch` | Stretches the wallpaper to the surface. |
| `labels` | `labels` | JSON object with labels for the desktop and both bars; each one picks its [keys](#labels). |
| `lang` | `lang` | Current language of the language switch. Falls back to the nearest `lang` of an ancestor when the desktop is connected. |
| `works` | `works` | Passed to the top bar. |
| `active-work` | `activeWork` | Passed to the top bar; updated when the user picks a work. |
| `logo` | | Passed to the top bar. |
| `measures-visible` | `measuresVisible` | Passed to the task bar; updated when the toggle is clicked. |
| `annotations-visible` | `annotationsVisible` | Passed to the task bar; updated when the toggle is clicked. |
| `show-language-switch` | `showLanguageSwitch` | Passed to the task bar. |
| `languages` | `languages` | Passed to the task bar. |
| | `concordanceNavigatorOpen` | Read only. True while a window with `kind: "concordance-navigator"` is shown. |

| Slot | Description |
|---|---|
| `workspace` | Light-DOM container for the windows. It fills the surface (`position: absolute; inset: 0`); window rects are relative to it. |
| `navigator` | Navigator column at the top right of the surface. Its width is subtracted from the usable size; its height is capped at the surface height. Hidden while empty. |
| `topbar-actions` | Forwarded to the `actions` slot of the top bar, e.g. `<edirom-connected-workspace>`. |

Window registry methods (see [Window registry](#window-registry-srcwindow-registryjs) for the entry fields):

| Method | Description |
|---|---|
| `registerWindow(entry)` | Adds a window on top. Use `kind: "concordance-navigator"` (exported as `CONCORDANCE_NAVIGATOR_KIND`) for the concordance navigator. |
| `unregisterWindow(id)` | Removes a window. |
| `updateWindow(id, patch)` | Reports title, icon, flag or rect changes. |
| `setActiveWindow(id)` | Brings a window to the front; clears `hidden` and `minimized`. |
| `hasWindow(id)`, `getWindow(id)` | Lookup. |
| `getWindows({ excludeSpecial, excludeMinimized, excludeHidden, kind })` | Windows in registration order. |
| `getActiveWindow()` | Topmost shown window or `null`. |

The `zOrder` of an entry is its position in the stacking order: `0` for the bottom window, higher for windows above it. It is the order the host reported: a registered window starts on top and `setActiveWindow` brings a window to the front. The desktop does not read stacking from the DOM, so a host that raises windows by other means must report them with `setActiveWindow`. The rank is set by the desktop and ignored in `updateWindow` patches; it changes for other windows whenever one is raised.

Layout methods, identical to the ExtJS desktop:

| Method | Description |
|---|---|
| `getUsableSize()` | Workspace size minus the navigator width and a 10 px bottom margin. |
| `getSizeAndPosition(maxWidth, maxHeight)` | Default rect for a new window, cascaded away from the shown windows. |
| `getLayout(mode, count)` | `count` rects for `cascade`, `grid`, `vertical` or `horizontal`. |
| `getTopBarHeight()`, `getTaskBarHeight()` | Bar heights in pixels. |
| `focusSearch()` | Moves focus to the search field. |
| `announce(message)` | Writes `message` to a visually hidden polite live region (`role="status"`) on the next frame, so the same text is announced again. Arranging windows announces `arrangedCascade`, `arrangedGrid`, `arrangedVertical` or `arrangedHorizontal`. Closing more than one window announces `windowsClosed`, with `{count}` replaced by how many close. |

All events of both bars bubble through the desktop unchanged, with two additions to the details:

| Event | Detail | When |
|---|---|---|
| `sort-windows-request` | `{ mode, rects }` | As in the task bar; `rects` maps window ids to target rects (`getSortRects` of the registry, workspace coordinates). |
| `window-close-request` | `{ scope, id, ids }` | As in the task bar, but for `others` and `all` the `ids` cover every registered window, including those without a task button, as the ExtJS desktop did. |
| `active-window-change` | `{ id, previousId }` | The active window changed, e.g. after the active window was minimized or unregistered. `id` is `null` when no window is shown. |
| `desktop-resize` | `{ usableSize, topBarHeight, taskBarHeight }` | After connecting and whenever one of the values changes (surface, bars or navigator resized). |

## `<edirom-topbar>`

Home button, work switcher, search field and a slot for further actions. The search control is a native `<button type="submit">` (`part="search-button"`). The icon inside it is `aria-hidden`; the button's name is the `search` label.

| Attribute | Property | Description |
|---|---|---|
| `works` | `works` | JSON array `[{ "id", "title" }]`. The work switcher is hidden when empty. |
| `active-work` | `activeWork` | Id of the selected work. Updated when the user picks a work. |
| `labels` | `labels` | JSON object overriding the [top bar labels](#labels). |
| `logo` | | Image URL for the home button. Defaults to a home icon. |
| | `searchValue` | Current text of the search field. |

| Method | Description |
|---|---|
| `focusSearch()` | Moves focus to the search field. |

| Slot | Description |
|---|---|
| `actions` | Right end of the bar, e.g. `<edirom-connected-workspace>`. |
| `logo` | Custom content for the home button. |

| Event | Detail | When |
|---|---|---|
| `home-request` | `null` | The home button was clicked. |
| `work-select` | `{ workId, previousWorkId }` | The user picked a different work. `active-work` is already updated. |
| `search-request` | `{ term }` | Enter in the search field or the search button. `term` is the raw field value and may be empty. |

## `<edirom-taskbar>`

Window arrangement and global toggles on the left, one button per window in the middle, about/help on the right. Each tool is a native `<button type="button">` (`part="tool"`) with an `aria-hidden` icon. Toggles expose their state with `aria-pressed`.

| Attribute | Property | Description |
|---|---|---|
| `measures-visible` | `measuresVisible` | Pressed state of the measure numbers toggle. |
| `annotations-visible` | `annotationsVisible` | Pressed state of the annotations toggle. |
| `concordance-navigator-open` | `concordanceNavigatorOpen` | Pressed state of the concordance navigator button. Not changed by the bar itself. |
| `show-language-switch` | | Shows the language switch (hidden by default, as in Edirom Online today). It is a dropdown button with the code of the current language (from `lang`) and a chevron; it opens a menu of the languages above itself, the current one marked. |
| `languages` | `languages` | JSON array `[{ code, name }]` of the languages in that menu, e.g. `[{ "code": "de", "name": "Deutsch" }]`. Defaults to German and English. Without a `lang`, English is the current language. |
| `labels` | `labels` | JSON object overriding the [task bar labels](#labels). |
| | `windows` | Task buttons, as returned by `WindowRegistry#getTaskbarItems()`: `[{ id, title, icon, active, hidden, minimized, maximized }]`. `icon` is an `<edirom-icon>` name. |

| Event | Detail | When |
|---|---|---|
| `sort-windows-request` | `{ mode }` with `cascade`, `grid`, `vertical` or `horizontal` | A sort button was clicked. `cascade` is the standard stacked view: the windows are placed like new windows, each one 20/15 px right of and below the previous one. `<edirom-desktop>` will add the target rects. |
| `toggle-measures-global` | `{ visible }` | The measure numbers toggle was clicked. The attribute is already updated. |
| `toggle-annotations-global` | `{ visible }` | The annotations toggle was clicked. The attribute is already updated. |
| `concordance-navigator-toggle-request` | `null` | The concordance navigator button was clicked. |
| `open-about-request`, `open-help-request` | `null` | About or help was clicked. |
| `language-change-request` | `{ lang, previousLang }` | A language other than the current one was picked in the language switch. `lang` is its code. The bar does not change `lang` itself. |
| `window-focus-request` | `{ id }` | Task button of a hidden, minimized or inactive window: show it and bring it to the front. |
| `window-minimize-request` | `{ id }` | Task button of the active window, or "Minimize" in the window menu. |
| `window-restore-request` | `{ id }` | "Restore" in the window menu. |
| `window-maximize-request` | `{ id }` | "Maximize" in the window menu. |
| `window-close-request` | `{ scope, id, ids }` | "Close", "Close other windows" or "Close all windows". `scope` is `window`, `others` or `all`; `ids` lists the affected task buttons. Windows without a task button are the host's decision. |

The three toolbars (window tools, open windows, help and settings) each keep a single Tab stop. ArrowLeft and ArrowRight move inside the current toolbar and wrap. Home and End move to the first and last visible button. Buttons with the `hidden` attribute are skipped. In the window bar the active window's button is the Tab stop, or the first button when no window is active. The window menu opens on right click, the context menu key or Shift+F10 on a task button. Task buttons expose that shortcut with `aria-keyshortcuts="Shift+F10"`.

## Labels

English defaults; pass translations through the `labels` attribute or property. Unknown keys are ignored.

| Element | Keys |
|---|---|
| `<edirom-desktop>` | `workspace` |
| `<edirom-topbar>` | `topbar`, `home`, `homeLabel`, `workSwitch`, `searchField`, `search` |
| `<edirom-taskbar>` | `taskbar`, `windowTools`, `appTools`, `sortCascade`, `sortGrid`, `sortVertical`, `sortHorizontal`, `showMeasures`, `showAnnotations`, `concordanceNav`, `windowBar`, `scrollWindowsLeft`, `scrollWindowsRight`, `about`, `help`, `languageSwitch`, `windowMenu`, `restore`, `minimize`, `maximize`, `close`, `closeOther`, `closeAll`, `stateMinimized`, `stateHidden`, `arrangedCascade`, `arrangedGrid`, `arrangedVertical`, `arrangedHorizontal`, `windowsClosed` |

`workspace` names the main landmark. `topbar`, `taskbar`, `windowTools`, `appTools` and `windowBar` name the banner, the task bar region and its toolbars. `scrollWindowsLeft` and `scrollWindowsRight` name the two buttons that scroll the window bar; they are shown only while the window buttons do not all fit, and the button at the end of the scroll range is dimmed (`aria-disabled`). `stateMinimized` and `stateHidden` are added to a task button's accessible name. `arrangedCascade`, `arrangedGrid`, `arrangedVertical`, `arrangedHorizontal` and `windowsClosed` are the live announcements; `windowsClosed` may contain `{count}`.

## Styling

| Custom property | Default | Description |
|---|---|---|
| `--primary-color` | `#000000` | Focus outlines. |
| `--text-color` | `#000000` | Text of both bars, e.g. the window titles on the task buttons. |
| `--icon-color` | text color | Icon color (applied by `<edirom-icon>`). |
| `--secondary-color` | `#cacaca` | Hover background in menus (also used by `<edirom-icon>`). |
| `--edirom-desktop-bar-background` | `#cccccc` | Base color of both bars. |
| `--edirom-desktop-muted-color` | `#666666` | Home label. |
| `--edirom-desktop-font` | `13px/1.3 helvetica, arial, verdana, sans-serif` | Font of both bars and menus. |
| `--edirom-desktop-background` | gradient from `#586e75` to `#839496` | Background of the desktop surface, below the wallpaper. |
| `--edirom-topbar-height` | `41px` | |
| `--edirom-topbar-search-width` | `180px` | |
| `--edirom-taskbar-height` | `42px` | Height of the task bar card. |
| `--edirom-taskbar-font` | font of the bars | Font of the task bar only. |
| `--edirom-taskbar-button-width` | `140px` | |
| `--edirom-tooltip-background` | `--text-color` | Bubble and arrow of the tooltips of the bar buttons. |
| `--edirom-tooltip-color` | `#ffffff` | Text of the tooltips. |
| `--edirom-tooltip-radius` | `10px` | Corner radius of the tooltips. |
| `--edirom-tooltip-font` | `700 14px/1.2 helvetica, arial, verdana, sans-serif` | Font of the tooltips. |
| `--edirom-hover-background` | `#f4f7fa` | Hovered or focused entry of the work select list. |
| `--edirom-selected-background` | `#e8f2fc` | Selected entry and open state of the work select. |
| `--edirom-selected-color` | `#14508f` | Text color of the selected entry. |
| `--edirom-popup-background` | `#ffffff` | Background of the work select list and its entries. |
| `--edirom-popup-shadow` | `0 3px 5px rgba(0, 0, 0, 0.3)` | Shadow of the work select list. |
| `--edirom-control-radius` | `10px` | Corner radius of the entries of the work select list. |

Parts of `<edirom-desktop>`: `topbar`, `surface`, `wallpaper`, `workspace`, `navigator`, `taskbar`. The surface is its own stacking context, so window z-indices never cover the bars or their menus.

The buttons of the task bar and the home and search buttons of the top bar show a tooltip with their text (from `data-tooltip`) instead of the native `title` popup, which cannot be styled. Its look comes from the tooltip properties above.

Parts of the bars: `bar`, `home-button`, `home-label`, `topbar-separator`, `work-switch`, `chevron`, `chevron-open`, `search`, `search-field`, `search-button`, `search-icon`, `actions`, `taskbar-bar`, `tools-start`, `layout-switcher`, `layout-tool`, `tool-icon`, `tool-icon-sort-cascade`, `tool-icon-sort-grid`, `tool-icon-sort-vertical`, `tool-icon-sort-horizontal`, `toggle-tools`, `toggle-tool`, `concordance-tool`, `tool-pressed`, `tool-icon-toggle-measures`, `tool-icon-toggle-annotations`, `tool-icon-concordance-navigator`, `taskbar-separator`, `end-side`, `tools-end`, `app-tools`, `app-tool`, `tool-icon-about`, `tool-icon-help`, `tool`, `language-button`, `language-code`, `language-chevron`, `language-menu`, `language-item`, `language-item-checked`, `language-badge`, `language-badge-checked`, `language-name`, `window-scroller` (the window bar with its two scroll buttons), `scroll-button` with `scroll-left` or `scroll-right` (the scroll buttons, shown only while the window buttons overflow; their chevrons are the masks `scroll-icon-left` and `scroll-icon-right`, which the host sets), `window-bar`, `task-button`, `task-button-active`, `task-icon`, `menu`, `menu-item`. A task button has the part `task-button`, plus `task-button-active` while its window is the active one; `task-icon` is the window icon before the title; a window registered without an icon has none. The four buttons of the layout switcher (`layout-switcher`) have the parts `tool` and `layout-tool`; their icons are masks (`tool-icon` plus `tool-icon-<action>`) whose `mask-image` the host sets. The first button (`sort-cascade`) returns the windows to the standard stacked view. The two toggles sit in `toggle-tools` (parts `tool` and `toggle-tool`), the concordance navigator button has the parts `tool` and `concordance-tool`; the two toggles have mask icons and get the extra part `tool-pressed` while they are pressed (`::part()` cannot match `aria-pressed`). The concordance navigator button is always a blue tile with the white glyph `ic-Concordance-white.svg`, drawn as an image instead of a mask; it has no pressed look of its own, as in the design. `topbar-separator` is the divider between the home label and the work select. `taskbar-separator` is the divider between the left tools and the window bar, and also the one after the language switch (only shown with `show-language-switch`). The right side (`end-side`) holds the toolbar `tools-end` (language switch, separator, then `app-tools` with the `app-tool` buttons about and help, whose mask icons are `tool-icon-about` and `tool-icon-help`). The `bar` of the task bar is exported as `taskbar-bar`, so it does not share a part name with the top bar. The language switch is a `tool` with the part `language-button`, holding `language-code` (the code of the current language) and `language-chevron` (a mask). Its menu has the parts `menu` and `language-menu`; each language is a `menu-item` and `language-item` with a `language-badge` (the code) and a `language-name`, and the current one gets the extra parts `language-item-checked` and `language-badge-checked` (`::part()` cannot match `aria-checked`). The space between the items comes from `--edirom-desktop-menu-item-gap`. `search-button` and `tool` are native buttons; the `<edirom-icon>` inside them is `aria-hidden`. `chevron` (and `chevron-open`, shown instead of it while the work select is open) and `search-icon` are masks (and in browsers with customizable selects, `appearance: base-select`, the list of the work select is styled like the design's menu; other browsers show their native list): the host sets their `mask-image`, the icon takes its color from the component.

## Layout (`src/layout.js`)

Pure functions. Rects are `{ x, y, width, height }` in pixels.

| Function | Description |
|---|---|
| `getUsableSize(surface, { navigatorWidth = 0, bottomMargin = 10 })` | Area available for windows. |
| `getSizeAndPosition(usableSize, occupied, { maxWidth, maxHeight })` | Default rect for a new window: two thirds of the usable width, cascaded 20/15 px away from each occupied top-left corner. Minimum 300 px before cascading. |
| `getLayout(mode, count, usableSize, origin)` | Rects for `mode` = `"cascade"`, `"grid"`, `"vertical"` or `"horizontal"`. Each tiling cell has a 3 px horizontal and 2 px vertical margin. |
| `cascadeLayout`, `gridLayout`, `verticalLayout`, `horizontalLayout` | The individual modes. `cascadeLayout` is the standard stacked view: it places `count` windows with `getSizeAndPosition`, one after the other, never smaller than 300 px. |
| `gridDimensions(count)` | `{ columns, rows }` of the grid. Prime counts are rounded up (3 windows give a 2x2 grid). |

The results are identical to the ExtJS implementation; `test/legacy-ext.js` keeps a reference copy for the parity tests.

## Window registry (`src/window-registry.js`)

`WindowRegistry` is the source of truth for the windows on the desktop. It is an `EventTarget`.

A window entry:

| Field | Type | Description |
|---|---|---|
| `id` | string | Required, unique. |
| `title` | string | Shown on the task button. |
| `icon` | string \| null | Icon name for the task button. |
| `kind` | string \| null | Optional type for lookups, e.g. `concordance-navigator`. |
| `special` | boolean | Help, about, search, concordance navigator: excluded from tiling. |
| `hiddenInTaskbar` | boolean | No task button. |
| `hidden`, `minimized`, `maximized` | boolean | Window state. |
| `rect` | rect \| null | Last known position and size. |
| `zOrder` | number | Read only. Position in the stacking order, `0` is the bottom window. Entries returned by the registry carry it; it cannot be registered or updated. |

| Method | Description |
|---|---|
| `register(entry)` | Adds a window on top of the z-order. Throws on missing or duplicate ids. |
| `unregister(id)` | Removes a window. Returns `false` if unknown. |
| `update(id, patch)` | Changes title, icon, flags or rect. `rect` patches are merged; `null` clears it. |
| `setActive(id)` | Brings a window to the front and clears `hidden` and `minimized`. |
| `get(id)`, `has(id)`, `size` | Lookup. Entries are frozen snapshots. |
| `getActive()`, `getActiveId()` | The topmost window that is neither hidden nor minimized. |
| `isVisible(id)` | Shown, i.e. neither hidden nor minimized. |
| `getAll({ excludeSpecial, excludeMinimized, excludeHidden, kind })` | Windows in registration order, optionally only those of one `kind` (`kind: null` matches windows without one). Entries carry their `zOrder`. |
| `getZOrder()` | Windows from bottom to top. |
| `getTaskbarItems()` | `{ id, title, icon, active, hidden, minimized, maximized }` for every window with a task button. |
| `getOccupiedPositions()` | Top-left corners of shown windows. |
| `getSizeAndPosition(usableSize, limits)` | `getSizeAndPosition` with the registry's occupied positions. |
| `getSortRects(mode, usableSize, origin)` | Target rects keyed by id for all non-special, non-minimized windows. In grid mode, hidden and maximized windows count when sizing the grid but get no cell. |
| `clear()` | Removes all windows. |

| Event | Detail | When |
|---|---|---|
| `change` | `{ reason, id }` with `reason` = `register`, `unregister`, `update`, `activate` or `clear` | After every mutation. |
| `activechange` | `{ id, previousId }` | The active window changed. `id` is `null` when no window is shown. |

## License

GPL-3.0-or-later, see [LICENSE](LICENSE).
