const supportsPopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;

// Distance from the bottom of the bubble to the top of its anchor (or from its top to the bottom
// of the anchor, when it flips). The arrow (8px, see TOOLTIP_STYLES) fills the first 8px of it.
const GAP = 14;
const VIEWPORT_MARGIN = 8;
// Keeps the arrow off the rounded corners of the bubble.
const ARROW_INSET = 12;
const HOVER_DELAY_MS = 400;

export const TOOLTIP_STYLES = `
    .tooltip {
        position: fixed;
        inset: auto;
        margin: 0;
        display: none;
        box-sizing: border-box;
        width: max-content;
        max-width: 320px;
        padding: 6px 14px;
        border: 0;
        border-radius: var(--edirom-tooltip-radius, 10px);
        background: var(--edirom-tooltip-background, var(--_ed-text));
        color: var(--edirom-tooltip-color, #ffffff);
        font: var(--edirom-tooltip-font, 700 14px/1.2 helvetica, arial, verdana, sans-serif);
        text-align: center;
        overflow: visible;
        overflow-wrap: anywhere;
        pointer-events: none;
        z-index: 100001;
    }

    .tooltip.open {
        display: block;
    }

    /* The arrow points at the anchor. It sits below the bubble, or above it when the bubble
       flips (class is-below). The arrow position is set per tooltip (--arrow-x). */
    .tooltip::after {
        content: '';
        position: absolute;
        top: 100%;
        left: var(--arrow-x, 50%);
        width: 0;
        height: 0;
        margin-left: -6px;
        border-style: solid;
        border-color: transparent;
        border-width: 8px 6px 0;
        border-top-color: var(--edirom-tooltip-background, var(--_ed-text));
    }

    .tooltip.is-below::after {
        top: auto;
        bottom: 100%;
        border-width: 0 6px 8px;
        border-top-color: transparent;
        border-bottom-color: var(--edirom-tooltip-background, var(--_ed-text));
    }
`;

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

/**
 * A tooltip for the buttons of one shadow root. Replaces the native `title` popup, which cannot be
 * styled. The text of an anchor is its `data-tooltip` attribute.
 *
 * Shows after a short delay on hover, at once on keyboard focus, and hides on pointer leave,
 * press, click, blur, Escape, scrolling and resizing. It is a popover in the top layer, so it is
 * not clipped by the scrolling window bar.
 */
export class Tooltip {
    #target = null;
    #timer = null;
    #delay;
    #placement;

    /** `placement` is the preferred side, `above` or `below` the anchor; it flips when there is no room. */
    constructor({ delay = HOVER_DELAY_MS, placement = 'above' } = {}) {
        this.#delay = delay;
        this.#placement = placement;
        this.element = document.createElement('div');
        this.element.className = 'tooltip';
        this.element.setAttribute('aria-hidden', 'true');
        if (supportsPopover) this.element.popover = 'manual';
    }

    /** Adds the tooltip to a button. Its text is read from `data-tooltip` when it is shown. */
    attach(anchor) {
        anchor.addEventListener('pointerenter', () => this.#schedule(anchor));
        anchor.addEventListener('pointerleave', () => {
            this.#cancel();
            if (!anchor.matches(':focus')) this.hide();
        });
        anchor.addEventListener('pointerdown', () => this.hide());
        anchor.addEventListener('click', () => this.hide());
        anchor.addEventListener('focus', () => {
            if (anchor.matches(':focus-visible')) this.#show(anchor);
        });
        anchor.addEventListener('blur', () => this.hide());
        anchor.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') this.hide();
        });
    }

    /** Updates the text and position of the shown tooltip, or hides it when its anchor is gone. */
    refresh() {
        const anchor = this.#target;
        if (!anchor) return;

        const text = anchor.dataset.tooltip;
        if (!anchor.isConnected || !text) {
            this.hide();
            return;
        }
        this.element.textContent = text;
        this.#position();
    }

    hide() {
        this.#cancel();
        if (!this.#target) return;

        this.#target = null;
        this.element.classList.remove('open');
        if (supportsPopover && this.element.matches(':popover-open')) this.element.hidePopover();

        window.removeEventListener('resize', this.#onViewportChange);
        window.removeEventListener('scroll', this.#onViewportChange, true);
    }

    #schedule(anchor) {
        if (anchor === this.#target) return;
        this.#cancel();
        this.#timer = setTimeout(() => this.#show(anchor), this.#delay);
    }

    #cancel() {
        if (this.#timer !== null) {
            clearTimeout(this.#timer);
            this.#timer = null;
        }
    }

    #show(anchor) {
        this.#cancel();
        const text = anchor.dataset.tooltip;
        if (!anchor.isConnected || !text) return;

        this.hide();
        this.#target = anchor;
        this.element.textContent = text;
        this.element.classList.add('open');
        if (supportsPopover) this.element.showPopover();
        this.#position();

        window.addEventListener('resize', this.#onViewportChange);
        window.addEventListener('scroll', this.#onViewportChange, true);
    }

    #onViewportChange = () => this.hide();

    #position() {
        const anchorRect = this.#target.getBoundingClientRect();
        this.element.style.left = '0px';
        this.element.style.top = '0px';
        const { width, height } = this.element.getBoundingClientRect();
        const viewportWidth = document.documentElement.clientWidth;

        const center = anchorRect.left + anchorRect.width / 2;
        const left = clamp(center - width / 2, VIEWPORT_MARGIN, viewportWidth - width - VIEWPORT_MARGIN);

        const viewportHeight = document.documentElement.clientHeight;
        const aboveTop = anchorRect.top - GAP - height;
        const belowTop = anchorRect.bottom + GAP;
        const fitsAbove = aboveTop >= VIEWPORT_MARGIN;
        const fitsBelow = belowTop + height <= viewportHeight - VIEWPORT_MARGIN;
        // The preferred side, unless it does not fit and the other one does (or neither fits).
        const below = this.#placement === 'below' ? fitsBelow || !fitsAbove : !fitsAbove;
        const top = below ? belowTop : aboveTop;

        this.element.classList.toggle('is-below', below);
        this.element.style.left = `${left}px`;
        this.element.style.top = `${top}px`;
        this.element.style.setProperty('--arrow-x', `${clamp(center - left, ARROW_INSET, width - ARROW_INSET)}px`);
    }
}
