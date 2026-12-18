<script setup lang="ts">
import { computed } from "vue";
import type { AnalysisResponse } from "../api/analysis";
import EChart from "./EChart.vue";

type Row = AnalysisResponse["rows"][number];
const props = defineProps<{
  dimension: "industry" | "sector" | "region";
  items: Row[];
  visibleItems: Row[];
  analysisResult: AnalysisResponse | null;
  bridgeModel: any;
  totalCompare: number;
  totalCurrent: number;
  totalChange: number;
  displayUnit: string;
  displayScale: number;
  maxValue: number;
  growthRate: number;
  growthDifference: number | null;
  tableExpanded: boolean;
}>();
const emit = defineEmits<{
  selectData: [item: Row];
  selectDimension: [dimension: "industry" | "sector" | "region"];
  sortBy: [key: "pp" | "change" | "share" | "diff" | "name"];
  toggleExpanded: [];
}>();
const fmt = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
const fmtOptional = (value: number | null | undefined) =>
  value == null ? "—" : fmt(value);
const display = (value: number | null | undefined) =>
  ((value ?? 0) / 100000000).toFixed(2);
const label = (value?: string) =>
  value ? value.slice(0, 7).replace("-", ".") : "";
const waterfallOption = computed(() => {
  const steps = props.bridgeModel.steps ?? [];
  const categories = [
    "对比期",
    ...steps.map((step: any) => step.item.name),
    "统计期",
  ];
  let running = props.totalCompare / props.displayScale;
  const levels = [running];
  const changes = steps.map(
    (step: any) => (step.item.change_value ?? 0) / props.displayScale,
  );
  for (const change of changes) {
    running += change;
    levels.push(running);
  }
  levels.push(props.totalCurrent / props.displayScale);
  const base = [
    0,
    ...changes.map((change: number, index: number) =>
      Math.min(levels[index], levels[index + 1]),
    ),
    0,
  ];
  const heights = [
    levels[0],
    ...changes.map((change: number) => Math.abs(change)),
    levels.at(-1) ?? 0,
  ];
  return {
    grid: { left: 42, right: 18, top: 28, bottom: 58, containLabel: true },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: categories,
      axisTick: { show: false },
      axisLabel: {
        color: "#657083",
        fontSize: 11,
        interval: 0,
        width: 70,
        overflow: "truncate",
      },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#8a93a3", fontSize: 11 },
      splitLine: { lineStyle: { color: "#eef0f3" } },
    },
    series: [
      {
        type: "bar",
        stack: "water",
        barMaxWidth: 42,
        data: base,
        itemStyle: { color: "transparent" },
        emphasis: { itemStyle: { color: "transparent" } },
      },
      {
        type: "bar",
        stack: "water",
        barMaxWidth: 42,
        data: heights.map((value: number, index: number) => ({
          value,
          itemStyle: {
            color:
              index === 0 || index === heights.length - 1
                ? "#35425a"
                : changes[index - 1] >= 0
                  ? "#b5473a"
                  : "#5f88a6",
            borderRadius: 7,
          },
        })),
        label: {
          show: true,
          position: "top",
          color: "#35425a",
          fontSize: 11,
          formatter: (params: any) =>
            params.dataIndex === 0 || params.dataIndex === heights.length - 1
              ? Number(params.value).toFixed(2)
              : (changes[params.dataIndex - 1] >= 0 ? "+" : "") +
                changes[params.dataIndex - 1].toFixed(2),
        },
      },
    ],
  };
});
function waterfallClick(params: any) {
  const step = props.bridgeModel.steps?.[params.dataIndex - 1];
  if (step && step.item.code !== "__other") emit("selectData", step.item);
}
</script>

<template>
  <section class="group" id="breakdownCard">
    <div class="group-head">
      <h3><span class="idx">贰</span>变在哪儿</h3>
      <div class="tabs">
        <button
          :class="{ active: dimension === 'industry' }"
          @click="emit('selectDimension', 'industry')"
        >
          按产业</button
        ><button
          :class="{ active: dimension === 'sector' }"
          @click="emit('selectDimension', 'sector')"
        >
          按行业</button
        ><button
          :class="{ active: dimension === 'region' }"
          @click="emit('selectDimension', 'region')"
        >
          按地区
        </button>
      </div>
    </div>
    <div class="breakdown-grid">
      <div class="card sub">
        <div class="sub-head">增减桥图</div>
        <EChart
          :option="waterfallOption"
          height="330px"
          @click="waterfallClick"
        />
      </div>
      <div class="card sub">
        <div class="sub-head">贡献排名</div>
        <div class="table-wrap">
          <table class="rank">
            <thead>
              <tr>
                <th>#</th>
                <th>分项</th>
                <th>贡献</th>
                <th>变化量</th>
                <th>贡献率</th>
                <th>较上期</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, index) in visibleItems"
                :key="item.code"
                @click="emit('selectData', item)"
              >
                <td>{{ index + 1 }}</td>
                <td class="name">{{ item.name }}</td>
                <td>
                  <span class="inline-bar"
                    ><i
                      :style="{
                        width:
                          Math.min(
                            100,
                            (Math.abs(item.contribution_pp ?? 0) / maxValue) *
                              100,
                          ) + '%',
                      }"
                    ></i></span
                  ><em>{{ fmtOptional(item.contribution_pp) }}</em>
                </td>
                <td>{{ fmt((item.change_value ?? 0) / displayScale) }}</td>
                <td>
                  {{
                    item.contribution_rate == null
                      ? "—"
                      : item.contribution_rate.toFixed(1) + "%"
                  }}
                </td>
                <td>{{ fmtOptional(item.contribution_change_pp) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td></td>
                <td>合计</td>
                <td>{{ fmtOptional(growthRate) }}</td>
                <td>{{ fmt(totalChange / displayScale) }}</td>
                <td>100%</td>
                <td>{{ fmtOptional(growthDifference) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <button
          v-if="items.length > 10"
          class="table-more"
          @click="emit('toggleExpanded')"
        >
          {{ tableExpanded ? "收起" : "展开全部 " + items.length + " 项" }}
        </button>
      </div>
    </div>
  </section>
</template>
