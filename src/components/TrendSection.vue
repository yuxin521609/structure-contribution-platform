<script setup lang="ts">
defineProps<{ points: Array<{ label: string; response: unknown; segments: Array<{ name: string; value: number }> }>; max: number }>()
const emit = defineEmits<{ select: [point: any] }>()
</script>
<template><section class="group"><div class="group-head"><h3><span class="idx">肆</span>贡献走势</h3></div><div class="card"><div v-if="!points.length" class="module-empty">当前接口未返回走势数据</div><div v-else class="trend-mock"><button v-for="point in points" :key="point.label" class="trend-col" @click="emit('select', point)" :title="point.label"><div class="trend-stack"><i v-for="segment in point.segments" :key="segment.name" :class="segment.value >= 0 ? 'pos' : 'neg'" :style="{ height: `${Math.max(6, Math.abs(segment.value) / max * 170)}px` }"></i></div><span>{{ point.label }}</span></button></div></div></section></template>
