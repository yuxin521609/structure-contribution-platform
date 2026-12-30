<script setup lang="ts">
import { computed } from "vue";
import type { AnalysisResponse } from "../api/analysis";
import EChart from "./EChart.vue";
import * as echarts from "echarts";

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
  currentPeriodLabel: string;
  comparePeriodLabel: string;
  displayUnit: string;
  displayScale: number;
  maxValue: number;
  growthRate: number;
  growthDifference: number | null;
  tableExpanded: boolean;
  sortKey: "pp" | "change" | "share" | "diff" | "name";
  sortDesc: boolean;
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
const toneClass = (value: number | null | undefined) =>
  value == null ? "muted" : value >= 0.005 ? "pos" : value <= -0.005 ? "neg" : "muted";
const sortMark = (key: "pp" | "change" | "share" | "diff" | "name") =>
  props.sortKey === key ? (props.sortDesc ? "↓" : "↑") : "↕";
const waterfallHeight = computed(
  () => `${Math.max(300, props.visibleItems.length * 40 + 150)}px`,
);
const display = (value: number | null | undefined) =>
  ((value ?? 0) / 100000000).toFixed(2);
const label = (value?: string) =>
  value ? value.slice(0, 7).replace("-", ".") : "";
const barSurface = (kind: "end" | "positive" | "negative") => {
  const colors =
    kind === "end"
      ? ["#657590", "#35425a", "#29364f"]
      : kind === "positive"
        ? ["#d98577", "#b5473a", "#96382f"]
        : ["#88a9c1", "#5f88a6", "#456f8d"];
  return new echarts.graphic.LinearGradient(0, 0, 0, 1, [
    { offset: 0, color: colors[0] },
    { offset: 0.42, color: colors[1] },
    { offset: 1, color: colors[2] },
  ]);
};
const waterfallOption = computed(() => {
  const steps = props.bridgeModel.steps ?? [];
  const categories = [
    props.comparePeriodLabel,
    ...steps.map((step: any) => step.item.name),
    props.currentPeriodLabel,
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
  const waterfallData = [
    { lo: 0, hi: levels[0], kind: "end" as const },
    ...changes.map((change: number, index: number) => ({
      lo: Math.min(levels[index], levels[index + 1]),
      hi: Math.max(levels[index], levels[index + 1]),
      kind: change >= 0 ? ("positive" as const) : ("negative" as const),
      change,
      item: steps[index]?.item as Row | undefined,
    })),
    { lo: 0, hi: levels.at(-1) ?? 0, kind: "end" as const },
  ];
  const low = Math.min(...levels);
  const high = Math.max(...levels);
  const span = high - low || Math.abs(high) * 0.05 || 1;
  const yMin = Math.max(0, low - span * 0.55);
  const yMax = high + span * 0.3;
  return {
    grid: { left: 4, right: 4, top: 40, bottom: 52, containLabel: false },
    tooltip: {
      trigger: "item",
      backgroundColor: "rgba(38, 45, 57, .95)",
      borderWidth: 0,
      padding: [10, 12],
      textStyle: { color: "#fff", fontSize: 12 },
      extraCssText: "box-shadow: 0 8px 24px rgba(31, 42, 62, .28); border-radius: 8px;",
      formatter: (params: any) => {
        const item = waterfallData[params?.dataIndex];
        if (!item) return "";
        if (item.kind === "end") {
          return `<div style="font-weight:700;line-height:20px">${categories[params.dataIndex]}</div><div style="display:flex;justify-content:space-between;gap:16px;line-height:20px"><span style="color:#aeb6c5">用电量</span><b style="color:#fff;white-space:nowrap">${item.hi.toFixed(2)} ${props.displayUnit}</b></div>`;
        }
        const row = item.item;
        if (!row) return "";
        const formatValue = (value: number | null | undefined, suffix = "") =>
          value == null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}${suffix}`;
        const changeValue = (row.change_value ?? 0) / props.displayScale;
        const line = (name: string, value: string, color = "#fff") =>
          `<div style="display:flex;justify-content:space-between;gap:20px;line-height:22px"><span style="color:#aeb6c5">${name}</span><b style="color:${color};font-weight:700;white-space:nowrap">${value}</b></div>`;
        const contributionColor =
          row.contribution_pp == null
            ? "#fff"
            : row.contribution_pp >= 0.005
              ? "#f08a7c"
              : row.contribution_pp <= -0.005
                ? "#83b6d8"
                : "#fff";
        return [
          `<div style="font-weight:700;line-height:22px;margin-bottom:3px">${row.name}</div>`,
          line("拉动百分点", formatValue(row.contribution_pp, " pp"), contributionColor),
          line("变化量", formatValue(changeValue, ` ${props.displayUnit}`)),
          line("自身增速", formatValue(row.own_growth_rate, "%")),
        ].join("");
      },
    },
    xAxis: {
      type: "category",
      data: categories,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: "#657083",
        fontSize: 11,
        interval: 0,
        lineHeight: 15,
        margin: 14,
        formatter: (value: string, index: number) =>
          index === 0 || index === categories.length - 1
            ? `{end|${value}}`
            : value.length > 4 ? `${value.slice(0, 4)}\n${value.slice(4, 8)}` : value,
        rich: { end: { color: "#18202f", fontWeight: 600, fontSize: 11, lineHeight: 15 } },
      },
    },
    yAxis: {
      type: "value",
      min: yMin,
      max: yMax,
      show: false,
    },
    series: [
      {
        type: "custom",
        z: 2,
        data: waterfallData.map((item, index) => [index, item.hi]),
        encode: { x: 0, y: 1 },
        renderItem: (params: any, api: any) => {
          const index = params.dataIndex;
          const item = waterfallData[index];
          const slot = api.size([1, 0])[0];
          const width = Math.min(40, slot * 0.5);
          const x = api.coord([index, 0])[0];
          const yTop = api.coord([index, item.hi])[1];
          const yBottom = api.coord([index, Math.max(item.lo, yMin)])[1];
          const height = Math.max(4, yBottom - yTop);
          const radius = Math.min(8, width / 2, height / 2);
          const children: any[] = [];
          if (index < waterfallData.length - 1) {
            const level = api.coord([index, levels[Math.min(index, levels.length - 1)]])[1];
            const nextX = api.coord([index + 1, 0])[0];
            children.push({ type: "line", silent: true, shape: { x1: x + width / 2 + 3, y1: level, x2: nextX - width / 2 - 3, y2: level }, style: { stroke: "#cbd5e1", lineWidth: 1, lineDash: [2, 4] } });
          }
          children.push({ type: "rect", shape: { x: x - width / 2, y: yTop, width, height, r: radius }, style: { fill: barSurface(item.kind), shadowBlur: 8, shadowColor: "rgba(31,42,62,.2)", shadowOffsetY: 3 } });
          children.push({ type: "rect", silent: true, shape: { x: x - width / 2 + 3, y: yTop + 2, width: Math.max(1, width - 6), height: Math.min(height - 4, 10), r: Math.min(6, radius) }, style: { fill: "rgba(255,255,255,.12)" } });
          if (item.kind === "end") {
            children.push({ type: "text", silent: true, style: { x, y: yTop - 24, text: item.hi.toFixed(2), fill: "#18202f", font: "700 14px Microsoft YaHei, sans-serif", align: "center", verticalAlign: "bottom" } });
            children.push({ type: "text", silent: true, style: { x, y: yTop - 9, text: props.displayUnit, fill: "#8a93a3", font: "10px Microsoft YaHei, sans-serif", align: "center", verticalAlign: "bottom" } });
          } else {
            const change = item.change ?? 0;
            const text = `${change >= 0 ? "+" : ""}${change.toFixed(2)}`;
            const labelWidth = text.length * 7.4 + 16;
            children.push({ type: "rect", silent: true, shape: { x: x - labelWidth / 2, y: yTop - 28, width: labelWidth, height: 20, r: 10 }, style: { fill: change >= 0 ? "rgba(181,71,58,.1)" : "rgba(58,106,143,.1)" } });
            children.push({ type: "text", silent: true, style: { x, y: yTop - 18, text, fill: change >= 0 ? "#a63d31" : "#335f80", font: "700 12px Microsoft YaHei, sans-serif", align: "center", verticalAlign: "middle" } });
          }
          return { type: "group", children };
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
          :height="waterfallHeight"
          @click="waterfallClick"
        />
      </div>
      <div class="card sub">
        <div class="sub-head">贡献排名</div>
        <div class="table-wrap">
          <table class="rank">
            <thead>
              <tr>
                <th class="rk">序号</th>
                <th>
                  <button class="th-button" @click="emit('sortBy', 'name')">
                    {{ dimension === "region" ? "地区" : dimension === "sector" ? "行业" : "产业" }}
                    <span>{{ sortMark("name") }}</span>
                  </button>
                </th>
                <th class="bar-col">
                  <button class="th-button" @click="emit('sortBy', 'pp')">
                    拉动百分点（pp）<span>{{ sortMark("pp") }}</span>
                  </button>
                </th>
                <th class="num">
                  <button class="th-button" @click="emit('sortBy', 'change')">
                    变化量 <span>{{ sortMark("change") }}</span>
                  </button>
                </th>
                <th class="num">
                  <button class="th-button" @click="emit('sortBy', 'share')">
                    贡献率 <span>{{ sortMark("share") }}</span>
                  </button>
                </th>
                <th class="num">
                  <button class="th-button" @click="emit('sortBy', 'diff')">
                    较上期 <span>{{ sortMark("diff") }}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(item, index) in visibleItems"
                :key="item.code"
                @click="emit('selectData', item)"
              >
                <td class="rk">{{ String(index + 1).padStart(2, "0") }}</td>
                <td class="name">{{ item.name }}</td>
                <td class="bar-col">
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
                  ><em :class="toneClass(item.contribution_pp)">{{ fmtOptional(item.contribution_pp) }}</em>
                </td>
                <td class="num">{{ fmt((item.change_value ?? 0) / displayScale) }}</td>
                <td class="num">
                  {{
                    item.contribution_rate == null
                      ? "—"
                      : item.contribution_rate.toFixed(1) + "%"
                  }}
                </td>
                <td class="num" :class="toneClass(item.contribution_change_pp)">{{ fmtOptional(item.contribution_change_pp) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td class="rk"></td>
                <td>合计</td>
                <td class="bar-col" :class="toneClass(growthRate)">{{ fmtOptional(growthRate) }}</td>
                <td class="num">{{ fmt(totalChange / displayScale) }}</td>
                <td class="num">100%</td>
                <td class="num" :class="toneClass(growthDifference)">{{ fmtOptional(growthDifference) }}</td>
                <td class="go"></td>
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
