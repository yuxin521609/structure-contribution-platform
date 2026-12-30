<script setup lang="ts">
defineProps<{
  cards: Array<{ title: string; list: any[] }>;
  dimension: string;
}>();
const emit = defineEmits<{
  selectDimension: [dimension: "industry" | "sector" | "region"];
  selectData: [item: any];
}>();
const key = (i: number) =>
  i === 0 ? "industry" : i === 1 ? "sector" : "region";
const fmt = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}`;
const toneClass = (v: number | null | undefined) =>
  v != null && v >= 0.005 ? "pos" : v != null && v <= -0.005 ? "neg" : "muted";
const ratio = (list: any[], value: number | null | undefined) =>
  `${Math.min(100, (Math.abs(value ?? 0) / Math.max(...list.map((item) => Math.abs(item.contribution_pp ?? 0)), 0.01)) * 100)}%`;
const topShare = (list: any[]) => {
  const total = list.reduce(
    (sum, item) => sum + Math.abs(item.contribution_pp ?? 0),
    0,
  );
  if (!total) return "0";
  const top = list
    .slice(0, 3)
    .reduce((sum, item) => sum + Math.abs(item.contribution_pp ?? 0), 0);
  return ((top / total) * 100).toFixed(0);
};
</script>
<template>
  <section class="group">
    <div class="group-head">
      <h3><span class="idx">壹</span>三个维度速览</h3>
    </div>
    <div class="card">
      <div class="dim-overview">
        <article
          v-for="(card, index) in cards"
          :key="card.title"
          class="dim-card"
          :class="{ active: dimension === key(index) }"
          @click="emit('selectDimension', key(index) as any)"
        >
          <header>
            <span>按{{ card.title }}</span
            ><em>{{ card.list.length }} 项</em>
          </header>
          <ol>
            <li
              v-for="item in card.list.slice(0, 3)"
              :key="item.code"
              @click.stop="emit('selectData', item)"
            >
              <span :title="item.name">{{ item.name }}</span
              ><i
                ><b
                  :class="toneClass(item.contribution_pp)"
                  :style="{ width: ratio(card.list, item.contribution_pp) }"
                ></b></i
              ><strong :class="toneClass(item.contribution_pp)">{{ fmt(item.contribution_pp ?? 0) }}</strong>
            </li>
          </ol>
          <footer>
            前三项占全部贡献绝对值的{{ topShare(card.list) }}%
            <span>查看拆解 →</span>
          </footer>
        </article>
      </div>
    </div>
  </section>
</template>
