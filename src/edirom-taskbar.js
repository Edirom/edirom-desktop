import { THEME_TOKENS, parseJson, mergeLabels, dispatch, toggleAttribute } from './shared.js';
import { TASKBAR_LABELS } from './labels.js';
import { PopupMenu, MENU_STYLES } from './menu.js';
import { Tooltip, TOOLTIP_STYLES } from './tooltip.js';
import { RovingFocus } from './roving-focus.js';
import {
    taskButtonAction, windowMenuItems, windowMenuRequest, normalizeWindows, formatClock,
    DEFAULT_LANGUAGES, DEFAULT_LANGUAGE, normalizeLanguages, languageCode, languageMenuItems
} from './taskbar-state.js';

const CLOCK_INTERVAL_MS = 10000;

// The layout switcher. Its icons are masks (`mask`), whose images come from the theme through the
// parts `tool-icon-<action>`. `sort-cascade` returns to the standard stacked view.
const LAYOUT_TOOLS = [
    { action: 'sort-cascade', label: 'sortCascade', mode: 'cascade', mask: true, part: 'layout-tool' },
    { action: 'sort-grid', label: 'sortGrid', mode: 'grid', mask: true, part: 'layout-tool' },
    { action: 'sort-vertical', label: 'sortVertical', mode: 'vertical', mask: true, part: 'layout-tool' },
    { action: 'sort-horizontal', label: 'sortHorizontal', mode: 'horizontal', mask: true, part: 'layout-tool' }
];

// The two global toggles, grouped, and the concordance navigator button. Pressed state is exposed
// to the theme as the extra part token `tool-pressed`.
const TOGGLE_TOOLS = [
    { action: 'toggle-measures', label: 'showMeasures', pressedBy: 'measures-visible', mask: true, part: 'toggle-tool' },
    { action: 'toggle-annotations', label: 'showAnnotations', pressedBy: 'annotations-visible', mask: true, part: 'toggle-tool' }
];

const CONCORDANCE_TOOLS = [
    { action: 'concordance-navigator', label: 'concordanceNav', pressedBy: 'concordance-navigator-open', mask: true, part: 'concordance-tool' }
];

// Right side, in the order of the design: language switch (hidden unless `show-language-switch`),
// a separator, then about and help. The language switch is a dropdown button, written out in the
// template: the code of the current language and a chevron, which open a menu of the languages.
const LANGUAGE_TOOLS = [
    { action: 'language-switch', label: 'languageSwitch', shownBy: 'show-language-switch' }
];

const LANGUAGE_MENU_PARTS = Object.freeze({
    menu: 'menu language-menu',
    item: 'menu-item language-item',
    itemChecked: 'language-item-checked',
    badge: 'language-badge',
    badgeChecked: 'language-badge-checked',
    label: 'language-name'
});

const APP_TOOLS = [
    { action: 'about', label: 'about', mask: true, part: 'app-tool' },
    { action: 'help', label: 'help', mask: true, part: 'app-tool' }
];

function toolMarkup(tools) {
    return tools.map((tool) => {
        if (tool.separator) return '<span class="separator" aria-hidden="true"></span>';

        const icon = tool.mask
            ? `<span class="tool-icon" part="tool-icon tool-icon-${tool.action}" aria-hidden="true"></span>`
            : `<edirom-icon name="${tool.icon}" aria-hidden="true"></edirom-icon>`;
        const part = tool.part ? `tool ${tool.part}` : 'tool';
        return `<button type="button" class="tool" part="${part}" data-action="${tool.action}"${tool.pressedBy || tool.mode ? ' aria-pressed="false"' : ''}${tool.disabled ? ' disabled' : ''}>${icon}</button>`;
    }).join('');
}

