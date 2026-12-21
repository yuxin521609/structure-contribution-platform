<script setup lang="ts">
import { computed } from "vue";
import type { AnalysisRow } from "../api/analysis";
const props = defineProps<{
  regionLabel: string;
  scopeLabel: string;
  metricLabel: string;
  currentStart?: string;
  currentEnd?: string;
  compareStart?: string;
  compareEnd?: string;
  growthRate: number;
  previousGrowthRate: number | null;
  growthDifference: number | null;
  totalChange: number;
  unit: string;
  totalCurrent: number;
  totalCompare: number;
  displayScale: number;
  compareLabel: string;
  previousCompareLabel: string;
  dimensionLabel: string;
  analysisRows: AnalysisRow[];
}>();
const fmt = (value: number | null) =>
  value == null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
const fmtPp = (value: number | null | undefined) =>
  `${(value ?? 0) >= 0 ? "+" : ""}${(value ?? 0).toFixed(2)}`;
const isUp = computed(() => props.totalChange >= 0);
const sameRows = computed(() =>
  props.analysisRows
    .filter((row) => (isUp.value ? row.change_value > 0 : row.change_value < 0))
    .sort((a, b) => Math.abs(b.contribution_pp ?? 0) - Math.abs(a.contribution_pp ?? 0)),
);
const oppositeRows = computed(() =>
  props.analysisRows
    .filter((row) => (isUp.value ? row.change_value < 0 : row.change_value > 0))
    .sort((a, b) => Math.abs(b.contribution_pp ?? 0) - Math.abs(a.contribution_pp ?? 0)),
);
const differenceRows = computed(() =>
  props.analysisRows
    .filter((row) => row.contribution_change_pp != null)
    .sort(
      (a, b) =>
        Math.abs(b.contribution_change_pp ?? 0) -
        Math.abs(a.contribution_change_pp ?? 0),
    )
    .slice(0, 2),
);
const sameShare = computed(() =>
  sameRows.value
    .slice(0, 2)
    .reduce((sum, row) => sum + (row.contribution_rate ?? 0), 0),
);
const hasReference = computed(
  () => props.previousGrowthRate != null && props.growthDifference != null,
);
const paceText = computed(() => {
  if (props.growthDifference == null) return "";
  if (Math.abs(props.growthDifference) < 0.005) return "持平";
  if (props.growthRate < 0) {
    return props.growthDifference < 0 ? "降幅扩大" : "降幅收窄";
  }
  return props.growthDifference < 0 ? "增幅收窄" : "增幅扩大";
});
</script>
<template>
  <section class="card answer">
    <div class="answer-grid">
      <div>
        <div class="eyebrow">
          {{ currentStart }} — {{ currentEnd }} 较 {{ compareStart }} —
          {{ compareEnd }}
        </div>
        <h2>
          {{ regionLabel }}{{ scopeLabel }}{{ metricLabel }}
          <span class="pos"
            >{{ growthRate >= 0 ? "增长" : "下降" }}
            {{ Math.abs(growthRate).toFixed(2) }}%</span
          >
        </h2>
        <p class="lede">
          {{ growthRate >= 0 ? "增加" : "减少" }}
          {{ (totalChange / displayScale).toFixed(2) }}
          {{ unit }}{{
            growthDifference == null
              ? "。"
              : `，较上期${paceText} ${Math.abs(growthDifference).toFixed(2)} 个百分点。`
          }}
        </p>
        <ul v-if="analysisRows.length" class="insights">
          <li v-if="sameRows.length">
            <span>变在哪儿</span>
            <p>
              从{{ dimensionLabel }}看，
              <template v-for="(row, index) in sameRows.slice(0, 2)" :key="row.code">
                <template v-if="index > 0">、</template
                ><b>{{ row.name }}</b>（{{ fmtPp(row.contribution_pp) }} 个百分点）
              </template>
              是{{ isUp ? "增长" : "下降" }}的主要来源，合计贡献率为
              <b>{{ Math.abs(totalChange) < 1e-9 ? "不适用" : `${sameShare.toFixed(0)}%` }}</b>。
            </p>
          </li>
          <li>
            <span>{{ isUp ? "拖累项" : "对冲项" }}</span>
            <p v-if="oppositeRows.length">
              <template v-for="(row, index) in oppositeRows.slice(0, 2)" :key="row.code">
                <template v-if="index > 0">、</template
                ><b>{{ row.name }}</b>（{{ fmtPp(row.contribution_pp) }} 个百分点）
              </template>
              与总体方向相反，{{ isUp ? "拉低整体增速" : "形成了直接对冲" }}。
            </p>
            <p v-else>
              各{{ dimensionLabel }}均与总体同向变化，没有明显的{{ isUp ? "拖累" : "对冲" }}项。
            </p>
          </li>
          <li v-if="hasReference">
            <span>与上期差异</span>
            <p>
              上期增速为 {{ fmt(previousGrowthRate) }}%，本期{{ paceText }}
              <b>{{ Math.abs(growthDifference).toFixed(2) }} 个百分点</b>；差异主要来自
              <template v-for="(row, index) in differenceRows" :key="row.code">
                <template v-if="index > 0">、</template
                ><b>{{ row.name }}</b>（贡献{{ (row.contribution_change_pp ?? 0) >= 0 ? "增加" : "减少" }}
                {{ Math.abs(row.contribution_change_pp ?? 0).toFixed(2) }} 个百分点）
              </template>。
            </p>
          </li>
        </ul>
        <ul v-else class="insights">
          <li><span>提示</span><p>当前范围已是最小分析单元，可放宽地区或行业范围后继续拆解。</p></li>
        </ul>
      </div>
      <div class="kpis">
        <div class="kpi">
          <span>统计周期</span
          ><strong>{{ (totalCurrent / displayScale).toFixed(2) }}</strong
          ><small>{{ unit }}</small>
        </div>
        <div class="kpi">
          <span>对比周期</span
          ><strong>{{ (totalCompare / displayScale).toFixed(2) }}</strong
          ><small>{{ unit }}</small>
        </div>
        <div class="kpi">
          <span>变化量</span
          ><strong class="pos">{{ fmt(totalChange / displayScale) }}</strong
          ><small>{{ unit }}</small>
        </div>
        <div class="kpi">
          <span>本期增速</span
          ><strong class="pos">{{ fmt(growthRate) }}%</strong
          ><small>{{ compareLabel }}</small>
        </div>
        <div class="kpi">
          <span>上期增速</span><strong>{{ fmt(previousGrowthRate) }}%</strong
          ><small>{{ previousCompareLabel }}</small>
        </div>
        <div class="kpi">
          <span>增速差</span
          ><strong
            :class="
              growthDifference == null
                ? 'muted'
                : growthDifference < 0
                  ? 'neg'
                  : 'pos'
            "
            >{{ fmt(growthDifference) }}</strong
          ><small>百分点</small>
        </div>
      </div>
    </div>
  </section>
</template>
