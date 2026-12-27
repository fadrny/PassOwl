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
			?.setAttribute('content', dark ? '#1c1b36' : '#ffffff');
	};
	apply();
	media.addEventListener('change', apply);
	addEventListener('passowl:theme', apply);
})();
