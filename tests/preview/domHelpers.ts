/** The shortcuts that Obsidian adds to page elements. */

/** The options accepted by `createEl`. */
interface ElementOptions {
	text?: string;
	cls?: string;
	type?: string;
	value?: string;
	href?: string;
	attr?: Record<string, string | number>;
}

/**
 * Creates an element from Obsidian's options.
 *
 * Args:
 *   tag: The kind of element.
 *   options: Its text, classes, and attributes.
 *
 * Returns:
 *   The element.
 */
function build(tag: string, options: ElementOptions = {}): HTMLElement {
	const element = document.createElement(tag);
	if (options.cls) element.className = options.cls;
	if (options.text !== undefined) element.textContent = options.text;
	if (options.type) element.setAttribute('type', options.type);
	if (options.href) element.setAttribute('href', options.href);
	if (options.value !== undefined) {
		(element as HTMLInputElement).value = options.value;
	}
	for (const [name, value] of Object.entries(options.attr ?? {})) {
		element.setAttribute(name, String(value));
	}
	return element;
}

/** Adds the shortcuts to every element on the page. */
export function installDomHelpers(): void {
	const creators = {
		createEl(this: Node, tag: string, options?: ElementOptions) {
			return this.appendChild(build(tag, options));
		},
		createDiv(this: Node, options?: ElementOptions) {
			return this.appendChild(build('div', options));
		},
		createSpan(this: Node, options?: ElementOptions) {
			return this.appendChild(build('span', options));
		},
		empty(this: Element) {
			this.replaceChildren();
		},
		setText(this: Node, text: string) {
			this.textContent = text;
		},
	};
	Object.assign(Element.prototype, creators, {
		addClass(this: Element, name: string) {
			this.classList.add(name);
		},
		toggleClass(this: Element, name: string, isOn: boolean) {
			this.classList.toggle(name, isOn);
		},
	});
	Object.assign(DocumentFragment.prototype, creators);
	Object.assign(window, {
		createEl: build,
		createFragment: () => document.createDocumentFragment(),
		activeDocument: document,
		activeWindow: window,
	});
}
