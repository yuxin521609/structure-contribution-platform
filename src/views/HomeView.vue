<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import * as XLSX from "xlsx";
import {
  getCrossAnalysis,
  getDictionary,
  getOverviewAnalysis,
  getTrendAnalysis,
  importDataset,
  type AnalysisResponse,
  type CrossResponse,
  type DictionaryItem,
  type Dimension as ApiDimension,
  type Granularity,
  type Metric,
  type CompareMode,
} from "../api/analysis";
import BreakdownCard from "../components/BreakdownCard.vue";
import TrendSection from "../components/TrendSection.vue";
import CrossSection from "../components/CrossSection.vue";
import AnswerSummary from "../components/AnswerSummary.vue";
import DimensionOverview from "../components/DimensionOverview.vue";
import DiffSection from "../components/DiffSection.vue";

type Dimension = "industry" | "sector" | "region";
type SortKey = "pp" | "change" | "share" | "diff" | "name";
const metric = ref<Metric>("energy");
const province = ref("national");
const city = ref("all");
const scope = ref("all");
const grain = ref("month");
const compare = ref("yoy");
const appliedCompare = ref<CompareMode>("yoy");
const initialYesterday = new Date();
initialYesterday.setHours(0, 0, 0, 0);
initialYesterday.setDate(initialYesterday.getDate() - 1);
const initialYesterdayIso = `${initialYesterday.getFullYear()}-${String(initialYesterday.getMonth() + 1).padStart(2, "0")}-${String(initialYesterday.getDate()).padStart(2, "0")}`;
const initialMonthIso = `${initialYesterday.getFullYear()}-${String(initialYesterday.getMonth() + 1).padStart(2, "0")}-01`;
const initialCustomCompareDate = new Date(initialYesterday);
const initialCustomDay = initialCustomCompareDate.getDate();
initialCustomCompareDate.setDate(1);
initialCustomCompareDate.setFullYear(initialCustomCompareDate.getFullYear() - 1);
const initialCustomLastDay = new Date(
  initialCustomCompareDate.getFullYear(),
  initialCustomCompareDate.getMonth() + 1,
  0,
).getDate();
initialCustomCompareDate.setDate(Math.min(initialCustomDay, initialCustomLastDay));
const initialCustomCompareIso = `${initialCustomCompareDate.getFullYear()}-${String(initialCustomCompareDate.getMonth() + 1).padStart(2, "0")}-${String(initialCustomCompareDate.getDate()).padStart(2, "0")}`;
const period = ref(initialMonthIso);
const rangeEnd = ref(initialYesterdayIso);
const customCompare = ref(initialCustomCompareIso);
const customCompareEnd = ref(initialCustomCompareIso);
const maxSelectableDate = initialYesterdayIso;
const dimension = ref<Dimension>("industry");
const dirty = ref(true);
const toast = ref("");
const drawerOpen = ref(false);
const tableExpanded = ref(false);
const sortKey = ref<SortKey>("pp");
const sortDesc = ref(true);
const sourceName = ref("示意数据");
const scopeOpen = ref(false);
const fileInput = ref<HTMLInputElement>();
const loading = ref(false);
const overviewLoading = ref(false);
const trendLoading = ref(false);
const crossLoading = ref(false);
const errorMessage = ref("");
const analysisResult = ref<AnalysisResponse | null>(null);
const analysisResults = ref<Partial<Record<Dimension, AnalysisResponse>>>({});
const trendResults = ref<AnalysisResponse[]>([]);
const crossResult = ref<CrossResponse | null>(null);
const crossHoverName = ref<string | null>(null);
const appliedMetric = ref<Metric>("energy");
const appliedProvince = ref("national");
const appliedCity = ref("all");
const appliedScope = ref("all");
const regionItems = ref<DictionaryItem[]>([]);
const industryItems = ref<DictionaryItem[]>([]);
const cityItems = ref<DictionaryItem[]>([]);
type ToastType = "info" | "success" | "error";
const toastType = ref<ToastType>("info");
let toastTimer: number | undefined;
let applyDebounceTimer: number | undefined;
let requestVersion = 0;
let cachedFilterKey = "";

const provinceOptions = computed(() =>
  regionItems.value
    .filter(
      (item) =>
        ["province", "operating_area"].includes(item.region_type as string) &&
        item.region_name,
    )
    .map((item) => item.region_name as string),
);
const displayRows = (
  rows: AnalysisResponse["rows"] | undefined,
  dictionary: DictionaryItem[],
) =>
  (rows ?? []).map((row) => {
    const item = dictionary.find(
      (candidate) =>
        String(candidate.industry_code || candidate.region_code || candidate.code) ===
        row.code,
    );
    const name = String(item?.industry_name || item?.region_name || row.name);
    return {
      ...row,
      name: item?.industry_name ? cleanIndustryName(name) : name,
    };
  });
const industries = computed(() =>
  displayRows(analysisResults.value.industry?.rows, industryItems.value).sort((a, b) => Math.abs(b.contribution_pp ?? 0) - Math.abs(a.contribution_pp ?? 0)),
);
const sectors = computed(() =>
  displayRows(analysisResults.value.sector?.rows, industryItems.value).sort((a, b) => Math.abs(b.contribution_pp ?? 0) - Math.abs(a.contribution_pp ?? 0)),
);
const regions = computed(() =>
  displayRows(analysisResults.value.region?.rows, regionItems.value).sort((a, b) => Math.abs(b.contribution_pp ?? 0) - Math.abs(a.contribution_pp ?? 0)),
);
const items = computed(() =>
  dimension.value === "region"
    ? regions.value
    : dimension.value === "sector"
      ? sectors.value
      : industries.value,
);
const insightRows = computed(() =>
  displayRows(
    analysisResult.value?.rows,
    dimension.value === "region" ? regionItems.value : industryItems.value,
  ).map((row) =>
    row.code === "IND_006" ? { ...row, name: "城乡居民生活用电" } : row,
  ),
);
const insightDimensionLabel = computed(() =>
  dimension.value === "region" ? "地区" : dimension.value === "sector" ? "行业" : "产业",
);
const sortValue = (item: AnalysisResponse["rows"][number]) => {
  if (sortKey.value === "name") return item.name;
  if (sortKey.value === "change") return item.change_value ?? 0;
  if (sortKey.value === "share")
    return item.contribution_rate ?? Number.NEGATIVE_INFINITY;
  if (sortKey.value === "diff")
    return item.contribution_change_pp ?? Number.NEGATIVE_INFINITY;
  return item.contribution_pp ?? Number.NEGATIVE_INFINITY;
};
const sortedItems = computed(() =>
  [...items.value].sort((a, b) => {
    const av = sortValue(a),
      bv = sortValue(b);
    const result =
      typeof av === "string" && typeof bv === "string"
        ? av.localeCompare(bv, "zh-CN")
        : Number(av) - Number(bv);
    return sortDesc.value ? -result : result;
  }),
);
const visibleItems = computed(() =>
  tableExpanded.value ? sortedItems.value : sortedItems.value.slice(0, 10),
);
const maxValue = computed(() =>
  Math.max(...items.value.map((x) => Math.abs(x.contribution_pp ?? 0)), 0.01),
);
const bridgeItems = computed(() => {
  const ranked = [...items.value].sort(
    (a, b) => Math.abs(b.change_value ?? 0) - Math.abs(a.change_value ?? 0),
  );
  const keep = ranked.length > 4 ? ranked.slice(0, 4) : ranked;
  keep.sort((a, b) => (b.change_value ?? 0) - (a.change_value ?? 0));
  if (ranked.length <= keep.length) return keep;
  const rest = ranked.slice(keep.length);
  if (rest.length === 1) return [...keep, rest[0]];
  return [
    ...keep,
    {
      code: "__other",
      name: `其他 ${rest.length} 项`,
      current_value: rest.reduce(
        (sum, row) => sum + (row.current_value ?? 0),
        0,
      ),
      compare_value: rest.reduce(
        (sum, row) => sum + (row.compare_value ?? 0),
        0,
      ),
      change_value: rest.reduce((sum, row) => sum + (row.change_value ?? 0), 0),
      contribution_pp: rest.reduce(
        (sum, row) => sum + (row.contribution_pp ?? 0),
        0,
      ),
      contribution_rate: rest.reduce(
        (sum, row) => sum + (row.contribution_rate ?? 0),
        0,
      ),
      contribution_change_pp: null,
      own_growth_rate: null,
    },
  ];
});
const bridgeModel = computed(() => {
  const start = totalCompare.value;
  const end = totalCurrent.value;
  const changes = bridgeItems.value.map((item) => item.change_value ?? 0);
  const levels = [
    start,
    ...changes.reduce<number[]>(
      (out, change, index) => [...out, (out[out.length - 1] ?? start) + change],
      [],
    ),
    end,
  ];
  const min = Math.min(0, ...levels),
    max = Math.max(...levels),
    span = Math.max(max - min, 1);
  const height = 176;
  const levelStyle = (value: number) => ({
    "--water-bottom": `${Math.max(0, ((value - min) / span) * height)}px`,
  });
  let running = start;
  const steps = bridgeItems.value.map((item) => {
    const change = item.change_value ?? 0;
    const before = running;
    running += change;
    return {
      item,
      before,
      after: running,
      low: Math.min(before, running),
      high: Math.max(before, running),
      height: Math.max(6, (Math.abs(change) / span) * height),
      bottom: levelStyle(Math.min(before, running))["--water-bottom"],
    };
  });
  return {
    start,
    end,
    steps,
    startStyle: levelStyle(start),
    endStyle: levelStyle(end),
    height,
  };
});
const regionLabel = computed(() =>
  province.value === "national"
    ? "国网经营区"
    : province.value + (city.value === "all" ? "" : city.value),
);
const scopeCode = computed(() =>
  scope.value === "all" ? undefined : scope.value,
);
const selectedIndustry = computed(() =>
  industryItems.value.find(
    (item) => String(item.industry_code) === scope.value,
  ),
);
const cleanIndustryName = (value: string) =>
  value
    .replace(/^(?:十一|十二|一|二|三|四|五|六|七|八|九|十)[、.．]\s*/, "")
    .replace(/^B[、.．]\s*/i, "")
    .replace(/^（(?:十一|十二|一|二|三|四|五|六|七|八|九|十)）\s*/, "");
