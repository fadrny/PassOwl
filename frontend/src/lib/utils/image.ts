import { AppError } from './errors.ts';

const SIDE = 256;

/**
 * Vyřízne střed obrázku a zmenší ho. Překreslením zmizí i údaje, které fotky nosí s sebou, například
 * místo pořízení. Vrací adresu data:, blob: by neprošla bezpečnostní politikou.
 */
export async function shrinkImage(file: File): Promise<string> {
	const image = await createImageBitmap(file).catch(() => {
		throw new AppError('Tento soubor prohlížeč jako obrázek neotevře. Zkuste PNG nebo JPEG.');
	});
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = SIDE;
	const context = canvas.getContext('2d')!;
	context.imageSmoothingQuality = 'high';
	// JPEG neumí průhlednost, bez podkladu by byla černá
	context.fillStyle = 'white';
	context.fillRect(0, 0, SIDE, SIDE);
	const side = Math.min(image.width, image.height);
	const [left, top] = [(image.width - side) / 2, (image.height - side) / 2];
	context.drawImage(image, left, top, side, side, 0, 0, SIDE, SIDE);
	image.close();
	return canvas.toDataURL('image/jpeg', 0.85);
}
