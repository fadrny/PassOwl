<script lang="ts">
	import Modal from './Modal.svelte';
	import Button from '../ui/Button.svelte';
	import ErrorMessage from '../ui/ErrorMessage.svelte';
	import { AuthStore } from '#lib/stores/auth.ts';
	import { api } from '#lib/services/api-client.ts';
	import { AVATAR_TYPES, MAX_AVATAR_BYTES } from '#lib/utils/image.ts';

	interface Props {
		open: boolean;
		onClose: () => void;
		onAvatarUpdated?: () => void;
	}

	let { open, onClose, onAvatarUpdated }: Props = $props();

	let fileInput: HTMLInputElement;
	let selectedFile: File | null = $state(null);
	let previewUrl: string | null = $state(null);
	let loading = $state(false);
	let errors: string[] = $state([]);

	function handleFileSelect(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];

		if (!file) return;

		// Validace
		if (!AVATAR_TYPES.includes(file.type)) {
			errors = ['Povoleny jsou pouze obrázky PNG, JPEG a WebP'];
			return;
		}

		if (file.size > MAX_AVATAR_BYTES) {
			errors = ['Obrázek je příliš velký (max 4 MB)'];
			return;
		}

		selectedFile = file;
		errors = [];

		// Vytvoření náhledu
		const reader = new FileReader();
		reader.onload = (e) => {
			previewUrl = e.target?.result as string;
		};
		reader.readAsDataURL(file);
	}

	function handleClose() {
		selectedFile = null;
		previewUrl = null;
		errors = [];
		loading = false;
		onClose();
	}

	async function handleUpload() {
		if (!selectedFile) return;

		loading = true;
		errors = [];

		try {
			// 1. Nahrání do Cloudinary
			const formData = new FormData();
			formData.append('avatar', selectedFile);

			const uploadResponse = await fetch('/api/upload-avatar', {
				method: 'POST',
				headers: { Authorization: `Bearer ${AuthStore.getAccessToken()}` },
				body: formData
			});

			const uploadResult = await uploadResponse.json();

			if (!uploadResponse.ok) {
				errors = [uploadResult.error || 'Chyba při nahrávání'];
				return;
			}

			// 2. Aktualizace URL v databázi přes FastAPI
			try {
				await api.users.updateUserAvatarUsersMeAvatarPut({
					avatar_url: uploadResult.url
				});

				// 3. Aktualizace avatar URL v local store
				AuthStore.updateAvatarUrl(uploadResult.url);

				onAvatarUpdated?.();
				handleClose();
			} catch (apiError) {
				console.error('Chyba při aktualizaci avatar URL v databázi:', apiError);
				errors = ['Obrázek byl nahrán, ale nepodařilo se aktualizovat profil'];
			}
		} catch (err) {
			console.error('Upload error:', err);
			errors = ['Nastala neočekávaná chyba při nahrávání'];
		} finally {
			loading = false;
		}
	}
</script>

<Modal {open} onClose={handleClose} title="Změnit profilový obrázek">
	<div class="space-y-4">
		<!-- File input -->
		<div>
			<label for="avatar-file-input" class="mb-2 block text-sm font-medium text-gray-700">
				Vyberte obrázek
			</label>
			<input
				id="avatar-file-input"
				type="file"
				accept={AVATAR_TYPES.join(',')}
				bind:this={fileInput}
				onchange={handleFileSelect}
				class="block w-full text-sm text-gray-500 file:mr-4 file:rounded-md file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
			/>
			<p class="mt-1 text-xs text-gray-500">
				PNG, JPEG nebo WebP do 4 MB. Doporučené rozlišení: 200x200px
			</p>
		</div>

		<!-- Preview -->
		{#if previewUrl}
			<div class="flex justify-center">
				<div class="relative">
					<img
						src={previewUrl}
						alt="Náhled avatara"
						class="h-32 w-32 rounded-full border-4 border-gray-200 object-cover"
					/>
				</div>
			</div>
		{/if}

		{#if errors.length > 0}
			<ErrorMessage message={errors[0]} />
		{/if}
	</div>

	{#snippet footer()}
		<div class="flex justify-end space-x-3">
			<Button variant="secondary" onclick={handleClose} disabled={loading}>Zrušit</Button>
			<Button
				variant="primary"
				onclick={handleUpload}
				disabled={!selectedFile || loading}
				{loading}
			>
				{loading ? 'Nahrávání...' : 'Nahrát obrázek'}
			</Button>
		</div>
	{/snippet}
</Modal>