const canShowCross = (
  scopeValue: string,
  provinceValue: string,
  cityValue: string,
) => {
  if (cityValue !== "all") return false;
  const selectedProvince = regionItems.value.find(
    (item) => item.region_name === provinceValue,
  );
  const hasRegionBreakdown =
    provinceValue === "national" ||
    regionItems.value.some(
      (item) =>
        String(item.parent_region_code) === String(selectedProvince?.region_code),
    );
  if (!hasRegionBreakdown) return false;
  if (scopeValue === "all") return true;
  const selected = industryItems.value.find(
    (item) => String(item.industry_code) === scopeValue,
  );
  if (selected?.level_type !== "sector") return false;
  return (
    industryItems.value.filter(
      (item) =>
        item.level_type === "major" &&
        String(item.sector_code) === scopeValue &&
        item.active !== false,
    ).length > 1
  );
};
const crossAllowed = computed(() =>
  canShowCross(appliedScope.value, appliedProvince.value, appliedCity.value),
);
const industryDisplayName = (item: DictionaryItem) =>
  String(item.industry_code) === "IND_006"
    ? "城乡居民生活用电"
    : cleanIndustryName(String(item.industry_name || ""));
const scopeLabel = computed(() =>
  scope.value === "all"
    ? "全社会"
    : selectedIndustry.value
      ? industryDisplayName(selectedIndustry.value)
      : "全社会",
);
const appliedRegionLabel = computed(() =>
  appliedProvince.value === "national"
    ? "国网经营区"
    : appliedProvince.value +
      (appliedCity.value === "all" ? "" : appliedCity.value),
);
const appliedScopeLabel = computed(
  () => {
    const dictionaryName = industryItems.value.find(
      (item) => String(item.industry_code) === appliedScope.value,
    );
    return dictionaryName
      ? industryDisplayName(dictionaryName)
      : ({
      all: "全社会",
      "ind:primary": "第一产业",
      "ind:secondary": "第二产业",
      "ind:tertiary": "第三产业",
      "sec:agri": "农、林、牧、渔业",
      "sec:manufacture": "工业",
      "sec:construction": "建筑业",
      "sec:transport": "交通运输、仓储和邮政业",
      "sec:it": "信息传输、软件和信息技术服务业",
      "sec:resident": "城乡居民生活用电",
      })[appliedScope.value] || "全社会";
  },
);
const appliedMetricLabel = computed(() =>
  appliedMetric.value === "energy" ? "用电量" : "用电负荷",
);
const fmt = (value: number) => `${value >= 0 ? "+" : ""}${value.toFixed(2)}`;
const apiDimension = computed<ApiDimension>(() =>
  dimension.value === "region"
    ? "region"
    : dimension.value === "sector"
      ? "sector"
      : "industry",
);
const apiGranularity = computed(
  () => grain.value,
);
const industrySelectOptions = computed(() =>
  industryItems.value.filter(
    (item) => item.selectable && item.node_type !== "sub_item",
  ),
);
const primaryIndustryOptions = computed(() =>
  industrySelectOptions.value.filter((item) => item.level_type === "sector"),
);
const detailedIndustryOptions = computed(() =>
  industrySelectOptions.value.filter((item) => item.level_type === "major"),
);
function selectScope(code: string) {
  scope.value = code;
  scopeOpen.value = false;
  dirty.value = true;
}
const totalCurrent = computed(() => analysisResult.value?.total_current ?? 0);
const totalCompare = computed(() => analysisResult.value?.total_compare ?? 0);
const totalChange = computed(() => analysisResult.value?.total_change ?? 0);
const displayScale = computed(() =>
  metric.value === "energy" ? 100000000 : 10,
);
const displayUnit = computed(() =>
  metric.value === "energy" ? "亿千瓦时" : "万千瓦",
);
const displayValue = (value: number | null | undefined) =>
  (value ?? 0) / displayScale.value;
const appliedDisplayScale = computed(() =>
  appliedMetric.value === "energy" ? 100000000 : 10,
);
const appliedDisplayUnit = computed(() =>
  appliedMetric.value === "energy" ? "亿千瓦时" : "万千瓦",
);
const roundDisplayValue = (value: number, scale: number) =>
  Number((value / scale).toFixed(2));
const displayedGrowthRate = (
  current: number,
  compare: number,
  scale: number,
) => {
  const currentDisplayed = roundDisplayValue(current, scale);
  const compareDisplayed = roundDisplayValue(compare, scale);
  return compareDisplayed === 0
    ? null
    : ((currentDisplayed - compareDisplayed) / compareDisplayed) * 100;
};
const growthRate = computed(
  () =>
    displayedGrowthRate(
      totalCurrent.value,
      totalCompare.value,
      appliedDisplayScale.value,
    ) ?? 0,
);
const previousGrowthRate = computed(
  () => analysisResult.value?.previous_growth_rate ?? null,
);
const growthDifference = computed(() =>
  previousGrowthRate.value == null
    ? null
    : growthRate.value - previousGrowthRate.value,
);
const appliedDisplayValue = (value: number | null | undefined) =>
  (value ?? 0) / appliedDisplayScale.value;
