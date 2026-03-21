'use client';

/**
 * OpenUI Renderer - Production BI Visualization Component
 *
 * Renders AI agent responses with professional data visualizations.
 * Accepts both Plotly-format data (from Python backend) and Recharts-format data,
 * automatically detecting and converting as needed.
 *
 * Supported visualization types from backend:
 *   bar, line, pie, donut, area, scatter, histogram, heatmap, treemap,
 *   kpi, metric, dashboard, table, card, list, timeline, status
 */

import { useState, useMemo, useCallback, type ReactNode } from 'react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ScatterChart, Scatter,
} from 'recharts';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  TrendingUp, TrendingDown, Activity, DollarSign, Users,
  ShoppingCart, Download, Share2, ChevronDown, ChevronUp,
  Table as TableIcon, BarChart3, PieChart as PieChartIcon,
  Mail, FileText, Calendar, Clock, Folder,
  AlertCircle, CheckCircle, XCircle, Info,
  RefreshCw, ExternalLink, Copy, Check, ChevronRight,
  Layers, Grid3X3,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Chart types the backend may send */
type BackendChartType =
  | 'bar' | 'line' | 'pie' | 'area' | 'scatter'
  | 'donut' | 'histogram' | 'heatmap' | 'treemap' | 'radar';

/** All visualization types the backend may send */
type BackendVizType =
  | BackendChartType
  | 'chart' | 'kpi' | 'metric' | 'dashboard'
  | 'table' | 'card' | 'list' | 'timeline' | 'status';

/** A single Plotly trace as emitted by the Python visualization tool */
interface PlotlyTrace {
  type: string;
  x?: (string | number)[];
  y?: (string | number)[];
  z?: (number | null)[][];
  labels?: string[];
  values?: number[];
  parents?: string[];
  name?: string;
  mode?: string;
  fill?: string;
  hole?: number;
  marker?: { color?: string | string[]; colors?: string[]; size?: number; opacity?: number };
  line?: { color?: string; width?: number };
  fillcolor?: string;
  colorscale?: [number, string][];
}

interface PlotlyLayout {
  title?: { text?: string; font?: { color?: string } } | string;
  xaxis?: { title?: string };
  yaxis?: { title?: string };
  showlegend?: boolean;
  [key: string]: unknown;
}

interface PlotlyConfig {
  data: PlotlyTrace[];
  layout?: PlotlyLayout;
}

/** Recharts-style flat data row */
interface RechartsRow {
  [key: string]: string | number;
}

interface ChartConfig {
  title?: string;
  chartType?: BackendChartType;
  xKey?: string;
  yKey?: string;
  yKeys?: string[];
  colors?: string[];
  height?: number;
  showLegend?: boolean;
  stacked?: boolean;
}

interface TableData {
  title?: string;
  headers: string[];
  rows: (string | number)[][];
  sortable?: boolean;
  row_count?: number;
}

interface KpiData {
  title: string;
  value: string | number;
  change?: number | string;
  trend?: 'up' | 'down' | 'stable' | 'neutral';
  trend_color?: string;
  icon?: string;
  description?: string;
}

interface DashboardData {
  title: string;
  layout?: 'grid' | 'rows' | 'columns';
  charts: VisualizationConfig[];
}

interface CardData {
  title: string;
  content: string;
  icon?: string;
  type?: 'info' | 'success' | 'warning' | 'error';
}

interface ListItem {
  label?: string;
  name?: string;
  value?: string | number;
  icon?: string;
}

interface TimelineEntry {
  title: string;
  description?: string;
  date?: string;
  status?: 'completed' | 'active' | 'pending';
}

interface StatusData {
  status: 'success' | 'pending' | 'error' | 'warning';
  message: string;
  details?: string;
}

export interface VisualizationConfig {
  id?: string;
  type: BackendVizType;
  title?: string;
  data?: RechartsRow[] | TableData | KpiData | DashboardData | CardData | StatusData | Record<string, unknown>;
  config?: PlotlyConfig | ChartConfig | Record<string, unknown>;
  // Flat fields from backend (KPI cards, tables, etc.)
  value?: string | number;
  change?: number;
  trend?: string;
  trend_color?: string;
  icon?: string;
  headers?: string[];
  rows?: (string | number)[][];
  sortable?: boolean;
  row_count?: number;
  layout?: string;
  charts?: VisualizationConfig[];
  items?: ListItem[] | string[];
  entries?: TimelineEntry[];
  // Status
  status?: string;
  message?: string;
  details?: string;
  // Card
  content?: string;
  // Nested data access
  created_at?: string;
}

