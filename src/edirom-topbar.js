import { THEME_TOKENS, mergeLabels, normalizeWorks, dispatch } from './shared.js';
import { TOPBAR_LABELS } from './labels.js';
import { Tooltip, TOOLTIP_STYLES } from './tooltip.js';

const template = document.createElement('template');
template.innerHTML = `
<style>
    :host {${THEME_TOKENS}
        display: block;
        font: var(--_ed-font);
        color: var(--_ed-text);
    }

    :host([hidden]) {
        display: none;
    }

    .bar {
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        height: var(--edirom-topbar-height, 41px);
        padding: 0 8px 0 0;
        background: linear-gradient(
            color-mix(in srgb, var(--_ed-bar-background) 90%, white),
            var(--_ed-bar-background) 50%,
            color-mix(in srgb, var(--_ed-bar-background) 92%, black)
        );
        box-shadow: 0 0 1px #000000;
    }

    .start {
        display: flex;
        flex: 1;
        align-items: center;
        gap: 8px;
        min-width: 0;
    }

    .home {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: var(--edirom-topbar-height, 41px);
        height: var(--edirom-topbar-height, 41px);
        padding: 3px;
        border: 0;
        background: none;
        color: inherit;
        cursor: pointer;
    }

    .home:focus-visible,
    select.work-title:focus-visible,
    .search-field:focus-visible,
    .search-button:focus-visible {
        outline: 2px solid var(--_ed-primary);
        outline-offset: -2px;
    }

    .home img {
        max-width: 100%;
        max-height: 100%;
    }

    .home-label {
        color: var(--_ed-muted);
        font-size: 16px;
        text-shadow: 0 1px 0 rgba(255, 255, 255, 0.3);
        white-space: nowrap;
    }

    .home-label:empty {
        display: none;
    }

    .separator {
        flex: 0 0 auto;
        width: 0;
        height: 14px;
        border-left: 1px solid #8c8c8c;
        border-right: 1px solid #e6e6e6;
    }

    .work-title {
        min-width: 0;
        max-width: 40ch;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .work {
        display: flex;
        align-items: center;
        min-width: 0;
    }

    .work[hidden] {
        display: none;
    }

    /* Several works: a 40px pill with the states of the design (default, hover, open). */
    .work.is-select {
        position: relative;
        box-sizing: border-box;
        height: 40px;
        border-radius: 10px;
        cursor: pointer;
    }

    .work.is-select:hover {
        background: var(--edirom-hover-background, #f4f7fa);
    }

    /* The native :open state of the select, so it also ends when the same option is chosen again. */
    .work.is-select:has(select:open) {
        background: var(--edirom-selected-background, #e8f2fc);
        color: var(--edirom-selected-color, #14508f);
        font-weight: 700;
    }

    /* The select fills the whole pill, so a click anywhere on it opens the list.
       Right padding: 28px gap, 24px chevron, 12px edge. */
    select.work-title {
        flex: 1 1 auto;
        box-sizing: border-box;
        height: 100%;
        max-width: 100%;
        margin: 0;
        padding: 11px 64px 11px 12px;
        border: 0;
        border-radius: 0;
        background: transparent;
        appearance: none;
        -webkit-appearance: none;
        font: inherit;
        color: inherit;
        cursor: inherit;
    }

    /* The opened list ("geöffnet" state of the design): a white card with 40px items.
       Browsers without customizable selects keep their native list. */
    @supports (appearance: base-select) {
        select.work-title,
        select.work-title::picker(select) {
            appearance: base-select;
        }

        select.work-title::picker-icon {
            display: none;
        }

        select.work-title::picker(select) {
            box-sizing: border-box;
            width: calc(anchor-size(width) + 12px);
            margin: 16px 0 0 -6px;
            padding: 12px 6px;
            border: 0;
            border-radius: 12px;
            background: var(--edirom-popup-background, #ffffff);
            box-shadow: var(--edirom-popup-shadow, 0 3px 5px rgba(0, 0, 0, 0.3));
            font: inherit;
            color: var(--_ed-text);
        }

        select.work-title option {
            display: block;
            box-sizing: border-box;
            height: 40px;
            padding: 11px 12px;
            overflow: hidden;
            border-radius: var(--edirom-control-radius, 10px);
            background: var(--edirom-popup-background, #ffffff);
            color: var(--_ed-text);
            font-weight: 400;
            line-height: 18px;
            text-overflow: ellipsis;
            white-space: nowrap;
            cursor: pointer;
        }

        select.work-title option + option {
            margin-top: 4px;
        }

        select.work-title option::checkmark {
            display: none;
        }

        /* Hovered or focused entries get a light background only. */
        select.work-title option:hover,
        select.work-title option:focus {
            background: var(--edirom-hover-background, #f4f7fa);
            outline: 0;
        }

        /* The marker stays on the selected entry, also while another one is hovered. It moves
           when the selection changes. */
        select.work-title option:checked,
        select.work-title option:checked:hover,
        select.work-title option:checked:focus {
            background: var(--edirom-selected-background, #e8f2fc);
            color: var(--edirom-selected-color, #14508f);
            font-weight: 700;
        }
    }

    .chevron {
        display: block;
        flex: 0 0 auto;
        width: 24px;
        height: 24px;
        background-color: var(--_ed-primary);
        /* The mask-image comes from the theme through the parts "chevron" and "chevron-open". */
        -webkit-mask-repeat: no-repeat;
        mask-repeat: no-repeat;
        -webkit-mask-position: center;
        mask-position: center;
        -webkit-mask-size: contain;
        mask-size: contain;
        pointer-events: none;
    }

    .work.is-select .chevron {
        position: absolute;
        top: 8px;
        right: 12px;
    }

    /* Two chevrons, because ::part() cannot react to :has(). The theme sets their images. */
    .chevron-open,
    .work.is-select:has(select:open) .chevron {
        display: none;
    }

    .work.is-select:has(select:open) .chevron-open {
        display: block;
    }

    .work:not(.is-select) .chevron {
        display: none;
    }

    .search {
        display: flex;
        align-items: center;
        gap: 4px;
        margin: 0;
    }

    .search-field {
        box-sizing: border-box;
        width: var(--edirom-topbar-search-width, 180px);
        min-height: 22px;
        padding: 2px 4px;
        border: 1px solid #b5b8c8;
        background: #ffffff;
        color: #000000;
        font: inherit;
    }

    .search-button {
        display: inline-flex;
        flex: 0 0 auto;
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

    .search-button:hover {
        background-color: color-mix(in oklch, var(--_ed-secondary) 97%, black);
        box-shadow: 0 1px 1px rgba(8, 8, 8, 0.45) inset;
    }

    .search-icon {
        display: block;
        width: 24px;
        height: 24px;
        background-color: var(--edirom-icon-color, #ffffff);
        /* The mask-image comes from the theme through the part "search-icon". */
        -webkit-mask-repeat: no-repeat;
        mask-repeat: no-repeat;
        -webkit-mask-position: center;
        mask-position: center;
        -webkit-mask-size: contain;
        mask-size: contain;
    }

    .actions {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    ${TOOLTIP_STYLES}

</style>
<div class="bar" part="bar" role="banner">
    <div class="start">
        <button type="button" class="home" part="home-button">
            <slot name="logo"><edirom-icon name="home"></edirom-icon></slot>
        </button>
        <span class="home-label" part="home-label"></span>
        <span class="separator" part="topbar-separator" aria-hidden="true"></span>
        <div class="work" part="work-switch" hidden>
            <span class="work-title"></span>
            <span class="chevron" part="chevron" aria-hidden="true"></span>
            <span class="chevron chevron-open" part="chevron-open" aria-hidden="true"></span>
        </div>
    </div>
    <form class="search" part="search" role="search">
        <input type="search" class="search-field" part="search-field" autocomplete="off">
        <button type="submit" class="search-button" part="search-button"><span class="search-icon" part="search-icon" aria-hidden="true"></span></button>
    </form>
    <div class="actions" part="actions"><slot name="actions"></slot></div>
</div>
`;

