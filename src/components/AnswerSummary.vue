<script setup lang="ts">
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
}>();
const fmt = (value: number | null) =>
  value == null ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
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
          {{ unit }}，较上期增速{{
            growthDifference != null && growthDifference >= 0 ? "扩大" : "放缓"
          }}
          {{
            growthDifference == null
              ? "—"
              : Math.abs(growthDifference).toFixed(2)
          }}
          个百分点。
        </p>
        <ul class="insights">
          <li>
            <span>变在哪儿</span>
            <p>当前分析结果已加载。</p>
          </li>
          <li>
            <span>拖累项</span>
            <p>各分项与总体同向变化，没有明显的拖累项。</p>
          </li>
          <li>
            <span>与上期差异</span>
            <p>
              上期增速为
              {{ fmt(previousGrowthRate) }}%，本期增速差为
              {{ fmt(growthDifference) }}
              个百分点。
            </p>
          </li>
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
              growthDifference != null && growthDifference < 0 ? 'neg' : 'pos'
            "
            >{{ fmt(growthDifference) }}</strong
          ><small>百分点</small>
        </div>
      </div>
    </div>
  </section>
</template>