const template = document.createElement('template');
template.innerHTML = `
<style>
    :host {${THEME_TOKENS}
        display: block;
        font: var(--edirom-taskbar-font, var(--_ed-font));
        color: var(--_ed-text);
    }

    :host([hidden]) {
        display: none;
    }

    .bar {
        display: flex;
        align-items: center;
        gap: 4px;
        box-sizing: border-box;
        height: var(--edirom-taskbar-height, 42px);
        padding: 5px;
        background: linear-gradient(
            color-mix(in srgb, var(--_ed-bar-background) 90%, white),
            var(--_ed-bar-background) 50%,
            color-mix(in srgb, var(--_ed-bar-background) 92%, black)
        );
        box-shadow: 0 0 1px #000000;
    }

    .tools {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 2px;
    }

    .tool {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        line-height: 0;
        cursor: pointer;
        appearance: none;
    }

    .tool[hidden] {
        display: none;
    }

    /* Language dropdown button: the code of the current language and a chevron. The theme gives it
       its look (parts "language-button", "language-code" and "language-chevron"). */
    .language-button {
        gap: 4px;
        line-height: normal;
    }

    .language-code {
        font-weight: 700;
    }

    .language-chevron {
        display: block;
        flex: 0 0 auto;
        width: 24px;
        height: 24px;
        background-color: currentColor;
        /* The mask-image comes from the theme through the part "language-chevron". */
        -webkit-mask-repeat: no-repeat;
        mask-repeat: no-repeat;
        -webkit-mask-position: center;
        mask-position: center;
        -webkit-mask-size: contain;
        mask-size: contain;
        pointer-events: none;
    }

    .layout-switcher,
    .toggle-tools {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 2px;
    }

    /* A mask icon takes its image from the theme (parts "tool-icon-<action>"). */
    .tool-icon {
        display: block;
        width: 24px;
        height: 24px;
        background-color: var(--edirom-icon-color, var(--icon-color, currentColor));
        -webkit-mask-repeat: no-repeat;
        mask-repeat: no-repeat;
        -webkit-mask-position: center;
        mask-position: center;
        -webkit-mask-size: contain;
        mask-size: contain;
    }

    .tool:disabled {
        cursor: default;
    }

    .tool[aria-pressed="true"] {
        background-color: color-mix(in oklch, var(--_ed-secondary) 88%, black);
        box-shadow: 0 1px 1px rgba(8, 8, 8, 0.5) inset;
    }

    .tool:hover {
        background-color: color-mix(in oklch, var(--_ed-secondary) 97%, black);
        box-shadow: 0 1px 1px rgba(8, 8, 8, 0.45) inset;
    }

    .tool:focus-visible {
        outline: 2px solid var(--_ed-primary);
        outline-offset: 1px;
    }

    .separator {
        flex: 0 0 auto;
        align-self: stretch;
        width: 1px;
        margin: 4px 6px;
        background: #8c8c8c;
    }

    .separator[hidden] {
        display: none;
    }

    .end {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 4px;
    }

    .app-tools {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 2px;
    }

    /* The window bar and its two scroll buttons. The buttons are only shown while the buttons of
       the windows do not all fit (see #updateScrollButtons). */
    .window-scroller {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 2px;
        min-width: 0;
    }

    .windows {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 5px;
        min-width: 0;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
    }

    .scroll-button {
        display: inline-flex;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        cursor: pointer;
        appearance: none;
    }

    .scroll-button[hidden] {
        display: none;
    }

    /* At the end of the scroll range the button stays in place but is dimmed. It keeps its focus
       and its name, unlike a disabled button. */
    .scroll-button[aria-disabled="true"] {
        cursor: default;
        opacity: 0.35;
    }

    .scroll-button:focus-visible {
        outline: 2px solid var(--_ed-primary);
        outline-offset: 1px;
    }

    .scroll-icon {
        display: block;
        width: 16px;
        height: 16px;
        background-color: var(--edirom-icon-color, var(--icon-color, currentColor));
        -webkit-mask-repeat: no-repeat;
        mask-repeat: no-repeat;
        -webkit-mask-position: center;
        mask-position: center;
        -webkit-mask-size: contain;
        mask-size: contain;
    }

    .task {
        position: relative;
        display: flex;
        flex: 0 0 var(--edirom-taskbar-button-width, 140px);
        min-width: 0;
        align-items: center;
        gap: 4px;
        box-sizing: border-box;
        min-height: 26px;
        padding: 2px 10px 2px 6px;
        border: 0;
        border-radius: 3px;
        background: linear-gradient(#bdbdbd, #b3b3b3 50%, #a8a8a8);
        box-shadow: 0 1px 1px rgba(0, 0, 0, 0.4) inset;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
    }

    .task[aria-pressed="true"] {
        background: linear-gradient(#e3e3e3, #d9d9d9 50%, #cfcfcf);
        box-shadow: 0 1px 1px #000000 inset;
    }

    .task:focus-visible {
        outline: 2px solid var(--_ed-primary);
        outline-offset: 1px;
    }

    .task edirom-icon[hidden] {
        display: none;
    }

    .task-title {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .clock {
        flex: 0 0 auto;
        padding: 0 6px;
        color: var(--_ed-muted);
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .clock[hidden] {
        display: none;
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
        border: 0;
    }

    ${MENU_STYLES}
    ${TOOLTIP_STYLES}
</style>
<div class="bar" part="bar" role="region">
    <div class="tools" part="tools-start" role="toolbar"><div class="layout-switcher" part="layout-switcher" role="group">${toolMarkup(LAYOUT_TOOLS)}</div><div class="toggle-tools" part="toggle-tools" role="group">${toolMarkup(TOGGLE_TOOLS)}</div>${toolMarkup(CONCORDANCE_TOOLS)}</div>
    <span class="separator" part="taskbar-separator" aria-hidden="true"></span>
    <div class="window-scroller" part="window-scroller">
        <button type="button" class="scroll-button scroll-left" part="scroll-button scroll-left" data-direction="-1" hidden><span class="scroll-icon" part="scroll-icon scroll-icon-left" aria-hidden="true"></span></button>
        <div class="windows" part="window-bar" role="toolbar"></div>
        <button type="button" class="scroll-button scroll-right" part="scroll-button scroll-right" data-direction="1" hidden><span class="scroll-icon" part="scroll-icon scroll-icon-right" aria-hidden="true"></span></button>
    </div>
    <div class="end" part="end-side">
        <div class="tools" part="tools-end" role="toolbar"><button type="button" class="tool language-button" part="tool language-button" data-action="language-switch" aria-haspopup="menu" aria-expanded="false" hidden><span class="language-code" part="language-code"></span><span class="language-chevron" part="language-chevron" aria-hidden="true"></span></button><span class="separator language-separator" part="taskbar-separator" aria-hidden="true" hidden></span><div class="app-tools" part="app-tools" role="group">${toolMarkup(APP_TOOLS)}</div></div>
        <span class="separator clock-separator" part="taskbar-separator" aria-hidden="true" hidden></span>
        <time class="clock" part="clock" hidden></time>
    </div>
</div>
`;