/**
 * Top bar of the Edirom desktop: home button, work switcher, search field and
 * a slot for further actions (e.g. the connected workspace).
 *
 * One entry is plain text. Several entries are a native select. The list is hidden when empty.
 *
 * Events: `home-request`, `work-select` ({ workId, previousWorkId }),
 * `search-request` ({ term }).
 */
export class EdiromTopbar extends HTMLElement {
    static observedAttributes = ['works', 'active-work', 'labels', 'logo'];

    #labels = { ...TOPBAR_LABELS };
    #works = [];
    #elements;
    #tooltip;

    constructor() {
        super();
        const shadow = this.attachShadow({ mode: 'open' });
        shadow.append(template.content.cloneNode(true));

        this.#elements = {
            bar: shadow.querySelector('.bar'),
            home: shadow.querySelector('.home'),
            homeLabel: shadow.querySelector('.home-label'),
            logoSlot: shadow.querySelector('slot[name="logo"]'),
            separator: shadow.querySelector('.separator'),
            work: shadow.querySelector('.work'),
            workSwitch: shadow.querySelector('.work-title'),
            search: shadow.querySelector('.search'),
            searchField: shadow.querySelector('.search-field'),
            searchButton: shadow.querySelector('.search-button')
        };

        // The bar is at the top of the page, so the tooltips prefer to open below their button.
        this.#tooltip = new Tooltip({ placement: 'below' });
        shadow.append(this.#tooltip.element);
        this.#tooltip.attach(this.#elements.home);
        this.#tooltip.attach(this.#elements.searchButton);

        this.#elements.home.addEventListener('click', () => dispatch(this, 'home-request'));
        this.#elements.search.addEventListener('submit', (event) => {
            event.preventDefault();
            this.#requestSearch();
        });
    }

    connectedCallback() {
        this.#render();
    }

    disconnectedCallback() {
        this.#tooltip.hide();
    }

    attributeChangedCallback(name, oldValue, newValue) {
        if (oldValue === newValue) return;

        switch (name) {
            case 'works':
                this.#works = normalizeWorks(newValue);
                break;
            case 'labels':
                this.#labels = mergeLabels(TOPBAR_LABELS, newValue);
                break;
        }
        this.#render();
    }

    get works() {
        return this.#works.map((work) => ({ ...work }));
    }

    set works(value) {
        this.setAttribute('works', typeof value === 'string' ? value : JSON.stringify(value ?? []));
    }

    get activeWork() {
        return this.getAttribute('active-work');
    }

    set activeWork(value) {
        if (value === null || value === undefined) this.removeAttribute('active-work');
        else this.setAttribute('active-work', String(value));
    }

    get labels() {
        return { ...this.#labels };
    }

    set labels(value) {
        this.setAttribute('labels', typeof value === 'string' ? value : JSON.stringify(value ?? {}));
    }

    get searchValue() {
        return this.#elements.searchField.value;
    }

    set searchValue(value) {
        this.#elements.searchField.value = value ?? '';
    }

    focusSearch() {
        this.#elements.searchField.focus();
    }

    /** One `work-title`: a span for a single work, a select when there are several. */
    #workElement(multiple) {
        const current = this.#elements.workSwitch;
        if ((current.tagName === 'SELECT') === multiple) return current;

        const next = multiple ? this.#createWorkSelect() : this.#createWorkTitle();
        current.replaceWith(next);
        this.#elements.workSwitch = next;
        return next;
    }

    #createWorkTitle() {
        const title = document.createElement('span');
        title.className = 'work-title';
        return title;
    }

    #createWorkSelect() {
        const select = document.createElement('select');
        select.className = 'work-title';
        select.addEventListener('change', () => this.#selectWork(select.value));
        return select;
    }

    #selectWork(workId) {
        const previousWorkId = this.activeWork;
        if (workId === previousWorkId) return;

        this.activeWork = workId;
        dispatch(this, 'work-select', { workId, previousWorkId });
    }

    #requestSearch() {
        dispatch(this, 'search-request', { term: this.#elements.searchField.value });
    }

    #render() {
        const labels = this.#labels;
        const { bar, home, homeLabel, logoSlot, separator, work, searchField, searchButton } = this.#elements;

        bar.setAttribute('aria-label', labels.topbar);
        home.setAttribute('aria-label', labels.home);
        home.dataset.tooltip = labels.home;
        homeLabel.textContent = labels.homeLabel;

        const logo = this.getAttribute('logo');
        if (logo) {
            const img = document.createElement('img');
            img.src = logo;
            img.alt = '';
            logoSlot.replaceChildren(img);
        } else if (!logoSlot.querySelector('edirom-icon')) {
            const icon = document.createElement('edirom-icon');
            icon.setAttribute('name', 'home');
            logoSlot.replaceChildren(icon);
        }

        const choices = this.#works;
        const multiple = choices.length > 1;
        const active = choices.find((work) => work.id === this.activeWork) ?? (choices.length === 1 ? choices[0] : null);

        separator.hidden = choices.length === 0;

        work.hidden = choices.length === 0;
        work.classList.toggle('is-select', multiple);
        const workSwitch = this.#workElement(multiple);

        if (multiple) {
            const signature = JSON.stringify(choices);
            if (workSwitch.dataset.works !== signature) {
                workSwitch.replaceChildren(...choices.map((work) => {
                    const option = document.createElement('option');
                    option.value = work.id;
                    option.textContent = work.title;
                    option.dataset.label = work.title;
                    return option;
                }));
                workSwitch.dataset.works = signature;
            }
            if (active) workSwitch.value = active.id;
            workSwitch.setAttribute('aria-label', labels.workSwitch);
        } else {
            workSwitch.textContent = active ? active.title : '';
        }

        searchField.placeholder = labels.searchField;
        searchField.setAttribute('aria-label', labels.searchField);
        searchButton.dataset.tooltip = labels.search;
        searchButton.setAttribute('aria-label', labels.search);
        this.#tooltip.refresh();
    }
}

if (!customElements.get('edirom-topbar')) {
    customElements.define('edirom-topbar', EdiromTopbar);
}
