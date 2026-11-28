import type { JSX } from '@solidjs/web';
import { createSwitchTransition } from '@solid-primitives/transition-group';
import { resolveFirst } from '@solid-primitives/refs';
import type { Component } from 'solid-js';
import { createEffect, createMemo, markRaw } from 'solid-js';

type TransitionEvents = {
	onBeforeEnter?: (element: Element) => void;
	onEnter?: (element: Element, done: () => void) => void;
	onAfterEnter?: (element: Element) => void;
	onBeforeExit?: (element: Element) => void;
	onExit?: (element: Element, done: () => void) => void;
	onAfterExit?: (element: Element) => void;
};

type TransitionProps = TransitionEvents & {
	name?: string;
	enterActiveClass?: string;
	enterClass?: string;
	enterToClass?: string;
	exitActiveClass?: string;
	exitClass?: string;
	exitToClass?: string;
	appear?: boolean;
	children: JSX.Element;
};

const createClassnames = (props: TransitionProps) => {
	return createMemo(() => {
		const name = props.name || 's';

		return markRaw({
			enterActive: (props.enterActiveClass || name + '-enter-active').split(' '),
			enter: (props.enterClass || name + '-enter').split(' '),
			enterTo: (props.enterToClass || name + '-enter-to').split(' '),
			exitActive: (props.exitActiveClass || name + '-exit-active').split(' '),
			exit: (props.exitClass || name + '-exit').split(' '),
			exitTo: (props.exitToClass || name + '-exit-to').split(' '),
		});
	});
};

const nextFrame = (fn: () => void) => {
	requestAnimationFrame(() => requestAnimationFrame(fn));
};

const enterTransition = (
	classes: ReturnType<ReturnType<typeof createClassnames>>,
	events: TransitionEvents,
	element: Element,
	done?: () => void,
) => {
	const { onBeforeEnter, onEnter, onAfterEnter } = events;

	onBeforeEnter?.(element);
	element.classList.add(...classes.enter);
	element.classList.add(...classes.enterActive);

	queueMicrotask(() => {
		if (!element.parentNode) return done?.();

		onEnter?.(element, () => endTransition());
	});

	nextFrame(() => {
		element.classList.remove(...classes.enter);
		element.classList.add(...classes.enterTo);

		if (!onEnter || onEnter.length < 2) {
			element.addEventListener('transitionend', endTransition);
			element.addEventListener('animationend', endTransition);
		}
	});

	function endTransition(event?: Event) {
		if (!event || event.target === element) {
			done?.();
			element.removeEventListener('transitionend', endTransition);
			element.removeEventListener('animationend', endTransition);
			element.classList.remove(...classes.enterActive);
			element.classList.remove(...classes.enterTo);
			onAfterEnter?.(element);
		}
	}
};

const exitTransition = (
	classes: ReturnType<ReturnType<typeof createClassnames>>,
	events: TransitionEvents,
	element: Element,
	done?: () => void,
) => {
	const { onBeforeExit, onExit, onAfterExit } = events;

	if (!element.parentNode) return done?.();

	onBeforeExit?.(element);
	element.classList.add(...classes.exit);
	element.classList.add(...classes.exitActive);
	onExit?.(element, () => endTransition());

	nextFrame(() => {
		element.classList.remove(...classes.exit);
		element.classList.add(...classes.exitTo);

		if (!onExit || onExit.length < 2) {
			element.addEventListener('transitionend', endTransition);
			element.addEventListener('animationend', endTransition);
		}
	});

	function endTransition(event?: Event) {
		if (!event || event.target === element) {
			done?.();
			element.removeEventListener('transitionend', endTransition);
			element.removeEventListener('animationend', endTransition);
			element.classList.remove(...classes.exitActive);
			element.classList.remove(...classes.exitTo);
			onAfterExit?.(element);
		}
	}
};

/**
 * Applies enter/leave animation hooks to a single resolved child.
 */
const emptyClasses = {
	enterActive: [],
	enter: [],
	enterTo: [],
	exitActive: [],
	exit: [],
	exitTo: [],
};

const Transition: Component<TransitionProps> = (props) => {
	const classnames = createClassnames(props);
	let current:
		| {
				classes: ReturnType<ReturnType<typeof createClassnames>>;
				events: TransitionEvents;
		  }
		| undefined;

	createEffect(
		() =>
			[
				classnames(),
				props.onBeforeEnter,
				props.onEnter,
				props.onAfterEnter,
				props.onBeforeExit,
				props.onExit,
				props.onAfterExit,
			] as const,
		([classes, onBeforeEnter, onEnter, onAfterEnter, onBeforeExit, onExit, onAfterExit]) => {
			current = {
				classes,
				events: { onBeforeEnter, onEnter, onAfterEnter, onBeforeExit, onExit, onAfterExit },
			};
		},
	);

	return createSwitchTransition(
		resolveFirst(() => props.children),
		{
			onEnter(element, done) {
				enterTransition(current?.classes ?? emptyClasses, current?.events ?? {}, element, done);
			},
			onExit(element, done) {
				exitTransition(current?.classes ?? emptyClasses, current?.events ?? {}, element, done);
			},
		},
	) as unknown as JSX.Element;
};

export { Transition };
export type { TransitionProps };
