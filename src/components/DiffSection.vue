<script setup lang="ts">
import { computed, ref } from 'vue'
type Item = { code: string; name: string; contribution_pp?: number | null; contribution_change_pp?: number | null }
const props = defineProps<{ items: Item[]; growthRate: number; previousGrowthRate: number | null; growthDifference: number | null }>()
const emit = defineEmits<{ select: [item: Item] }>()
const hovered = ref<Item | null>(null)
const fmt = (value: number | null | undefined) => value == null ? '—' : `${value >= 0 ? '+' : ''}${value.toFixed(2)}`
const previous = (item: Item) => (item.contribution_pp ?? 0) - (item.contribution_change_pp ?? 0)
const position = (value: number) => `${Math.min(92, Math.max(8, 50 + value * 12))}%`
const strongest = (negative: boolean) => [...props.items].filter(item => negative ? (item.contribution_change_pp ?? 0) < 0 : (item.contribution_change_pp ?? 0) > 0).sort((a, b) => Math.abs(b.contribution_change_pp ?? 0) - Math.abs(a.contribution_change_pp ?? 0)).slice(0, 3)
const rows = computed(() => [...props.items].sort((a, b) => Math.abs(b.contribution_change_pp ?? 0) - Math.abs(a.contribution_change_pp ?? 0)).slice(0, 5))
</script>
<template>
  <section class="group" id="diffCard"><div class="group-head"><h3><span class="idx">叁</span>与上期相比，差在哪儿</h3></div><div class="diff-grid">
    <div class="card sub diff-chart"><div class="sub-head">贡献变化</div><div class="diff-legend"><span><i class="previous-dot"></i>上期贡献</span><span><i class="current-dot"></i>本期贡献</span></div><div class="dumbbell-mock"><div v-for="item in rows" :key="item.code" class="dumb-row" @click="emit('select', item)" @mouseenter="hovered = item" @mouseleave="hovered = null"><span :title="item.name">{{ item.name }}</span><i class="diff-track"><b class="diff-line" :style="{ left: position(previous(item)), width: `${Math.abs((item.contribution_change_pp ?? 0) * 12)}%` }"></b><b class="previous-dot" :style="{ left: position(previous(item)) }"></b><b class="current-dot" :style="{ left: position(item.contribution_pp ?? 0) }"></b></i><strong>{{ fmt(item.contribution_change_pp) }}</strong></div><div v-if="hovered" class="diff-tooltip"><strong>{{ hovered.name }}</strong><p>上期贡献 <b>{{ fmt(previous(hovered)) }} pp</b></p><p>本期贡献 <b>{{ fmt(hovered.contribution_pp) }} pp</b></p><p>贡献变化 <b>{{ fmt(hovered.contribution_change_pp) }} pp</b></p></div></div></div>
    <div class="card sub diff-side"><div class="sub-head">增速差</div><div class="diff-total"><strong>{{ fmt(growthDifference) }}</strong><span>个百分点</span><b>{{ growthDifference != null && growthDifference < 0 ? '放缓' : '扩大' }}</b></div><div class="diff-rates"><p><span>本期</span><i><b :style="{ width: `${Math.min(100, Math.abs(growthRate) * 10)}%` }"></b></i><strong>{{ fmt(growthRate) }}%</strong></p><p><span>上期</span><i class="previous-rate"><b :style="{ width: `${Math.min(100, Math.abs(previousGrowthRate ?? 0) * 10)}%` }"></b></i><strong>{{ fmt(previousGrowthRate) }}%</strong></p></div><div class="diff-group"><h4>贡献增加最多</h4><p v-for="item in strongest(false)" :key="item.code"><span>{{ item.name }}</span><b>{{ fmt(item.contribution_change_pp) }}</b></p><h4>贡献减少最多</h4><p v-for="item in strongest(true)" :key="item.code"><span>{{ item.name }}</span><b>{{ fmt(item.contribution_change_pp) }}</b></p><p class="direction"><span>方向发生反转</span><b>无</b></p></div></div>
  </div></section>
</template>
