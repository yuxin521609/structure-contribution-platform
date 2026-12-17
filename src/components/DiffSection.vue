<script setup lang="ts">
defineProps<{ items: Array<{ code: string; name: string; contribution_change_pp?: number | null }>; growthDifference: number | null }>()
const emit = defineEmits<{ select: [item: any] }>()
const fmt = (value: number | null | undefined) => value == null ? '—' : `${value >= 0 ? '+' : ''}${value.toFixed(2)}`
</script>
<template>
  <section class="group" id="diffCard"><div class="group-head"><h3><span class="idx">叁</span>与上期相比，差在哪儿</h3></div><div class="diff-grid"><div class="card sub"><div class="sub-head">贡献变化</div><div class="dumbbell-mock"><div v-for="item in items.slice(0, 5)" :key="item.code" class="dumb-row" @click="emit('select', item)"><span>{{ item.name }}</span><i><b :style="{ left: `${Math.min(88, 28 + Math.abs(item.contribution_change_pp ?? 0) * 12)}%` }"></b></i><strong class="pos">{{ fmt(item.contribution_change_pp) }}</strong></div></div></div><div class="card sub diff-side"><div class="diff-total"><span>增速差</span><strong class="pos">{{ fmt(growthDifference) }}</strong><small>百分点 · {{ growthDifference != null && growthDifference >= 0 ? '增幅扩大' : '增幅收窄' }}</small></div><div class="diff-group"><h4>贡献变化最大</h4><ul><li v-for="item in items.slice(0, 2)" :key="item.code" @click="emit('select', item)"><span>{{ item.name }}</span><b class="pos">{{ fmt(item.contribution_change_pp) }}</b></li></ul></div></div></div></section>
</template>
