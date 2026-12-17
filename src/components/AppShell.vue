<script setup lang="ts">
defineProps<{ title: string }>();
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div>
        <p class="eyebrow">POWER ANALYSIS</p>
        <h1>{{ title }}</h1>
      </div>
      <span class="status-chip">工程骨架</span>
    </header>
    <main class="app-content">
      <slot />
    </main>
  </div>
</template>
