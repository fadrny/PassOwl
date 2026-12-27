<script lang="ts">
	import Modal from './Modal.svelte';
	import Button from '../ui/Button.svelte';
	import { confirmation } from '#lib/confirm.svelte.ts';
</script>

{#if confirmation.question}
	{const question = $derived(confirmation.question)}
	<Modal size="sm" title={question.title} onClose={() => confirmation.answer(false)}>
		<p class="text-muted">{question.text}</p>
		{#snippet footer()}
			<div class="flex justify-end gap-3">
				<Button variant="secondary" onclick={() => confirmation.answer(false)}>Zrušit</Button>
				<Button
					variant={question.danger ? 'danger' : 'primary'}
					onclick={() => confirmation.answer(true)}
				>
					{question.action}
				</Button>
			</div>
		{/snippet}
	</Modal>
{/if}
