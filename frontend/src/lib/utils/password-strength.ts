export const MIN_MASTER_PASSWORD_LENGTH = 12;
// Kdo získá databázi, může heslo hádat bez omezení, proto se vyžaduje nejvyšší stupeň
const MIN_SCORE = 4;

export interface Strength {
	/** 0 až 4 */
	score: number;
	ok: boolean;
	hint: string;
}

type Checker = {
	check: (password: string, inputs: string[]) => { score: number; feedback: Feedback };
};
type Feedback = { warning?: string | null; suggestions: string[] };
let checker: Promise<Checker> | undefined;

/** Slovníky mají přes 1 MB, proto se načítají až tam, kde se volí hlavní heslo. */
async function loadChecker(): Promise<Checker> {
	const [{ ZxcvbnFactory }, common, cs] = await Promise.all([
		import('@zxcvbn-ts/core'),
		import('@zxcvbn-ts/language-common'),
		import('@zxcvbn-ts/language-cs')
	]);
	return new ZxcvbnFactory({
		translations: cs.translations,
		graphs: common.adjacencyGraphs,
		dictionary: { ...common.dictionary, ...cs.dictionary }
	});
}

export async function checkStrength(password: string, username = ''): Promise<Strength> {
	checker ??= loadChecker();
	const { score, feedback } = (await checker).check(password.slice(0, 128), [username, 'passowl']);
	const tooShort = password.length < MIN_MASTER_PASSWORD_LENGTH;
	const hint = tooShort
		? `Použijte alespoň ${MIN_MASTER_PASSWORD_LENGTH} znaků`
		: feedback.warning || feedback.suggestions[0] || 'Přidejte další slova nebo znaky';
	return {
		score: tooShort ? Math.min(score, 1) : score,
		ok: !tooShort && score >= MIN_SCORE,
		hint
	};
}
