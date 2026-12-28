<script lang="ts">
	import SettingsForm from './SettingsForm.svelte';
	import Avatar from '../ui/Avatar.svelte';
	import { session } from '#lib/session.svelte.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { shrinkImage } from '#lib/utils/image.ts';

	let files: FileList | undefined = $state();
	let preview = $state('');

	async function choose() {
		const file = files?.[0];
		preview = '';
		if (!file) return;
		try {
			const picture = await shrinkImage(file);
			// Mezitím mohl člověk vybrat jiný soubor
			if (files?.[0] === file) preview = picture;
		} catch (error) {
			files = undefined;
			toasts.error(error, 'Obrázek se nepodařilo otevřít');
		}
	}

	async function save() {
		if (!preview) throw new AppError('Vyberte obrázek');
		await session.setAvatar(preview);
		files = undefined;
		preview = '';
		return 'Profilový obrázek je změněný.';
	}

	async function remove() {
		try {
			await session.setAvatar('');
			toasts.show('Profilový obrázek je odebraný.');
		} catch (error) {
			toasts.error(error, 'Obrázek se nepodařilo odebrat');
		}
	}
</script>

<SettingsForm
	title="Profilový obrázek"
	description="Vidíte ho jen vy. Zmenší se a zašifruje už v prohlížeči, stejně jako zbytek trezoru."
	submitText="Uložit obrázek"
	onSubmit={save}
>
	<div class="flex items-center gap-4">
		<Avatar
			username={session.username}
			url={preview || session.avatar}
			class="size-16 shrink-0 text-2xl"
		/>
		<div class="min-w-0 flex-1">
			<label for="avatar-file" class="block text-sm font-semibold">Vyberte obrázek</label>
			<input
				id="avatar-file"
				type="file"
				accept="image/*"
				class="file-field"
				bind:files
				onchange={choose}
			/>
			{#if session.avatar && !preview}
				<button type="button" class="link min-h-11 text-sm" onclick={remove}>
					Odebrat obrázek
				</button>
			{/if}
		</div>
	</div>
</SettingsForm>
