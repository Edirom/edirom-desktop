import { JSDOM } from 'jsdom';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { installPartPolyfill } from './jsdom-part.js';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
const { window } = dom;
installPartPolyfill(window);

globalThis.window = window;
globalThis.document = window.document;
globalThis.HTMLElement = window.HTMLElement;
globalThis.Element = window.Element;
globalThis.Node = window.Node;
globalThis.DocumentFragment = window.DocumentFragment;
globalThis.customElements = window.customElements;
globalThis.EventTarget = window.EventTarget;
globalThis.Event = window.Event;
globalThis.CustomEvent = window.CustomEvent;
globalThis.MouseEvent = window.MouseEvent;
globalThis.KeyboardEvent = window.KeyboardEvent;
globalThis.getComputedStyle = window.getComputedStyle.bind(window);

await import('../src/edirom-desktop.js');

// jsdom does no layout. The window bar gets a fake geometry: `content` is the width of all window
// buttons, `visible` the width of the bar. scrollBy moves scrollLeft and is recorded.
function fakeLayout(bar, { content, visible }) {
    const state = { scrollLeft: 0, scrollCalls: [] };
    Object.defineProperty(bar, 'scrollWidth', { configurable: true, get: () => content });
    Object.defineProperty(bar, 'clientWidth', { configurable: true, get: () => visible });
    Object.defineProperty(bar, 'scrollLeft', {
        configurable: true,
        get: () => state.scrollLeft,
        set: (value) => { state.scrollLeft = Math.min(Math.max(value, 0), content - visible); }
    });
    bar.scrollBy = (options) => {
        state.scrollCalls.push(options);
        state.scrollLeft = Math.min(Math.max(state.scrollLeft + options.left, 0), content - visible);
        bar.dispatchEvent(new window.Event('scroll'));
    };
    return state;
}

function taskbarOf(desktop) {
    return desktop.shadowRoot.querySelector('edirom-taskbar').shadowRoot;
}

describe('task bar window scroller', () => {
    it('hides the scroll buttons while all window buttons fit', () => {
        const desktop = document.createElement('edirom-desktop');
        document.body.append(desktop);
        desktop.registerWindow({ id: 'score', title: 'Score' });
        const taskbar = taskbarOf(desktop);
        const bar = taskbar.querySelector('[part="window-bar"]');
        fakeLayout(bar, { content: 300, visible: 600 });

        desktop.registerWindow({ id: 'text', title: 'Text' });

        assert.equal(taskbar.querySelector('.scroll-left').hidden, true);
        assert.equal(taskbar.querySelector('.scroll-right').hidden, true);
        desktop.remove();
    });

    it('shows both buttons when the window buttons overflow, and dims the one at the end', () => {
        const desktop = document.createElement('edirom-desktop');
        document.body.append(desktop);
        const taskbar = taskbarOf(desktop);
        const bar = taskbar.querySelector('[part="window-bar"]');
        const left = taskbar.querySelector('.scroll-left');
        const right = taskbar.querySelector('.scroll-right');
        fakeLayout(bar, { content: 1000, visible: 400 });

        desktop.registerWindow({ id: 'score', title: 'Score' });
        desktop.registerWindow({ id: 'text', title: 'Text' });

        assert.equal(left.hidden, false);
        assert.equal(right.hidden, false);
        assert.equal(left.getAttribute('aria-disabled'), 'true', 'at the start, left cannot scroll');
        assert.equal(right.getAttribute('aria-disabled'), 'false');
        assert.equal(left.getAttribute('aria-label'), 'Scroll windows left');
        assert.equal(right.getAttribute('aria-label'), 'Scroll windows right');
        desktop.remove();
    });

    it('scrolls the window bar with the buttons and updates their state', () => {
        const desktop = document.createElement('edirom-desktop');
        document.body.append(desktop);
        const taskbar = taskbarOf(desktop);
        const bar = taskbar.querySelector('[part="window-bar"]');
        const left = taskbar.querySelector('.scroll-left');
        const right = taskbar.querySelector('.scroll-right');
        const layout = fakeLayout(bar, { content: 1000, visible: 400 });
        desktop.registerWindow({ id: 'score', title: 'Score' });

        right.click();
        assert.equal(layout.scrollCalls.length, 1);
        assert.equal(layout.scrollCalls[0].left, 320, 'moves by 80% of the visible width');
        assert.equal(left.getAttribute('aria-disabled'), 'false');

        right.click();
        right.click();
        assert.equal(layout.scrollLeft, 600, 'stops at the end of the scroll range');
        assert.equal(right.getAttribute('aria-disabled'), 'true');

        left.click();
        assert.equal(layout.scrollCalls.at(-1).left, -320);
        assert.equal(right.getAttribute('aria-disabled'), 'false');
        desktop.remove();
    });
});
