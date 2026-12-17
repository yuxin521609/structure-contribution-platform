<script setup lang="ts">
import type { AnalysisResponse } from '../api/analysis'

type Row = AnalysisResponse['rows'][number]
const props = defineProps<{
  dimension: 'industry' | 'sector' | 'region'
  items: Row[]
  visibleItems: Row[]
  analysisResult: AnalysisResponse | null
  bridgeModel: any
  totalCompare: number
  totalCurrent: number
  totalChange: number
  displayUnit: string
  maxValue: number
  growthRate: number
  growthDifference: number | null
  tableExpanded: boolean
}>()
const emit = defineEmits<{
  selectData: [item: Row]
  selectDimension: [dimension: 'industry' | 'sector' | 'region']
  sortBy: [key: 'pp' | 'change' | 'share' | 'diff' | 'name']
  toggleExpanded: []
}>()
const fmt = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}`
const fmtOptional = (value: number | null | undefined) => value == null ? '—' : fmt(value)
const display = (value: number | null | undefined) => ((value ?? 0) / 100000000).toFixed(2)
const label = (value?: string) => value ? `${value.slice(0, 4)}年${Number(value.slice(5, 7))}月` : ''
</script>

<template>
  <section class="group" id="breakdownCard">
    <div class="group-head"><h3><span class="idx">贰</span>变在哪儿</h3><div class="tabs"><button :class="{ active: dimension === 'industry' }" @click="emit('selectDimension', 'industry')">按产业</button><button :class="{ active: dimension === 'sector' }" @click="emit('selectDimension', 'sector')">按行业</button><button :class="{ active: dimension === 'region' }" @click="emit('selectDimension', 'region')">按地区</button></div></div>
    <div class="breakdown-grid">
      <div class="card sub"><div class="sub-head">增减桥图</div><div class="waterfall-mock" :style="{ '--water-height': `${bridgeModel.height}px` }"><div class="water-stage water-total"><div class="water-track"><i class="water-bar endpoint" :style="{ bottom: bridgeModel.startStyle['--water-bottom'] }"></i><strong>{{ display(totalCompare) }}</strong></div><span>{{ label(analysisResult?.period.compare_start) }}</span><small>{{ displayUnit }}</small></div><button v-for="step in bridgeModel.steps" :key="step.item.code" class="water-stage water-step" :class="{ negative: (step.item.change_value ?? 0) < 0 }" @click="step.item.code !== '__other' && emit('selectData', step.item)"><div class="water-track"><b>{{ fmt((step.item.change_value ?? 0) / 100000000) }}</b><i class="water-bar" :style="{ height: `${step.height}px`, bottom: step.bottom }"></i></div><span :title="step.item.name">{{ step.item.name }}</span></button><div class="water-stage water-total"><div class="water-track"><i class="water-bar endpoint" :style="{ bottom: bridgeModel.endStyle['--water-bottom'] }"></i><strong>{{ display(totalCurrent) }}</strong></div><span>{{ label(analysisResult?.period.current_start) }}</span><small>{{ displayUnit }}</small></div></div></div>
      <div class="card sub"><div class="sub-head">贡献排名</div><div class="table-wrap"><table class="rank"><thead><tr><th class="rk">序号</th><th>分项</th><th class="bar-col"><button class="th-button" @click="emit('sortBy', 'pp')">拉动百分点（pp） ↕</button></th><th class="num"><button class="th-button" @click="emit('sortBy', 'change')">变化量 ↕</button></th><th class="num share"><button class="th-button" @click="emit('sortBy', 'share')">贡献率 ↕</button></th><th class="num"><button class="th-button" @click="emit('sortBy', 'diff')">较上期 ↕</button></th><th class="go"></th></tr></thead><tbody><tr v-for="(item, index) in visibleItems" :key="item.code" @click="emit('selectData', item)"><td class="rk">{{ String(index + 1).padStart(2, '0') }}</td><td class="name">{{ item.name }}</td><td class="bar-col"><span class="inline-bar"><i :style="{ width: `${Math.min(100, Math.abs(item.contribution_pp ?? 0) / maxValue * 100)}%` }"></i></span><em>{{ fmtOptional(item.contribution_pp) }}</em></td><td class="num">{{ fmt((item.change_value ?? 0) / 100000000) }}</td><td class="num share">{{ item.contribution_rate == null ? '—' : item.contribution_rate.toFixed(1) + '%' }}</td><td class="num previous">{{ fmtOptional(item.contribution_change_pp) }}</td><td class="go">›</td></tr></tbody><tfoot><tr><td class="rk"></td><td>合计</td><td class="bar-col"><em>{{ fmtOptional(growthRate) }}</em></td><td class="num">{{ fmt(totalChange / 100000000) }}</td><td class="num share">{{ totalChange === 0 ? '—' : '100%' }}</td><td class="num previous">{{ fmtOptional(growthDifference) }}</td><td></td></tr></tfoot></table></div><button v-if="items.length > 10" class="table-more" @click="emit('toggleExpanded')">{{ tableExpanded ? '收起' : `展开全部 ${items.length} 项` }}</button></div>
    </div>
  </section>
</template>
