/**
 * jsdom has no `Element.part`, which the bars use to expose state to the theme
 * (`button.part.toggle('tool-pressed', ...)`). This is a minimal stand-in: a token list on the
 * `part` attribute, plus the setter that browsers forward to it. Call it before the components
 * are rendered.
 */
export function installPartPolyfill(window) {
    if ('part' in window.Element.prototype) return;

    class PartList {
        #element;

        constructor(element) {
            this.#element = element;
        }

        get #tokens() {
            return (this.#element.getAttribute('part') ?? '').split(/\s+/).filter(Boolean);
        }

        #write(tokens) {
            this.#element.setAttribute('part', tokens.join(' '));
        }

        get value() {
            return this.#tokens.join(' ');
        }

        contains(token) {
            return this.#tokens.includes(token);
        }

        add(...tokens) {
            this.#write([...new Set([...this.#tokens, ...tokens])]);
        }

        remove(...tokens) {
            this.#write(this.#tokens.filter((token) => !tokens.includes(token)));
        }

        toggle(token, force) {
            const enable = force ?? !this.contains(token);
            if (enable) this.add(token);
            else this.remove(token);
            return enable;
        }

        toString() {
            return this.value;
        }
    }

    Object.defineProperty(window.Element.prototype, 'part', {
        configurable: true,
        get() {
            return new PartList(this);
        },
        set(value) {
            this.setAttribute('part', String(value));
        }
    });
}
