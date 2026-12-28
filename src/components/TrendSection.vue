<script setup lang="ts">
import { computed } from "vue";
import EChart from "./EChart.vue";
type Segment = { name: string; value: number };
type Point = {
  label: string;
  response: { growth_rate?: number | null };
  segments: Segment[];
};
const props = defineProps<{
  points: Point[];
  max: number;
  highlightName?: string | null;
  currentLabel?: string;
  previousLabel?: string;
}>();
const legend = computed(() => [
  ...new Set(
    props.points.flatMap((point) =>
      point.segments.map((segment) => segment.name),
    ),
  ),
]);
const colors = [
  "#35425a",
  "#ba5a4b",
  "#6e9996",
  "#9aa6b6",
  "#c9ced5",
  "#d6a296",
];
const color = (name: string, index: number) =>
  name === "其他"
    ? colors[4]
    : colors[
        (legend.value.indexOf(name) >= 0 ? legend.value.indexOf(name) : index) %
          colors.length
      ];
const lineScale = computed(() =>
  Math.max(
    10,
    ...props.points.map((point) => Math.abs(point.response.growth_rate ?? 0)),
  ),
);
const option = computed(() => {
  const labels = props.points.map((point) => point.label);
  const barExtent = Math.max(
    ...props.points.map((point) => {
      const positive = point.segments
        .filter((segment) => segment.value > 0)
        .reduce((sum, segment) => sum + segment.value, 0);
      const negative = point.segments
        .filter((segment) => segment.value < 0)
        .reduce((sum, segment) => sum + segment.value, 0);
      return Math.max(Math.abs(positive), Math.abs(negative));
    }),
    props.max,
    0.01,
  );
  const tickBase = 10 ** Math.floor(Math.log10(barExtent / 5));
  const tick =
    [1, 2, 5, 10]
      .map((factor) => factor * tickBase)
      .find((value) => value >= barExtent / 5) ?? barExtent;
  const bound = Math.max(tick, Math.ceil(barExtent / tick) * tick);
  const barSeries = legend.value.map((name, index) => ({
    name,
    type: "bar" as const,
    stack: "contribution",
    barMaxWidth: 18,
    barCategoryGap: "52%",
    itemStyle: { color: color(name, index), borderRadius: 6, opacity: props.highlightName ? (name === props.highlightName ? 1 : 0.22) : 1 },
    emphasis: { focus: "series" as const },
    data: props.points.map(
      (point) =>
        point.segments.find((segment) => segment.name === name)?.value ?? 0,
    ),
  }));
  return {
    animationDuration: 380,
    color: legend.value.map((name, index) => color(name, index)),
    grid: { left: 48, right: 76, top: 62, bottom: 38, containLabel: true },
    legend: {
      top: 8,
      left: 28,
      right: 90,
      itemWidth: 9,
      itemHeight: 9,
      itemGap: 18,
      textStyle: { color: "#657083", fontSize: 12 },
      data: [...legend.value, "总增速"],
    },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "line", snap: true },
      backgroundColor: "rgba(38,45,57,.95)",
      borderWidth: 0,
      textStyle: { color: "#fff", fontSize: 12 },
      formatter: (params: any[]) => {
        const point = props.points[params[0]?.dataIndex];
        if (!point) return "";
        const rows = point.segments
          .map(
            (segment) =>
              `<div>${segment.name}<b style="float:right;margin-left:20px">${segment.value >= 0 ? "+" : ""}${segment.value.toFixed(2)} pp</b></div>`,
          )
          .join("");
        return `<strong>${point.label}</strong>${rows}<div>总增速<b style="float:right;margin-left:20px">${(point.response.growth_rate ?? 0) >= 0 ? "+" : ""}${(point.response.growth_rate ?? 0).toFixed(2)}%</b></div>`;
      },
    },
    xAxis: {
      type: "category" as const,
      data: labels,
      axisLine: { lineStyle: { color: "#e6e9ee" } },
      axisTick: { show: false },
      axisLabel: { color: "#8a93a3", fontSize: 12 },
    },
    yAxis: [
      {
        type: "value" as const,
         min: -bound,
         max: bound,
         interval: tick,
        splitLine: { lineStyle: { color: "#e6e9ee" } },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#8a93a3", fontSize: 11 },
      },
      {
        type: "value" as const,
        min: -lineScale.value,
        max: lineScale.value,
        show: false,
      },
    ],
    series: [
      ...barSeries,
      {
        name: "总增速",
        type: "line" as const,
        yAxisIndex: 1,
        smooth: true,
        symbol: "none",
        lineStyle: { color: "#202633", width: 2.6 },
        data: props.points.map((point) => point.response.growth_rate ?? 0),
        markLine: {
          symbol: ["none", "none"],
          silent: true,
          lineStyle: { color: "#aab4c4", type: "dashed", width: 1 },
          label: {
            show: true,
            color: "#657083",
            fontSize: 10,
            formatter: (params: { name?: string }) => params.name ?? "",
          },
          data: [
            props.previousLabel
              ? { xAxis: props.previousLabel, name: "上期参照" }
              : undefined,
            props.currentLabel
              ? { xAxis: props.currentLabel, name: "统计周期" }
              : undefined,
          ].filter(Boolean),
        },
        markPoint: props.points.length
          ? {
              symbol: "circle",
              symbolSize: 7,
              itemStyle: { color: "#202633" },
              label: {
                show: true,
                position: "right",
                color: "#35425a",
                fontWeight: 600,
                formatter: ({ value }: { value?: number | string }) => {
                  const rate = Number(value);
                  return Number.isFinite(rate)
                    ? `${rate >= 0 ? "+" : ""}${rate.toFixed(2)}%`
                    : "—";
                },
              },
              data: [
                {
                  value: props.points.at(-1)?.response.growth_rate ?? 0,
                  coord: [
                    labels.at(-1),
                    props.points.at(-1)?.response.growth_rate ?? 0,
                  ],
                },
              ],
            }
          : undefined,
      },
    ],
  };
});
</script>
<template>
  <section class="group">
    <div class="group-head">
      <h3><span class="idx">肆</span>贡献走势</h3>
    </div>
    <div class="card">
      <div v-if="!points.length" class="module-empty">
        当前接口未返回走势数据
      </div>
      <EChart v-else :option="option" height="390px" />
    </div>
  </section>
</template>