export interface OpenUIRendererProps {
  content: string;
  visualization?: VisualizationConfig | VisualizationConfig[] | null;
  metadata?: {
    source?: string;
    responseType?: string;
  };
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CHART_COLORS = [
  '#9CF35B', // Trigent Green
  '#25C6F7', // Cyan
  '#E93841', // Red
  '#A855F7', // Purple
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#EC4899', // Pink
  '#6366F1', // Indigo
  '#06B6D4', // Teal
  '#F97316', // Orange
];

const TOOLTIP_STYLE = {
  backgroundColor: '#141518',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: '8px',
  padding: '8px 12px',
  boxShadow: '0 4px 24px rgba(0,0,0,0.4)',
};
const TOOLTIP_LABEL_STYLE = { color: '#fff', fontWeight: 600, marginBottom: 4 };
const TOOLTIP_ITEM_STYLE = { color: '#d1d5db' };

const GRID_STROKE = 'rgba(255,255,255,0.06)';
const AXIS_TICK = { fill: '#6b7280', fontSize: 11 };

// ---------------------------------------------------------------------------
// Plotly -> Recharts conversion
// ---------------------------------------------------------------------------

function isPlotlyConfig(obj: unknown): obj is PlotlyConfig {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Record<string, unknown>;
  return Array.isArray(candidate.data) && candidate.data.length > 0 && typeof (candidate.data as PlotlyTrace[])[0]?.type === 'string';
}

interface ConvertedChart {
  chartType: BackendChartType;
  data: RechartsRow[];
  xKey: string;
  yKeys: string[];
  title?: string;
  colors?: string[];
  innerRadius?: number;
  nameKey?: string;
  valueKey?: string;
}

function plotlyToRecharts(plotly: PlotlyConfig, fallbackType?: BackendChartType): ConvertedChart {
  const trace = plotly.data[0];
  const layoutTitle = typeof plotly.layout?.title === 'string'
    ? plotly.layout.title
    : plotly.layout?.title?.text;

  // Determine chart type from trace
  let chartType: BackendChartType = fallbackType ?? 'bar';
  if (trace.type === 'bar') chartType = 'bar';
  else if (trace.type === 'scatter' && trace.mode?.includes('lines') && trace.fill) chartType = 'area';
  else if (trace.type === 'scatter' && trace.mode?.includes('lines')) chartType = 'line';
  else if (trace.type === 'scatter') chartType = 'scatter';
  else if (trace.type === 'pie') chartType = trace.hole && trace.hole > 0 ? 'donut' : 'pie';
  else if (trace.type === 'histogram') chartType = 'histogram';
  else if (trace.type === 'heatmap') chartType = 'heatmap';
  else if (trace.type === 'treemap') chartType = 'treemap';

  const extractColors = (): string[] => {
    if (trace.marker?.colors) return trace.marker.colors;
    if (Array.isArray(trace.marker?.color)) return trace.marker.color as string[];
    if (typeof trace.marker?.color === 'string') return [trace.marker.color];
    if (trace.line?.color) return [trace.line.color];
    return CHART_COLORS;
  };

  // Pie / Donut
  if (chartType === 'pie' || chartType === 'donut') {
    const labels = trace.labels ?? trace.x?.map(String) ?? [];
    const values = trace.values ?? (trace.y as number[]) ?? [];
    const data: RechartsRow[] = labels.map((label, i) => ({
      name: String(label),
      value: typeof values[i] === 'number' ? values[i] : Number(values[i]) || 0,
    }));
    return {
      chartType,
      data,
      xKey: 'name',
      yKeys: ['value'],
      title: layoutTitle,
      colors: extractColors(),
      innerRadius: chartType === 'donut' ? 60 : 0,
      nameKey: 'name',
      valueKey: 'value',
    };
  }

  // Heatmap - convert to a flat list for a table-like rendering (Recharts has no native heatmap)
  if (chartType === 'heatmap') {
    const xs = trace.x?.map(String) ?? [];
    const ys = (trace as unknown as Record<string, unknown>).y_categories as string[] | undefined ?? trace.y?.map(String) ?? [];
    const z = trace.z ?? [];
    const data: RechartsRow[] = [];
    ys.forEach((yVal, yi) => {
      const row: RechartsRow = { name: String(yVal) };
      xs.forEach((xVal, xi) => {
        row[String(xVal)] = z[yi]?.[xi] ?? 0;
      });
      data.push(row);
    });
    return {
      chartType: 'bar',
      data,
      xKey: 'name',
      yKeys: xs,
      title: layoutTitle,
      colors: extractColors(),
    };
  }

  // Treemap - flatten to bar chart (Recharts Treemap needs recharts-treemap)
  if (chartType === 'treemap') {
    const labels = trace.labels ?? trace.x?.map(String) ?? [];
    const values = trace.values ?? (trace.y as number[]) ?? [];
    const data: RechartsRow[] = labels.map((label, i) => ({
      name: String(label),
      value: typeof values[i] === 'number' ? values[i] : Number(values[i]) || 0,
    }));
    return { chartType: 'bar', data, xKey: 'name', yKeys: ['value'], title: layoutTitle, colors: extractColors() };
  }

  // Histogram - use bar chart
  if (chartType === 'histogram') {
    const values = trace.x ?? trace.y ?? [];
    // Bin the data
    const numericValues = values.map(Number).filter(v => !isNaN(v));
    if (numericValues.length === 0) {
      return { chartType: 'bar', data: [], xKey: 'bin', yKeys: ['count'], title: layoutTitle, colors: extractColors() };
    }
    const min = Math.min(...numericValues);
    const max = Math.max(...numericValues);
    const binCount = Math.min(20, Math.max(5, Math.ceil(Math.sqrt(numericValues.length))));
    const binWidth = (max - min) / binCount || 1;
    const bins: RechartsRow[] = [];
    for (let i = 0; i < binCount; i++) {
      const lo = min + i * binWidth;
      const hi = lo + binWidth;
      const count = numericValues.filter(v => v >= lo && (i === binCount - 1 ? v <= hi : v < hi)).length;
      bins.push({ bin: `${lo.toFixed(1)}-${hi.toFixed(1)}`, count });
    }
    return { chartType: 'bar', data: bins, xKey: 'bin', yKeys: ['count'], title: layoutTitle, colors: extractColors() };
  }

  // Bar, Line, Area, Scatter - multi-trace support
  const allTraces = plotly.data;
  const xValues = (allTraces[0].x ?? []).map(String);
  const data: RechartsRow[] = xValues.map((xVal, i) => {
    const row: RechartsRow = { name: xVal };
    allTraces.forEach((t, tIdx) => {
      const key = t.name ?? `series_${tIdx + 1}`;
      const yArr = t.y ?? t.values ?? [];
      row[key] = typeof yArr[i] === 'number' ? yArr[i] : Number(yArr[i]) || 0;
    });
    return row;
  });
  const yKeys = allTraces.map((t, tIdx) => t.name ?? `series_${tIdx + 1}`);

  return { chartType, data, xKey: 'name', yKeys, title: layoutTitle, colors: extractColors() };
}

// ---------------------------------------------------------------------------
// Auto-detect recharts keys
// ---------------------------------------------------------------------------

function detectXKey(data: RechartsRow[]): string {
  if (!data.length) return 'name';
  const keys = Object.keys(data[0]);
  const priority = ['name', 'label', 'date', 'month', 'year', 'category', 'x', 'time', 'day', 'period', 'quarter'];
  for (const p of priority) if (keys.includes(p)) return p;
  for (const k of keys) if (typeof data[0][k] === 'string') return k;
  return keys[0] ?? 'name';
}

function detectYKeys(data: RechartsRow[], xKey: string): string[] {
  if (!data.length) return ['value'];
  return Object.keys(data[0]).filter(k => {
    if (k === xKey) return false;
    const v = data[0][k];
    return typeof v === 'number' || (typeof v === 'string' && !isNaN(Number(v)));
  });
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export function OpenUIRenderer({ content, visualization, metadata }: OpenUIRendererProps) {
  const visualizations = useMemo<VisualizationConfig[]>(() => {
    if (!visualization) return [];
    return Array.isArray(visualization) ? visualization : [visualization];
  }, [visualization]);

  const parsedContent = useMemo(() => analyzeContent(content), [content]);

  return (
    <div className="space-y-4">
      {/* Source badge - only show for Google service sources, not internal routing */}
      {metadata?.source && !['cloud_run', 'direct_api', 'gemini'].includes(metadata.source.toLowerCase()) && (
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          {getSourceIcon(metadata.source)}
          <span className="uppercase tracking-wider font-medium">
            {formatSourceName(metadata.source)}
          </span>
        </div>
      )}

      {/* Auto-detected KPI metrics from content */}
      {parsedContent.metrics.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {parsedContent.metrics.map((m, i) => (
            <KpiCard key={`auto-kpi-${i}`} data={m} />
          ))}
        </div>
      )}

      {/* Explicit visualizations */}
      {visualizations.map((viz, i) => (
        <VisualizationRouter key={viz.id ?? `viz-${i}`} viz={viz} />
      ))}

      {/* Auto-detected charts from JSON blocks */}
      {parsedContent.charts.map((chart, i) => (
        <UnifiedChartRenderer
          key={`auto-chart-${i}`}
          chartType={chart.chartType}
          data={chart.data}
          xKey={chart.xKey}
          yKeys={chart.yKeys}
          title={chart.title}
        />
      ))}

      {/* Auto-detected tables from markdown */}
      {parsedContent.tables.map((table, i) => (
        <SortableTable key={`auto-table-${i}`} headers={table.headers} rows={table.rows} />
      ))}

      {/* Markdown content */}
      {content.trim().length > 0 && (
        <div className="rounded-xl border border-white/[0.06] bg-[#111214] overflow-hidden">
          <div className="p-5">
            <MarkdownRenderer content={content} />
          </div>
        </div>
      )}

      {/* Suggested actions */}
      {parsedContent.suggestedActions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {parsedContent.suggestedActions.map((action, i) => (
            <SuggestedActionButton key={i} label={action.label} icon={action.icon} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Visualization Router - maps backend types to renderers
// ---------------------------------------------------------------------------

function VisualizationRouter({ viz }: { viz: VisualizationConfig }) {
  const vizType = viz.type;

  // Chart types
  const chartTypes: BackendVizType[] = [
    'chart', 'bar', 'line', 'pie', 'area', 'scatter',
    'donut', 'histogram', 'heatmap', 'treemap', 'radar',
  ];

  if (chartTypes.includes(vizType)) {
    return <ChartVisualizationRouter viz={viz} />;
  }

  if (vizType === 'kpi' || vizType === 'metric') {
    return <KpiCard data={normalizeKpiData(viz)} />;
  }

  if (vizType === 'dashboard') {
    return <DashboardLayout viz={viz} />;
  }

  if (vizType === 'table') {
    return <TableVisualizationRouter viz={viz} />;
  }

  if (vizType === 'card') {
    return <InfoCard data={normalizeCardData(viz)} />;
  }

  if (vizType === 'list') {
    return <ListRenderer viz={viz} />;
  }

  if (vizType === 'timeline') {
    return <TimelineRenderer viz={viz} />;
  }

  if (vizType === 'status') {
    return <StatusBadge data={normalizeStatusData(viz)} />;
  }

  // Fallback: render as JSON
  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111214] p-4">
      <pre className="text-xs text-neutral-400 overflow-auto">{JSON.stringify(viz, null, 2)}</pre>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Chart Visualization Router
// ---------------------------------------------------------------------------

function ChartVisualizationRouter({ viz }: { viz: VisualizationConfig }) {
  // Determine the effective chart type
  let chartType: BackendChartType = 'bar';
  if (viz.type === 'chart') {
    const cfg = viz.config as ChartConfig | undefined;
    chartType = cfg?.chartType ?? 'bar';
  } else {
    chartType = viz.type as BackendChartType;
  }

  // Check if we have Plotly-format data in config
  const plotlyFromConfig = viz.config && isPlotlyConfig(viz.config) ? viz.config : null;

  // Check if data itself is Plotly format
  const plotlyFromData = viz.data && isPlotlyConfig(viz.data) ? viz.data as unknown as PlotlyConfig : null;

  const plotlyConfig = plotlyFromConfig ?? plotlyFromData;

  if (plotlyConfig) {
    const converted = plotlyToRecharts(plotlyConfig, chartType);
    return (
      <UnifiedChartRenderer
        chartType={converted.chartType}
        data={converted.data}
        xKey={converted.xKey}
        yKeys={converted.yKeys}
        title={converted.title ?? viz.title}
        colors={converted.colors}
        innerRadius={converted.innerRadius}
      />
    );
  }

  // Recharts-format data
  const rechartsData = (Array.isArray(viz.data) ? viz.data : []) as RechartsRow[];
  const cfg = (viz.config ?? {}) as ChartConfig;
  const xKey = cfg.xKey ?? detectXKey(rechartsData);
  const yKeys = cfg.yKeys ?? (cfg.yKey ? [cfg.yKey] : detectYKeys(rechartsData, xKey));

  return (
    <UnifiedChartRenderer
      chartType={chartType}
      data={rechartsData}
      xKey={xKey}
      yKeys={yKeys}
      title={cfg.title ?? viz.title}
      colors={cfg.colors}
      height={cfg.height}
      showLegend={cfg.showLegend}
      stacked={cfg.stacked}
    />
  );
}

// ---------------------------------------------------------------------------
// Unified Chart Renderer (Recharts)
// ---------------------------------------------------------------------------

interface UnifiedChartProps {
  chartType: BackendChartType;
  data: RechartsRow[];
  xKey: string;
  yKeys: string[];
  title?: string;
  colors?: string[];
  height?: number;
  showLegend?: boolean;
  stacked?: boolean;
  innerRadius?: number;
}

function UnifiedChartRenderer({
  chartType,
  data,
  xKey,
  yKeys,
  title,
  colors = CHART_COLORS,
  height = 320,
  showLegend = true,
  stacked = false,
  innerRadius,
}: UnifiedChartProps) {
  if (!data.length) return null;

  const ChartIcon = chartType === 'pie' || chartType === 'donut' ? PieChartIcon : BarChart3;

  const renderChart = (): ReactNode => {
    switch (chartType) {
      case 'bar':
      case 'histogram':
        return (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
            <XAxis dataKey={xKey} stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <YAxis stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
            {showLegend && yKeys.length > 1 && <Legend wrapperStyle={{ paddingTop: 12 }} />}
            {yKeys.map((key, i) => (
              <Bar
                key={key}
                dataKey={key}
                fill={colors[i % colors.length]}
                radius={[4, 4, 0, 0]}
                stackId={stacked ? 'stack' : undefined}
                maxBarSize={48}
              />
            ))}
          </BarChart>
        );

      case 'line':
        return (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
            <XAxis dataKey={xKey} stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <YAxis stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} />
            {showLegend && yKeys.length > 1 && <Legend wrapperStyle={{ paddingTop: 12 }} />}
            {yKeys.map((key, i) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={colors[i % colors.length]}
                strokeWidth={2}
                dot={{ r: 3, fill: colors[i % colors.length], strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 0 }}
              />
            ))}
          </LineChart>
        );

      case 'area':
        return (
          <AreaChart data={data}>
            <defs>
              {yKeys.map((key, i) => (
                <linearGradient key={key} id={`area-grad-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={colors[i % colors.length]} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={colors[i % colors.length]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
            <XAxis dataKey={xKey} stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <YAxis stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} />
            {showLegend && yKeys.length > 1 && <Legend wrapperStyle={{ paddingTop: 12 }} />}
            {yKeys.map((key, i) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                stroke={colors[i % colors.length]}
                strokeWidth={2}
                fill={`url(#area-grad-${key})`}
                stackId={stacked ? 'stack' : undefined}
              />
            ))}
          </AreaChart>
        );

      case 'pie':
      case 'donut':
        return (
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={chartType === 'donut' ? (innerRadius ?? 60) : 0}
              outerRadius="80%"
              dataKey={yKeys[0] ?? 'value'}
              nameKey={xKey ?? 'name'}
              paddingAngle={2}
              label={({ name, percent }: { name: string; percent: number }) =>
                `${name} ${(percent * 100).toFixed(0)}%`
              }
              labelLine={{ stroke: '#4b5563', strokeWidth: 1 }}
            >
              {data.map((_entry, index) => (
                <Cell key={`cell-${index}`} fill={colors[index % colors.length]} stroke="transparent" />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} />
            {showLegend && <Legend wrapperStyle={{ paddingTop: 12 }} />}
          </PieChart>
        );

      case 'radar':
        return (
          <RadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
            <PolarGrid stroke="rgba(255,255,255,0.08)" />
            <PolarAngleAxis dataKey={xKey} tick={AXIS_TICK} />
            <PolarRadiusAxis tick={{ ...AXIS_TICK, fontSize: 10 }} />
            {yKeys.map((key, i) => (
              <Radar
                key={key}
                name={key}
                dataKey={key}
                stroke={colors[i % colors.length]}
                fill={colors[i % colors.length]}
                fillOpacity={0.2}
              />
            ))}
            {showLegend && <Legend wrapperStyle={{ paddingTop: 12 }} />}
          </RadarChart>
        );

      case 'scatter':
        return (
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} />
            <XAxis dataKey={xKey} stroke="transparent" tick={AXIS_TICK} tickLine={false} name={xKey} />
            <YAxis dataKey={yKeys[0]} stroke="transparent" tick={AXIS_TICK} tickLine={false} name={yKeys[0]} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} cursor={{ strokeDasharray: '3 3', stroke: '#4b5563' }} />
            <Scatter name={title ?? 'Data'} data={data} fill={colors[0]} />
          </ScatterChart>
        );

      default:
        return (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
            <XAxis dataKey={xKey} stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <YAxis stroke="transparent" tick={AXIS_TICK} tickLine={false} />
            <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={TOOLTIP_LABEL_STYLE} itemStyle={TOOLTIP_ITEM_STYLE} />
            {yKeys.map((key, i) => (
              <Bar key={key} dataKey={key} fill={colors[i % colors.length]} radius={[4, 4, 0, 0]} maxBarSize={48} />
            ))}
          </BarChart>
        );
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="rounded-xl border border-white/[0.06] bg-[#111214] overflow-hidden">
        {title && (
          <div className="flex items-center gap-2 px-5 pt-4 pb-1">
            <ChartIcon className="w-4 h-4 text-neutral-500" />
            <h4 className="text-sm font-semibold text-neutral-200">{title}</h4>
          </div>
        )}
        <div className="px-3 py-4">
          <ResponsiveContainer width="100%" height={height}>
            {renderChart() as React.ReactElement}
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// KPI Card
// ---------------------------------------------------------------------------

function normalizeKpiData(viz: VisualizationConfig): KpiData {
  // Backend sends flat fields on the viz object itself
  // Python viz tool uses "label" instead of "title" for KPI cards
  const d = (viz.data ?? {}) as Record<string, unknown>;
  return {
    title: (viz.title ?? d.title ?? d.label ?? 'KPI') as string,
    value: (viz.value ?? d.value ?? '-') as string | number,
    change: (viz.change ?? d.change) as number | undefined,
    trend: (viz.trend ?? d.trend ?? 'neutral') as KpiData['trend'],
    trend_color: (viz.trend_color ?? d.trend_color) as string | undefined,
    icon: (viz.icon ?? d.icon) as string | undefined,
    description: (d.description ?? d.period) as string | undefined,
  };
}

function KpiCard({ data }: { data: KpiData }) {
  const trendNormalized = data.trend === 'stable' ? 'neutral' : data.trend;
  const TrendIcon = trendNormalized === 'up' ? TrendingUp : trendNormalized === 'down' ? TrendingDown : Activity;
  const trendClass =
    trendNormalized === 'up' ? 'text-emerald-400' :
    trendNormalized === 'down' ? 'text-red-400' :
    'text-neutral-500';
  const trendBg =
    trendNormalized === 'up' ? 'bg-emerald-500/10' :
    trendNormalized === 'down' ? 'bg-red-500/10' :
    'bg-neutral-500/10';

  // Normalize change: Python backend may send string like "+12.5%" or ""
  const changeValue = typeof data.change === 'string'
    ? (data.change.trim() ? parseFloat(data.change.replace(/[%+]/g, '')) : undefined)
    : data.change;
  const hasChange = changeValue !== undefined && changeValue !== null && !isNaN(changeValue as number);

  const IconComponent = data.icon ? getIconByName(data.icon) : null;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <div className="rounded-xl border border-white/[0.06] bg-[#111214] p-4 hover:border-white/[0.12] transition-colors">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider">{data.title}</span>
          {IconComponent && <IconComponent className="w-4 h-4 text-neutral-600" />}
        </div>
        <div className="text-2xl font-bold text-white tracking-tight mb-1">{data.value}</div>
        {hasChange && (
          <div className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${trendBg} ${trendClass}`}>
            <TrendIcon className="w-3 h-3" />
            <span>{(changeValue as number) > 0 ? '+' : ''}{changeValue}%</span>
          </div>
        )}
        {data.description && (
          <p className="text-xs text-neutral-600 mt-2 leading-relaxed">{data.description}</p>
        )}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Table Visualization Router
// ---------------------------------------------------------------------------

function TableVisualizationRouter({ viz }: { viz: VisualizationConfig }) {
  // Handle both {headers, rows} flat and {data: {headers, rows}} nesting
  const d = viz.data as Record<string, unknown> | undefined;
  const headers = (viz.headers ?? d?.headers ?? (d?.data as Record<string, unknown>)?.headers ?? d?.columns ?? []) as string[];
  const rows = (viz.rows ?? d?.rows ?? (d?.data as Record<string, unknown>)?.rows ?? d?.data ?? []) as (string | number)[][];
  const title = viz.title ?? (d?.title as string);

  return <SortableTable headers={headers} rows={rows} title={title} />;
}

// ---------------------------------------------------------------------------
// Sortable Table
// ---------------------------------------------------------------------------

function SortableTable({
  headers,
  rows,
  title,
  maxRows = 15,
}: {
  headers: string[];
  rows: (string | number)[][];
  title?: string;
  maxRows?: number;
}) {
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [showAll, setShowAll] = useState(false);

  const sortedRows = useMemo(() => {
    if (sortCol === null) return rows;
    return [...rows].sort((a, b) => {
      const aVal = String(a[sortCol] ?? '');
      const bVal = String(b[sortCol] ?? '');
      const mult = sortDir === 'asc' ? 1 : -1;
      const aNum = parseFloat(aVal.replace(/[^0-9.\-]/g, ''));
      const bNum = parseFloat(bVal.replace(/[^0-9.\-]/g, ''));
      if (!isNaN(aNum) && !isNaN(bNum)) return (aNum - bNum) * mult;
      return aVal.localeCompare(bVal) * mult;
    });
  }, [rows, sortCol, sortDir]);

  const displayed = showAll ? sortedRows : sortedRows.slice(0, maxRows);
  const hasMore = rows.length > maxRows;

  const handleSort = (idx: number) => {
    if (sortCol === idx) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(idx);
      setSortDir('asc');
    }
  };

  if (!headers.length) return null;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="rounded-xl border border-white/[0.06] bg-[#111214] overflow-hidden">
        {title && (
          <div className="flex items-center gap-2 px-5 pt-4 pb-2">
            <TableIcon className="w-4 h-4 text-neutral-500" />
            <h4 className="text-sm font-semibold text-neutral-200">{title}</h4>
            <span className="text-[11px] text-neutral-600 font-mono">({rows.length})</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.06]">
                {headers.map((h, i) => (
                  <th
                    key={i}
                    onClick={() => handleSort(i)}
                    className="px-4 py-2.5 text-left text-[11px] font-semibold text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-neutral-300 transition-colors select-none"
                  >
                    <div className="flex items-center gap-1">
                      {h}
                      {sortCol === i && (
                        sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayed.map((row, ri) => (
                <tr
                  key={ri}
                  className={`border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors ${ri % 2 === 1 ? 'bg-white/[0.01]' : ''}`}
                >
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-4 py-2 text-neutral-300 font-mono text-xs">
                      {formatCellValue(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {hasMore && (
          <div className="px-5 py-3 border-t border-white/[0.04]">
            <button
              onClick={() => setShowAll(!showAll)}
              className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors font-medium"
            >
              {showAll ? 'Show less' : `Show all ${rows.length} rows`}
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Dashboard Layout
// ---------------------------------------------------------------------------

function DashboardLayout({ viz }: { viz: VisualizationConfig }) {
  const d = viz.data as (DashboardData & { sections?: VisualizationConfig[] }) | undefined;
  const title = viz.title ?? d?.title ?? 'Dashboard';
  const layout = (viz.layout ?? d?.layout ?? 'grid') as string;
  // Backend may send "sections" (Python viz tool) or "charts" (frontend convention)
  const charts = viz.charts ?? d?.charts ?? d?.sections ?? [];

  const gridClass =
    layout === 'columns' ? 'grid grid-cols-1 md:grid-cols-2 gap-4' :
    layout === 'rows' ? 'flex flex-col gap-4' :
    'grid grid-cols-1 md:grid-cols-2 gap-4';

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <div className="rounded-xl border border-white/[0.06] bg-[#0d0e10] overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-white/[0.06]">
          <Grid3X3 className="w-4 h-4 text-neutral-500" />
          <h3 className="text-sm font-semibold text-neutral-200">{title}</h3>
        </div>
        <div className={`p-4 ${gridClass}`}>
          {charts.map((childViz, i) => (
            <VisualizationRouter key={childViz.id ?? `dashboard-child-${i}`} viz={childViz} />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Info Card
// ---------------------------------------------------------------------------

function normalizeCardData(viz: VisualizationConfig): CardData {
  const d = (viz.data ?? {}) as Record<string, unknown>;
  return {
    title: (viz.title ?? d.title ?? 'Info') as string,
    content: (viz.content ?? d.content ?? '') as string,
    icon: (d.icon ?? viz.icon) as string | undefined,
    type: (d.type ?? 'info') as CardData['type'],
  };
}

function InfoCard({ data }: { data: CardData }) {
  const iconMap: Record<string, typeof Info> = { success: CheckCircle, warning: AlertCircle, error: XCircle, info: Info };
  const colorMap: Record<string, string> = {
    success: 'border-l-emerald-500',
    warning: 'border-l-amber-500',
    error: 'border-l-red-500',
    info: 'border-l-blue-500',
  };
  const IconComponent = iconMap[data.type ?? 'info'] ?? Info;
  const borderColor = colorMap[data.type ?? 'info'] ?? colorMap.info;

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className={`rounded-xl border border-white/[0.06] border-l-2 ${borderColor} bg-[#111214] p-4 flex items-start gap-3`}>
        <IconComponent className="w-4 h-4 text-neutral-400 mt-0.5 shrink-0" />
        <div>
          <h4 className="text-sm font-semibold text-neutral-200 mb-1">{data.title}</h4>
          <p className="text-sm text-neutral-400 leading-relaxed">{data.content}</p>
        </div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// List Renderer
// ---------------------------------------------------------------------------

function ListRenderer({ viz }: { viz: VisualizationConfig }) {
  const d = (viz.data ?? {}) as Record<string, unknown>;
  const items = (viz.items ?? d.items ?? (Array.isArray(viz.data) ? viz.data : [])) as (ListItem | string)[];
  const title = viz.title ?? (d.title as string);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="rounded-xl border border-white/[0.06] bg-[#111214] p-4">
        {title && <h4 className="text-sm font-semibold text-neutral-200 mb-3">{title}</h4>}
        <ul className="space-y-1.5">
          {items.map((item, i) => {
            const label = typeof item === 'string' ? item : (item.label ?? item.name ?? JSON.stringify(item));
            return (
              <li key={i} className="flex items-center gap-2.5 text-sm text-neutral-300">
                <span className="w-1 h-1 rounded-full bg-[#9CF35B] shrink-0" />
                {label}
              </li>
            );
          })}
        </ul>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Timeline Renderer
// ---------------------------------------------------------------------------

function TimelineRenderer({ viz }: { viz: VisualizationConfig }) {
  const d = (viz.data ?? {}) as Record<string, unknown>;
  const entries = (viz.entries ?? d.entries ?? (Array.isArray(viz.data) ? viz.data : [])) as TimelineEntry[];
  const title = viz.title ?? (d.title as string);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="rounded-xl border border-white/[0.06] bg-[#111214] p-5">
        {title && <h4 className="text-sm font-semibold text-neutral-200 mb-4">{title}</h4>}
        <div className="relative pl-6 space-y-4">
          <div className="absolute left-[7px] top-2 bottom-2 w-px bg-white/[0.06]" />
          {entries.map((entry, i) => {
            const statusColor =
              entry.status === 'completed' ? 'bg-emerald-500' :
              entry.status === 'active' ? 'bg-blue-500' :
              'bg-neutral-600';
            return (
              <div key={i} className="relative">
                <div className={`absolute -left-6 top-1.5 w-[9px] h-[9px] rounded-full ${statusColor} ring-2 ring-[#111214]`} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-neutral-200">{entry.title}</span>
                    {entry.date && <span className="text-[11px] text-neutral-600">{entry.date}</span>}
                  </div>
                  {entry.description && <p className="text-xs text-neutral-500 mt-0.5">{entry.description}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Status Badge
// ---------------------------------------------------------------------------

function normalizeStatusData(viz: VisualizationConfig): StatusData {
  const d = (viz.data ?? {}) as Record<string, unknown>;
  return {
    status: (viz.status ?? d.status ?? 'pending') as StatusData['status'],
    message: (viz.message ?? d.message ?? viz.title ?? '') as string,
    details: (viz.details ?? d.details) as string | undefined,
  };
}

function StatusBadge({ data }: { data: StatusData }) {
  const styles: Record<string, string> = {
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    pending: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    error: 'bg-red-500/10 text-red-400 border-red-500/20',
    warning: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  };
  const icons: Record<string, typeof CheckCircle> = {
    success: CheckCircle,
    pending: RefreshCw,
    error: XCircle,
    warning: AlertCircle,
  };
  const Icon = icons[data.status] ?? Info;

  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${styles[data.status] ?? styles.pending}`}>
      <Icon className="w-4 h-4 shrink-0" />
      <div>
        <span className="text-sm font-medium">{data.message}</span>
        {data.details && <p className="text-xs opacity-70 mt-0.5">{data.details}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Suggested Action Button
// ---------------------------------------------------------------------------

function SuggestedActionButton({ label, icon }: { label: string; icon: ReactNode }) {
  const [clicked, setClicked] = useState(false);

  const handleClick = useCallback(() => {
    setClicked(true);
    // Copy the action text to clipboard as a simple interaction
    navigator.clipboard?.writeText(label).catch(() => {});
    setTimeout(() => setClicked(false), 1500);
  }, [label]);

  return (
    <button
      onClick={handleClick}
      className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-neutral-400 bg-white/[0.04] border border-white/[0.06] rounded-lg hover:bg-white/[0.08] hover:text-neutral-200 transition-all"
    >
      {clicked ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : icon}
      {label}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Markdown Renderer
// ---------------------------------------------------------------------------

function MarkdownRenderer({ content }: { content: string }) {
  const components = useMemo<Components>(() => ({
    h1: ({ children, ...props }) => (
      <h1 className="text-xl font-bold text-white mb-4 mt-2 tracking-tight" {...props}>{children}</h1>
    ),
    h2: ({ children, ...props }) => (
      <h2 className="text-lg font-semibold text-white mb-3 mt-6 tracking-tight" {...props}>{children}</h2>
    ),
    h3: ({ children, ...props }) => (
      <h3 className="text-base font-semibold text-neutral-100 mb-2 mt-4" {...props}>{children}</h3>
    ),
    h4: ({ children, ...props }) => (
      <h4 className="text-sm font-semibold text-neutral-200 mb-2 mt-3" {...props}>{children}</h4>
    ),
    p: ({ children, ...props }) => {
      // Avoid nesting block elements inside <p>
      const hasBlock = Array.isArray(children) && children.some(
        (c: unknown) => typeof c === 'object' && c !== null && 'type' in c
          && (typeof (c as Record<string, unknown>).type === 'string'
              ? ['pre', 'div', 'table'].includes((c as Record<string, string>).type)
              : false)
      );
      if (hasBlock) {
        return <div className="text-neutral-300 mb-3 leading-relaxed text-[14px]" {...props}>{children}</div>;
      }
      return <p className="text-neutral-300 mb-3 leading-relaxed text-[14px]" {...props}>{children}</p>;
    },
    ul: ({ children, ...props }) => (
      <ul className="list-disc list-outside ml-5 space-y-1 mb-3 text-neutral-300 text-[14px]" {...props}>{children}</ul>
    ),
    ol: ({ children, ...props }) => (
      <ol className="list-decimal list-outside ml-5 space-y-1 mb-3 text-neutral-300 text-[14px]" {...props}>{children}</ol>
    ),
    li: ({ children, ...props }) => (
      <li className="leading-relaxed pl-1" {...props}>{children}</li>
    ),
    strong: ({ children, ...props }) => (
      <strong className="font-semibold text-white" {...props}>{children}</strong>
    ),
    em: ({ children, ...props }) => (
      <em className="italic text-neutral-400" {...props}>{children}</em>
    ),
    blockquote: ({ children, ...props }) => (
      <blockquote className="border-l-2 border-[#9CF35B]/60 pl-4 my-3 text-neutral-400 italic" {...props}>{children}</blockquote>
    ),
    a: ({ children, href, ...props }) => (
      <a
        href={href}
        className="text-[#25C6F7] hover:text-[#25C6F7]/80 underline underline-offset-2 decoration-[#25C6F7]/30 transition-colors"
        target="_blank"
        rel="noopener noreferrer"
        {...props}
      >
        {children}
      </a>
    ),
    hr: () => <hr className="border-white/[0.06] my-4" />,
    table: ({ children, ...props }) => (
      <div className="overflow-x-auto my-4 rounded-lg border border-white/[0.06]">
        <table className="w-full text-sm" {...props}>{children}</table>
      </div>
    ),
    thead: ({ children, ...props }) => (
      <thead className="bg-white/[0.03]" {...props}>{children}</thead>
    ),
    th: ({ children, ...props }) => (
      <th className="px-3 py-2 text-left text-[11px] font-semibold text-neutral-500 uppercase tracking-wider border-b border-white/[0.06]" {...props}>{children}</th>
    ),
    td: ({ children, ...props }) => (
      <td className="px-3 py-2 text-neutral-300 text-xs font-mono border-b border-white/[0.03]" {...props}>{children}</td>
    ),
    tr: ({ children, ...props }) => (
      <tr className="hover:bg-white/[0.02] transition-colors" {...props}>{children}</tr>
    ),
    pre: ({ children }) => {
      // Pre is handled by the code component for syntax highlighting
      return <>{children}</>;
    },
    code: ({ className, children, ...props }) => {
      const match = /language-(\w+)/.exec(className ?? '');
      const codeString = String(children).replace(/\n$/, '');

      // If there is a language class, it is a fenced code block
      if (match) {
        return <CodeBlock language={match[1]} code={codeString} />;
      }

      // Check if this is a block code (inside a <pre>) or inline
      // react-markdown v9+ wraps fenced code in <pre><code>
      // For inline code, there is no className at all
      const isInline = !className;

      if (isInline) {
        return (
          <code className="bg-white/[0.06] text-[#9CF35B] px-1.5 py-0.5 rounded text-[13px] font-mono" {...props}>
            {children}
          </code>
        );
      }

      // Block code without language
      return <CodeBlock language="text" code={codeString} />;
    },
    input: ({ checked, ...props }) => {
      // GFM task list checkboxes
      return (
        <input
          type="checkbox"
          checked={checked}
          readOnly
          className="mr-2 accent-[#9CF35B] rounded"
          {...props}
        />
      );
    },
    del: ({ children, ...props }) => (
      <del className="text-neutral-500 line-through" {...props}>{children}</del>
    ),
  }), []);

  return (
    <div className="prose prose-invert max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Code Block with copy button
// ---------------------------------------------------------------------------

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }, [code]);

  return (
    <div className="relative group my-3 rounded-lg overflow-hidden border border-white/[0.06]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/[0.03] border-b border-white/[0.04]">
        <span className="text-[10px] font-mono text-neutral-600 uppercase">{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-[10px] text-neutral-600 hover:text-neutral-300 transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={oneDark}
        customStyle={{
          margin: 0,
          padding: '12px 16px',
          background: 'rgba(0,0,0,0.3)',
          fontSize: '12px',
          lineHeight: '1.6',
        }}
        codeTagProps={{ style: { fontFamily: 'var(--font-mono, ui-monospace, monospace)' } }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Collapsible Section
// ---------------------------------------------------------------------------

function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111214] overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-neutral-300 hover:text-white transition-colors"
      >
        <span>{title}</span>
        <ChevronRight className={`w-4 h-4 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

function formatCellValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'number') {
    if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
    return value.toLocaleString();
  }
  return String(value);
}

function getSourceIcon(source: string): ReactNode {
  const s = source.toLowerCase().replace('google_', '');
  switch (s) {
    case 'gmail': return <Mail className="w-3.5 h-3.5" />;
    case 'drive': return <Folder className="w-3.5 h-3.5" />;
    case 'calendar': return <Calendar className="w-3.5 h-3.5" />;
    case 'sheets': return <TableIcon className="w-3.5 h-3.5" />;
    case 'docs': return <FileText className="w-3.5 h-3.5" />;
    default: return <Layers className="w-3.5 h-3.5" />;
  }
}

function formatSourceName(source: string): string {
  return source
    .replace('google_', '')
    .replace(/_/g, ' ')
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function getIconByName(name: string): typeof Activity | null {
  const iconMap: Record<string, typeof Activity> = {
    dollar: DollarSign,
    money: DollarSign,
    revenue: DollarSign,
    sales: DollarSign,
    users: Users,
    customers: Users,
    cart: ShoppingCart,
    orders: ShoppingCart,
    activity: Activity,
    growth: TrendingUp,
    trending_up: TrendingUp,
    trending_down: TrendingDown,
    mail: Mail,
    email: Mail,
    calendar: Calendar,
    file: FileText,
    document: FileText,
    folder: Folder,
    download: Download,
    share: Share2,
    external: ExternalLink,
    refresh: RefreshCw,
    check: CheckCircle,
    error: XCircle,
    warning: AlertCircle,
    info: Info,
  };
  const key = name.toLowerCase().replace(/[^a-z_]/g, '');
  return iconMap[key] ?? null;
}

// ---------------------------------------------------------------------------
// Content Analyzer (auto-detect metrics, tables, charts, actions from text)
// ---------------------------------------------------------------------------

interface DetectedMetric {
  title: string;
  value: string | number;
  change?: number;
  trend?: 'up' | 'down' | 'neutral';
}

interface DetectedTable {
  headers: string[];
  rows: (string | number)[][];
}

interface DetectedChart {
  chartType: BackendChartType;
  data: RechartsRow[];
  xKey: string;
  yKeys: string[];
  title?: string;
}

interface SuggestedAction {
  label: string;
  icon: ReactNode;
}

function analyzeContent(content: string): {
  metrics: KpiData[];
  tables: DetectedTable[];
  charts: DetectedChart[];
  suggestedActions: SuggestedAction[];
} {
  const metrics: KpiData[] = [];
  const tables: DetectedTable[] = [];
  const charts: DetectedChart[] = [];
  const suggestedActions: SuggestedAction[] = [];

  // Detect inline KPI patterns like "Revenue: $1.2M (+15%)"
  const metricRegex = /(?:Revenue|Sales|Profit|Growth|Users|Customers|Orders|Total|Count|Average|Rate|Conversion|ARR|MRR|ARPU|LTV|CAC|Churn):\s*\$?([\d,]+\.?\d*[KMB]?)\s*(?:\(([+-]?\d+(?:\.\d+)?)%\))?/gi;
  let match: RegExpExecArray | null;
  while ((match = metricRegex.exec(content)) !== null) {
    const label = match[0].split(':')[0].trim();
    const value = match[1];
    const change = match[2] ? parseFloat(match[2]) : undefined;
    const trend: KpiData['trend'] = change !== undefined ? (change > 0 ? 'up' : change < 0 ? 'down' : 'neutral') : 'neutral';
    metrics.push({ title: label, value, change, trend });
  }

  // Detect JSON chart data in code blocks
  const jsonBlockRegex = /```json\n([\s\S]*?)\n```/g;
  let jsonMatch: RegExpExecArray | null;
  while ((jsonMatch = jsonBlockRegex.exec(content)) !== null) {
    try {
      const parsed = JSON.parse(jsonMatch[1]);
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object') {
        const hasNumeric = Object.values(parsed[0]).some(v => typeof v === 'number');
        if (hasNumeric) {
          const xKey = detectXKey(parsed as RechartsRow[]);
          const yKeys = detectYKeys(parsed as RechartsRow[], xKey);
          charts.push({ chartType: 'bar', data: parsed as RechartsRow[], xKey, yKeys, title: 'Data Visualization' });
        }
      }
    } catch {
      // Not valid JSON
    }
  }

  // Detect suggested actions from content keywords
  const lower = content.toLowerCase();
  if (lower.includes('download') || lower.includes('export')) {
    suggestedActions.push({ label: 'Export Data', icon: <Download className="w-3.5 h-3.5" /> });
  }
  if (lower.includes('share') || lower.includes('send')) {
    suggestedActions.push({ label: 'Share Report', icon: <Share2 className="w-3.5 h-3.5" /> });
  }
  if (lower.includes('refresh') || lower.includes('update')) {
    suggestedActions.push({ label: 'Refresh Data', icon: <RefreshCw className="w-3.5 h-3.5" /> });
  }

  return { metrics, tables, charts, suggestedActions };
}
