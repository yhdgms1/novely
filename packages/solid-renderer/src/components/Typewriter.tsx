import type { VoidComponent } from 'solid-js';
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js';
import { TEXT_SPEED_MAP } from '../constants';
import { useData } from '$context';

const PRM = matchMedia('(prefers-reduced-motion: reduce)');

const renderText = (node: HTMLElement, text: string) => {
	node.replaceChildren();

	const lines = text.split('\n');

	for (let index = 0; index < lines.length; index++) {
		if (index > 0) {
			node.appendChild(document.createElement('br'));
		}

		node.appendChild(document.createTextNode(lines[index]));
	}
};

const createRandomId = (() => {
	let i = 0;

	return () => {
		return 'nrid' + i++ + Math.random().toString(26).slice(2);
	};
})();

const Writer = class Writer {
	public completed: boolean;

	private input: string;
	private current: number;
	private endedCallback: () => void;
	private getDuration: () => number;
	private animation: ReturnType<typeof this.createAnimation> | null;

	private node: HTMLElement;
	private segments: ChildNode[];

	constructor(node: HTMLElement, input: string, getDuration: () => number, endedCallback: () => void) {
		this.completed = false;
		this.input = input;
		this.current = 0;
		this.animation = null;
		this.endedCallback = endedCallback;
		this.getDuration = getDuration;

		this.node = node;
		renderText(this.node, input);

		this.segments = [];

		if (input === '') {
			this.completed = true;
			this.endedCallback();

			return;
		}

		if (PRM.matches) {
			this.completed = true;
			this.endedCallback();

			return;
		}

		this.searchNodeForSegments(this.node);
		this.breakSegments();
	}

	private searchNodeForSegments(node: HTMLElement | ChildNode) {
		for (const child of Array.from(node.childNodes)) {
			if (child.nodeName === '#text') {
				this.segments.push(child);
			} else {
				this.searchNodeForSegments(child);
			}
		}
	}

	private makeSegmentNode(content: string) {
		const span = document.createElement('span');

		span.textContent = content;
		span.style.opacity = '0';

		return span;
	}

	private breakSegments() {
		const segments: ChildNode[] = [];

		for (const segment of this.segments) {
			if (!segment.textContent) {
				segments.push(segment);
				continue;
			}

			const parts = segment.textContent.split(' ').map((content, index, array) => {
				const end = index === array.length - 1;
				const string = end ? content : content + ' ';

				return this.makeSegmentNode(string);
			});

			segment.replaceWith(...parts);
			segments.push(...parts);
		}

		this.segments = segments;
	}

	private adjustDuration(content: string, duration: number) {
		if (content.length === 1) {
			return duration / 3;
		}

		if (content.length <= 3) {
			return duration / 2;
		}

		return duration;
	}

	private createAnimation(element: HTMLSpanElement, duration: number) {
		const id = createRandomId();
		const style = document.createElement('style');

		document.head.appendChild(style);

		style.textContent = `@keyframes a${id} { from { opacity: 0; } to { opacity: 1; } } #${id} { animation: a${id} ${duration}ms linear; }`;

		element.id = id;

		return {
			remove: () => {
				style.remove();
			},
			pause: () => {
				element.style.animationPlayState = 'paused';
			},
			resume: () => {
				element.style.animationPlayState = 'initial';
			},
			finish: () => {
				element.style.animationDuration = '0s';
			},
		};
	}

	public play() {
		if (this.completed) return;

		let element = this.segments[this.current];

		while (element && !(element instanceof HTMLSpanElement)) {
			this.current++;
			element = this.segments[this.current];
		}

		if (!element) {
			this.completed = true;
			this.endedCallback();

			return;
		}

		const duration = this.adjustDuration(element.textContent || '', this.getDuration());
		const animation = this.createAnimation(element, duration);

		element.addEventListener(
			'animationend',
			() => {
				animation.remove();
				this.animation = null;

				element.replaceWith(document.createTextNode(element.textContent || ''));

				this.current++;
				this.play();
			},
			{ once: true },
		);

		this.animation = animation;
	}

	public pause() {
		if (this.animation) {
			this.animation.pause();
		}
	}

	public resume() {
		if (this.animation) {
			this.animation.resume();
		}
	}

	public complete() {
		if (this.completed) return;

		if (this.animation) {
			this.animation.finish();
			this.animation.remove();
			this.animation = null;
		}

		renderText(this.node, this.input);
		this.completed = true;

		this.endedCallback();
	}

	public destroy() {
		this.completed = true;

		if (this.animation) {
			this.animation.finish();
			this.animation.remove();
			this.animation = null;
		}

		this.node.replaceChildren();
	}

	public setDurationFunction(fn: () => number) {
		this.getDuration = fn;
	}
};

type TypewriterState = 'processing' | 'done' | 'idle';

type TypewriterProps = {
	content: string | undefined;
};

type CreateTypewriterOptions = {
	resolve: () => void;
	ignore: () => boolean;

	onComplete: (prm: boolean, click: () => void) => void;
};

const createTypewriter = ({ ignore, onComplete, resolve }: CreateTypewriterOptions) => {
	let typewriter: InstanceType<typeof Writer> | undefined;

	const [state, setState] = createSignal<TypewriterState>('idle');

	const click = () => {
		if (!typewriter) return;

		if (typewriter.completed) {
			setState('idle');
			resolve();

			return;
		}

		typewriter.complete();
		setState('done');
	};

	const Typewriter: VoidComponent<TypewriterProps> = (props) => {
		const data = useData();
		const duration = createMemo(() => data.storageData().meta[1]);
		const paused = createMemo(() => data.coreData().paused || !data.coreData().focused);

		let currentSpeed: keyof typeof TEXT_SPEED_MAP | undefined;

		const getDurationFunction = () => {
			return TEXT_SPEED_MAP[currentSpeed ?? 'Medium']();
		};

		let node!: HTMLSpanElement;

		createEffect(
			() => duration(),
			(speed) => {
				currentSpeed = speed;
				typewriter?.setDurationFunction(getDurationFunction);
			},
		);

		createEffect(
			() => [props.content, ignore()] as const,
			([text, shouldIgnore]) => {
				typewriter?.destroy();
				typewriter = undefined;

				setState('idle');

				if (!text || !node) return;

				if (shouldIgnore) {
					renderText(node, text);
					setState('done');

					return;
				}

				setState('processing');

				typewriter = new Writer(node, text, getDurationFunction, () => {
					setState('done');
					onComplete(PRM.matches, click);
				});

				typewriter.play();
			},
		);

		createEffect(
			() => paused(),
			(isPaused) => {
				if (!typewriter || typewriter.completed) return;

				if (isPaused) {
					typewriter.pause();
				} else {
					typewriter.resume();
				}
			},
		);

		onCleanup(() => {
			typewriter?.destroy();
			typewriter = undefined;
		});

		return (
			<span
				ref={(element) => {
					node = element;
				}}
				title={
					state() === 'idle'
						? undefined
						: data.t(state() === 'processing' ? 'novely-core-complete-text' : 'novely-core-go-forward')
				}
			/>
		);
	};

	return {
		Typewriter,
		click,
	};
};

export { createTypewriter };
