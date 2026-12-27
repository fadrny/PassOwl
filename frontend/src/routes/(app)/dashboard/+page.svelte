<script lang="ts">
	import DashboardCard from '#lib/components/layout/DashboardCard.svelte';
	import { goto } from '$app/navigation';
	import { plural } from '#lib/utils/format.ts';
	import { vault } from '#lib/vault.svelte.ts';
</script>

<svelte:head>
	<title>Dashboard - PassOwl</title>
</svelte:head>

<div class="space-y-6">
	<!-- Hlavní nadpis -->
	<div class="rounded-lg border-4 border-dashed border-gray-200 p-8">
		<h1 class="mb-2 text-3xl font-bold text-gray-900">Vítejte v PassOwl!</h1>
		<p class="mb-6 text-lg text-gray-600">
			Vaše bezpečná aplikace pro správu hesel je připravena k použití.
		</p>

		<!-- Statistiky -->
		<div class="grid grid-cols-1 gap-6 md:grid-cols-3">
			<DashboardCard
				title="Hesla"
				description="Spravujte svá hesla bezpečně a organizovaně"
				buttonText="Zobrazit hesla"
				count={vault.credentials.length}
				onclick={() => goto('/dashboard/passwords')}
			/>

			<DashboardCard
				title="Bezpečné poznámky"
				description="Ukládejte důležité informace šifrovaně"
				buttonText="Zobrazit poznámky"
				count={vault.notes.length}
				onclick={() => goto('/dashboard/notes')}
			/>

			<DashboardCard
				title="Kategorie"
				description="Organizujte svá hesla do kategorií"
				buttonText="Spravovat kategorie"
				count={vault.categories.length}
				onclick={() => goto('/dashboard/categories')}
			/>
		</div>

		<!-- Dodatečné statistiky -->
		{#if vault.received.length > 0}
			<div class="mt-8 rounded-lg border border-blue-200 bg-blue-50 p-4">
				<div class="flex items-center">
					<svg class="h-5 w-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
						/>
					</svg>
					<div class="ml-3">
						<h3 class="text-sm font-medium text-blue-800">Sdílená hesla</h3>
						<div class="mt-1 text-sm text-blue-700">
							<p>
								S vámi je sdíleno <span class="font-semibold">
									{vault.received.length}
								</span>
								{plural(vault.received.length, 'heslo', 'hesla', 'hesel')}
								od jiných uživatelů.
							</p>
						</div>
						<div class="mt-3">
							<button
								type="button"
								onclick={() => goto('/dashboard/passwords')}
								class="text-sm font-medium text-blue-600 hover:text-blue-500"
							>
								Zobrazit sdílená hesla →
							</button>
						</div>
					</div>
				</div>
			</div>
		{/if}
	</div>
</div>