const dimensionCounts = [4, 11, 27];
const dateFrom = (value: string) => new Date(`${value}T00:00:00`);
const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const demoPeriodOptions = (kind: string) => {
  const out: string[] = [];
  const start = new Date(2021, 0, 1);
  const latest = new Date();
  latest.setHours(0, 0, 0, 0);
  latest.setDate(latest.getDate() - 1);
  const currentMonth = new Date(latest.getFullYear(), latest.getMonth(), 1);
  const currentQuarter = new Date(
    latest.getFullYear(),
    Math.floor(latest.getMonth() / 3) * 3,
    1,
  );
  const currentDekad = new Date(
    latest.getFullYear(),
    latest.getMonth(),
    latest.getDate() <= 10 ? 1 : latest.getDate() <= 20 ? 11 : 21,
  );
  const currentWeek = new Date(latest);
  currentWeek.setDate(
    currentWeek.getDate() - (currentWeek.getDay() || 7) + 1,
  );
  if (kind === "year")
    for (let y = latest.getFullYear(); y >= 2021; y--) out.push(`${y}-01-01`);
  else if (kind === "quarter")
    for (let d = currentQuarter; d >= start; d.setMonth(d.getMonth() - 3))
      out.push(isoDate(d));
  else if (kind === "month")
    for (
      let d = currentMonth;
      d >= start;
      d.setMonth(d.getMonth() - 1)
    )
      out.push(isoDate(d));
  else if (kind === "dekad")
    for (
      let d = currentDekad;
      d >= start;
      d.setDate(d.getDate() - 10)
    )
      out.push(
        isoDate(
          new Date(
            d.getFullYear(),
            d.getMonth(),
            d.getDate() <= 10 ? 1 : d.getDate() <= 20 ? 11 : 21,
          ),
        ),
      );
  else if (kind === "week")
    for (let d = currentWeek; d >= start; d.setDate(d.getDate() - 7))
      out.push(isoDate(d));
  return [...new Set(out)];
};
const periodOptions = computed(() =>
  ["week", "dekad", "month", "quarter", "year"].includes(grain.value)
    ? demoPeriodOptions(grain.value)
    : [],
);
const customCompareOptions = computed(() =>
  periodOptions.value.filter((item) => item < period.value),
);
const quickRanges = [7, 15, 30, 90];
function formatPeriodOption(value: string) {
  const d = dateFrom(value);
  if (grain.value === "month")
    return `${d.getFullYear()}年${d.getMonth() + 1}月`;
  if (grain.value === "quarter")
    return `${d.getFullYear()}年第${Math.floor(d.getMonth() / 3) + 1}季度`;
  if (grain.value === "year") return `${d.getFullYear()}年`;
  if (grain.value === "dekad")
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate() <= 10 ? "上旬" : d.getDate() <= 20 ? "中旬" : "下旬"}`;
  if (grain.value === "week") {
    const end = new Date(d);
    end.setDate(end.getDate() + 6);
    const first = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil(
      ((d.getTime() - first.getTime()) / 86400000 + first.getDay() + 1) / 7,
    );
    return `${d.getFullYear()}年第${week}周（${d.getMonth() + 1}.${d.getDate()}—${end.getMonth() + 1}.${end.getDate()}）`;
  }
  return value.replaceAll("-", ".");
}
const comparePeriodLabel = computed(() =>
  formatComparePreview(compare.value),
);
const formatPeriodRange = (start?: string, end?: string) => {
  if (!start || !end) return "数据不足";
  if (["year", "quarter", "month", "dekad"].includes(grain.value))
    return formatPeriodOption(start);
  if (grain.value === "week") return formatPeriodOption(start);
  if (start === end) return start.replaceAll("-", ".");
  const from = start.replaceAll("-", ".");
  const to = end.replaceAll("-", ".");
  const days =
    Math.round(
      (Date.parse(`${end}T00:00:00`) - Date.parse(`${start}T00:00:00`)) /
        86400000,
    ) + 1;
  return `${from}—${to}（${days}天）`;
};
const appliedComparePeriodLabel = computed(() =>
  formatPeriodRange(
    analysisResult.value?.period.compare_start,
    analysisResult.value?.period.compare_end,
  ),
);
const appliedCurrentPeriodLabel = computed(() =>
  formatPeriodRange(
    analysisResult.value?.period.current_start,
    analysisResult.value?.period.current_end,
  ),
);
const appliedPreviousPeriodLabel = computed(() =>
  formatPeriodRange(
    analysisResult.value?.period.previous_start,
    analysisResult.value?.period.previous_end,
  ),
);
const appliedPreviousComparePeriodLabel = computed(() =>
  formatPeriodRange(
    analysisResult.value?.period.previous_compare_start,
    analysisResult.value?.period.previous_compare_end,
  ),
);
const appliedReferenceLabel = computed(() =>
  analysisResult.value?.period.previous_start &&
  analysisResult.value?.period.previous_compare_start
    ? `${formatPeriodRange(analysisResult.value.period.previous_start, analysisResult.value.period.previous_end)} 较 ${formatPeriodRange(analysisResult.value.period.previous_compare_start, analysisResult.value.period.previous_compare_end)}`
    : "数据不足，无法计算上期变化",
);
function shiftCompareAnchor(mode: CompareMode, value: string) {
  if (mode === "mom") return shiftAnchor(value, -1);
  if (grain.value === "week") return shiftAnchor(value, -52);
  return shiftYearAnchor(value);
}
function shiftYearAnchor(value: string) {
  const date = dateFrom(value);
  const month = date.getMonth();
  const day = date.getDate();
  date.setDate(1);
  date.setFullYear(date.getFullYear() - 1);
  date.setMonth(month);
  date.setDate(Math.min(day, new Date(date.getFullYear(), month + 1, 0).getDate()));
  return isoDate(date);
}
function formatComparePreview(mode: CompareMode) {
  if (mode === "custom") {
    if (grain.value === "range") {
      return formatPeriodRange(customCompare.value, customCompareEnd.value);
    }
    return ["day", "hour"].includes(grain.value)
      ? customCompare.value.replaceAll("-", ".")
      : formatPeriodOption(customCompare.value);
  }
  if (grain.value === "year" && mode === "mom") return "不可用";
  if (grain.value === "range") {
    const start = mode === "mom" ? shiftAnchor(period.value, -1) : shiftYearAnchor(period.value);
    const end = mode === "mom" ? shiftAnchor(rangeEnd.value, -1) : shiftYearAnchor(rangeEnd.value);
    return formatPeriodRange(start, end);
  }
  const anchor = shiftCompareAnchor(mode, period.value);
  return ["day", "hour"].includes(grain.value)
    ? anchor.replaceAll("-", ".")
    : formatPeriodOption(anchor);
}
const daysBetween = computed(() => {
  const start = Date.parse(period.value),
    end = Date.parse(rangeEnd.value);
  return Number.isFinite(start) && Number.isFinite(end)
    ? Math.max(1, Math.round((end - start) / 86400000) + 1)
    : 15;
});
function normalizeRangeStart() {
  if (period.value > rangeEnd.value) rangeEnd.value = period.value;
}
function normalizeRangeEnd() {
  if (rangeEnd.value < period.value) period.value = rangeEnd.value;
}
function setQuickRange(days: number) {
  const end = dateFrom(rangeEnd.value);
  if (Number.isNaN(end.getTime())) return;
  end.setDate(end.getDate() - days + 1);
  period.value = isoDate(end);
  dirty.value = true;
}
const trendPoints = computed(() => {
  const responses = [...trendResults.value].sort((a, b) =>
    a.period.current_start.localeCompare(b.period.current_start),
  );
  const latest = responses.at(-1);
  const stableRows = [...(latest?.rows ?? [])]
    .sort(
      (a, b) =>
        Math.abs(b.contribution_pp ?? 0) - Math.abs(a.contribution_pp ?? 0),
    )
    .slice(0, 5);
  const stableCodes = stableRows.map((row) => row.code);
  const stableNames = new Map(
    stableRows.map((row) => [
      row.code,
      latest?.dimension === "region" ? row.name : cleanIndustryName(row.name),
    ]),
  );
  return responses.map((response) => {
    const rowMap = new Map(response.rows.map((row) => [row.code, row]));
    const segments = stableCodes.map((code) => {
      const row = rowMap.get(code);
      return {
        name: stableNames.get(code) ?? row?.name ?? code,
        value: row?.contribution_pp ?? 0,
      };
    });
    const other = response.rows
      .filter((row) => !stableCodes.includes(row.code))
      .reduce((sum, row) => sum + (row.contribution_pp ?? 0), 0);
    if (response.rows.some((row) => !stableCodes.includes(row.code))) {
      segments.push({ name: "其他", value: other });
    }
    return {
      response,
      label: formatTrendLabel(response.period.current_start),
      segments,
    };
  });
});
const trendMax = computed(() =>
  Math.max(
    ...trendPoints.value.flatMap((point) =>
      point.segments.map((segment) => Math.abs(segment.value)),
    ),
    0.01,
  ),
);
const trendLegend = computed(() => [
  ...new Set(
    trendPoints.value.flatMap((point) =>
      point.segments.map((segment) => segment.name),
    ),
  ),
]);
const trendLinePoints = computed(() => {
  const count = Math.max(trendPoints.value.length, 1);
  const maxRate = Math.max(
    10,
    ...trendPoints.value.map((point) =>
      Math.abs(point.response.growth_rate ?? 0),
    ),
  );
  return trendPoints.value
    .map(
      (point, index) =>
        `${(((index + 0.5) / count) * 1000).toFixed(1)},${(132 - ((point.response.growth_rate ?? 0) / maxRate) * 105).toFixed(1)}`,
    )
    .join(" ");
});
const trendEndRate = computed(
  () => trendPoints.value.at(-1)?.response.growth_rate ?? null,
);
const trendCurrentLabel = computed(() =>
  analysisResult.value?.period.current_start
    ? formatTrendLabel(analysisResult.value.period.current_start)
    : "",
);
const trendPreviousLabel = computed(() =>
  analysisResult.value?.period.previous_start
    ? formatTrendLabel(analysisResult.value.period.previous_start)
    : "",
);
const crossColumns = computed(() =>
  (crossResult.value?.columns ?? []).map((column) => ({
    ...column,
    name: cleanIndustryName(column.name),
  })),
);
const crossRows = computed(() => crossResult.value?.rows ?? []);
const crossMax = computed(() =>
  Math.max(
    ...crossRows.value.flatMap((row) =>
      row.cells.map((cell) => Math.abs(cell.value)),
    ),
    0.01,
  ),
);
function formatTrendLabel(value: string) {
  const date = new Date(`${value}T00:00:00`);
  if (grain.value === "year") return `${date.getFullYear()}年`;
  if (grain.value === "quarter")
    return `${date.getFullYear()}年第${Math.floor(date.getMonth() / 3) + 1}季度`;
  if (grain.value === "week") return `${date.getMonth() + 1}/${date.getDate()}`;
  if (grain.value === "dekad")
    return `${date.getMonth() + 1}月${date.getDate() <= 10 ? "上旬" : date.getDate() <= 20 ? "中旬" : "下旬"}`;
  return date.getMonth() === 0
    ? `${date.getFullYear()}年1月`
    : `${date.getMonth() + 1}月`;
}
function shiftAnchor(value: string, offset: number) {
  const date = dateFrom(value);
  if (grain.value === "year") date.setFullYear(date.getFullYear() + offset);
  else if (grain.value === "quarter")
    date.setMonth(date.getMonth() + offset * 3);
  else if (grain.value === "week") date.setDate(date.getDate() + offset * 7);
  else if (grain.value === "dekad") date.setDate(date.getDate() + offset * 10);
  else if (grain.value === "day") date.setDate(date.getDate() + offset);
  else if (grain.value === "range")
    date.setDate(date.getDate() + offset * daysBetween.value);
  else date.setMonth(date.getMonth() + offset);
  return isoDate(date);
}
function notify(text: string, type: ToastType = "info") {
  toast.value = text;
  toastType.value = type;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(
    () => {
      toast.value = "";
      toastType.value = "info";
    },
    type === "error" ? 3200 : 1800,
  );
}
function commitAppliedFilters() {
  appliedMetric.value = metric.value;
  appliedProvince.value = province.value;
  appliedCity.value = city.value;
  appliedScope.value = scope.value;
}
async function changeProvince() {
  city.value = "all";
  cityItems.value = [];
  const selected = regionItems.value.find(
    (item) => item.region_name === province.value,
  );
  if (!selected?.region_code) return;
  try {
    cityItems.value = await getDictionary(
      "regions",
      selected.region_code as string,
    );
    notify(`\u5df2\u52a0\u8f7d${province.value}\u4e0b\u7ea7\u5730\u533a`);
  } catch {
    notify("\u4e0b\u7ea7\u5730\u533a\u52a0\u8f7d\u5931\u8d25", "error");
  }
}
async function apply() {
  if (loading.value) return;
  const filterKey = [
    metric.value,
    province.value,
    city.value,
    scope.value,
    grain.value,
    period.value,
    rangeEnd.value,
    compare.value,
    customCompare.value,
    customCompareEnd.value,
    dimension.value,
  ].join("|");
  if (
    cachedFilterKey === filterKey &&
    analysisResults.value.industry &&
    analysisResults.value.sector &&
    analysisResults.value.region
  ) {
    analysisResult.value =
      analysisResults.value[dimension.value] || analysisResults.value.industry;
    commitAppliedFilters();
    dirty.value = false;
    return;
  }
  const version = ++requestVersion;
  loading.value = true;
  overviewLoading.value = true;
  trendLoading.value = true;
  crossLoading.value = true;
  errorMessage.value = "";
  // 新一轮查询开始后清空旧结果，避免接口失败时继续展示上一轮数据。
  analysisResult.value = null;
  analysisResults.value = {};
  trendResults.value = [];
  crossResult.value = null;
  try {
    const selectedRegion = [...regionItems.value, ...cityItems.value].find(
      (item) =>
        item.region_name ===
        (city.value !== "all" ? city.value : province.value),
    );
    const base = {
      metric: metric.value,
      granularity: apiGranularity.value as Granularity,
      anchor: period.value,
      range_end: grain.value === "range" ? rangeEnd.value : undefined,
      compare_mode: compare.value,
      compare_anchor:
        compare.value === "custom" ? customCompare.value : undefined,
      compare_range_end:
        compare.value === "custom" && grain.value === "range"
          ? customCompareEnd.value
          : undefined,
      region_code: selectedRegion?.region_code as string | undefined,
      industry_code: scopeCode.value,
    };
    const trendCount = ({ day: 14, range: 8, week: 12, dekad: 12, month: 12, quarter: 8, year: 4 } as Record<string, number>)[grain.value] || 12;
    const trendAnchors = Array.from({ length: trendCount }, (_, index) =>
      shiftAnchor(period.value, index - (trendCount - 1)),
    );
    const trendRangeEnds =
      grain.value === "range"
        ? trendAnchors.map((_, index) =>
            shiftAnchor(rangeEnd.value, index - (trendAnchors.length - 1)),
          )
        : undefined;
    const finishModule = (module: "overview" | "trend" | "cross") => {
      if (version !== requestVersion) return;
      if (module === "overview") overviewLoading.value = false;
      if (module === "trend") trendLoading.value = false;
      if (module === "cross") crossLoading.value = false;
    };
    const overviewPromise = getOverviewAnalysis(base)
      .then((overviewResult) => {
        if (version !== requestVersion) return overviewResult;
        analysisResults.value = {
          industry: overviewResult.industry,
          sector: overviewResult.sector,
          region: overviewResult.region,
        };
        analysisResult.value =
          analysisResults.value[dimension.value] || overviewResult.industry;
        return overviewResult;
      })
      .finally(() => finishModule("overview"));
    const trendPromise = getTrendAnalysis({
      ...base,
      dimension: apiDimension.value,
      anchor: trendAnchors,
      range_end: trendRangeEnds,
    })
      .then((trendResult) => {
        if (version === requestVersion) trendResults.value = trendResult.points;
        return trendResult;
      })
      .finally(() => finishModule("trend"));
    const crossPromise = canShowCross(scope.value, province.value, city.value)
      ? getCrossAnalysis({
          ...base,
          anchor: period.value,
          range_end: grain.value === "range" ? rangeEnd.value : undefined,
        })
          .then((crossAnalysisResult) => {
            if (version === requestVersion) crossResult.value = crossAnalysisResult;
            return crossAnalysisResult;
          })
          .finally(() => finishModule("cross"))
      : Promise.resolve(null).then(() => {
          crossResult.value = null;
          crossLoading.value = false;
          return null;
        });
    const [overviewSettled, trendSettled, crossSettled] = await Promise.allSettled([
      overviewPromise,
      trendPromise,
      crossPromise,
    ]);
    if (version !== requestVersion) return;
    const failedModules = [
      overviewSettled.status === "rejected" ? "总览" : "",
      trendSettled.status === "rejected" ? "走势" : "",
      crossSettled.status === "rejected" ? "交叉定位" : "",
    ].filter(Boolean);
    if (failedModules.length > 0) {
      errorMessage.value = `${failedModules.join("、")}加载失败`;
      notify(`${failedModules.join("、")}加载失败，请稍后重试`, "error");
    }
    if (overviewSettled.status === "fulfilled") {
      cachedFilterKey = filterKey;
      appliedCompare.value = compare.value as CompareMode;
      commitAppliedFilters();
      dirty.value = false;
      if (failedModules.length === 0) notify("\u5df2\u52a0\u8f7d\u5206\u6790\u7ed3\u679c");
    } else {
      dirty.value = true;
    }
    if (window.innerWidth < 901) drawerOpen.value = false;
  } catch (error) {
    errorMessage.value =
      error instanceof Error ? error.message : "接口请求失败";
    notify("接口请求失败，请检查后端服务", "error");
  } finally {
    if (version === requestVersion) {
      loading.value = false;
      overviewLoading.value = false;
      trendLoading.value = false;
      crossLoading.value = false;
    }
  }
}
function handleApplyClick() {
  if (applyDebounceTimer !== undefined) return;
  applyDebounceTimer = window.setTimeout(() => {
    applyDebounceTimer = undefined;
  }, 500);
  void apply();
}
function reset() {
  metric.value = "energy";
  province.value = "national";
  city.value = "all";
  scope.value = "all";
  grain.value = "month";
  compare.value = "yoy";
  appliedCompare.value = "yoy";
  period.value = initialMonthIso;
  rangeEnd.value = initialYesterdayIso;
  customCompare.value = initialCustomCompareIso;
  customCompareEnd.value = initialCustomCompareIso;
  dimension.value = "industry";
  dirty.value = true;
  void apply();
}
function selectDimension(next: Dimension) {
  dimension.value = next;
  tableExpanded.value = false;
  window.requestAnimationFrame(() => {
    document.getElementById("breakdownCard")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
  void apply();
}
function selectData(item: { code?: string; name: string; contribution_pp?: number | null }) {
  if (dimension.value === "region") {
    province.value = item.name;
    city.value = "all";
  } else if (item.code) {
    scope.value = item.code;
  }
  notify(`\u5df2切换到${item.name}`);
  void apply();
}
function selectCrossRow(row: { code: string; name: string }) {
  const item = regionItems.value.find(
    (candidate) => String(candidate.region_code || candidate.code) === row.code,
  );
  if (item?.region_type === "city") {
    const parent = regionItems.value.find(
      (candidate) => String(candidate.region_code || candidate.code) === String(item.parent_region_code),
    );
    if (parent) province.value = String(parent.region_name);
    city.value = row.name;
    cityItems.value = regionItems.value.filter(
      (candidate) => String(candidate.parent_region_code) === String(item.parent_region_code),
    );
  } else {
    province.value = row.name;
    city.value = "all";
  }
  void apply();
}
function sortBy(key: SortKey) {
  if (sortKey.value === key) sortDesc.value = !sortDesc.value;
  else {
    sortKey.value = key;
    sortDesc.value = key !== "name";
  }
}
const fmtOptional = (value: number | null | undefined) =>
  value == null ? "—" : fmt(value);
const bridgeLabel = (value: string | undefined) =>
  value ? value.slice(0, 7).replace("-", "年") + "月" : "";
function dictionaryPath(items: DictionaryItem[], code: string, codeKey: string, nameKey: string, parentKey: string) {
  const byCode = new Map(items.map((item) => [String(item[codeKey] ?? ""), item]));
  const names: string[] = [];
  const seen = new Set<string>();
  let current = code;
  while (current && !seen.has(current)) {
    seen.add(current);
    const item = byCode.get(current);
    if (!item) break;
    if (item.region_type !== "nation") names.unshift(String(item[nameKey] ?? ""));
    current = String(item[parentKey] ?? "");
  }
  return names.filter(Boolean).join(" / ");
}
function downloadTemplate() {
  const headers = ["指标类型", "统计日期", "数据频率", "地区", "行业或产业", "时间点", "数值", "单位", "备注"];
  const descriptions = [
    ["指标类型", "是", "用电量 / 用电负荷", "也可填写 energy / load"],
    ["统计日期", "是", "2025-12-01", "日数据填写当天，月度数据填写当月1日"],
    ["数据频率", "是", "日 / 月 / 15分钟", "月度用电量会按自然日分摊；负荷必须填写15分钟"],
    ["地区", "是", "河北 / 石家庄", "优先填写字典中的完整路径，也可填写唯一中文名称或编码"],
    ["行业或产业", "是", "第二产业 / 工业", "优先填写字典中的完整路径，也可填写唯一中文名称或编码"],
    ["时间点", "负荷必填", "19:15", "用电量留空；负荷必须提供每天完整96个15分钟点"],
    ["数值", "是", "1234.56", "非负数字，不带千分位和单位文本"],
    ["单位", "是", "千瓦时（kWh）/ 兆瓦（MW）", "用电量必须千瓦时；用电负荷必须兆瓦"],
    ["备注", "否", "月度补报", "说明信息，不参与计算"],
  ];
  const energyExample = ["用电量", "2025-12-01", "日", "国网经营区", "第二产业 / 工业", "", 1234.56, "千瓦时（kWh）", "用电量示例"];
  const loadExamples = Array.from({ length: 9 }, (_, index) => [
    "用电负荷",
    "2025-12-01",
    "15分钟",
    "国网经营区",
    "第二产业 / 工业",
    `${String(Math.floor(index / 4)).padStart(2, "0")}:${String((index % 4) * 15).padStart(2, "0")}`,
    29120 + index,
    "兆瓦（MW）",
    "负荷示例（正式导入每天需96点）",
  ]);
  const monthlyLoadExample = ["用电负荷", "2025-11-01", "月", "国网经营区", "第二产业 / 工业", "", 29120, "兆瓦（MW）", "月度负荷填写当月最大值，不分摊到每日"];
  const regionDictionary = [
    ["地区路径", "中文名称", "地区编码"],
    ...regionItems.value.map((item) => [
      dictionaryPath(regionItems.value, String(item.region_code ?? ""), "region_code", "region_name", "parent_region_code"),
      String(item.region_name ?? ""),
      String(item.region_code ?? ""),
    ]),
  ];
  const industryDictionary = [
    ["行业路径", "中文名称", "行业编码", "可导入"],
    ...industryItems.value.map((item) => [
      dictionaryPath(industryItems.value, String(item.industry_code ?? ""), "industry_code", "industry_name", "parent_code"),
      String(item.industry_name ?? ""),
      String(item.industry_code ?? ""),
      item.selectable === false ? "否" : "是",
    ]),
  ];
  const book = XLSX.utils.book_new();
  const addSheet = (name: string, rows: unknown[][], widths: number[]) => {
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet["!freeze"] = { xSplit: 0, ySplit: 1 };
    sheet["!autofilter"] = { ref: `A1:${String.fromCharCode(64 + Math.min(widths.length, 26))}${rows.length}` };
    sheet["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, sheet, name);
  };
  addSheet("填写示例", [headers, energyExample, monthlyLoadExample, ...loadExamples], [16, 16, 14, 28, 28, 12, 14, 20, 30]);
  addSheet("导入数据", [headers], [16, 16, 14, 28, 28, 12, 14, 20, 30]);
  addSheet("字段说明", [["字段", "必填", "示例", "说明"], ...descriptions], [18, 12, 32, 76]);
  addSheet("地区字典", regionDictionary, [30, 18, 20]);
  addSheet("行业字典", industryDictionary, [42, 28, 20, 12]);
  XLSX.writeFile(book, "结构贡献分解_数据导入模板.xlsx");
  notify("\u6a21\u677f\u5df2\u4e0b\u8f7d");
}
function importData() {
  fileInput.value?.click();
}
async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const result = await importDataset(file);
    sourceName.value = file.name;
    notify(
      result.status === "SUCCEEDED"
        ? "\u6570\u636e\u5bfc\u5165\u6210\u529f"
        : `\u5bfc\u5165\u7ed3\u679c:${result.status}`,
    );
    await apply();
  } catch {
    notify(
      "\u6570\u636e\u5bfc\u5165\u5931\u8d25,\u6587\u4ef6\u672a\u5199\u5165\u6570\u636e\u5e93",
      "error",
    );
  } finally {
    (event.target as HTMLInputElement).value = "";
  }
}
watch(
  [
    metric,
    province,
    city,
    scope,
    grain,
    compare,
    period,
    rangeEnd,
    customCompare,
    customCompareEnd,
    dimension,
  ],
  () => {
    dirty.value = true;
    tableExpanded.value = false;
  },
);
watch(grain, (next) => {
  if (next === "range") {
    period.value = initialMonthIso;
    rangeEnd.value = initialYesterdayIso;
  } else if (next === "day") period.value = initialYesterdayIso;
  else period.value = periodOptions.value[0] || period.value;
  if (next === "year" && compare.value === "mom") compare.value = "yoy";
  if (compare.value === "custom") {
    customCompare.value =
      next === "day" || next === "range"
        ? shiftAnchor(period.value, -1)
        : customCompareOptions.value[0] || periodOptions.value[1] || initialCustomCompareIso;
    customCompareEnd.value =
      next === "range"
        ? shiftAnchor(rangeEnd.value, -1)
        : customCompare.value;
  }
}, { flush: "sync" });
watch(compare, (next) => {
  if (next === "custom") {
    customCompare.value =
      grain.value === "day" || grain.value === "range"
        ? shiftAnchor(period.value, -1)
        : customCompareOptions.value[0] || periodOptions.value[1] || initialCustomCompareIso;
    customCompareEnd.value =
      grain.value === "range"
        ? shiftAnchor(rangeEnd.value, -1)
        : customCompare.value;
  }
});
watch([period, rangeEnd], () => {
  if (compare.value !== "custom") return;
  if (grain.value === "range") {
    if (customCompare.value >= period.value) {
      customCompare.value = shiftAnchor(period.value, -1);
    }
    if (customCompareEnd.value < customCompare.value) {
      customCompareEnd.value = shiftAnchor(rangeEnd.value, -1);
    }
    return;
  }
  if (customCompare.value >= period.value) {
    customCompare.value =
      grain.value === "day"
        ? shiftAnchor(period.value, -1)
        : customCompareOptions.value[0] || periodOptions.value[1] || period.value;
  }
});
onMounted(async () => {
  try {
    cachedFilterKey = "";
    [regionItems.value, industryItems.value] = await Promise.all([
      getDictionary("regions"),
      getDictionary("industries"),
    ]);
    await apply();
  } catch {
    errorMessage.value =
      "\u65e0\u6cd5\u8fde\u63a5\u672c\u5730\u540e\u7aef,\u8bf7\u786e\u8ba4\u670d\u52a1\u5df2\u542f\u52a8";
    notify(
      "\u65e0\u6cd5\u8fde\u63a5\u540e\u7aef，\u8bf7\u68c0\u67e5\u670d\u52a1",
      "error",
    );
  }
});
</script>

<template>
  <div class="analysis-page">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true"></div>
        <h1>结构贡献分解</h1>
      </div>
      <div class="topbar-actions">
        <span
          class="source-chip"
          :class="{ imported: sourceName !== '示意数据' }"
          ><i></i>{{ sourceName }}</span
        ><button class="tb-btn" @click="downloadTemplate">下载模板</button
        ><button class="tb-btn primary" @click="importData">导入数据</button
        ><button
          class="mobile-menu-btn"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = !drawerOpen"
        >
          筛选</button
        ><input
          ref="fileInput"
          type="file"
          accept=".csv,.xlsx"
          hidden
          @change="onFile"
        />
      </div>
    </header>
    <div
      class="drawer-backdrop"
      :class="{ show: drawerOpen }"
      @click="drawerOpen = false"
    ></div>
    <div class="layout">
      <aside class="remote" :class="{ open: drawerOpen }" aria-label="遥控器">
        <button class="remote-close" @click="drawerOpen = false">×</button>
        <h2>遥控器</h2>
        <div class="field">
          <span class="label">分析指标</span>
          <div class="seg">
            <button
              :class="{ active: metric === 'energy' }"
              @click="metric = 'energy'"
            >
              用电量</button
            ><button
              :class="{ active: metric === 'load' }"
              @click="metric = 'load'"
            >
              用电负荷
            </button>
          </div>
        </div>
        <div class="field">
          <span class="label">地区</span>
          <div class="row2">
            <select v-model="province" @change="changeProvince">
              <option value="national">国网经营区</option>
              <option v-for="item in provinceOptions" :key="item" :value="item">
                {{ item }}
              </option></select
            ><select
              v-model="city"
              :disabled="province === 'national' || cityItems.length === 0"
            >
              <option value="all">
                {{ province === "national" ? "—" : "全部地市" }}
              </option>
              <option
                v-for="item in cityItems"
                :key="String(item.region_code)"
                :value="String(item.region_name)"
              >
                {{ item.region_name }}
              </option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="scope">产业 / 行业范围</label>
          <div class="scope-picker">
            <button
              id="scope"
              type="button"
              class="scope-trigger"
              @click="scopeOpen = !scopeOpen"
            >
              <span>{{ scopeLabel }}</span
              ><b>⌄</b>
            </button>
            <div v-if="scopeOpen" class="scope-menu">
              <button
                type="button"
                class="scope-option scope-all"
                :class="{ selected: scope === 'all' }"
                @click="selectScope('all')"
              >
                全社会
              </button>
              <div class="scope-group">
                <strong>产业</strong
                ><button
                  v-for="item in primaryIndustryOptions"
                  :key="String(item.industry_code)"
                  type="button"
                  class="scope-option"
                  :class="{ selected: scope === String(item.industry_code) }"
                  @click="selectScope(String(item.industry_code))"
                >
                  {{ industryDisplayName(item) }}
                </button>
              </div>
              <div class="scope-group">
                <strong>行业</strong
                ><button
                  v-for="item in detailedIndustryOptions"
                  :key="String(item.industry_code)"
                  type="button"
                  class="scope-option"
                  :class="{ selected: scope === String(item.industry_code) }"
                  @click="selectScope(String(item.industry_code))"
                >
                  {{ industryDisplayName(item) }}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="divider"></div>
        <div class="field">
          <span class="label">统计粒度</span
          ><select v-model="grain">
            <option value="day">日</option>
            <option value="range">多日</option>
            <option value="week">周</option>
            <option value="dekad">旬</option>
            <option value="month">月</option>
            <option value="quarter">季</option>
            <option value="year">年</option>
          </select>
        </div>
        <div class="field">
          <span class="label">统计周期</span
          ><input
            v-if="grain === 'day'"
            v-model="period"
            class="date-input"
            type="date"
            min="2021-01-01"
            :max="maxSelectableDate"
          />
          <div v-else-if="grain === 'range'" class="range-control">
            <div class="row2 range-row">
              <input
                v-model="period"
                class="date-input"
                type="date"
                min="2021-01-01"
                :max="maxSelectableDate"
                @change="normalizeRangeStart"
              /><input
                v-model="rangeEnd"
                class="date-input"
                type="date"
                min="2021-01-01"
                :max="maxSelectableDate"
                @change="normalizeRangeEnd"
              />
            </div>
            <div class="quick">
              <button
                v-for="days in quickRanges"
                :key="days"
                type="button"
                :class="{ active: daysBetween === days }"
                @click="setQuickRange(days)"
              >
                近{{ days }}天</button
              ><span>共 {{ daysBetween }} 天</span>
            </div>
          </div>
          <select v-else v-model="period">
            <option v-for="item in periodOptions" :key="item" :value="item">
              {{ formatPeriodOption(item) }}
            </option>
          </select>
        </div>
        <div class="field">
          <span class="label">对比方式</span>
          <div class="seg compare-seg">
            <button
              :class="{ active: compare === 'yoy' }"
              @click="compare = 'yoy'"
            >
              同比</button
            ><button
              :class="{ active: compare === 'mom' }"
              :disabled="grain === 'year'"
              @click="compare = 'mom'"
            >
              环比</button
            ><button
              :class="{ active: compare === 'custom' }"
              @click="compare = 'custom'"
            >
              自定义
            </button>
          </div>
        </div>
        <div class="field">
          <span class="label">对比周期</span
          ><div v-if="compare === 'custom'" class="compare-custom-wrap">
            <select
              v-if="!['day', 'range'].includes(grain)"
              v-model="customCompare"
              class="compare-period-select"
            >
              <option
                v-for="item in customCompareOptions"
                :key="item"
                :value="item"
              >
                {{ formatPeriodOption(item) }}
              </option>
            </select>
            <input
              v-else
              v-model="customCompare"
              class="date-input compare-date-input"
              type="date"
              min="2021-01-01"
              :max="maxSelectableDate"
            />
            <input
              v-if="grain === 'range'"
              v-model="customCompareEnd"
              class="date-input compare-date-input"
              type="date"
              :min="customCompare"
              :max="maxSelectableDate"
            />
            <div class="compare-period-detail">
              {{ dirty ? comparePeriodLabel : appliedComparePeriodLabel }}
            </div>
          </div>
          <div v-else class="readout">
            {{ dirty ? comparePeriodLabel : appliedComparePeriodLabel }}
          </div>
        </div>
        <div v-if="analysisResult?.period" class="ref-note compare-reference-note">
          <b>上期参照</b>
          <span>{{ appliedReferenceLabel }}</span>
        </div>
        <div v-if="dirty" class="pending-note">
          条件已修改，点击“拆解分析”后生效
        </div>
        <div class="actions">
          <button
            class="btn primary"
            :class="{ pulse: dirty }"
            :disabled="loading"
            @click="handleApplyClick"
          >
            拆解分析</button
          ><button class="btn" :disabled="loading" @click="reset">重置</button>
        </div>
      </aside>
      <main class="main">
        <nav class="crumbs">
          <div class="crumb-trail">
            <span class="crumb current">
              {{ appliedRegionLabel }} · {{ appliedScopeLabel }} ·
              {{ appliedMetricLabel }}
            </span>
          </div>
        </nav>
        <section class="module-slot" :aria-busy="overviewLoading">
          <AnswerSummary
            :region-label="appliedRegionLabel"
            :scope-label="appliedScopeLabel"
            :metric-label="appliedMetricLabel"
            :current-start="analysisResult?.period.current_start"
            :current-end="analysisResult?.period.current_end"
            :compare-start="analysisResult?.period.compare_start"
            :compare-end="analysisResult?.period.compare_end"
            :current-period-label="appliedCurrentPeriodLabel"
            :compare-period-label="appliedComparePeriodLabel"
            :previous-period-label="appliedPreviousPeriodLabel"
            :previous-compare-period-label="appliedPreviousComparePeriodLabel"
            :growth-rate="growthRate"
            :previous-growth-rate="previousGrowthRate"
            :growth-difference="growthDifference"
            :total-change="totalChange"
            :unit="appliedDisplayUnit"
            :total-current="totalCurrent"
            :total-compare="totalCompare"
            :display-scale="appliedDisplayScale"
            :compare-label="appliedCompare === 'mom' ? '环比' : appliedCompare === 'custom' ? '较对比期' : '同比'"
            :previous-compare-label="appliedCompare === 'mom' ? '上期环比' : appliedCompare === 'custom' ? '上期较对比期' : '上期同比'"
            :dimension-label="insightDimensionLabel"
            :analysis-rows="insightRows"
          />
          <div v-if="overviewLoading" class="module-mask">
            <span class="module-spinner" aria-hidden="true"></span>
            <span>正在加载总览</span>
          </div>
        </section>
        <section class="module-slot" :aria-busy="overviewLoading">
          <DimensionOverview
            :cards="[
              { title: '产业', list: industries },
              { title: '行业', list: sectors },
              { title: '地区', list: regions },
            ]"
            :dimension="dimension"
            @select-dimension="selectDimension"
            @select-data="selectData"
          />
          <div v-if="overviewLoading" class="module-mask">
            <span class="module-spinner" aria-hidden="true"></span>
            <span>正在加载维度数据</span>
          </div>
        </section>
        <section class="module-slot" :aria-busy="overviewLoading">
          <BreakdownCard
            :dimension="dimension"
            :items="items"
            :visible-items="visibleItems"
            :analysis-result="analysisResult"
            :bridge-model="bridgeModel"
            :total-compare="totalCompare"
            :total-current="totalCurrent"
            :total-change="totalChange"
            :current-period-label="appliedCurrentPeriodLabel"
            :compare-period-label="appliedComparePeriodLabel"
            :display-unit="appliedDisplayUnit"
            :display-scale="appliedDisplayScale"
            :max-value="maxValue"
            :growth-rate="growthRate"
            :growth-difference="growthDifference"
            :table-expanded="tableExpanded"
            :sort-key="sortKey"
            :sort-desc="sortDesc"
            @select-data="selectData"
            @select-dimension="selectDimension"
            @sort-by="sortBy"
            @toggle-expanded="tableExpanded = !tableExpanded"
          />
          <div v-if="overviewLoading" class="module-mask">
            <span class="module-spinner" aria-hidden="true"></span>
            <span>正在加载拆解数据</span>
          </div>
        </section>
        <section class="module-slot" :aria-busy="overviewLoading">
          <DiffSection
            :items="items"
            :growth-rate="growthRate"
            :previous-growth-rate="previousGrowthRate"
            :growth-difference="growthDifference"
            @select="selectData"
          />
          <div v-if="overviewLoading" class="module-mask">
            <span class="module-spinner" aria-hidden="true"></span>
            <span>正在加载差异数据</span>
          </div>
        </section>
        <section class="module-slot" :aria-busy="trendLoading">
          <TrendSection
            :points="trendPoints"
            :max="trendMax"
            :highlight-name="crossHoverName"
            :current-label="trendCurrentLabel"
            :previous-label="trendPreviousLabel"
          />
          <div v-if="trendLoading" class="module-mask">
            <span class="module-spinner" aria-hidden="true"></span>
            <span>正在加载走势</span>
          </div>
        </section>
        <section v-if="crossAllowed" class="module-slot" :aria-busy="crossLoading">
          <CrossSection
            :rows="crossRows"
            :columns="crossColumns"
            :max="crossMax"
            @select="selectCrossRow"
            @hover="crossHoverName = $event?.name ?? null"
          />
          <div v-if="crossLoading" class="module-mask">
            <span class="module-spinner" aria-hidden="true"></span>
            <span>正在加载交叉定位</span>
          </div>
        </section>
      </main>
    </div>
    <div
      v-if="toast"
      class="toast"
      :class="`toast-${toastType}`"
      role="status"
      aria-live="polite"
    >
      {{ toast }}
    </div>
  </div>
</template>

<style>
.seg button.active,
.tabs button.active,
.quick button.active {
  background: #fff !important;
  color: #2f3a4f !important;
  font-weight: 600;
  box-shadow:
    0 1px 4px rgba(15, 23, 42, 0.16),
    inset 0 0 0 1px rgba(47, 58, 79, 0.08);
  position: relative;
  z-index: 1;
}
.table-more {
  display: block;
  width: 100%;
  margin-top: 10px;
  padding: 8px 16px;
  border: 1px solid rgba(47, 58, 79, 0.14);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.82);
  color: #2f3a4f;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
  transition: background 0.15s, border-color 0.15s, box-shadow 0.15s;
}
.table-more:hover {
  border-color: rgba(47, 58, 79, 0.28);
  background: #fff;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.1);
}
table.rank tfoot td:first-child {
  border-top: 0 !important;
}
#breakdownCard table.rank td.bar-col em.pos,
#breakdownCard table.rank tfoot td.pos {
  color: var(--pos);
}
#breakdownCard table.rank td.bar-col em.neg,
#breakdownCard table.rank td.neg,
#breakdownCard table.rank tfoot td.neg {
  color: var(--neg);
}
#breakdownCard table.rank tfoot td.bar-col {
  display: block;
  text-align: right;
}
.module-slot {
  position: relative;
  min-width: 0;
}
.compare-custom-wrap {
  display: grid;
  gap: 7px;
}
.compare-period-select {
  width: 100%;
  min-height: 42px;
  padding: 0 12px;
  border: 1px solid rgba(30, 35, 45, 0.12);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.86);
  color: var(--ink-2);
  font: inherit;
}
.compare-seg button:disabled {
  cursor: not-allowed;
  opacity: 0.42;
}
.pending-note {
  margin-top: -3px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}
.compare-period-detail {
  padding: 8px 12px;
  border: 1px dashed rgba(30, 35, 45, 0.18);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.45);
  color: var(--ink-2);
  font-size: 12px;
  line-height: 1.45;
}
.compare-reference-note {
  margin-top: -5px;
  margin-bottom: 18px;
}
.compare-reference-note b {
  margin-bottom: 4px;
}
.module-mask {
  position: absolute;
  z-index: 20;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 92px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.76);
  color: #566273;
  font-size: 13px;
  pointer-events: all;
  backdrop-filter: blur(2px);
}
.module-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid #d8e0ea;
  border-top-color: #b94c3e;
  border-radius: 50%;
  animation: module-spin 0.75s linear infinite;
}
@keyframes module-spin {
  to {
    transform: rotate(360deg);
  }
}
.btn:disabled {
  cursor: wait;
  opacity: 0.58;
}
.source-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.source-chip i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #9aa3b2;
}
.source-chip.imported i {
  background: #3a8f6a;
}
.source-chip button {
  border: 0;
  background: none;
  cursor: pointer;
  color: var(--muted);
  font-size: 14px;
}
.mobile-menu-btn,
.remote-close,
.drawer-backdrop {
  display: none;
}
.scope-picker {
  position: relative;
}
.scope-trigger {
  width: 100%;
  min-height: 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 1px solid var(--line);
  border-radius: 9px;
  padding: 8px 12px;
  background: #fff;
  color: var(--ink);
  cursor: pointer;
  text-align: left;
  font-size: 13px;
}
.scope-trigger span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.scope-menu {
  position: absolute;
  z-index: 80;
  left: 0;
  right: 0;
  top: calc(100% + 5px);
  max-height: 390px;
  overflow-y: auto;
  padding: 7px;
  border: 1px solid #d9dee8;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 12px 28px rgba(20, 28, 44, 0.18);
}
.scope-option {
  width: 100%;
  display: block;
  border: 0;
  border-radius: 7px;
  padding: 8px 10px;
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
  text-align: left;
  font-size: 13px;
}
.scope-option:hover {
  background: #edf1f8;
  color: var(--accent);
}
#breakdownCard .breakdown-grid {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 28px;
  align-items: stretch;
}
#breakdownCard .table-wrap {
  overflow: visible;
  max-height: none;
}
#breakdownCard table.rank {
  width: 100%;
  min-width: 0;
  table-layout: fixed;
  font-size: 12.5px;
}
#breakdownCard table.rank col.col-rk {
  width: 48px;
}
#breakdownCard table.rank col.col-name {
  width: 21%;
}
#breakdownCard table.rank col.col-pp {
  width: 29%;
}
#breakdownCard table.rank col.col-delta {
  width: 14%;
}
#breakdownCard table.rank col.col-share {
  width: 14%;
}
#breakdownCard table.rank col.col-diff {
  width: 13%;
}
#breakdownCard table.rank col.col-go {
  width: 22px;
}
#breakdownCard table.rank th,
#breakdownCard table.rank td {
  box-sizing: border-box;
  padding: 9px 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#breakdownCard table.rank th {
  height: 46px;
  color: var(--muted);
  font-weight: 500;
  text-align: left;
}
#breakdownCard table.rank th.num,
#breakdownCard table.rank td.num {
  text-align: right;
}
#breakdownCard table.rank th.rk,
#breakdownCard table.rank td.rk {
  color: #b3b9c6;
  text-align: left;
}
#breakdownCard table.rank td.name {
  color: var(--ink-2);
  font-weight: 500;
}
#breakdownCard table.rank tbody tr {
  cursor: pointer;
}
#breakdownCard table.rank tbody tr:hover {
  background: rgba(241, 245, 255, 0.7);
}
#breakdownCard .th-button {
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
}
#breakdownCard .th-button span {
  margin-left: 3px;
  color: #aab2c0;
  font-size: 11px;
}
#breakdownCard .inline-bar {
  display: inline-block;
  width: calc(100% - 52px);
  height: 8px;
  margin-right: 6px;
  border-radius: 4px;
  background: #f1f4f9;
  vertical-align: middle;
}
#breakdownCard .inline-bar i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #dba79d, #b5473a);
}
#breakdownCard table.rank td.bar-col em {
  display: inline-block;
  width: 44px;
  color: var(--pos);
  font-style: normal;
  vertical-align: middle;
}
#breakdownCard table.rank td.go {
  padding-left: 0;
  padding-right: 2px;
  color: #c3c8d2;
  font-size: 18px;
  text-align: right;
}
#breakdownCard table.rank tfoot td {
  padding-top: 13px;
  color: var(--ink);
  font-weight: 600;
  border-top: 1px solid var(--line);
}
#breakdownCard .waterfall-mock {
  min-height: 300px;
  height: 100%;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 24px 12px 20px;
  border-bottom: 1px solid var(--line-2);
  overflow: hidden;
}
#breakdownCard .water-stage {
  flex: 1 1 0;
  min-width: 54px;
  max-width: 92px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  border: 0;
  background: transparent;
  color: var(--ink-2);
  font: inherit;
  cursor: pointer;
}
#breakdownCard .water-stage.water-total {
  cursor: default;
}
#breakdownCard .water-track {
  position: relative;
  width: 100%;
  height: var(--water-height, 176px);
}
#breakdownCard .water-bar {
  position: absolute;
  left: 50%;
  display: block;
  width: min(42px, 72%);
  min-height: 5px;
  transform: translateX(-50%);
  border-radius: 8px;
  background: linear-gradient(180deg, #df9a8e, #b5473a);
}
#breakdownCard .water-bar.endpoint {
  background: linear-gradient(180deg, #72809a, #2f3a4f);
}
#breakdownCard .water-step b {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  color: var(--pos);
  font-size: 14px;
  text-align: center;
}
#breakdownCard .water-stage strong {
  position: absolute;
  left: 0;
  right: 0;
  top: 28px;
  color: var(--ink);
  font-size: 16px;
  text-align: center;
}
#breakdownCard .water-stage span {
  max-width: 92px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink-2);
  font-size: 11px;
  text-align: center;
}
#breakdownCard .water-stage small {
  color: var(--muted);
  font-size: 10px;
}
@media (max-width: 1100px) {
  #breakdownCard .breakdown-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 900px) {
  .mobile-menu-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .remote-close {
    display: inline-flex;
  }
  .drawer-backdrop {
    display: block;
  }
  .remote {
    position: fixed;
    z-index: 45;
    overflow-y: auto;
  }
  .remote.open {
    transform: translateX(0);
  }
}
</style>

<style>
#breakdownCard .inline-bar i.negative {
  background: linear-gradient(90deg, #a8c0d4, #3a6a8f);
}
.trend-chart {
  padding: 20px 24px 24px;
}
.trend-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 0 22px 12px;
}
.trend-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 18px;
  color: #657083;
  font-size: 12px;
}
.trend-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.trend-legend-item > i {
  display: block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
}
.trend-legend-item.total > i {
  width: 11px;
  height: 11px;
  border: 2px solid #35425a;
  background: #fff;
}
.trend-period-tags {
  display: flex;
  gap: 48px;
  padding-right: 36px;
  color: #b5473a;
  font-size: 12px;
}
.trend-period-tags b {
  font-weight: 600;
}
.trend-plot {
  position: relative;
  height: 360px;
  padding: 0 40px 30px 52px;
}
.trend-y-labels {
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 45px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #8a93a3;
  font-size: 11px;
}
.trend-grid-lines {
  position: absolute;
  inset: 12px 20px 45px 52px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}
.trend-grid-lines i {
  display: block;
  border-top: 1px solid #e6e9ee;
}
.trend-columns {
  position: absolute;
  inset: 12px 20px 42px 52px;
  display: flex;
  align-items: flex-end;
  justify-content: space-around;
  gap: 8px;
}
.trend-col {
  position: relative;
  z-index: 2;
  display: flex;
  flex: 1;
  min-width: 48px;
  max-width: 86px;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  border: 0;
  background: transparent;
  color: #8a93a3;
  font-size: 12px;
  cursor: pointer;
}
.trend-col:hover {
  color: #35425a;
}
.trend-stack {
  display: flex;
  height: 250px;
  flex-direction: column-reverse;
  justify-content: flex-start;
  align-items: center;
  gap: 3px;
}
.trend-stack i {
  display: block;
  width: 42px;
  min-height: 4px;
  border-radius: 7px;
  opacity: 0.94;
  box-shadow: 0 1px 2px rgba(24, 32, 47, 0.08);
}
.trend-stack i.negative {
  background: #7294ae !important;
}
.trend-line {
  position: absolute;
  z-index: 3;
  inset: 12px 20px 45px 52px;
  width: calc(100% - 72px);
  height: calc(100% - 57px);
  overflow: visible;
  pointer-events: none;
}
.trend-line text {
  font-family: var(--font);
}
.trend-tooltip {
  position: absolute;
  z-index: 8;
  right: 9%;
  top: 56px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 156px;
  padding: 11px 14px;
  border-radius: 10px;
  background: rgba(38, 45, 57, 0.95);
  color: #fff;
  box-shadow: 0 14px 30px rgba(20, 28, 40, 0.25);
  font-size: 11px;
  pointer-events: none;
}
.trend-tooltip strong {
  font-size: 13px;
  margin-bottom: 3px;
}
.trend-tooltip span {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  color: #b9c2cf;
}
.trend-tooltip b {
  color: #fff;
  font-weight: 600;
}
.heat-mock {
  position: relative;
  display: grid;
  gap: 7px;
  padding: 16px 16px 18px;
  overflow-x: auto;
}
.heat-head,
.heat-row {
  min-width: 720px;
}
.heat-head {
  display: grid;
  grid-template-columns: 90px repeat(var(--cross-cols), minmax(100px, 1fr));
  gap: 7px;
  padding: 0 0 8px;
  color: var(--muted);
  font-size: 12px;
  text-align: center;
}
.heat-head span:first-child {
  text-align: left;
}
.heat-row {
  display: grid;
  grid-template-columns: 90px repeat(var(--cross-cols), minmax(100px, 1fr));
  gap: 7px;
  align-items: center;
  border: 0;
  background: transparent;
  width: 100%;
  cursor: pointer;
}
.heat-row > span {
  color: var(--ink-2);
  font-size: 13px;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.heat-row i {
  border-radius: 9px;
  padding: 11px 7px;
  text-align: center;
  font-style: normal;
  font-size: 13px;
  font-weight: 600;
  transition:
    filter 0.15s,
    transform 0.15s;
}
.heat-row i:hover {
  filter: saturate(1.18) brightness(0.98);
  transform: translateY(-1px);
}
.heat-pos {
  background: #b5473a;
  color: #fff;
}
.heat-neg {
  background: #5f88a6;
  color: #fff;
}
.heat-row:hover > span {
  color: var(--accent);
}
.heat-tooltip {
  position: absolute;
  z-index: 10;
  transform: translateX(-50%);
  min-width: 170px;
  padding: 11px 14px;
  border-radius: 12px;
  background: #29303b;
  color: #fff;
  box-shadow: 0 12px 28px rgba(25, 32, 44, 0.28);
  pointer-events: none;
  font-size: 12px;
}
.heat-tooltip strong {
  display: block;
  margin-bottom: 5px;
  font-size: 13px;
}
.heat-tooltip span {
  color: #aeb8c7;
}
.heat-tooltip b {
  margin-left: 12px;
  color: #9bb8ff;
  font-size: 14px;
}
.heat-legend {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 16px auto 2px;
  color: #8a93a3;
  font-size: 12px;
}
.heat-scale {
  position: relative;
  width: 270px;
  padding-top: 14px;
}
.heat-scale i {
  display: block;
  width: 100%;
  height: 10px;
  border-radius: 99px;
  background: linear-gradient(90deg, #5f88a6 0%, #e9edf1 50%, #b5473a 100%);
}
.heat-scale b {
  position: absolute;
  top: -3px;
  left: 50%;
  transform: translateX(-50%);
  font-weight: 400;
  color: #8a93a3;
}
.heat-scale b::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 18px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
  border: 1px solid #c7cdd5;
  transform: translateX(-50%);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
}
@media (max-width: 700px) {
  .trend-chart {
    padding-left: 8px;
    padding-right: 8px;
    overflow-x: auto;
  }
  .trend-plot {
    min-width: 780px;
  }
  .trend-toolbar {
    min-width: 780px;
  }
  .heat-head,
  .heat-row {
    min-width: 720px;
  }
}

/* 三个维度速览与差异模块 */
.dim-card li {
  display: grid;
  grid-template-columns: 96px 1fr 58px;
  align-items: center;
  gap: 10px;
  padding: 5px 0;
  font-size: 13px;
}
.dim-card li > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink-2);
}
.dim-card li i {
  height: 8px;
  border-radius: 4px;
  background: rgba(30, 35, 45, 0.06);
  overflow: hidden;
}
.dim-card li i b {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #dba79d, #b5473a);
}
.dim-card li strong {
  text-align: right;
}
.diff-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  gap: 22px;
  align-items: stretch;
}
.dumbbell-mock {
  padding: 22px 10px;
}
.dumb-row {
  display: grid;
  grid-template-columns: 150px 1fr 56px;
  align-items: center;
  gap: 14px;
  padding: 13px 0;
  border-bottom: 1px solid var(--line-2);
  font-size: 13px;
}
.dumb-row > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dumb-row i {
  position: relative;
  height: 8px;
  border-radius: 4px;
  background: #f1f4f9;
}
.dumb-row i:before {
  content: "";
  position: absolute;
  left: 28%;
  right: 0;
  top: 3px;
  border-top: 2px solid #d99586;
}
.dumb-row i b {
  position: absolute;
  top: 0;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: #3a6a8f;
  box-shadow: 0 2px 8px rgba(58, 106, 143, 0.25);
}
.dumb-row strong {
  text-align: right;
}
.diff-total {
  padding: 24px 22px;
  border: 1px solid #d7e1eb;
  border-radius: 14px;
  background: #f3f7fa;
}
.diff-total strong {
  display: block;
  font-size: 38px;
  color: #3a6a8f;
}
.diff-total small {
  color: var(--muted);
}
.diff-group {
  padding: 20px 22px;
}
.diff-group ul {
  list-style: none;
  margin: 10px 0 0;
  padding: 0;
}
.diff-group li {
  display: flex;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px dashed var(--line-2);
}
#breakdownCard table.rank td.bar-col {
  overflow: visible !important;
}
#breakdownCard table.rank td.bar-col .inline-bar {
  width: calc(100% - 54px);
  margin-right: 5px;
}
#breakdownCard table.rank td.bar-col em {
  width: 46px;
  overflow: visible;
}
.diff-legend {
  display: flex;
  gap: 22px;
  padding: 8px 10px 18px;
  color: var(--muted);
  font-size: 12px;
}
.diff-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.previous-dot,
.current-dot {
  display: inline-block;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid #b7c5d7;
  box-sizing: border-box;
}
.current-dot {
  background: #3a6a8f;
  border-color: #3a6a8f;
}
.diff-chart .dumbbell-mock {
  padding-top: 0;
}
.diff-chart .dumb-row {
  grid-template-columns: 150px 1fr 58px;
}
.diff-track {
  position: relative !important;
  height: 8px !important;
  background: #f1f4f9 !important;
}
.diff-track .diff-line {
  position: absolute;
  top: 3px;
  height: 2px;
  background: #a9c3d6;
}
.diff-track .previous-dot,
.diff-track .current-dot {
  position: absolute;
  top: -4px;
  width: 18px;
  height: 18px;
  z-index: 2;
}
.diff-track .previous-dot {
  margin-left: -9px;
}
.diff-track .current-dot {
  margin-left: -9px;
}
.diff-side {
  padding: 24px 28px;
}
.diff-total {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 22px 18px;
  border: 1px solid #d5e0eb;
  border-radius: 14px;
  background: #f2f7fa;
}
.diff-total strong {
  font-size: 42px;
  color: #3a6a8f;
  font-weight: 400;
}
.diff-total span {
  color: var(--muted);
}
.diff-total b {
  margin-left: auto;
  padding: 6px 13px;
  border-radius: 20px;
  background: #3a6a8f;
  color: #fff;
  font-weight: 500;
}
.diff-rates {
  padding: 18px 0;
  border-bottom: 1px solid var(--line-2);
}
.diff-rates p {
  display: grid;
  grid-template-columns: 44px 1fr 64px;
  gap: 10px;
  align-items: center;
  margin: 12px 0;
  color: var(--muted);
}
.diff-rates i {
  height: 10px;
  border-radius: 8px;
  background: #f0f2f5;
  overflow: hidden;
}
.diff-rates i b {
  display: block;
  height: 100%;
  border-radius: 8px;
  background: #2f3a4f;
}
.diff-rates .previous-rate b {
  background: repeating-linear-gradient(135deg, #b9c1cc 0 4px, #e0e3e7 4px 8px);
}
.diff-rates strong {
  text-align: right;
  color: var(--ink-2);
}
.diff-group {
  padding: 18px 0 0;
}
.diff-group h4 {
  margin: 12px 0 8px;
  color: var(--ink-2);
  font-size: 13px;
  font-weight: 500;
}
.diff-group p {
  display: flex;
  justify-content: space-between;
  margin: 0;
  padding: 10px 0;
  border-bottom: 1px dashed var(--line-2);
  font-size: 13px;
}
.diff-group .neg {
  color: #3a6a8f;
}
.diff-group b.pos {
  color: var(--pos);
}
.diff-group b.muted,
.diff-rates strong.muted {
  color: var(--muted);
}
.direction {
  margin-top: 14px !important;
  color: var(--ink-2);
}
.diff-total b.muted,
.diff-group .diff-empty {
  background: #eef1f4;
  color: var(--muted);
}
.diff-row .muted,
.dumb-row strong.muted {
  color: var(--muted);
}
.diff-empty {
  padding: 18px 0;
  color: var(--muted);
  font-size: 13px;
}
.diff-chart {
  position: relative;
}
.diff-tooltip {
  position: absolute;
  z-index: 5;
  right: 18%;
  top: 38%;
  min-width: 190px;
  padding: 13px 16px;
  border-radius: 12px;
  background: rgba(35, 39, 47, 0.94);
  color: #fff;
  box-shadow: 0 16px 36px rgba(15, 23, 42, 0.28);
  font-size: 12px;
}
.diff-tooltip strong {
  display: block;
  margin-bottom: 7px;
  font-size: 14px;
}
.diff-tooltip p {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  margin: 4px 0;
  color: #aeb8c7;
}
.diff-tooltip b {
  color: #fff;
  font-weight: 600;
}
.diff-row .muted {
  color: var(--muted);
}
.scope-group {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--line-2);
}
.scope-group strong {
  display: block;
  padding: 6px 10px;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
}
.scope-option.selected {
  background: #edf1f8;
  color: var(--accent);
  font-weight: 600;
}
.scope-all {
  margin-bottom: 2px;
}
</style>
