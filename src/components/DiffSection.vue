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
const previous = (item: Item) =>
  (item.contribution_pp ?? 0) - (item.contribution_change_pp ?? 0);
const rows = computed(() =>
  [...props.items]
    .sort(
      (a, b) =>
        Math.abs(b.contribution_change_pp ?? 0) -
        Math.abs(a.contribution_change_pp ?? 0),
    )
    .slice(0, 5),
);
const position = (value: number) => Math.min(92, Math.max(8, 50 + value * 12));
const option = computed(() => ({
  grid: { left: 110, right: 54, top: 24, bottom: 28, containLabel: true },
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
  xAxis: { type: "value", min: 0, max: 100, show: false },
  yAxis: {
    type: "category",
    inverse: true,
    data: rows.value.map((item) => item.name),
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: "#4a5468", fontSize: 13 },
  },
  series: [
    {
      type: "custom",
      renderItem: (params: any, api: any) => {
        const rowIndex = params.dataIndex;
        const previousValue = api.value(0);
        const currentValue = api.value(2);
        const y = api.coord([0, rowIndex])[1];
        const x1 = api.coord([previousValue, rowIndex])[0];
        const x2 = api.coord([currentValue, rowIndex])[0];
        return {
          type: "group",
          children: [
            {
              type: "line",
              shape: { x1, y1: y, x2, y2: y },
              style: { stroke: "#d99586", lineWidth: 2 },
            },
            {
              type: "circle",
              shape: { cx: x1, cy: y, r: 7 },
              style: { fill: "#fff", stroke: "#b7c5d7", lineWidth: 3 },
            },
            {
              type: "circle",
              shape: { cx: x2, cy: y, r: 8 },
              style: { fill: "#3a6a8f", stroke: "#3a6a8f" },
            },
          ],
        };
      },
      data: rows.value.map((item, index) => [
        position(previous(item)),
        index,
        position(item.contribution_pp ?? 0),
      ]),
    },
  ],
}));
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
        <div class="diff-legend">
          <span><i class="previous-dot"></i>上期贡献</span
          ><span><i class="current-dot"></i>本期贡献</span>
        </div>
        <EChart :option="option" height="300px" @click="chartClick" />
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
            ><strong>{{ fmt(previousGrowthRate) }}%</strong>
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
            ><b>{{ fmt(item.contribution_change_pp) }}</b>
          </p>
          <h4>贡献减少最多</h4>
          <p
            v-for="item in rows.filter(
              (item) => (item.contribution_change_pp ?? 0) < 0,
            )"
            :key="item.code"
          >
            <span>{{ item.name }}</span
            ><b>{{ fmt(item.contribution_change_pp) }}</b>
          </p>
          <p class="direction"><span>方向发生反转</span><b>无</b></p>
        </div>
      </div>
    </div>
  </section>
</template>
