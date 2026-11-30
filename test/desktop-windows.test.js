import { JSDOM } from 'jsdom';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
const { window } = dom;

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

function createDesktop() {
    const desktop = document.createElement('edirom-desktop');
    document.body.append(desktop);
    desktop.registerWindow({ id: 'score', title: 'Score' });
    desktop.registerWindow({ id: 'help', title: 'Help', kind: 'help', special: true });
    desktop.registerWindow({ id: 'text', title: 'Text' });
    return desktop;
}

describe('edirom-desktop window queries', () => {
    it('getWindows reports the z-order rank of each window', () => {
        const desktop = createDesktop();
        assert.deepEqual(desktop.getWindows().map((w) => [w.id, w.zOrder]), [['score', 0], ['help', 1], ['text', 2]]);

        desktop.setActiveWindow('score');
        assert.deepEqual(desktop.getWindows().map((w) => [w.id, w.zOrder]), [['score', 2], ['help', 0], ['text', 1]]);
    });

    it('getWindows accepts excludeHidden together with the other filters', () => {
        const desktop = createDesktop();
        desktop.updateWindow('text', { minimized: true });
        desktop.updateWindow('score', { hidden: true });

        assert.deepEqual(desktop.getWindows({ excludeHidden: true }).map((w) => w.id), ['help', 'text']);
        assert.deepEqual(desktop.getWindows({ excludeHidden: true, excludeMinimized: true }).map((w) => w.id), ['help']);
    });

    it('the highest rank among the shown documents is the front document window', () => {
        const desktop = createDesktop();
        const documents = { excludeSpecial: true, excludeHidden: true, excludeMinimized: true };
        const front = () => desktop.getWindows(documents).reduce((top, w) => (!top || w.zOrder > top.zOrder ? w : top), null);

        desktop.setActiveWindow('help');
        assert.equal(desktop.getActiveWindow().id, 'help');
        assert.equal(front().id, 'text');

        desktop.setActiveWindow('score');
        assert.equal(front().id, 'score');
    });

    it('returns snapshots that cannot change the registry', () => {
        const desktop = createDesktop();
        assert.throws(() => { desktop.getWindows()[0].zOrder = 5; }, TypeError);
        assert.equal(desktop.getWindow('score').zOrder, 0);
    });
});
