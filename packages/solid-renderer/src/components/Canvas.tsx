import type { JSX } from '@solidjs/web';
import type { VoidComponent } from 'solid-js';
import { createEffect, createMemo, createSignal, omit, onSettled, untrack } from 'solid-js';
import { throttle } from 'es-toolkit/function';

type NativeCanvasProps = JSX.CanvasHTMLAttributes<HTMLCanvasElement>;
type CanvasProps = Omit<NativeCanvasProps, 'ref'> & {
	resize?: boolean;
	throttle?: number;
	render: (canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) => void;
};

const Canvas: VoidComponent<CanvasProps> = (props) => {
	const rest = omit(props, 'resize', 'throttle', 'render');
	const [canvas, setCanvas] = createSignal<HTMLCanvasElement>();
	const context = createMemo(() => canvas()?.getContext('2d') ?? null);

	createEffect(
		() => [canvas(), context(), props.render] as const,
		([canvasElement, canvasContext, render]) => {
			if (canvasElement && canvasContext) {
				try {
					render(canvasElement, canvasContext);
				} catch {}
			}
		},
	);

	const onResize = () => {
		if (!props.resize) return;

		const canvasElement = untrack(canvas);
		const canvasContext = untrack(context);

		if (!canvasElement) return;

		canvasElement.width = window.innerWidth * devicePixelRatio;
		canvasElement.height = window.innerHeight * devicePixelRatio;

		if (canvasContext) {
			untrack(() => {
				try {
					props.render(canvasElement, canvasContext);
				} catch {}
			});
		}
	};

	const onResizeThrottled = props.throttle ? throttle(onResize, props.throttle) : onResize;

	onSettled(() => {
		onResize();
		window.addEventListener('resize', onResizeThrottled);

		return () => window.removeEventListener('resize', onResizeThrottled);
	});

	return <canvas {...rest} ref={(element) => setCanvas(element)} />;
};

export { Canvas };
