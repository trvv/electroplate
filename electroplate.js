"use strict";

/*
    '||''''|  '||                    .                            '||            .           
     ||  .     ||    ....    ....  .||.  ... ..    ...   ... ...   ||   ....   .||.    ....  
     ||''|     ||  .|...|| .|   ''  ||    ||' '' .|  '|.  ||'  ||  ||  '' .||   ||   .|...|| 
     ||        ||  ||      ||       ||    ||     ||   ||  ||    |  ||  .|' ||   ||   ||      
    .||.....| .||.  '|...'  '|...'  '|.' .||.     '|..|'  ||...'  .||. '|..'|'  '|.'  '|...' 
                                                          ||                                 
                                                          ''''                                */

const customElementNamePattern =
    /^(?!annotation-xml|color-profile|font-face(?:-(?:src|uri|format|name))?|missing-glyph)(?:[a-z][a-z0-9._:-\u0080-\u{10FFFF}]*-[a-z0-9._:-\u0080-\u{10FFFF}]*)$/u;

/**
 * Generate, from a template element, a custom element constructor.
 * @param {HTMLTemplateElement} template Template basis for a custom element.
 * @returns Constructor of a custom element.
 */
export function Electroplate(template, registry = window.customElements) {
    if (!(template instanceof HTMLTemplateElement)) {
        throw new TypeError(
            "Template must be an instance of HTMLTemplateElement"
        );
    }

    if (!template.hasAttribute("title")) {
        throw new Error("Template must have a 'title' attribute");
    }

    const title = template.getAttribute("title");

    if (!customElementNamePattern.test(title)) {
        throw new Error(
            "Template 'title' attribute must be a valid custom element name"
        );
    }

    if (registry.get(title)) {
        throw new Error(`Custom Element with name ${title} is already defined`);
    }

    let BaseElement = HTMLElement;
    let baseElementName = undefined;

    if (template.hasAttribute("extends")) {
        baseElementName = template.getAttribute("extends");
        // TODO: This works but it's terrible. Should fix.
        if (/-/.test(baseElementName)) {
            throw new Error(
                "Template 'extends' attribute cannot reference a custom element"
            );
        }
        const baseElement = document.createElement(baseElementName);
        if (baseElement instanceof HTMLUnknownElement) {
            throw new Error(
                "Template 'extends' attribute references an unknown base element"
            );
        }
        BaseElement = baseElement.constructor;
    }

    const CustomElement = class extends BaseElement {
        static get title() {
            return title;
        }

        #internals;

        constructor() {
            super();

            this.setupShadowRoot();
            this.content = template.content.cloneNode(true);
        }

        get internals() {
            if (this.#internals === undefined) {
                try {
                    this.#internals = this.attachInternals();
                } catch {
                    this.#internals = null;
                }
            }
            return this.#internals;
        }

        setupShadowRoot() {
            this.hasShadowRoot = true;
            if (this.shadowRoot) {
                this.root = this.shadowRoot;
            } else if (this?.internals?.shadowRoot) {
                this.root = this.internals.shadowRoot;
            } else {
                try {
                    this.root = this.attachShadow({
                        mode: template.hasAttribute("shadowrootmode")
                            ? template.getAttribute("shadowrootmode")
                            : "open",
                    });
                } catch {
                    this.hasShadowRoot = false;
                    this.root = this;
                }
            }
        }

        fillSlots() {
            // This is just to simulate slot behavior in the case that we
            // don't use the shadow root. It's not pretty, and potentially
            // not very useful either. Mostly here as an excercise.

            const mainOutput = this.content.querySelector("slot:not([name])");

            if (mainOutput) {
                let childNodes = [];
                this.childNodes.forEach((node) => {
                    childNodes.push(node);
                    node.remove();
                });
                this.append(this.content);
                this.querySelector("slot:not([name])").replaceWith(
                    ...childNodes
                );
            } else {
                this.append(this.content);
            }

            const inputs = this.querySelectorAll("[slot]");
            const outputs = this.querySelectorAll("slot");

            for (const input of inputs) {
                const inputName = input.getAttribute("slot");
                for (const output of outputs) {
                    const outputName = output.getAttribute("name");
                    if (inputName == outputName) {
                        output.replaceWith(input);
                    }
                }
            }
        }

        injectContent() {
            if (this.hasShadowRoot) {
                this.root.append(this.content);
            } else {
                this.fillSlots();
            }
        }

        connectedCallback() {
            this.injectContent();
            this.afterConnectedCallback();
        }

        afterConnectedCallback() {}

        connectedMoveCallback() {}
    };

    if (registry) {
        if (baseElementName) {
            registry.define(title, CustomElement, { extends: baseElementName });
        } else {
            registry.define(title, CustomElement);
        }
    }

    return CustomElement;
}
