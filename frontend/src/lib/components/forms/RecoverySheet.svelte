<script lang="ts">
	import Button from '../ui/Button.svelte';
	import Callout from '../ui/Callout.svelte';
	import CopyButton from '../ui/CopyButton.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import Input from '../ui/Input.svelte';
	import Owl from '../ui/Owl.svelte';
	import { RECOVERY_GROUPS, sameGroup } from '#lib/crypto/recovery.ts';
	import { AppError, errorMessage } from '#lib/utils/errors.ts';

	interface Props {
		code: string;
		username: string;
		submitText?: string;
		/** Teprve teď kód začne platit. */
		onConfirm: () => Promise<void>;
	}

	let { code, username, submitText = 'Mám ho uložený', onConfirm }: Props = $props();

	const groups = $derived(code.split('-'));
	// Nikdy ne první skupina, tu si člověk pamatuje, i když si nic nezapsal
	const asked = 1 + Math.floor(Math.random() * (RECOVERY_GROUPS - 1));

	let answer = $state('');
	let error = $state('');
	let busy = $state(false);

	async function confirm(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		try {
			if (!sameGroup(answer, groups[asked])) {
				throw new AppError(`${asked + 1}. skupina nesouhlasí. Zkontrolujte, co máte zapsané.`);
			}
			await onConfirm();
		} catch (err) {
			error = errorMessage(err, 'Záchranný kód se nepodařilo uložit');
		} finally {
			busy = false;
		}
	}
</script>

{#snippet codeGrid(classes: string)}
	<ol class="grid grid-cols-3 gap-x-4 gap-y-2 font-mono sm:grid-cols-4 {classes}">
		{#each groups as group, index (index)}
			<li class="flex items-baseline gap-2">
				<span class="text-muted w-5 text-right text-xs">{index + 1}</span>
				<span class="font-semibold tracking-wider">{group}</span>
			</li>
		{/each}
	</ol>
{/snippet}

<div class="space-y-5">
	<div class="border-line rounded-lg border-2 border-dashed p-4" data-testid="recovery-code">
		{@render codeGrid('text-lg')}
	</div>
	<div class="flex flex-wrap items-center gap-2">
		<Button variant="secondary" icon="print" onclick={() => window.print()}>Vytisknout</Button>
		<CopyButton label="Kopírovat záchranný kód" value={code} secret />
	</div>
	<Callout kind="warning">
		<p>
			Kód ukazujeme jen teď. Vytiskněte ho nebo opište na papír a uložte jako občanku: kdo ho najde
			a zná vaše jméno, otevře celý trezor.
		</p>
	</Callout>

	<form class="space-y-4" onsubmit={confirm}>
		<Input
			id="recovery-check"
			label="Pro kontrolu opište {asked + 1}. skupinu"
			class="max-w-40 font-mono"
			autocomplete="off"
			autocapitalize="characters"
			spellcheck="false"
			maxlength={8}
			required
			bind:value={answer}
		/>
		{#if error}
			<ErrorMessage message={error} />
		{/if}
		<Button type="submit" loading={busy}>{submitText}</Button>
	</form>
</div>

<!-- Na papír jde jen tento list, viz @media print v app.css -->
<div class="print-sheet" aria-hidden="true">
	<div class="mb-6 flex items-center gap-3 text-2xl font-bold"><Owl class="size-10" /> PassOwl</div>
	<h1 class="mb-1 text-3xl font-bold">Záchranný kód</h1>
	<p>Uživatel <strong>{username}</strong>, vytvořeno {new Date().toLocaleDateString('cs-CZ')}</p>
	<p>{location.origin}</p>
	<div class="my-8 border-2 border-black p-6">{@render codeGrid('text-xl')}</div>
	<p>Kód použijte, když zapomenete hlavní heslo nebo přijdete o telefon s ověřovací aplikací.</p>
	<p class="mt-2">
		Uložte ho na bezpečné místo mimo počítač. Kdo ho má a zná uživatelské jméno, otevře celý trezor.
	</p>
</div>
