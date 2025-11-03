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

export class AssertionError extends Error {}

export const typeStrings = Object.freeze([
    "undefined",
    "boolean",
    "number",
    "bigint",
    "string",
    "symbol",
    "function",
    "object",
]);

/**
 * Throw and log an error if a condition is not meant.
 *
 * @param {function} condition Function to be run to determine status.
 * @param {string} message Message to embed in the raised AssertionError.
 *
 * @return {boolean} Returned status of the condition function.
 */
export function assert(condition, message) {
    typecheck(message, ["string", "undefined"]);

    typecheck(condition, "function");
    const result = condition();

    console.assert(result, condition);
    if (!result) {
        throw new AssertionError(message);
    }
    return result;
}

/**
 * Assert that a value is of a certain type or within an array of types.
 *
 * @param {any} value
 * @param {string|object|function|(string|object|function)[]} typeOrTypes
 * @returns {boolean}
 */
export function typecheck(value, typeOrTypes) {
    const types = Array.isArray(typeOrTypes) ? typeOrTypes : [typeOrTypes];
    for (const type of types) {
        const typeOfType = typeof type;
        switch (typeOfType) {
            case "string":
                if (!typeStrings.includes(type)) {
                    throw new Error(`${type} is not a valid type string`);
                }
                if (typeof value === type) return true;
                break;
            case "object":
            case "function":
                if (value instanceof type) return true;
                break;
            default:
                throw new TypeError(
                    `${type} is not of a valid type for typechecking (string, object, or function)`
                );
        }
    }
    throw new TypeError(`Type of ${value} is not in ${types}`);
}

/**
 * Generate custom element constructors from templates.
 *
 * Note that this has to be a little weird structurally to support extending
 * variable base classes for extending builtins with `is`.
 * @param {HTMLTemplateElement} template
 */
export function electrify(template) {
    typecheck(template, HTMLTemplateElement);

    const templateId = template.id;
    assert(
        () => templateId.match(customElementNamePattern),
        "template id attribute is not a valid Custom Element name"
    );

    const templateExtends = template.getAttribute("title");

    const BaseElement = templateExtends
        ? document.createElement(templateExtends).constructor
        : HTMLElement;

    typecheck(BaseElement, HTMLElement.constructor);

    class ElectricElement extends BaseElement {
        static #templateHTML = template.innerHTML;

        constructor() {
            super();
            this.setupInternals();
            this.setupRoot();
            // TODO: Manage shadow nonsense :)
            this.#content = template.content.cloneNode(true);
            this.liftStyles();
            this.liftScripts();
        }

        setupInternals() {
            try {
                this.#internals = this.attachInternals();
                typecheck(this.#internals, ElementInternals);
            } catch (error) {
                console.warn(
                    "Unable to attach element internals, functionality will be limited",
                    this
                );
            }
        }

        setupRoot() {
            try {
                this.#root = this.#internals
                    ? this.#internals.shadowRoot
                    : this.attachShadow();
                typecheck(this.#root, ShadowRoot);
            } catch (error) {
                console.warn(
                    "Unable to attach shadow root, functionality will be limited",
                    this
                );
                this.#root = this;
            }
        }

        #internals;
        get internals() {
            return this.#internals;
        }

        #root;
        get root() {
            return this.#root;
        }

        #content;
        get content() {
            return this.#content;
        }

        liftScripts() {
            const scripts = this.#content.querySelectorAll("script");
            // TODO: Implement event listener scripts and mutation observer
            // scripts. Still need to decide exactly how this should be done.
            // I like the idea of floating `on<event>` attributes for listeners
            // and maybe a `title` for the observers.
            for (const script of scripts) {
                console.log(script);
                const parent = script.parentElement || this;
                if (!(parent instanceof ElectricElement)) {
                    parent.host = this;
                    parent.root = this.root;
                }
                const closure = new Function(script.textContent).bind(parent);
                closure();
                script.remove();
            }
        }

        liftStyles() {
            const styles = this.#content.querySelectorAll("style");
            for (const style of styles) {
                console.log(style);
                typecheck(style, HTMLStyleElement);
                style.remove();
            }
        }

        connectedCallback() {
            this.root.append(this.content);
            this.afterConnectedCallback();
        }

        /**
         * Function to be overridden by the custom element definition. Exists
         * to prevent clobbering the default connectedCallback while enabling
         * it to hook functionality on connection.
         */
        afterConnectedCallback() {}

        /**
         * This needs to be defined so a reconnect doesn't retrigger the
         * connectedCallback. Feel free to redefine it, though.
         */
        connectedMoveCallback() {}
    }

    return ElectricElement;
}

export function electrifyAll(registry = window.customElements) {
    console.log("Electrifying ⚡️");
    const templates = document.querySelectorAll("template[id]");
    const electricElements = Object.fromEntries(
        [...templates].map((template) => {
            const constructor = electrify(template);
            customElements.define(template.id, constructor);
            return [template.id, constructor];
        })
    );
    return electricElements;
}

(() => document.addEventListener("DOMContentLoaded", electrifyAll))();
