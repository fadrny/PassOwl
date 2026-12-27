/**
 * Živé tisky. Šedé video kreslí prohlížeč znovu jako body jedné barvy, stejně jako
 * artwork/plates.py dělá nehybné desky. Barvy proto dodává vzhled aplikace, ne video.
 */

export interface Plates {
	width: number;
	height: number;
	/** Rytina už z čar je, stačí ji rozdělit na světlou a tmavou. */
	lines?: boolean;
	/** Měsíc tištěný zlatou: střed a poloměr. */
	moon?: readonly [x: number, y: number, radius: number];
}

export const INK = 1;
export const GOLD = 2;

/** O kolik se musí odstín změnit, aby se bod překlopil. Bez toho by zrno mezi snímky vřelo. */
const HOLD = 0.12;
const MOONLIGHT = 0.9 * 255;

/** Vrací funkci, která převede snímek (RGBA) na body: 0 nic, 1 barva, 2 zlatá. */
export function createPrinter({ width, height, lines = false, moon }: Plates) {
	const dots = new Uint8Array(width * height);
	const stride = width + 3;
	const work = new Float32Array(stride * (height + 2));
	let first = true;

	return (frame: ArrayLike<number>): Uint8Array => {
		if (!lines) work.fill(0);
		for (let y = 0, i = 0; y < height; y++) {
			let at = y * stride + 1;
			for (let x = 0; x < width; x++, i++, at++) {
				const grey = frame[i * 4];
				const limit = first ? 0.5 : dots[i] ? 0.5 - HOLD : 0.5 + HOLD;
				let light: boolean;
				if (lines) {
					light = grey > limit * 255;
				} else {
					// Atkinsonovo rozptýlení chyby z prvního Macintoshe
					const value = work[at] + grey / 255;
					light = value > limit;
					const error = (value - (light ? 1 : 0)) / 8;
					work[at + 1] += error;
					work[at + 2] += error;
					work[at + stride - 1] += error;
					work[at + stride] += error;
					work[at + stride + 1] += error;
					work[at + 2 * stride] += error;
				}
				const golden =
					light &&
					moon &&
					grey > MOONLIGHT &&
					(x - moon[0]) ** 2 + (y - moon[1]) ** 2 < moon[2] ** 2;
				dots[i] = golden ? GOLD : light ? INK : 0;
			}
		}
		first = false;
		return dots;
	};
}

/** Barva zapsaná v CSS jako jeden bod obrázku. */
function toPixel(context: CanvasRenderingContext2D, color: string): number {
	context.clearRect(0, 0, 1, 1);
	context.fillStyle = color;
	context.fillRect(0, 0, 1, 1);
	return new Uint32Array(context.getImageData(0, 0, 1, 1).data.buffer)[0];
}

interface Options extends Plates {
	source: string;
	/** Pauza mezi opakováními v sekundách, 0 opakuje bez přestání. */
	rest?: number;
	onStart: () => void;
}

/** Přehrává video na plátno. Vrácená funkce ho zastaví. Když to nejde, zůstane nehybný tisk. */
export function bringToLife(canvas: HTMLCanvasElement, options: Options): () => void {
	const { width, height, source, rest = 0, onStart } = options;
	canvas.width = width;
	canvas.height = height;
	const target = canvas.getContext('2d');
	const scratch = document.createElement('canvas');
	scratch.width = width;
	scratch.height = height;
	const reader = scratch.getContext('2d', { willReadFrequently: true });
	if (!target || !reader) return () => {};

	const printer = createPrinter(options);
	const sheet = target.createImageData(width, height);
	const pixels = new Uint32Array(sheet.data.buffer);
	const palette = new Uint32Array(3);
	let colors = '';
	let stopped = false;
	let started = false;
	let resting: ReturnType<typeof setTimeout> | undefined;

	const video = document.createElement('video');
	video.muted = true;
	video.playsInline = true;
	video.loop = rest === 0;
	video.src = source;

	function draw() {
		if (stopped) return;
		const style = getComputedStyle(canvas);
		const next = `${style.color}|${style.getPropertyValue('--gold')}`;
		if (next !== colors) {
			colors = next;
			palette[INK] = toPixel(reader!, style.color);
			palette[GOLD] = toPixel(reader!, style.getPropertyValue('--gold'));
		}
		reader!.drawImage(video, 0, 0, width, height);
		const dots = printer(reader!.getImageData(0, 0, width, height).data);
		for (let i = 0; i < dots.length; i++) pixels[i] = palette[dots[i]];
		target!.putImageData(sheet, 0, 0);
		if (!started) {
			started = true;
			onStart();
		}
		wait();
	}

	function wait() {
		if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(draw);
		else setTimeout(draw, 80);
	}

	function play() {
		// Prohlížeč může přehrávání odmítnout, třeba v úsporném režimu telefonu
		if (!stopped && !document.hidden) video.play().catch(() => {});
	}

	function onVisibility() {
		if (document.hidden) video.pause();
		else if (!video.ended) play();
	}

	video.addEventListener('ended', () => {
		resting = setTimeout(play, rest * 1000);
	});
	document.addEventListener('visibilitychange', onVisibility);
	wait();
	play();

	return () => {
		stopped = true;
		clearTimeout(resting);
		document.removeEventListener('visibilitychange', onVisibility);
		video.pause();
		video.removeAttribute('src');
		video.load();
	};
}
