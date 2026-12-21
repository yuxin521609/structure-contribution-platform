<script setup lang="ts">
import { computed, ref } from "vue";
import EChart from "./EChart.vue";
type Cell = { code: string; name: string; value: number };
type Row = { code: string; name: string; cells: Cell[] };
const props = defineProps<{
  rows: Row[];
  columns: Array<{ code: string; name: string }>;
  max: number;
}>();
const emit = defineEmits<{
  select: [row: Row];
  hover: [cell: Cell | null];
}>();
const legendHoverValue = ref<number | null>(null);
const chartHeight = computed(() => `${Math.max(300, props.rows.length * 36 + 80)}px`);
const option = computed(() => {
  const max = Math.max(props.max, 0.01);
  const tolerance = Math.max(max * 0.08, 0.02);
  return {
    animationDuration: 300,
    grid: { left: 4, right: 4, top: 34, bottom: 46, containLabel: true },
    tooltip: {
      position: "top",
      backgroundColor: "rgba(38,45,57,.95)",
      borderWidth: 0,
      textStyle: { color: "#fff", fontSize: 12 },
      formatter: (params: any) => {
        const data = Array.isArray(params?.value) ? params.value : params?.data?.value;
        const row = props.rows[data?.[1]];
        const column = props.columns[data?.[0]];
        const value = Number(data?.[2] ?? 0);
        return `<strong>${row?.name ?? ""} · ${column?.name ?? ""}</strong><br/>贡献  <b>${value >= 0 ? "+" : ""}${value.toFixed(2)} pp</b>`;
      },
    },
    xAxis: {
      type: "category" as const,
      position: "top" as const,
      data: props.columns.map((column) => column.name),
      splitArea: { show: false },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: "#657083",
        fontSize: 12,
        interval: 0,
        width: 96,
        overflow: "truncate",
      },
    },
    yAxis: {
      type: "category" as const,
      data: props.rows.map((row) => row.name),
      inverse: true,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: "#4a5468", fontSize: 12, margin: 14 },
    },
    visualMap: {
      show: false,
      min: -max,
      max,
      inRange: { color: ["#5f88a6", "#eef1f3", "#b5473a"] },
    },
    series: [
      {
        type: "heatmap" as const,
        data: props.rows.flatMap((row, y) =>
          row.cells.map((cell, x) => ({
            value: [x, y, cell.value],
            itemStyle: legendHoverValue.value == null || Math.abs(cell.value - legendHoverValue.value) <= tolerance
              ? { opacity: 1 }
              : { opacity: 0.18 },
          })),
        ),
        label: {
          show: true,
          color: "#fff",
          fontSize: 13,
          fontWeight: 600,
          formatter: (params: any) => {
            const data = Array.isArray(params?.value) ? params.value : params?.data?.value;
            const value = Number(data?.[2] ?? 0);
            return `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
          },
        },
        itemStyle: { borderColor: "#fff", borderWidth: 5, borderRadius: 9 },
        emphasis: {
          itemStyle: {
            shadowBlur: 16,
            shadowColor: "rgba(15,23,42,.18)",
          },
        },
      },
    ],
  };
});
function chartClick(params: any) {
  const data = Array.isArray(params?.value) ? params.value : params?.data?.value;
  const row = props.rows[data?.[1]];
  if (row) emit("select", row);
}
function chartHover(params: any) {
  const data = params?.data;
  const column = Array.isArray(data) ? props.columns[data[0]] : undefined;
  emit("hover", column ? { code: column.code, name: column.name, value: Number(data[2] ?? 0) } : null);
}
function chartLeave() {
  emit("hover", null);
}
function legendMove(event: PointerEvent) {
  const target = event.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const max = Math.max(props.max, 0.01);
  legendHoverValue.value = (ratio * 2 - 1) * max;
}
function legendLeave() {
  legendHoverValue.value = null;
}
</script>
<template>
  <section class="group">
    <div class="group-head">
      <h3><span class="idx">伍</span>交叉定位</h3>
    </div>
    <div class="card">
      <div v-if="!rows.length" class="module-empty">
        当前接口未返回交叉定位数据
      </div>
      <EChart v-else :option="option" :height="chartHeight" @click="chartClick" @mouseover="chartHover" @mouseout="chartLeave" />
      <div v-if="rows.length" class="cross-legend" aria-label="交叉定位图例">
        <span>抵消</span><i @pointermove="legendMove" @pointerleave="legendLeave"><b :style="{ left: `${legendHoverValue == null ? 50 : ((legendHoverValue / Math.max(max, .01) + 1) / 2) * 100}%` }"></b><em v-if="legendHoverValue != null">≈ {{ legendHoverValue.toFixed(2) }}</em></i><span>拉动</span>
      </div>
    </div>
  </section>
</template>
<style scoped>
.cross-legend { display:flex; align-items:center; justify-content:center; gap:10px; margin:-4px auto 4px; color:#8a93a3; font-size:12px; }
.cross-legend i { position:relative; display:block; width:270px; height:10px; border-radius:99px; background:linear-gradient(90deg,#5f88a6 0%,#eef1f3 50%,#b5473a 100%); }
.cross-legend i::after { content:""; position:absolute; left:50%; top:50%; width:7px; height:7px; border-radius:50%; background:#fff; border:1px solid #c7cdd5; transform:translate(-50%,-50%); }
.cross-legend b { position:absolute; left:50%; bottom:12px; width:1px; height:5px; background:#c7cdd5; transform:translateX(-50%); }
.cross-legend em { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); color:#8a93a3; font-size:11px; font-style:normal; white-space:nowrap; }
:deep(.echart-root) { cursor: pointer; }
</style>
