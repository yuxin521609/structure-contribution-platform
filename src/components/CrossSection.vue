<script setup lang="ts">
import { ref } from 'vue'

type Cell = { code: string; name: string; value: number }
type Row = { code: string; name: string; cells: Cell[] }
defineProps<{ rows: Row[]; columns: Array<{ code: string; name: string }>; max: number }>()
const emit = defineEmits<{ select: [row: Row] }>()
const hovered = ref<{ row: Row; cell: Cell } | null>(null)
const tooltipStyle = ref<Record<string, string>>({})
function showCell(row: Row, cell: Cell, event: MouseEvent) {
  const target = event.currentTarget as HTMLElement
  const container = target.closest('.heat-mock') as HTMLElement | null
  if (!container) return
  const cellRect = target.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  hovered.value = { row, cell }
  tooltipStyle.value = {
    left: `${Math.min(Math.max(cellRect.left - containerRect.left + cellRect.width / 2, 120), containerRect.width - 120)}px`,
    top: `${Math.max(58, cellRect.top - containerRect.top - 74)}px`,
  }
}
function clearCell() { hovered.value = null }
</script>

<template>
  <section class="group">
    <div class="group-head"><h3><span class="idx">&#20294;</span>&#20132;&#21449;&#23450;&#20301;</h3></div>
    <div class="card">
      <div v-if="!rows.length" class="module-empty">&#24403;&#21069;&#25509;&#21475;&#26410;&#36820;&#22238;&#20132;&#21449;&#23450;&#20301;&#25968;&#25454;</div>
      <div v-else class="heat-mock">
        <div class="heat-head" :style="{ '--cross-cols': columns.length }"><span>&#22320;&#21306;</span><span v-for="column in columns" :key="column.code" :title="column.name">{{ column.name }}</span></div>
        <button v-for="row in rows" :key="row.code" class="heat-row" :style="{ '--cross-cols': columns.length }" @click="emit('select', row)"><span>{{ row.name }}</span><i v-for="cell in row.cells" :key="cell.code" :class="cell.value >= 0 ? 'heat-pos' : 'heat-neg'" :style="{ opacity: Math.max(.25, Math.abs(cell.value) / max) }" :title="`${row.name} · ${cell.name}`" @mouseenter="showCell(row, cell, $event)" @mouseleave="clearCell">{{ cell.value >= 0 ? '+' : '' }}{{ cell.value.toFixed(2) }}</i></button>
        <div v-if="hovered" class="heat-tooltip" :style="tooltipStyle"><strong>{{ hovered.row.name }} · {{ hovered.cell.name }}</strong><span>&#36104;&#29486; <b>{{ hovered.cell.value >= 0 ? '+' : '' }}{{ hovered.cell.value.toFixed(2) }} pp</b></span></div>
        <div class="heat-legend"><span>&#25302;&#32047;</span><div class="heat-scale"><i></i><b>0</b></div><span>&#25289;&#21160;</span></div>
      </div>
    </div>
  </section>
</template>
