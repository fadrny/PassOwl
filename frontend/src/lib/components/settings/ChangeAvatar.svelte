<script lang="ts">
	import SettingsForm from './SettingsForm.svelte';
	import Avatar from '../ui/Avatar.svelte';
	import { api } from '#lib/services/api-client.ts';
	import { session } from '#lib/session.svelte.ts';
	import { AppError } from '#lib/utils/errors.ts';
	import { AVATAR_TYPES, MAX_AVATAR_BYTES } from '#lib/utils/image.ts';

	let files: FileList | undefined = $state();
	let preview = $state('');

	function choose() {
		const file = files?.[0];
		preview = '';
		if (!file || !AVATAR_TYPES.includes(file.type)) return;
		// Adresa data: projde bezpečnostní politikou, blob: by neprošla
		const reader = new FileReader();
		reader.onload = () => (preview = String(reader.result));
		reader.readAsDataURL(file);
	}

	async function upload() {
		const file = files?.[0];
		if (!file) throw new AppError('Vyberte obrázek');
		if (!AVATAR_TYPES.includes(file.type)) {
			throw new AppError('Povoleny jsou pouze obrázky PNG, JPEG a WebP');
		}
		if (file.size > MAX_AVATAR_BYTES) throw new AppError('Obrázek je příliš velký (max 4 MB)');

		const body = new FormData();
		body.append('avatar', file);
		const response = await fetch('/api/upload-avatar', {
			method: 'POST',
			headers: { Authorization: session.authorization },
			body
		});
		const result = await response.json();
		if (!response.ok) throw new AppError(result.error || 'Obrázek se nepodařilo nahrát');

		await api.users.updateAvatar({ avatar_url: result.url });
		session.setAvatar(result.url);
		files = undefined;
		preview = '';
		return 'Profilový obrázek je změněný.';
	}
</script>

<SettingsForm
	title="Profilový obrázek"
	description="Obrázek se nešifruje a ukládá se u služby Cloudinary. PNG, JPEG nebo WebP do 4 MB."
	submitText="Nahrát obrázek"
	onSubmit={upload}
>
	<div class="flex items-center gap-4">
		<Avatar
			username={session.username}
			url={preview || session.user?.avatar_url}
			class="size-16 text-2xl"
		/>
		<div class="min-w-0 flex-1">
			<label for="avatar-file" class="block text-sm font-semibold">Vyberte obrázek</label>
			<input
				id="avatar-file"
				type="file"
				accept={AVATAR_TYPES.join(',')}
				class="file-field"
				bind:files
				onchange={choose}
			/>
		</div>
	</div>
</SettingsForm>
