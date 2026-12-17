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
let mounted = false;
function render() {
  if (chart) chart.setOption(props.option, true);
}
onMounted(() => {
  if (!root.value) return;
  mounted = true;
  chart = echarts.init(root.value);
  chart.on("click", (params) => { if (mounted) emit("click", params); });
  chart.on("mouseover", (params) => { if (mounted) emit("mouseover", params); });
  chart.on("mouseout", (params) => { if (mounted) emit("mouseout", params); });
  render();
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(root.value);
});
watch(() => props.option, render, { deep: true });
onBeforeUnmount(() => {
  mounted = false;
  observer?.disconnect();
  chart?.off("click");
  chart?.off("mouseover");
  chart?.off("mouseout");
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
