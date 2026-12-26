/**
 * A small stand-in for the parts of Obsidian that the plugin uses. It keeps
 * files in memory. It can't show how the real app behaves, so test there too.
 */

type Callback = (...values: never[]) => unknown;

/** Calls functions when something happens. */
class Events {
	private readonly callbacks = new Map<string, Set<Callback>>();

	on(name: string, callback: Callback): () => void {
		const set = this.callbacks.get(name) ?? new Set();
		this.callbacks.set(name, set.add(callback));
		return () => set.delete(callback);
	}

	trigger(name: string, ...values: unknown[]): void {
		for (const callback of this.callbacks.get(name) ?? []) {
			callback(...(values as never[]));
		}
	}
}

export class TFile {
	constructor(
		public path: string,
		public text: string,
	) {}
}

export class TFolder {
	constructor(public path: string) {}
}

/** Files in memory. */
class Vault extends Events {
	readonly files: TFile[] = [];
	/** Set by tests to make the next save fail. */
	shouldFail = false;

	getMarkdownFiles(): TFile[] {
		return [...this.files];
	}

	getAllLoadedFiles(): (TFile | TFolder)[] {
		const folders = new Set(['/']);
		for (const { path } of this.files) {
			const parts = path.split('/').slice(0, -1);
			parts.forEach((_, i) => folders.add(parts.slice(0, i + 1).join('/')));
		}
		return [...[...folders].map((path) => new TFolder(path)), ...this.files];
	}

	getAbstractFileByPath(path: string): TFile | null {
		return this.files.find((file) => file.path === path) ?? null;
	}

	async create(path: string, text: string): Promise<TFile> {
		const file = new TFile(path, text);
		this.files.push(file);
		this.trigger('create', file);
		return file;
	}

	async read(file: TFile): Promise<string> {
		return file.text;
	}

	async cachedRead(file: TFile): Promise<string> {
		return file.text;
	}

	async process(file: TFile, edit: (text: string) => string): Promise<string> {
		await new Promise((done) => setTimeout(done, 5));
		if (this.shouldFail) throw new Error('The disk is full.');
		file.text = edit(file.text);
		this.trigger('modify', file);
		return file.text;
	}

	rename(path: string, newPath: string): void {
		const file = this.getAbstractFileByPath(path);
		if (!file) return;
		file.path = newPath;
		this.trigger('rename', file, path);
	}

	remove(path: string): void {
		const file = this.getAbstractFileByPath(path);
		if (!file) return;
		this.files.splice(this.files.indexOf(file), 1);
		this.trigger('delete', file);
	}
}

/** One tab. */
export class WorkspaceLeaf {
	view: ItemView | null = null;

	constructor(private readonly app: App) {}

	async setViewState({ type }: { type: string }): Promise<void> {
		if (this.view) return;
		const create = this.app.workspace.viewTypes.get(type);
		if (!create) throw new Error(`No view called ${type}.`);
		this.view = create(this);
		const holder = document.body.createDiv({
			cls: 'workspace-leaf-content',
			attr: { 'data-type': type },
		});
		holder.appendChild(this.view.contentEl);
		await this.view.onOpen();
	}

	async openFile(file: TFile): Promise<void> {
		this.app.workspace.openedPaths.push(file.path);
	}
}

/** Tabs and the views they can hold. */
class Workspace extends Events {
	readonly viewTypes = new Map<string, (leaf: WorkspaceLeaf) => ItemView>();
	readonly openedPaths: string[] = [];
	private readonly leaves: WorkspaceLeaf[] = [];

	constructor(private readonly app: App) {
		super();
	}

	onLayoutReady(callback: () => void): void {
		callback();
	}

	getLeavesOfType(): WorkspaceLeaf[] {
		return this.leaves.filter(({ view }) => view);
	}

	getLeaf(): WorkspaceLeaf {
		const leaf = new WorkspaceLeaf(this.app);
		this.leaves.push(leaf);
		return leaf;
	}

	async revealLeaf(): Promise<void> {}
}

export class App {
	readonly vault = new Vault();
	readonly workspace = new Workspace(this);
	readonly scope = new Scope();
	readonly metadataCache = {
		getFileCache: ({ text }: TFile) => ({
			frontmatter: parseYaml(getFrontMatterInfo(text).frontmatter),
		}),
	};
	readonly fileManager = {
		processFrontMatter: async (
			file: TFile,
			edit: (properties: Record<string, unknown>) => void,
		): Promise<void> => {
			const { frontmatter, contentStart } = getFrontMatterInfo(file.text);
			const properties = parseYaml(frontmatter);
			edit(properties);
			const lines = Object.entries(properties).map(
				([name, value]) => `${name}: ${JSON.stringify(value)}`,
			);
			const body = file.text.slice(contentStart);
			file.text = `---\n${lines.join('\n')}\n---\n${body}`;
			this.vault.trigger('modify', file);
		},
	};
}

