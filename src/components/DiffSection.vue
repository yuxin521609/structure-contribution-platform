<script setup lang="ts">
import { computed, ref } from "vue";
import EChart from "./EChart.vue";

type Item = {
  code: string;
  name: string;
  contribution_pp?: number | null;
  contribution_change_pp?: number | null;
};

const props = defineProps<{
  items: Item[];
  growthRate: number;
  previousGrowthRate: number | null;
  growthDifference: number | null;
}>();
const emit = defineEmits<{ select: [item: Item] }>();

const selectedCode = ref<string | null>(null);
const fmt = (value: number | null | undefined) =>
  value == null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
const previous = (item: Item) =>
  (item.contribution_pp ?? 0) - (item.contribution_change_pp ?? 0);

const rows = computed(() =>
  [...props.items]
    .filter((item) => item.contribution_change_pp != null)
    .sort(
      (a, b) =>
        Math.abs(b.contribution_change_pp ?? 0) -
        Math.abs(a.contribution_change_pp ?? 0),
    )
    .slice(0, 10),
);
const increaseRows = computed(() =>
  [...props.items]
    .filter((item) => (item.contribution_change_pp ?? 0) >= 0.005)
    .sort((a, b) => (b.contribution_change_pp ?? 0) - (a.contribution_change_pp ?? 0))
    .slice(0, 3),
);
const decreaseRows = computed(() =>
  [...props.items]
    .filter((item) => (item.contribution_change_pp ?? 0) <= -0.005)
    .sort((a, b) => (a.contribution_change_pp ?? 0) - (b.contribution_change_pp ?? 0))
    .slice(0, 3),
);
const reversalRows = computed(() =>
  [...props.items]
    .filter((item) => {
      const current = item.contribution_pp ?? 0;
      const previousValue = previous(item);
      return current * previousValue < 0 && Math.abs(current - previousValue) > 0.02;
    })
    .sort(
      (a, b) =>
        Math.abs((b.contribution_pp ?? 0) - previous(b)) -
        Math.abs((a.contribution_pp ?? 0) - previous(a)),
    )
    .slice(0, 3),
);
const maxBarValue = computed(() =>
  Math.max(
    ...props.items.map((item) => Math.abs(item.contribution_change_pp ?? 0)),
    0.01,
  ),
);
const barWidth = (value: number | null | undefined) =>
  `${(Math.abs(value ?? 0) / maxBarValue.value) * 100}%`;
const paceLabel = computed(() => {
  if (props.growthDifference == null) return "—";
  if (props.growthDifference >= 0.005) return "加快";
  if (props.growthDifference <= -0.005) return "放缓";
  return "持平";
});

