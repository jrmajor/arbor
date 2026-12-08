<script lang="ts">
	import { fade } from 'svelte/transition';
	import { page, router } from '@inertiajs/svelte';
	import { flide } from '@/helpers/transitions';
	import FlashMessage from './FlashMessage.svelte';
</script>

<!--
	a live region is only announced if it's in the DOM before its content changes, so it's always rendered.
	the negative margin cancels the layout's gap, and the message brings its own so that it animates too.
-->
<div class="-mb-3" role="status">
	{#if page.flash.notification}
		<div class="mb-3" transition:flide>
			<!-- inertia sets a new flash object on every visit, so a repeated message fades in again -->
			{#key page.flash}
				<div in:fade={{ duration: 300 }}>
					<FlashMessage
						{...page.flash.notification}
						ondismiss={() => router.flash('notification', undefined)}
					/>
				</div>
			{/key}
		</div>
	{/if}
</div>