export class Component {
	private readonly cleanups: (() => void)[] = [];

	load(): void {}

	unload(): void {
		for (const cleanup of this.cleanups) cleanup();
	}

	register(cleanup: () => void): void {
		this.cleanups.push(cleanup);
	}

	registerEvent(cleanup: () => void): void {
		this.cleanups.push(cleanup);
	}

	registerDomEvent(
		element: HTMLElement,
		type: string,
		callback: (event: Event) => void,
	): void {
		element.addEventListener(type, callback);
	}
}

export class ItemView extends Component {
	readonly app: App;
	readonly contentEl = createEl('div', { cls: 'view-content' });
	scope: Scope | null = null;
	icon = '';
	navigation = true;

	constructor(leaf: WorkspaceLeaf) {
		super();
		this.app = (leaf as unknown as { app: App }).app;
		this.contentEl.addEventListener('keydown', (event) => {
			this.scope?.handle(event);
		});
	}

	async onOpen(): Promise<void> {}
}

export class Scope {
	private readonly keys: {
		key: string;
		callback: (event: KeyboardEvent) => unknown;
	}[] = [];

	register(
		_modifiers: string[],
		key: string,
		callback: (event: KeyboardEvent) => unknown,
	): void {
		this.keys.push({ key, callback });
	}

	handle(event: KeyboardEvent): void {
		if (!event.ctrlKey && !event.metaKey) return;
		const match = this.keys.find(({ key }) => key === event.key);
		if (match?.callback(event) === false) event.preventDefault();
	}
}

export class Plugin extends Component {
	saved: unknown = null;

	constructor(readonly app: App) {
		super();
	}

	async loadData(): Promise<unknown> {
		return structuredClone(this.saved);
	}

	async saveData(data: unknown): Promise<void> {
		this.saved = structuredClone(data);
	}

	registerView(
		type: string,
		create: (leaf: WorkspaceLeaf) => ItemView,
	): void {
		this.app.workspace.viewTypes.set(type, create);
	}

	addRibbonIcon(): void {}

	addCommand(): void {}
}

export class Modal {
	readonly modalEl = createEl('div', { cls: 'modal' });
	private readonly titleEl = this.modalEl.createEl('h2');
	readonly contentEl = this.modalEl.createDiv();

	constructor(readonly app: App) {}

	open(): void {
		document.body.appendChild(this.modalEl);
		this.modalEl
			.createEl('button', { text: 'Close window' })
			.addEventListener('click', () => this.close());
		this.onOpen();
	}

	close(): void {
		this.modalEl.remove();
		this.onClose();
	}

	setTitle(title: string): void {
		this.titleEl.setText(title);
	}

	onOpen(): void {}

	onClose(): void {}
}

export abstract class FuzzySuggestModal<T> extends Modal {
	abstract getItems(): T[];
	abstract getItemText(item: T): string;
	abstract onChooseItem(item: T): void;

	setPlaceholder(text: string): void {
		this.setTitle(text);
	}

	onOpen(): void {
		for (const item of this.getItems()) {
			const button = this.contentEl.createEl('button', {
				text: this.getItemText(item),
			});
			button.addEventListener('click', () => {
				this.close();
				this.onChooseItem(item);
			});
		}
	}
}

export class Notice {
	constructor(content: string | DocumentFragment, duration = 4000) {
		const holder =
			document.querySelector('.notices') ??
			document.body.createDiv({ cls: 'notices' });
		const notice = holder.createDiv({ cls: 'notice' });
		notice.append(content);
		setTimeout(() => notice.remove(), duration);
	}
}

export const MarkdownRenderer = {
	render: async (_app: App, text: string, parent: HTMLElement) => {
		for (const paragraph of text.split('\n\n')) {
			parent.createEl('p', { text: paragraph });
		}
	},
};

const ICONS: Record<string, string> = {
	'zoom-out': '−',
	'zoom-in': '+',
	maximize: '⛶',
};

export function setIcon(element: HTMLElement, name: string): void {
	element.setText(ICONS[name] ?? name);
}

export function getFrontMatterInfo(text: string): {
	frontmatter: string;
	contentStart: number;
} {
	const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
	return {
		frontmatter: match?.[1] ?? '',
		contentStart: match?.[0].length ?? 0,
	};
}

export function parseYaml(text: string): Record<string, unknown> {
	return Object.fromEntries(
		text
			.split('\n')
			.filter(Boolean)
			.map((line) => {
				const [name = '', ...rest] = line.split(': ');
				const value = rest.join(': ');
				try {
					return [name, JSON.parse(value) as unknown];
				} catch {
					return [name, value];
				}
			}),
	);
}
