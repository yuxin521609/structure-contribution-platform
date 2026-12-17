<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import * as echarts from "echarts";
import type { EChartsOption, EChartsType } from "echarts";
const props = defineProps<{ option: EChartsOption; height?: string }>();
const emit = defineEmits<{
  click: [params: any];
  mouseover: [params: any];
  mouseout: [params: any];
}>();
const root = ref<HTMLElement | null>(null);
let chart: EChartsType | null = null;
let observer: ResizeObserver | null = null;
function render() {
  if (chart) chart.setOption(props.option, true);
}
onMounted(() => {
  if (!root.value) return;
  chart = echarts.init(root.value);
  chart.on("click", (params) => emit("click", params));
  chart.on("mouseover", (params) => emit("mouseover", params));
  chart.on("mouseout", (params) => emit("mouseout", params));
  render();
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(root.value);
});
watch(() => props.option, render, { deep: true });
onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
  chart = null;
});
</script>
<template>
  <div
    ref="root"
    class="echart-root"
    :style="{ height: height || '360px' }"
  ></div>
</template>
<style scoped>
.echart-root {
  width: 100%;
  min-width: 0;
}
</style>
