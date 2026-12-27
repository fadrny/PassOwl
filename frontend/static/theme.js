// Runs before the first paint, so the page never flashes in the wrong colours.
// A separate file, because the content security policy refuses inline scripts.
(() => {
	const media = matchMedia('(prefers-color-scheme: dark)');
	const apply = () => {
		let choice = null;
		try {
			choice = localStorage.getItem('passowl:theme');
		} catch {
			// Storage can be blocked, the device setting is used then
		}
		const dark = choice === 'dark' || (choice !== 'light' && media.matches);
		document.documentElement.dataset.theme = dark ? 'dark' : 'light';
		document
			.querySelector('meta[name=theme-color]')
			?.setAttribute('content', dark ? '#11122f' : '#f3f5f8');
	};
	apply();
	media.addEventListener('change', apply);
	addEventListener('passowl:theme', apply);

	// Movement follows the device too, but a choice made in the app wins over it
	const reduced = matchMedia('(prefers-reduced-motion: reduce)');
	const move = () => {
		let choice = null;
		try {
			choice = localStorage.getItem('passowl:motion');
		} catch {
			// The same
		}
		const quiet = reduced.matches || navigator.connection?.saveData;
		const still = choice === 'off' || (choice !== 'on' && quiet);
		document.documentElement.dataset.motion = still ? 'still' : 'full';
	};
	move();
	reduced.addEventListener('change', move);
	addEventListener('passowl:motion', move);
})();
