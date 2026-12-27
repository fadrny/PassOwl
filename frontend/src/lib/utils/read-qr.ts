import { AppError } from './errors.ts';

/** Fotka z telefonu má moc bodů a snímek obrazovky málo, proto se zkouší víc velikostí. */
const SIZES = [1000, 2000, 500];

/** Přečte text z QR kódu na obrázku. Obrázek neopustí prohlížeč. */
export async function readQr(file: Blob): Promise<string> {
	const { decodeQR } = await import('qr/decode.js');
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file);
	} catch {
		throw new AppError('Soubor není obrázek, který umí prohlížeč otevřít');
	}
	try {
		for (const size of SIZES) {
			const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
			const width = Math.max(1, Math.round(bitmap.width * scale));
			const height = Math.max(1, Math.round(bitmap.height * scale));
			const canvas = document.createElement('canvas');
			canvas.width = width;
			canvas.height = height;
			const context = canvas.getContext('2d', { willReadFrequently: true })!;
			// Průhledné pozadí by jinak bylo černé
			context.fillStyle = 'white';
			context.fillRect(0, 0, width, height);
			context.drawImage(bitmap, 0, 0, width, height);
			try {
				return decodeQR(context.getImageData(0, 0, width, height));
			} catch {
				// Zkusí se jiná velikost
			}
		}
	} finally {
		bitmap.close();
	}
	throw new AppError('Na obrázku není čitelný QR kód. Zkuste ho vyfotit zblízka a rovně.');
}
