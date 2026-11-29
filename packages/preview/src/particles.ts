export const snow = {
	particles: {
		number: {
			value: 202,
		},
		paint: {
			fill: {
				enable: true,
				color: {
					value: '#e9db8e',
				},
			},
		},
		opacity: {
			value: {
				min: 0,
				max: 0.9299789953020032,
			},
			animation: {
				enable: true,
				speed: 1,
				startValue: 'random',
				destroy: 'none',
				sync: false,
			},
		},
		size: {
			value: {
				min: 0.3,
				max: 3,
			},
			animation: {
				enable: false,
				speed: 4,
				sync: false,
			},
		},
		move: {
			enable: true,
			speed: 3.017060304327615,
			direction: 'none',
			random: true,
			straight: false,
			outModes: 'out',
		},
	},
	detectRetina: true,
} as const;
