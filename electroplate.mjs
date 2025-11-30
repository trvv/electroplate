"use strict";

/*
    '||''''|  '||                    .                            '||            .           
     ||  .     ||    ....    ....  .||.  ... ..    ...   ... ...   ||   ....   .||.    ....  
     ||''|     ||  .|...|| .|   ''  ||    ||' '' .|  '|.  ||'  ||  ||  '' .||   ||   .|...|| 
     ||        ||  ||      ||       ||    ||     ||   ||  ||    |  ||  .|' ||   ||   ||      
    .||.....| .||.  '|...'  '|...'  '|.' .||.     '|..|'  ||...'  .||. '|..'|'  '|.'  '|...' 
                                                          ||                                 
                                                          ''''                                */

export const customElementNamePattern =
    /^(?!annotation-xml|color-profile|font-face(?:-(?:src|uri|format|name))?|missing-glyph)(?:[a-z][a-z0-9._:-\u0080-\u{10FFFF}]*-[a-z0-9._:-\u0080-\u{10FFFF}]*)$/u;

function emptyHTML() {
    return window.trustedTypes ? window.trustedTypes.emptyHTML : "";
}

/**
 * Generate custom element constructors from templates.
 *
 * Note that this has to be a little weird structurally to support extending
 * variable base classes for extending builtins with `is`.
 * @param {HTMLTemplateElement} template
 */
export function electroplate(template) {
    if (!(template instanceof HTMLTemplateElement)) {
        throw new TypeError("Template must be an HTMLTemplateElement");
    }

    if (!customElementNamePattern.test(template.id)) {
        throw new Error(
            "Template's id attribute must be a valid custom element name"
        );
    }

    // TODO: Make the failure mode explicit here
    const BaseElement = template.hasAttribute("title")
        ? document.createElement(template.getAttribute("title"))?.constructor ??
          HTMLElement
        : HTMLElement;

    if (!(BaseElement instanceof HTMLElement)) {
        throw new TypeError("Base element must be an instance of HTMLElement");
    }

    const customElement = class extends BaseElement {
        static name = template.id;

        constructor() {
            super();
            this.internals = this.attachInternals();
            this.attachShadow({ mode: "open" });
            const template = document.createElement("template");
            template.innerHTML = this.constructor.template || emptyHTML();
        }

        connectedCallback() {
            this.shadowRoot?.append(template.content.cloneNode(true));
            this.afterConnectedCallback();
        }

        afterConnectedCallback() {}

        connectedMoveCallback() {}
    };

    return customElement;
}

export function electrifyAll(
    scope = globalThis.document,
    registry = globalThis.customElements
) {
    const templates = scope.querySelectorAll("template[id]");

    const electricElements = Object.fromEntries(
        [...templates].map((template) => {
            const constructor = electrify(template);
            registry.define(template.id, constructor);
            return constructor;
        })
    );

    return electricElements;
}

(() => document.addEventListener("DOMContentLoaded", electrifyAll))();