const SIMPLE_REQUESTS = {
    'sort-cascade': ['sort-windows-request', { mode: 'cascade' }],
    'sort-grid': ['sort-windows-request', { mode: 'grid' }],
    'sort-vertical': ['sort-windows-request', { mode: 'vertical' }],
    'sort-horizontal': ['sort-windows-request', { mode: 'horizontal' }],
    'concordance-navigator': ['concordance-navigator-toggle-request', null],
    'about': ['open-about-request', null],
    'help': ['open-help-request', null]
};

const GLOBAL_TOGGLES = {
    'toggle-measures': ['measures-visible', 'toggle-measures-global'],
    'toggle-annotations': ['annotations-visible', 'toggle-annotations-global']
};

/**
 * Task bar of the Edirom desktop: window arrangement and global toggles on
 * the left, one button per window in the middle, about/help and an optional
 * clock on the right.
 *
 * The `windows` property takes the items of `WindowRegistry#getTaskbarItems()`.
 */
export class EdiromTaskbar extends HTMLElement {
    static observedAttributes = [
        'labels', 'lang', 'measures-visible', 'annotations-visible',
        'concordance-navigator-open', 'show-clock', 'show-language-switch', 'languages', 'layout-mode'
    ];

    #labels = { ...TASKBAR_LABELS };
    #languages = DEFAULT_LANGUAGES.map((language) => ({ ...language }));
    #windows = [];
    #buttons = new Map();
    #elements;
    #windowMenu;
    #languageMenu;
    #tooltip;
    #toolsStartFocus;
    #toolsEndFocus;
    #windowBarFocus;
    #clockTimer = null;
    #resizeObserver = null;

    constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        shadow.append(template.content.cloneNode(true));

        this.#elements = {
            bar: shadow.querySelector('.bar'),
            toolsStart: shadow.querySelector('[part="tools-start"]'),
            toolsEnd: shadow.querySelector('[part="tools-end"]'),
            windowScroller: shadow.querySelector('.window-scroller'),
            windowBar: shadow.querySelector('.windows'),
            scrollLeftButton: shadow.querySelector('.scroll-left'),
            scrollRightButton: shadow.querySelector('.scroll-right'),
            clock: shadow.querySelector('.clock'),
            clockSeparator: shadow.querySelector('.clock-separator'),
            languageSeparator: shadow.querySelector('.language-separator'),
            languageButton: shadow.querySelector('.language-button'),
            languageCode: shadow.querySelector('.language-code')
        };

        this.#windowMenu = new PopupMenu({
            onSelect: (action, anchor) => this.#onWindowMenuSelect(action, anchor.dataset.id)
        });
        shadow.append(this.#windowMenu.element);

        // The languages are radio items without a check mark: the theme marks the current one.
        this.#languageMenu = new PopupMenu({
            checkable: true,
            showCheck: false,
            parts: LANGUAGE_MENU_PARTS,
            onSelect: (code) => this.#onLanguageMenuSelect(code),
            onToggle: (open) => this.#elements.languageButton.setAttribute('aria-expanded', String(open))
        });
        shadow.append(this.#languageMenu.element);

        this.#tooltip = new Tooltip();
        shadow.append(this.#tooltip.element);

        // One Tab stop per toolbar. Arrow keys move inside that toolbar.
        this.#toolsStartFocus = new RovingFocus(this.#elements.toolsStart, '.tool');
        this.#toolsEndFocus = new RovingFocus(this.#elements.toolsEnd, '.tool');
        this.#windowBarFocus = new RovingFocus(this.#elements.windowBar, '.task');

        shadow.querySelectorAll('.tool').forEach((tool) => {
            tool.addEventListener('click', () => this.#onToolClick(tool.dataset.action));
            this.#tooltip.attach(tool);
        });
        this.#elements.languageButton.addEventListener('keydown', this.#onLanguageButtonKeyDown);

        this.#elements.windowBar.addEventListener('click', this.#onTaskClick);
        this.#elements.windowBar.addEventListener('contextmenu', this.#onTaskContextMenu);
        this.#elements.windowBar.addEventListener('keydown', this.#onTaskKeyDown);
        // The scrollbar is hidden, so a plain mouse wheel has to scroll the window bar sideways.
        this.#elements.windowBar.addEventListener('wheel', this.#onWindowBarWheel, { passive: false });

        const { scrollLeftButton, scrollRightButton, windowBar } = this.#elements;
        scrollLeftButton.addEventListener('click', () => this.#scrollWindowBar(-1));
        scrollRightButton.addEventListener('click', () => this.#scrollWindowBar(1));
        this.#tooltip.attach(scrollLeftButton);
        this.#tooltip.attach(scrollRightButton);
        windowBar.addEventListener('scroll', this.#updateScrollButtons, { passive: true });
    }

    connectedCallback() {
        this.#render();
        this.#updateClock();
        // The wrapper keeps its size when the scroll buttons appear, so observing it cannot loop.
        if (typeof ResizeObserver !== 'undefined') {
            this.#resizeObserver ??= new ResizeObserver(this.#updateScrollButtons);
            this.#resizeObserver.observe(this.#elements.windowScroller);
        }
    }

    disconnectedCallback() {
        this.#windowMenu.close();
        this.#languageMenu.close();
        this.#tooltip.hide();
        this.#stopClock();
        this.#resizeObserver?.disconnect();
    }

    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;

        if (name === 'labels') {
            this.#labels = mergeLabels(TASKBAR_LABELS, newValue);
        }
        if (name === 'languages') {
            const languages = normalizeLanguages(parseJson(newValue, null));
            this.#languages = languages.length > 0 ? languages : DEFAULT_LANGUAGES.map((language) => ({ ...language }));
        }
        if (name === 'show-clock' || name === 'lang') {
            this.#updateClock();
        }
        this.#render();
    }

    get windows() {
        return this.#windows.map((w) => ({ ...w }));
    }

    set windows(value) {
        this.#windows = normalizeWindows(value);
        if (this.#windowMenu.isOpen && !this.#windows.some((w) => w.id === this.#windowMenu.anchor?.dataset.id)) {
            this.#windowMenu.close();
        }
        this.#renderWindows();
    }

    get labels() {
        return { ...this.#labels };
    }

    set labels(value) {
        this.setAttribute('labels', typeof value === 'string' ? value : JSON.stringify(value ?? {}));
    }

    get measuresVisible() { return this.hasAttribute('measures-visible'); }
    set measuresVisible(value) { toggleAttribute(this, 'measures-visible', value); }

    get annotationsVisible() { return this.hasAttribute('annotations-visible'); }
    set annotationsVisible(value) { toggleAttribute(this, 'annotations-visible', value); }

    get concordanceNavigatorOpen() { return this.hasAttribute('concordance-navigator-open'); }
    set concordanceNavigatorOpen(value) { toggleAttribute(this, 'concordance-navigator-open', value); }

    /** The languages of the switch, `[{ code, name }]`. Without any the four of the design are offered. */
    get languages() {
        return this.#languages.map((language) => ({ ...language }));
    }

    set languages(value) {
        this.setAttribute('languages', typeof value === 'string' ? value : JSON.stringify(value ?? []));
    }

    /** Code of the current language, lower case: the `lang` attribute, or the nearest `lang` above, else English. */
    get #currentLanguage() {
        return languageCode(this.getAttribute('lang') || this.closest('[lang]')?.lang) || DEFAULT_LANGUAGE;
    }

    #onToolClick(action) {
        if (action === 'language-switch') {
            this.#languageMenu.toggle(this.#elements.languageButton, { placement: 'above' });
            return;
        }
        if (!(action in GLOBAL_TOGGLES) && !(action in SIMPLE_REQUESTS)) return;

        if (action in GLOBAL_TOGGLES) {
            const [attribute, type] = GLOBAL_TOGGLES[action];
            const visible = !this.hasAttribute(attribute);
            toggleAttribute(this, attribute, visible);
            dispatch(this, type, { visible });
            return;
        }

        const [type, detail] = SIMPLE_REQUESTS[action];
        dispatch(this, type, detail ? { ...detail } : null);
    }

    #onLanguageButtonKeyDown = (event) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

        event.preventDefault();
        if (!this.#languageMenu.isOpen) this.#languageMenu.open(event.currentTarget, { placement: 'above' });
    };

    #onLanguageMenuSelect(code) {
        const previousLang = this.#currentLanguage;
        if (code === previousLang) return;

        dispatch(this, 'language-change-request', { lang: code, previousLang });
    }

    #findWindow(id) {
        return this.#windows.find((w) => w.id === id);
    }

    #onTaskClick = (event) => {
        const button = event.target.closest('.task');
        if (!button) return;

        const item = this.#findWindow(button.dataset.id);
        if (!item) return;

        const action = taskButtonAction(item);
        dispatch(this, action === 'minimize' ? 'window-minimize-request' : 'window-focus-request', { id: item.id });
    };

    #onTaskContextMenu = (event) => {
        const button = event.target.closest('.task');
        if (!button) return;

        event.preventDefault();
        this.#openWindowMenu(button);
    };

    #onTaskKeyDown = (event) => {
        const button = event.target.closest('.task');
        if (!button) return;

        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            event.preventDefault();
            this.#openWindowMenu(button);
        }
    };

    #onWindowBarWheel = (event) => {
        const windowBar = this.#elements.windowBar;
        if (event.deltaY === 0 || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        if (windowBar.scrollWidth <= windowBar.clientWidth) return;

        event.preventDefault();
        windowBar.scrollLeft += event.deltaY;
    };

    #openWindowMenu(button) {
        const item = this.#findWindow(button.dataset.id);
        if (!item) return;

        this.#windowMenu.setLabel(`${this.#labels.windowMenu}: ${item.title}`);
        this.#windowMenu.setItems(windowMenuItems(item, this.#labels));
        this.#windowMenu.open(button, { placement: 'above' });
    }

    #onWindowMenuSelect(action, id) {
        const [type, detail] = windowMenuRequest(action, id, this.#windows);
        dispatch(this, type, detail);
    }

    #render() {
        const labels = this.#labels;
        const focused = this.shadowRoot.activeElement;

        this.shadowRoot.querySelectorAll('.tool').forEach((tool) => {
            const config = [...LAYOUT_TOOLS, ...TOGGLE_TOOLS, ...CONCORDANCE_TOOLS, ...LANGUAGE_TOOLS, ...APP_TOOLS].find((t) => t.action === tool.dataset.action);
            const label = labels[config.label];
            tool.dataset.tooltip = label;
            tool.setAttribute('aria-label', label);

            if (config.pressedBy) {
                const pressed = this.hasAttribute(config.pressedBy);
                tool.setAttribute('aria-pressed', String(pressed));
                tool.part.toggle('tool-pressed', pressed);
            } else if (config.mode) {
                const pressed = this.getAttribute('layout-mode') === config.mode;
                tool.setAttribute('aria-pressed', String(pressed));
                tool.part.toggle('tool-pressed', pressed);
            }
            if (config.shownBy) {
                tool.hidden = !this.hasAttribute(config.shownBy);
            }
        });

        const { bar, toolsStart, toolsEnd, windowBar, languageSeparator, scrollLeftButton, scrollRightButton } = this.#elements;
        // The separator after the language switch only makes sense while the switch is shown.
        languageSeparator.hidden = !this.hasAttribute('show-language-switch');
        this.#renderLanguages();
        bar.setAttribute('aria-label', labels.taskbar);
        toolsStart.setAttribute('aria-label', labels.windowTools);
        toolsEnd.setAttribute('aria-label', labels.appTools);
        windowBar.setAttribute('aria-label', labels.windowBar);
        for (const [button, label] of [[scrollLeftButton, labels.scrollWindowsLeft], [scrollRightButton, labels.scrollWindowsRight]]) {
            button.dataset.tooltip = label;
            button.setAttribute('aria-label', label);
        }
        this.#toolsStartFocus.sync(null, focused);
        this.#toolsEndFocus.sync(null, focused);
        this.#renderWindows();
        this.#tooltip.refresh();
    }

    #renderLanguages() {
        const { languageButton, languageCode: codeElement } = this.#elements;
        const label = this.#labels.languageSwitch;
        const current = this.#currentLanguage;
        const code = current.toUpperCase();

        // The visible code is part of the name, so voice control can say it.
        codeElement.textContent = code;
        const name = code ? `${label}: ${code}` : label;
        languageButton.dataset.tooltip = name;
        languageButton.setAttribute('aria-label', name);

        this.#languageMenu.setLabel(label);
        this.#languageMenu.setItems(languageMenuItems(this.#languages, current));
        if (!this.hasAttribute('show-language-switch')) this.#languageMenu.close();
    }

    #renderWindows() {
        const windowBar = this.#elements.windowBar;
        const focused = this.shadowRoot.activeElement;
        const seen = new Set();

        this.#windows.forEach((item, index) => {
            seen.add(item.id);
            let button = this.#buttons.get(item.id);
            if (!button) {
                button = this.#createTaskButton(item.id);
                this.#buttons.set(item.id, button);
            }
            this.#updateTaskButton(button, item);

            if (windowBar.children[index] !== button) {
                windowBar.insertBefore(button, windowBar.children[index] ?? null);
            }
        });

        for (const [id, button] of this.#buttons) {
            if (!seen.has(id)) {
                button.remove();
                this.#buttons.delete(id);
            }
        }

        const active = this.#windows.find((w) => w.active);
        const activeButton = active ? this.#buttons.get(active.id) ?? null : null;
        // The active window is the tab stop. With none active, the first button is.
        // A focused button that was just removed gets focus back on that stop.
        this.#windowBarFocus.sync(activeButton ?? windowBar.querySelector('.task'), focused);
        if (activeButton) this.#revealTaskButton(activeButton);
        this.#updateScrollButtons();
        this.#tooltip.refresh();
    }

    #revealTaskButton(button) {
        const windowBar = this.#elements.windowBar;
        const start = button.offsetLeft - windowBar.offsetLeft;
        const end = start + button.offsetWidth;

        if (start < windowBar.scrollLeft) windowBar.scrollLeft = start;
        else if (end > windowBar.scrollLeft + windowBar.clientWidth) windowBar.scrollLeft = end - windowBar.clientWidth;
    }

    /** Shows the scroll buttons only while the window buttons overflow, and dims the one that cannot scroll further. */
    #updateScrollButtons = () => {
        const { windowBar, scrollLeftButton, scrollRightButton } = this.#elements;
        const maxScroll = windowBar.scrollWidth - windowBar.clientWidth;
        const overflowing = maxScroll > 1;
        const atStart = windowBar.scrollLeft <= 1;
        const atEnd = windowBar.scrollLeft >= maxScroll - 1;

        scrollLeftButton.hidden = !overflowing;
        scrollRightButton.hidden = !overflowing;
        scrollLeftButton.setAttribute('aria-disabled', String(!overflowing || atStart));
        scrollRightButton.setAttribute('aria-disabled', String(!overflowing || atEnd));
    };

    #scrollWindowBar(direction) {
        const windowBar = this.#elements.windowBar;
        // Move by most of the visible width, so the button that is cut off stays partly in view.
        const step = windowBar.clientWidth * 0.8;
        const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        windowBar.scrollBy({ left: direction * step, behavior: smooth ? 'smooth' : 'auto' });
    }

    #createTaskButton(id) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'task';
        button.part = 'task-button';
        button.dataset.id = id;
        button.setAttribute('aria-keyshortcuts', 'Shift+F10');
        this.#tooltip.attach(button);

        const title = document.createElement('span');
        title.className = 'task-title';

        const state = document.createElement('span');
        state.className = 'task-state visually-hidden';

        button.append(title, state);
        return button;
    }

    #updateTaskButton(button, item) {
        const title = button.querySelector('.task-title');
        const state = button.querySelector('.task-state');
        let icon = button.querySelector('edirom-icon');

        // Only windows registered with an icon get one. <edirom-icon> sets display on itself,
        // so hiding the element is not enough; it has to be left out.
        if (item.icon) {
            if (!icon) {
                icon = document.createElement('edirom-icon');
                icon.part = 'task-icon';
                icon.setAttribute('size', '16');
                icon.setAttribute('aria-hidden', 'true');
                button.insertBefore(icon, title);
            }
            icon.setAttribute('name', item.icon);
        } else {
            icon?.remove();
        }
        title.textContent = item.title;
        const stateLabel = item.minimized ? this.#labels.stateMinimized : item.hidden ? this.#labels.stateHidden : '';
        state.textContent = stateLabel ? `, ${stateLabel}` : '';
        button.dataset.tooltip = item.title;
        button.setAttribute('aria-pressed', String(item.active));
        // ::part() cannot match aria-pressed, so the theme gets the state as a part token.
        button.part.toggle('task-button-active', item.active);
        button.dataset.state = item.minimized ? 'minimized' : item.hidden ? 'hidden' : 'shown';
    }

    #updateClock() {
        const { clock, clockSeparator } = this.#elements;
        this.#stopClock();

        if (!this.isConnected || !this.hasAttribute('show-clock')) {
            clock.hidden = true;
            clockSeparator.hidden = true;
            return;
        }

        const tick = () => {
            const now = new Date();
            clock.dateTime = now.toISOString();
            clock.textContent = formatClock(now, this.closest('[lang]')?.lang);
        };
        tick();
        clock.hidden = false;
        clockSeparator.hidden = false;
        this.#clockTimer = setInterval(tick, CLOCK_INTERVAL_MS);
    }

    #stopClock() {
        if (this.#clockTimer !== null) {
            clearInterval(this.#clockTimer);
            this.#clockTimer = null;
        }
    }
}

if (!customElements.get('edirom-taskbar')) {
    customElements.define('edirom-taskbar', EdiromTaskbar);
}
