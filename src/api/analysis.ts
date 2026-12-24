import { http } from "./http";

export type Metric = "energy" | "load";
export type Dimension = "industry" | "sector" | "region";
export type Granularity =
  | "year"
  | "half_year"
  | "quarter"
  | "month"
  | "dekad"
  | "week"
  | "day"
  | "hour"
  | "range";
export type CompareMode = "yoy" | "mom" | "custom";

export interface DictionaryItem {
  [key: string]: unknown;
  code?: string;
  name?: string;
}
export interface PeriodResponse {
  granularity: Granularity;
  hour: number | null;
  current_start: string;
  current_end: string;
  compare_start: string;
  compare_end: string;
  previous_start: string;
  previous_end: string;
  previous_compare_start: string;
  previous_compare_end: string;
}
export interface AnalysisRow {
  code: string;
  name: string;
  current_value: number;
  compare_value: number;
  change_value: number;
  contribution_pp: number | null;
  contribution_rate: number | null;
  own_growth_rate: number | null;
  contribution_change_pp: number | null;
}
export interface AnalysisResponse {
  metric_type: Metric;
  dimension: Dimension;
  period: PeriodResponse;
  total_current: number;
  total_compare: number;
  total_change: number;
  growth_rate: number | null;
  previous_growth_rate: number | null;
  growth_difference_pp: number | null;
  rows: AnalysisRow[];
  notices: string[];
}

export interface TrendResponse {
  metric_type: Metric;
  dimension: Dimension;
  points: AnalysisResponse[];
  notices: string[];
}

export interface OverviewResponse {
  metric_type: Metric;
  period: PeriodResponse;
  industry: AnalysisResponse;
  sector: AnalysisResponse;
  region: AnalysisResponse;
  notices: string[];
}

export interface TrendPoint {
  anchor: string;
  label: string;
  response: AnalysisResponse;
}

export interface CrossCell {
  code: string;
  name: string;
  value: number;
}

export interface CrossRow {
  code: string;
  name: string;
  cells: CrossCell[];
}

export interface CrossResponse {
  metric_type: Metric;
  period: PeriodResponse;
  columns: CrossCell[];
  rows: CrossRow[];
  notices: string[];
}

export async function getDictionary(
  kind: "regions" | "industries" | "metrics",
  parentCode?: string,
) {
  const { data } = await http.get<{ items: DictionaryItem[] }>(
    `/dictionaries/${kind}`,
    { params: parentCode ? { parent_code: parentCode } : undefined },
  );
  return data.items;
}

export async function getAnalysis(params: {
  metric: Metric;
  dimension: Dimension;
  granularity: Granularity;
  anchor: string;
  range_end?: string;
  compare_mode?: CompareMode;
  compare_anchor?: string;
  compare_range_end?: string;
  hour?: number;
  region_code?: string;
  industry_code?: string;
}) {
  const { data } = await http.get<AnalysisResponse>("/analysis", { params });
  return data;
}

export async function getCrossAnalysis(params: {
  metric: Metric;
  granularity: Granularity;
  anchor: string;
  range_end?: string;
  compare_mode?: CompareMode;
  compare_anchor?: string;
  compare_range_end?: string;
  hour?: number;
  region_code?: string;
  industry_code?: string;
}) {
  const { data } = await http.get<CrossResponse>("/analysis/cross", { params });
  return data;
}

export async function getTrendAnalysis(params: {
  metric: Metric;
  dimension: Dimension;
  granularity: Granularity;
  anchor: string[];
  range_end?: string[];
  compare_mode?: CompareMode;
  compare_anchor?: string;
  compare_range_end?: string;
  hour?: number;
  region_code?: string;
  industry_code?: string;
}) {
  const { data } = await http.get<TrendResponse>("/analysis/trend", {
    params,
    paramsSerializer: { indexes: null },
  });
  return data;
}

export async function getOverviewAnalysis(params: {
  metric: Metric;
  granularity: Granularity;
  anchor: string;
  range_end?: string;
  compare_mode?: CompareMode;
  compare_anchor?: string;
  compare_range_end?: string;
  hour?: number;
  region_code?: string;
  industry_code?: string;
}) {
  const { data } = await http.get<OverviewResponse>("/analysis/overview", {
    params,
  });
  return data;
}

export async function importDataset(file: File, operatorId?: string) {
  const form = new FormData();
  form.append("file", file);
  const importApiKey = import.meta.env.VITE_IMPORT_API_KEY;
  const { data } = await http.post("/dataset/import", form, {
    params: { operator_id: operatorId },
    headers: {
      "Content-Type": "multipart/form-data",
      ...(importApiKey ? { "X-Import-Key": importApiKey } : {}),
    },
  });
  return data;
}
