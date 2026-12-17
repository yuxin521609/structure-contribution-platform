<script setup lang="ts">
defineProps<{ rows: Array<{ code: string; name: string; cells: Array<{ code: string; name: string; value: number }> }>; columns: Array<{ code: string; name: string }>; max: number }>()
const emit = defineEmits<{ select: [row: any] }>()
</script>
<template><section class="group"><div class="group-head"><h3><span class="idx">伍</span>交叉定位</h3></div><div class="card"><div v-if="!rows.length" class="module-empty">当前接口未返回交叉定位数据</div><div v-else class="heat-mock"><div class="heat-head"><span>地区</span><span v-for="column in columns" :key="column.code">{{ column.name }}</span></div><button v-for="row in rows" :key="row.code" class="heat-row" @click="emit('select', row)"><span>{{ row.name }}</span><i v-for="cell in row.cells" :key="cell.code" :class="cell.value >= 0 ? 'heat-pos' : 'heat-neg'" :style="{ opacity: Math.max(.25, Math.abs(cell.value) / max) }">{{ cell.value >= 0 ? '+' : '' }}{{ cell.value.toFixed(2) }}</i></button></div></div></section></template>
