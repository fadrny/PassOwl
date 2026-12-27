<script lang="ts">
	import Button from './Button.svelte';
	import { generatePassphrase, generatePassword } from '#lib/utils/generate-password.ts';

	let { onGenerate }: { onGenerate: (password: string) => void } = $props();

	const id = $props.id();
	let open = $state(false);
	let kind = $state<'chars' | 'words'>('chars');
	let options = $state({ length: 20, digits: true, symbols: true });
	let words = $state(6);

	async function generate() {
		open = true;
		onGenerate(kind === 'words' ? await generatePassphrase(words) : generatePassword(options));
	}
</script>

<div class="mt-2">
	<Button variant="secondary" size="sm" icon="refresh" onclick={generate}>
		{open ? 'Vygenerovat jiné' : 'Vygenerovat'}
	</Button>

	{#if open}
		<div class="bg-sunken mt-3 space-y-3 rounded-lg p-3 text-sm">
			<div class="flex gap-5">
				<label class="flex min-h-9 items-center gap-2">
					<input
						type="radio"
						class="check rounded-full!"
						name="{id}-kind"
						value="chars"
						bind:group={kind}
						onchange={generate}
					/>
					Náhodné znaky
				</label>
				<label class="flex min-h-9 items-center gap-2">
					<input
						type="radio"
						class="check rounded-full!"
						name="{id}-kind"
						value="words"
						bind:group={kind}
						onchange={generate}
					/>
					Slova
				</label>
			</div>
			{#if kind === 'chars'}
				<label class="flex items-center gap-3">
					<span class="w-20">Délka {options.length}</span>
					<input
						type="range"
						class="accent-accent min-h-9 flex-1"
						min="12"
						max="64"
						bind:value={options.length}
						oninput={generate}
					/>
				</label>
				<div class="flex gap-5">
					<label class="flex min-h-9 items-center gap-2">
						<input
							type="checkbox"
							class="check"
							bind:checked={options.digits}
							onchange={generate}
						/>
						Číslice
					</label>
					<label class="flex min-h-9 items-center gap-2">
						<input
							type="checkbox"
							class="check"
							bind:checked={options.symbols}
							onchange={generate}
						/>
						Symboly
					</label>
				</div>
			{:else}
				<label class="flex items-center gap-3">
					<span class="w-20">Slov {words}</span>
					<input
						type="range"
						class="accent-accent min-h-9 flex-1"
						min="5"
						max="10"
						bind:value={words}
						oninput={generate}
					/>
				</label>
			{/if}
		</div>
	{/if}
</div>
