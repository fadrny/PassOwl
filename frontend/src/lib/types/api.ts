export interface ApiError {
	detail: string;
	status?: number;
}

export interface ApiErrorLike {
	status?: number;
	message?: string;
	error?: {
		// Chyby validace (422) vrací FastAPI jako pole
		detail?: string | { loc?: (string | number)[]; msg?: string }[];
	};
}

export interface ApiResponse<T = unknown> {
	data?: T;
	error?: ApiError;
}

export function getApiErrorStatus(error: unknown): number | undefined {
	return (error as ApiErrorLike)?.status;
}

export function getApiErrorDetail(error: unknown, fallback: string): string {
	const candidate = error as ApiErrorLike;
	if (candidate?.status === 429) {
		return 'Příliš mnoho pokusů. Počkejte prosím několik minut a zkuste to znovu.';
	}

	const detail = candidate?.error?.detail;
	if (Array.isArray(detail)) {
		const fields = [...new Set(detail.map((item) => item.loc?.at(-1)).filter(Boolean))];
		return fields.length ? `Neplatná hodnota: ${fields.join(', ')}` : fallback;
	}
	return detail || candidate?.message || fallback;
}

export function toApiError(
	error: unknown,
	fallback: string,
	fallbackStatus: number = 500
): ApiError {
	return {
		detail: getApiErrorDetail(error, fallback),
		status: getApiErrorStatus(error) || fallbackStatus
	};
}