const option = computed(() => {
  const values = rows.value.flatMap((item) => [previous(item), item.contribution_pp ?? 0]);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const maxAbs = Math.max(Math.abs(low), Math.abs(high), 0.01);
  const base = 10 ** Math.floor(Math.log10(maxAbs / 5));
  const tick =
    [1, 2, 5, 10].map((factor) => factor * base).find((value) => value >= maxAbs / 5) ?? maxAbs;
  const bound = Math.max(tick, Math.ceil(maxAbs / tick) * tick);
  const opacity = (item: Item) =>
    selectedCode.value && selectedCode.value !== item.code ? 0.16 : 1;

  return {
    grid: { left: 10, right: 24, top: 42, bottom: 28, containLabel: true },
    legend: { top: 4, left: 0, icon: "circle", itemWidth: 9, itemHeight: 9, itemGap: 18, textStyle: { color: "#657083", fontSize: 12 }, data: ["上期贡献", "本期贡献"] },
    tooltip: {
      trigger: "item",
      backgroundColor: "rgba(38,45,57,.95)",
      borderWidth: 0,
      textStyle: { color: "#fff", fontSize: 12 },
      formatter: (params: any) => {
        const data = Array.isArray(params?.data) ? params.data : params?.data?.value;
        const item = rows.value[data?.[1] ?? params?.dataIndex];
        return item
          ? `${item.name}<br/>上期贡献 ${fmt(previous(item))} pp<br/>本期贡献 ${fmt(item.contribution_pp)} pp<br/>贡献变化 ${fmt(item.contribution_change_pp)} pp`
          : "";
      },
    },
    xAxis: { type: "value", min: -bound, max: bound, interval: tick, splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#8a93a3", fontSize: 10 } },
    yAxis: { type: "category", inverse: true, data: rows.value.map((item) => item.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#4a5468", fontSize: 13, width: 170, overflow: "truncate", margin: 14 } },
    series: [
      { type: "scatter", name: "上期贡献", data: rows.value.map((item, index) => ({ value: [previous(item), index], itemStyle: { color: "#b7c5d7", opacity: opacity(item) } })), symbolSize: 11 },
      { type: "scatter", name: "本期贡献", data: rows.value.map((item, index) => ({ value: [item.contribution_pp ?? 0, index], itemStyle: { color: "#3a6a8f", opacity: opacity(item) } })), symbolSize: 12 },
      {
        type: "custom",
        renderItem: (params: any, api: any) => {
          const rowIndex = params.dataIndex;
          const item = rows.value[rowIndex];
          const previousValue = api.value(0);
          const currentValue = api.value(2);
          const difference = currentValue - previousValue;
          const positive = difference >= 0;
          const y = api.coord([0, rowIndex])[1];
          const x1 = api.coord([previousValue, rowIndex])[0];
          const x2 = api.coord([currentValue, rowIndex])[0];
          const right = Math.max(x1, x2);
          const label = `${positive ? "+" : ""}${difference.toFixed(2)}`;
          const labelWidth = label.length * 7.2 + 16;
          const itemOpacity = item ? opacity(item) : 1;
          return {
            type: "group",
            children: [
              { type: "rect", silent: true, shape: { x: params.coordSys.x, y: y - 3, width: params.coordSys.width, height: 6, r: 3 }, style: { fill: "#f1f4f9", opacity: itemOpacity } },
              { type: "line", silent: true, shape: { x1: api.coord([0, rowIndex])[0], y1: y - 10, x2: api.coord([0, rowIndex])[0], y2: y + 10 }, style: { stroke: "#cbd5e1", lineWidth: 1, opacity: itemOpacity } },
              { type: "rect", silent: true, shape: { x: Math.min(x1, x2), y: y - 4, width: Math.max(1, Math.abs(x2 - x1)), height: 8, r: 4 }, style: { fill: positive ? "#b5473a" : "#5f88a6", opacity: itemOpacity * 0.72 } },
              { type: "circle", shape: { cx: x1, cy: y, r: 5.5 }, style: { fill: "#fff", stroke: "#b7c5d7", lineWidth: 2, opacity: itemOpacity } },
              { type: "circle", shape: { cx: x2, cy: y, r: 6 }, style: { fill: "#3a6a8f", stroke: "#fff", lineWidth: 2, opacity: itemOpacity } },
              { type: "rect", silent: true, shape: { x: right + 18, y: y - 10, width: labelWidth, height: 20, r: 10 }, style: { fill: positive ? "rgba(181,71,58,.1)" : "rgba(58,106,143,.1)", opacity: itemOpacity } },
              { type: "text", silent: true, style: { x: right + 18 + labelWidth / 2, y, text: label, fill: positive ? "#a63d31" : "#335f80", font: "700 11px Microsoft YaHei, sans-serif", align: "center", verticalAlign: "middle", opacity: itemOpacity } },
            ],
          };
        },
        data: rows.value.map((item, index) => [previous(item), index, item.contribution_pp ?? 0]),
      },
    ],
  };
});

function rowIndexFromChartParams(params: any) {
  const data = Array.isArray(params?.data) ? params.data : params?.data?.value;
  return data?.[1] ?? params?.dataIndex;
}
function chartClick(params: any) {
  const item = rows.value[rowIndexFromChartParams(params)];
  if (item) emit("select", item);
}
function chartHover(params: any) {
  selectedCode.value = rows.value[rowIndexFromChartParams(params)]?.code ?? null;
}
function chartLeave() {
  selectedCode.value = null;
}
</script>

<template>
  <section class="group" id="diffCard">
    <div class="group-head">
      <h3><span class="idx">叁</span>与上期相比，差在哪儿</h3>
    </div>
    <div class="diff-grid">
      <div class="card sub diff-chart">
        <div class="sub-head">贡献变化</div>
        <EChart :option="option" height="520px" @click="chartClick" @mouseover="chartHover" @mouseout="chartLeave" />
      </div>
      <div class="card sub diff-side">
        <div class="sub-head">增速差</div>
        <div class="diff-total">
          <strong>{{ fmt(growthDifference) }}</strong><span>个百分点</span>
          <b>{{ paceLabel }}</b>
        </div>
        <div class="diff-rates">
          <p><span>本期</span><i><b :style="{ width: `${Math.min(100, Math.abs(growthRate) * 10)}%` }"></b></i><strong>{{ fmt(growthRate) }}%</strong></p>
          <p><span>上期</span><i class="previous-rate"><b :style="{ width: `${Math.min(100, Math.abs(previousGrowthRate ?? 0) * 10)}%` }"></b></i><strong class="muted">{{ fmt(previousGrowthRate) }}%</strong></p>
        </div>
        <div class="diff-group">
          <h4>贡献增加最多</h4>
          <div v-for="item in increaseRows" :key="item.code" class="diff-bar-row">
            <span>{{ item.name }}</span><i><b :style="{ width: barWidth(item.contribution_change_pp) }"></b></i><strong class="pos">{{ fmt(item.contribution_change_pp) }}</strong>
          </div>
          <h4>贡献减少最多</h4>
          <div v-for="item in decreaseRows" :key="item.code" class="diff-bar-row">
            <span>{{ item.name }}</span><i><b class="negative" :style="{ width: barWidth(item.contribution_change_pp) }"></b></i><strong class="neg">{{ fmt(item.contribution_change_pp) }}</strong>
          </div>
          <div class="direction-reversals">
            <h4>方向发生反转</h4>
            <p v-if="!reversalRows.length"><span>无</span></p>
            <p v-for="item in reversalRows" v-else :key="item.code">
              <span>{{ item.name }}</span>
              <b>{{ fmt(previous(item)) }} → {{ fmt(item.contribution_pp) }}</b>
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.diff-bar-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(80px, 1.4fr) 54px; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px dashed rgba(30, 35, 45, 0.08); font-size: 13px; }
.diff-bar-row > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.diff-bar-row > i { display: block; height: 8px; border-radius: 99px; background: #f1f4f9; overflow: hidden; }
.diff-bar-row > i > b { display: block; height: 100%; border-radius: inherit; background: var(--pos); }
.diff-bar-row > i > b.negative { background: var(--neg); }
.diff-bar-row > strong { text-align: right; font-variant-numeric: tabular-nums; }
</style>
