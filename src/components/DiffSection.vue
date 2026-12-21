<script setup lang="ts">
import { computed } from "vue";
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
const fmt = (value: number | null | undefined) =>
  value == null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
const toneClass = (value: number | null | undefined) =>
  value == null ? "muted" : value >= 0 ? "pos" : "neg";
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
    .slice(0, 5),
);
const option = computed(() => {
  const values = rows.value.flatMap((item) => [previous(item), item.contribution_pp ?? 0]);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const pad = Math.max(0.05, (high - low) * 0.12);
  const xmin = low < 0 ? low - pad : 0;
  const xmax = high + pad * 1.8;
  return ({
  grid: { left: 10, right: 24, top: 42, bottom: 28, containLabel: true },
  legend: { top: 4, left: 0, icon: "circle", itemWidth: 9, itemHeight: 9, itemGap: 18, textStyle: { color: "#657083", fontSize: 12 }, data: ["上期贡献", "本期贡献"] },
  tooltip: {
    trigger: "item",
    backgroundColor: "rgba(38,45,57,.95)",
    borderWidth: 0,
    textStyle: { color: "#fff", fontSize: 12 },
    formatter: (params: any) => {
      const item = rows.value[params.data?.[1]];
      return item
        ? `${item.name}<br/>上期贡献 ${fmt(previous(item))} pp<br/>本期贡献 ${fmt(item.contribution_pp)} pp<br/>贡献变化 ${fmt(item.contribution_change_pp)} pp`
        : "";
    },
  },
  xAxis: { type: "value", min: Number(xmin.toFixed(2)), max: Number(xmax.toFixed(2)), splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#8a93a3", fontSize: 10 } },
  yAxis: {
    type: "category",
    inverse: true,
    data: rows.value.map((item) => item.name),
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: "#4a5468", fontSize: 13, width: 170, overflow: "truncate", margin: 14 },
  },
  series: [
    { type: "scatter", name: "上期贡献", data: rows.value.map((item, index) => [previous(item), index]), itemStyle: { color: "#b7c5d7" }, symbolSize: 11 },
    { type: "scatter", name: "本期贡献", data: rows.value.map((item, index) => [item.contribution_pp ?? 0, index]), itemStyle: { color: "#3a6a8f" }, symbolSize: 12 },
    {
      type: "custom",
      renderItem: (params: any, api: any) => {
        const rowIndex = params.dataIndex;
        const previousValue = api.value(0);
        const currentValue = api.value(2);
        const difference = currentValue - previousValue;
        const positive = difference >= 0;
        const y = api.coord([0, rowIndex])[1];
        const x1 = api.coord([previousValue, rowIndex])[0];
        const x2 = api.coord([currentValue, rowIndex])[0];
        const right = Math.max(x1, x2);
        const label = `${difference >= 0 ? "+" : ""}${difference.toFixed(2)}`;
        const labelWidth = label.length * 7.2 + 16;
        return {
          type: "group",
          children: [
            { type: "rect", silent: true, shape: { x: params.coordSys.x, y: y - 3, width: params.coordSys.width, height: 6, r: 3 }, style: { fill: "#f1f4f9" } },
            { type: "line", silent: true, shape: { x1: api.coord([0, rowIndex])[0], y1: y - 10, x2: api.coord([0, rowIndex])[0], y2: y + 10 }, style: { stroke: "#cbd5e1", lineWidth: 1 } },
            {
              type: "rect", silent: true,
              shape: { x: Math.min(x1, x2), y: y - 4, width: Math.max(1, Math.abs(x2 - x1)), height: 8, r: 4 },
              style: { fill: (api.value(2) - api.value(0)) >= 0 ? "#b5473a" : "#5f88a6", opacity: .72 },
            },
            {
              type: "circle",
              shape: { cx: x1, cy: y, r: 5.5 },
              style: { fill: "#fff", stroke: "#b7c5d7", lineWidth: 2 },
            },
            {
              type: "circle",
              shape: { cx: x2, cy: y, r: 6 },
              style: { fill: "#3a6a8f", stroke: "#fff", lineWidth: 2 },
            },
            {
              type: "rect",
              silent: true,
              shape: { x: right + 18, y: y - 10, width: labelWidth, height: 20, r: 10 },
              style: {
                fill: positive ? "rgba(181,71,58,.1)" : "rgba(58,106,143,.1)",
              },
            },
            {
              type: "text",
              silent: true,
              style: {
                x: right + 18 + labelWidth / 2,
                y,
                text: label,
                fill: positive ? "#a63d31" : "#335f80",
                font: "700 11px Microsoft YaHei, sans-serif",
                align: "center",
                verticalAlign: "middle",
              },
            },
          ],
        };
      },
      data: rows.value.map((item, index) => [previous(item), index, item.contribution_pp ?? 0]),
    },
  ],
  });
});
function chartClick(params: any) {
  const item = rows.value[params.data?.[1]];
  if (item) emit("select", item);
}
</script>
<template>
  <section class="group" id="diffCard">
    <div class="group-head">
      <h3><span class="idx">参</span>与上期相比，差在哪儿</h3>
    </div>
    <div class="diff-grid">
      <div class="card sub diff-chart">
        <div class="sub-head">贡献变化</div>
        <EChart :option="option" height="520px" @click="chartClick" />
      </div>
      <div class="card sub diff-side">
        <div class="sub-head">增速差</div>
        <div class="diff-total">
          <strong>{{ fmt(growthDifference) }}</strong
          ><span>个百分点</span
          ><b>{{
            growthDifference != null && growthDifference < 0 ? "放缓" : "扩大"
          }}</b>
        </div>
        <div class="diff-rates">
          <p>
            <span>本期</span
            ><i
              ><b
                :style="{
                  width: `${Math.min(100, Math.abs(growthRate) * 10)}%`,
                }"
              ></b></i
            ><strong>{{ fmt(growthRate) }}%</strong>
          </p>
          <p>
            <span>上期</span
            ><i class="previous-rate"
              ><b
                :style="{
                  width: `${Math.min(100, Math.abs(previousGrowthRate ?? 0) * 10)}%`,
                }"
              ></b></i
            ><strong class="muted">{{ fmt(previousGrowthRate) }}%</strong>
          </p>
        </div>
        <div class="diff-group">
          <h4>贡献增加最多</h4>
          <p
            v-for="item in rows.filter(
              (item) => (item.contribution_change_pp ?? 0) > 0,
            )"
            :key="item.code"
          >
            <span>{{ item.name }}</span
            ><b :class="toneClass(item.contribution_change_pp)">{{ fmt(item.contribution_change_pp) }}</b>
          </p>
          <h4>贡献减少最多</h4>
          <p
            v-for="item in rows.filter(
              (item) => (item.contribution_change_pp ?? 0) < 0,
            )"
            :key="item.code"
          >
            <span>{{ item.name }}</span
            ><b :class="toneClass(item.contribution_change_pp)">{{ fmt(item.contribution_change_pp) }}</b>
          </p>
          <p class="direction"><span>方向发生反转</span><b class="muted">无</b></p>
        </div>
      </div>
    </div>
  </section>
</template>
