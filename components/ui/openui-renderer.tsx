'use client';

/**
 * OpenUI Renderer Component
 * 
 * Intelligently renders AI agent responses with dynamic, interactive UI components
 * based on the content and metadata returned by agents.
 * 
 * Features:
 * - Automatic detection of data structures (tables, charts, lists)
 * - Interactive visualizations (bar charts, line charts, pie charts, etc.)
 * - Formatted tables with sorting and filtering
 * - Code blocks with syntax highlighting
 * - Interactive cards and metrics
 * - Markdown rendering with custom components
 * - Google Workspace data visualization
 */

import { useState, useMemo } from 'react';
import { Card, Button, Chip, Divider, Tabs, Tab } from '@heroui/react';
import { 
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ScatterChart, Scatter
} from 'recharts';
import { 
  TrendingUp, TrendingDown, DollarSign, Users, 
  ShoppingCart, Activity, Download, Share2,
  ChevronDown, ChevronUp, Table as TableIcon,
  BarChart3, PieChart as PieChartIcon,
  Mail, FileText, Calendar, Clock, Folder,
  AlertCircle, CheckCircle, XCircle, Info,
  RefreshCw, ExternalLink
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion } from 'framer-motion';

interface VisualizationConfig {
  type: 'chart' | 'table' | 'metric' | 'card' | 'list' | 'timeline' | 'status';
  data: any;
  config?: {
    title?: string;
    chartType?: 'bar' | 'line' | 'pie' | 'area' | 'radar' | 'scatter';
    xKey?: string;
    yKey?: string;
    colors?: string[];
    height?: number;
    showLegend?: boolean;
    stacked?: boolean;
  };
}

interface OpenUIRendererProps {
  content: string;
  metadata?: {
    visualizations?: VisualizationConfig[];
    structuredData?: any;
    responseType?: 'analysis' | 'report' | 'insights' | 'recommendations' | 'data' | 'email' | 'calendar';
    source?: string; // e.g., 'gmail', 'drive', 'sheets', 'calendar'
  };
  visualization?: VisualizationConfig | VisualizationConfig[];
}

// Chart color palette - vibrant colors for dark mode
const CHART_COLORS = [
  '#E93841', // Red
  '#25C6F7', // Blue
  '#92DE6D', // Green
  '#FFB800', // Yellow
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F97316', // Orange
  '#10B981', // Emerald
  '#06B6D4', // Cyan
  '#A855F7', // Violet
];

export function OpenUIRenderer({ content, metadata, visualization }: OpenUIRendererProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<string>('content');

  // Normalize visualization prop to array
  const visualizations = useMemo(() => {
    if (visualization) {
      return Array.isArray(visualization) ? visualization : [visualization];
    }
    return metadata?.visualizations || [];
  }, [visualization, metadata?.visualizations]);

  // Parse content to detect structured data patterns
  const parsedContent = useMemo(() => {
    return analyzeContent(content, metadata?.responseType);
  }, [content, metadata?.responseType]);

  // Check if we have any visualizations to show
  const hasVisualizations = visualizations.length > 0 || 
    parsedContent.metrics.length > 0 || 
    parsedContent.tables.length > 0 || 
    parsedContent.charts.length > 0;

  const toggleSection = (id: string) => {
    setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-4">
      {/* Source indicator */}
      {metadata?.source && (
        <div className="flex items-center gap-2 text-xs text-gray-400">
          {getSourceIcon(metadata.source)}
          <span>Data from {formatSourceName(metadata.source)}</span>
        </div>
      )}

      {/* Render detected metrics/KPIs first */}
      {parsedContent.metrics.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {parsedContent.metrics.map((metric, idx) => (
            <MetricCard key={idx} {...metric} />
          ))}
        </div>
      )}

      {/* Render explicit visualizations from metadata or prop */}
      {visualizations.map((viz, idx) => (
        <VisualizationRenderer key={`viz-${idx}`} visualization={viz} />
      ))}

      {/* Render detected charts */}
      {parsedContent.charts.map((chart, idx) => (
        <ChartRenderer key={`chart-${idx}`} {...chart} />
      ))}

      {/* Render detected tables */}
      {parsedContent.tables.map((table, idx) => (
        <DataTable key={`table-${idx}`} {...table} />
      ))}

      {/* Render email list if detected */}
      {parsedContent.emails.length > 0 && (
        <EmailList emails={parsedContent.emails} />
      )}

      {/* Render calendar events if detected */}
      {parsedContent.events.length > 0 && (
        <EventsList events={parsedContent.events} />
      )}

      {/* Render files list if detected */}
      {parsedContent.files.length > 0 && (
        <FilesList files={parsedContent.files} />
      )}

      {/* Render main content with markdown */}
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          <div className="prose prose-invert max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({node, ...props}) => <h1 className="text-2xl font-bold text-white mb-4" {...props} />,
                h2: ({node, ...props}) => <h2 className="text-xl font-semibold text-white mb-3 mt-6" {...props} />,
                h3: ({node, ...props}) => <h3 className="text-lg font-semibold text-white mb-2 mt-4" {...props} />,
                p: ({node, ...props}) => <p className="text-gray-300 mb-3 leading-relaxed" {...props} />,
                ul: ({node, ...props}) => <ul className="list-disc list-inside space-y-1 mb-3 text-gray-300" {...props} />,
                ol: ({node, ...props}) => <ol className="list-decimal list-inside space-y-1 mb-3 text-gray-300" {...props} />,
                li: ({node, ...props}) => <li className="ml-2" {...props} />,
                code: ({node, inline, ...props}: any) => 
                  inline ? (
                    <code className="bg-gray-700 px-1.5 py-0.5 rounded text-[#9CF35B] text-sm" {...props} />
                  ) : (
                    <pre className="bg-gray-900 p-4 rounded-lg overflow-x-auto mb-3">
                      <code className="text-gray-300 text-sm" {...props} />
                    </pre>
                  ),
                strong: ({node, ...props}) => <strong className="font-semibold text-white" {...props} />,
                em: ({node, ...props}) => <em className="italic text-gray-300" {...props} />,
                blockquote: ({node, ...props}) => (
                  <blockquote className="border-l-4 border-[#9CF35B] pl-4 italic text-gray-400 mb-3" {...props} />
                ),
                a: ({node, ...props}) => (
                  <a className="text-[#25C6F7] hover:underline" target="_blank" rel="noopener noreferrer" {...props} />
                ),
              }}
            >
              {content}
            </ReactMarkdown>
          </div>
        </div>
      </Card>

      {/* Render action buttons if applicable */}
      {parsedContent.suggestedActions.length > 0 && (
        <Card className="bg-gray-800/50 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm font-semibold text-gray-400 mb-3">Suggested Actions</h4>
            <div className="flex flex-wrap gap-2">
              {parsedContent.suggestedActions.map((action, idx) => (
                <Button
                  key={idx}
                  size="sm"
                  variant="flat"
                  className="bg-gray-700 hover:bg-gray-600"
                  startContent={action.icon}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

// Metric Card Component
function MetricCard({ 
  label, 
  value, 
  change, 
  trend, 
  icon: Icon,
  description 
}: { 
  label: string; 
  value: string | number; 
  change?: number; 
  trend?: 'up' | 'down' | 'neutral'; 
  icon?: any;
  description?: string;
}) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Activity;
  const trendColor = trend === 'up' ? 'text-green-500' : trend === 'down' ? 'text-red-500' : 'text-gray-400';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="bg-gray-800/50 border-gray-700 hover:border-gray-600 transition-all">
        <div className="p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400 uppercase tracking-wide">{label}</span>
            {Icon && <Icon className="w-4 h-4 text-gray-500" />}
          </div>
          <div className="text-2xl font-bold text-white mb-1">{value}</div>
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-xs ${trendColor}`}>
              <TrendIcon className="w-3 h-3" />
              <span>{change > 0 ? '+' : ''}{change}%</span>
            </div>
          )}
          {description && (
            <p className="text-xs text-gray-500 mt-2">{description}</p>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

// Data Table Component
function DataTable({ 
  title, 
  headers, 
  rows,
  maxRows = 10 
}: { 
  title?: string; 
  headers: string[]; 
  rows: (string | number)[][];
  maxRows?: number;
}) {
  const [sortColumn, setSortColumn] = useState<number | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [showAll, setShowAll] = useState(false);

  const sortedRows = useMemo(() => {
    if (sortColumn === null) return rows;
    
    return [...rows].sort((a, b) => {
      const aVal = String(a[sortColumn]);
      const bVal = String(b[sortColumn]);
      const multiplier = sortDirection === 'asc' ? 1 : -1;
      
      // Try numeric sort first
      const aNum = parseFloat(aVal.replace(/[^0-9.-]/g, ''));
      const bNum = parseFloat(bVal.replace(/[^0-9.-]/g, ''));
      if (!isNaN(aNum) && !isNaN(bNum)) {
        return (aNum - bNum) * multiplier;
      }
      
      return aVal.localeCompare(bVal) * multiplier;
    });
  }, [rows, sortColumn, sortDirection]);

  const displayedRows = showAll ? sortedRows : sortedRows.slice(0, maxRows);
  const hasMore = sortedRows.length > maxRows;

  const handleSort = (colIndex: number) => {
    if (sortColumn === colIndex) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(colIndex);
      setSortDirection('asc');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          {title && (
            <div className="flex items-center gap-2 mb-3">
              <TableIcon className="w-5 h-5 text-gray-400" />
              <h4 className="text-sm font-semibold text-white">{title}</h4>
              <span className="text-xs text-gray-500">({rows.length} rows)</span>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-700">
                  {headers.map((header, idx) => (
                    <th
                      key={idx}
                      onClick={() => handleSort(idx)}
                      className="px-3 py-2 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider cursor-pointer hover:text-white transition-colors"
                    >
                      <div className="flex items-center gap-1">
                        {header}
                        {sortColumn === idx && (
                          sortDirection === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayedRows.map((row, rowIdx) => (
                  <tr key={rowIdx} className="border-b border-gray-700/50 hover:bg-gray-700/30 transition-colors">
                    {row.map((cell, cellIdx) => (
                      <td key={cellIdx} className="px-3 py-2 text-sm text-gray-300">
                        {formatCellValue(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {hasMore && (
            <div className="mt-3 text-center">
              <Button
                size="sm"
                variant="flat"
                className="bg-gray-700"
                onClick={() => setShowAll(!showAll)}
              >
                {showAll ? 'Show Less' : `Show All (${rows.length} rows)`}
              </Button>
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

// Chart Renderer Component - Enhanced with more chart types and auto-detection
function ChartRenderer({ 
  type, 
  data, 
  title, 
  xKey,
  yKey,
  yKeys,
  config 
}: { 
  type: 'bar' | 'line' | 'pie' | 'area' | 'radar' | 'scatter'; 
  data: any[]; 
  title?: string;
  xKey?: string;
  yKey?: string;
  yKeys?: string[];
  config?: {
    stacked?: boolean;
    height?: number;
    showLegend?: boolean;
    colors?: string[];
  };
}) {
  const ChartIcon = type === 'pie' ? PieChartIcon : BarChart3;
  const height = config?.height || 300;
  const colors = config?.colors || CHART_COLORS;
  
  // Auto-detect keys if not provided
  const detectedXKey = xKey || detectXKey(data);
  const detectedYKeys = yKeys || (yKey ? [yKey] : detectYKeys(data, detectedXKey));

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          {title && (
            <div className="flex items-center gap-2 mb-4">
              <ChartIcon className="w-5 h-5 text-gray-400" />
              <h4 className="text-sm font-semibold text-white">{title}</h4>
            </div>
          )}
          <ResponsiveContainer width="100%" height={height}>
            <>
              {type === 'bar' && (
                <BarChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey={detectedXKey} stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#FFF' }}
                  />
                  {config?.showLegend !== false && <Legend />}
                  {detectedYKeys.map((key, idx) => (
                    <Bar 
                      key={key}
                      dataKey={key} 
                      fill={colors[idx % colors.length]} 
                      radius={[4, 4, 0, 0]}
                      stackId={config?.stacked ? 'stack' : undefined}
                    />
                  ))}
                </BarChart>
              )}
              {type === 'line' && (
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey={detectedXKey} stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#FFF' }}
                  />
                  {config?.showLegend !== false && <Legend />}
                  {detectedYKeys.map((key, idx) => (
                    <Line 
                      key={key}
                      type="monotone" 
                      dataKey={key} 
                      stroke={colors[idx % colors.length]} 
                      strokeWidth={2}
                      dot={{ fill: colors[idx % colors.length], strokeWidth: 2 }}
                    />
                  ))}
                </LineChart>
              )}
              {type === 'area' && (
                <AreaChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey={detectedXKey} stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <YAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#FFF' }}
                  />
                  {config?.showLegend !== false && <Legend />}
                  {detectedYKeys.map((key, idx) => (
                    <Area 
                      key={key}
                      type="monotone" 
                      dataKey={key} 
                      stroke={colors[idx % colors.length]} 
                      fill={colors[idx % colors.length]} 
                      fillOpacity={0.6}
                      stackId={config?.stacked ? 'stack' : undefined}
                    />
                  ))}
                </AreaChart>
              )}
              {type === 'pie' && (
                <PieChart>
                  <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({name, percent}) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey={detectedYKeys[0] || 'value'}
                    nameKey={detectedXKey || 'name'}
                  >
                    {data.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#FFF' }}
                  />
                  {config?.showLegend !== false && <Legend />}
                </PieChart>
              )}
              {type === 'radar' && (
                <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
                  <PolarGrid stroke="#374151" />
                  <PolarAngleAxis dataKey={detectedXKey} stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                  <PolarRadiusAxis stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 10 }} />
                  {detectedYKeys.map((key, idx) => (
                    <Radar 
                      key={key}
                      name={key} 
                      dataKey={key} 
                      stroke={colors[idx % colors.length]} 
                      fill={colors[idx % colors.length]} 
                      fillOpacity={0.3} 
                    />
                  ))}
                  {config?.showLegend !== false && <Legend />}
                </RadarChart>
              )}
              {type === 'scatter' && (
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey={detectedXKey} stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} name={detectedXKey} />
                  <YAxis dataKey={detectedYKeys[0]} stroke="#9CA3AF" tick={{ fill: '#9CA3AF', fontSize: 12 }} name={detectedYKeys[0]} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
                    labelStyle={{ color: '#FFF' }}
                  />
                  <Scatter name="Data" data={data} fill={colors[0]} />
                </ScatterChart>
              )}
            </>
          </ResponsiveContainer>
        </div>
      </Card>
    </motion.div>
  );
}

// Enhanced Visualization Renderer from metadata
function VisualizationRenderer({ visualization }: { visualization: VisualizationConfig }) {
  const { type, data, config } = visualization;

  if (type === 'chart') {
    return (
      <ChartRenderer 
        type={config?.chartType || 'bar'} 
        data={data.data || data}
        title={config?.title || data.title}
        xKey={config?.xKey || data.xKey}
        yKey={config?.yKey || data.yKey}
        config={config}
      />
    );
  }
  
  if (type === 'table') {
    return (
      <DataTable 
        title={config?.title || data.title}
        headers={data.headers || data.columns || []}
        rows={data.rows || data.data || []}
      />
    );
  }
  
  if (type === 'metric') {
    return <MetricCard {...data} />;
  }

  if (type === 'card') {
    return <InfoCard {...data} />;
  }

  if (type === 'list') {
    return <ItemsList items={data.items || data} title={config?.title} />;
  }

  if (type === 'status') {
    return <StatusIndicator {...data} />;
  }

  return null;
}

// Info Card Component
function InfoCard({ 
  title, 
  content, 
  icon, 
  type = 'info' 
}: { 
  title: string; 
  content: string; 
  icon?: any;
  type?: 'info' | 'success' | 'warning' | 'error';
}) {
  const IconComponent = icon || (
    type === 'success' ? CheckCircle :
    type === 'warning' ? AlertCircle :
    type === 'error' ? XCircle : Info
  );
  
  const borderColor = 
    type === 'success' ? 'border-green-500' :
    type === 'warning' ? 'border-yellow-500' :
    type === 'error' ? 'border-red-500' : 'border-blue-500';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className={`bg-gray-800/50 border-l-4 ${borderColor}`}>
        <div className="p-4 flex items-start gap-3">
          <IconComponent className="w-5 h-5 text-gray-400 mt-0.5" />
          <div>
            <h4 className="font-semibold text-white mb-1">{title}</h4>
            <p className="text-sm text-gray-300">{content}</p>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

// Items List Component
function ItemsList({ items, title }: { items: any[]; title?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          {title && <h4 className="font-semibold text-white mb-3">{title}</h4>}
          <ul className="space-y-2">
            {items.map((item, idx) => (
              <li key={idx} className="flex items-center gap-2 text-gray-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9CF35B]" />
                {typeof item === 'string' ? item : item.label || item.name || JSON.stringify(item)}
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </motion.div>
  );
}

// Status Indicator Component
function StatusIndicator({ 
  status, 
  message, 
  details 
}: { 
  status: 'success' | 'pending' | 'error' | 'warning'; 
  message: string;
  details?: string;
}) {
  const colors = {
    success: 'bg-green-500/20 text-green-400 border-green-500',
    pending: 'bg-yellow-500/20 text-yellow-400 border-yellow-500',
    error: 'bg-red-500/20 text-red-400 border-red-500',
    warning: 'bg-orange-500/20 text-orange-400 border-orange-500',
  };

  const icons = {
    success: CheckCircle,
    pending: RefreshCw,
    error: XCircle,
    warning: AlertCircle,
  };

  const Icon = icons[status];

  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${colors[status]}`}>
      <Icon className="w-5 h-5" />
      <div>
        <span className="font-medium">{message}</span>
        {details && <p className="text-xs opacity-80 mt-1">{details}</p>}
      </div>
    </div>
  );
}

// Email List Component (for Gmail integration)
function EmailList({ emails }: { emails: any[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Mail className="w-5 h-5 text-gray-400" />
            <h4 className="font-semibold text-white">Emails ({emails.length})</h4>
          </div>
          <div className="space-y-2">
            {emails.map((email, idx) => (
              <div key={idx} className="p-3 bg-gray-700/30 rounded-lg hover:bg-gray-700/50 transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white truncate">{email.from || email.sender}</span>
                      {email.unread && <span className="w-2 h-2 rounded-full bg-blue-500" />}
                    </div>
                    <p className="text-sm text-gray-300 truncate">{email.subject}</p>
                    {email.snippet && <p className="text-xs text-gray-500 truncate mt-1">{email.snippet}</p>}
                  </div>
                  <span className="text-xs text-gray-500 whitespace-nowrap ml-2">{email.date || email.timestamp}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

// Calendar Events Component
function EventsList({ events }: { events: any[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-gray-400" />
            <h4 className="font-semibold text-white">Events ({events.length})</h4>
          </div>
          <div className="space-y-2">
            {events.map((event, idx) => (
              <div key={idx} className="p-3 bg-gray-700/30 rounded-lg flex items-center gap-3">
                <div className="flex flex-col items-center justify-center w-12 h-12 bg-gray-600/50 rounded-lg">
                  <span className="text-xs text-gray-400">{event.month || formatMonth(event.start)}</span>
                  <span className="text-lg font-bold text-white">{event.day || formatDay(event.start)}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white truncate">{event.title || event.summary}</p>
                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <Clock className="w-3 h-3" />
                    <span>{event.time || formatTime(event.start, event.end)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

// Files List Component (for Drive integration)
function FilesList({ files }: { files: any[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="bg-gray-800/50 border-gray-700">
        <div className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Folder className="w-5 h-5 text-gray-400" />
            <h4 className="font-semibold text-white">Files ({files.length})</h4>
          </div>
          <div className="space-y-2">
            {files.map((file, idx) => (
              <div key={idx} className="p-3 bg-gray-700/30 rounded-lg flex items-center gap-3 hover:bg-gray-700/50 transition-colors">
                <FileText className="w-5 h-5 text-gray-400" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-white truncate">{file.name}</p>
                  <p className="text-xs text-gray-500">{file.size || file.mimeType}</p>
                </div>
                {file.link && (
                  <Button size="sm" variant="flat" className="bg-gray-600" isIconOnly>
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

// Helper functions

function formatCellValue(value: any): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'number') {
    if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
    return value.toLocaleString();
  }
  return String(value);
}

function detectXKey(data: any[]): string {
  if (!data || data.length === 0) return 'name';
  const firstItem = data[0];
  const keys = Object.keys(firstItem);
  
  // Common x-axis key names
  const xKeyPriority = ['name', 'label', 'date', 'month', 'year', 'category', 'x', 'time', 'day'];
  for (const key of xKeyPriority) {
    if (keys.includes(key)) return key;
  }
  
  // Return first string key
  for (const key of keys) {
    if (typeof firstItem[key] === 'string') return key;
  }
  
  return keys[0] || 'name';
}

function detectYKeys(data: any[], xKey: string): string[] {
  if (!data || data.length === 0) return ['value'];
  const firstItem = data[0];
  const keys = Object.keys(firstItem);
  
  // Filter out the x key and non-numeric keys
  return keys.filter(key => {
    if (key === xKey) return false;
    const value = firstItem[key];
    return typeof value === 'number' || !isNaN(parseFloat(value));
  });
}

function getSourceIcon(source: string) {
  switch (source.toLowerCase()) {
    case 'gmail':
    case 'google_gmail':
      return <Mail className="w-4 h-4" />;
    case 'drive':
    case 'google_drive':
      return <Folder className="w-4 h-4" />;
    case 'calendar':
    case 'google_calendar':
      return <Calendar className="w-4 h-4" />;
    case 'sheets':
    case 'google_sheets':
      return <TableIcon className="w-4 h-4" />;
    case 'docs':
    case 'google_docs':
      return <FileText className="w-4 h-4" />;
    default:
      return <Activity className="w-4 h-4" />;
  }
}

function formatSourceName(source: string): string {
  return source.replace('google_', '').replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatMonth(dateStr: string | undefined): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short' });
  } catch {
    return '';
  }
}

function formatDay(dateStr: string | undefined): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).getDate().toString();
  } catch {
    return '';
  }
}

function formatTime(start: string | undefined, end: string | undefined): string {
  if (!start) return 'All day';
  try {
    const startTime = new Date(start).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (!end) return startTime;
    const endTime = new Date(end).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${startTime} - ${endTime}`;
  } catch {
    return 'All day';
  }
}

// Enhanced content analyzer
function analyzeContent(content: string, responseType?: string) {
  const metrics: any[] = [];
  const tables: any[] = [];
  const charts: any[] = [];
  const suggestedActions: any[] = [];
  const emails: any[] = [];
  const events: any[] = [];
  const files: any[] = [];

  // Detect metrics (e.g., "Revenue: $1.2M (+15%)")
  const metricPatterns = [
    /(?:Revenue|Sales|Profit|Growth|Users|Customers|Orders|Total|Count|Average|Rate):\s*\$?([\d,]+\.?\d*[KMB]?)\s*(?:\(([+-]?\d+(?:\.\d+)?)%\))?/gi,
  ];

  metricPatterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const label = match[0].split(':')[0].trim();
      const value = match[1];
      const change = match[2] ? parseFloat(match[2]) : undefined;
      const trend = change && change > 0 ? 'up' : change && change < 0 ? 'down' : 'neutral';
      
      metrics.push({
        label,
        value,
        change,
        trend,
        icon: getMetricIcon(label),
      });
    }
  });

  // Detect tables (markdown tables)
  // Note: Using \x2d (hyphen) and \x3a (colon) to avoid Tailwind CSS parser issues
  const tableRegex = /\|(.+)\|\n\|[\x2d\x3a\s|]+\|\n((?:\|.+\|\n?)+)/g;
  let tableMatch;
  while ((tableMatch = tableRegex.exec(content)) !== null) {
    const headers = tableMatch[1].split('|').map(h => h.trim()).filter(h => h);
    const rowsText = tableMatch[2].split('\n').filter(r => r.trim());
    const rows = rowsText.map(row => 
      row.split('|').map(cell => cell.trim()).filter(cell => cell)
    );
    
    if (headers.length > 0 && rows.length > 0) {
      tables.push({ headers, rows });
    }
  }

  // Detect JSON data blocks that might contain chart data
  const jsonBlockRegex = /```json\n([\s\S]*?)\n```/g;
  let jsonMatch;
  while ((jsonMatch = jsonBlockRegex.exec(content)) !== null) {
    try {
      const jsonData = JSON.parse(jsonMatch[1]);
      if (Array.isArray(jsonData) && jsonData.length > 0) {
        // Check if it looks like chart data
        const firstItem = jsonData[0];
        if (typeof firstItem === 'object') {
          const hasNumericValues = Object.values(firstItem).some(v => typeof v === 'number');
          if (hasNumericValues) {
            charts.push({
              type: 'bar',
              data: jsonData,
              title: 'Data Visualization',
            });
          }
        }
      }
    } catch {
      // Not valid JSON, skip
    }
  }

  // Detect suggested actions
  if (content.toLowerCase().includes('download') || content.toLowerCase().includes('export')) {
    suggestedActions.push({ label: 'Export Data', icon: <Download className="w-4 h-4" /> });
  }
  if (content.toLowerCase().includes('share') || content.toLowerCase().includes('send')) {
    suggestedActions.push({ label: 'Share Report', icon: <Share2 className="w-4 h-4" /> });
  }

  return { metrics, tables, charts, suggestedActions, emails, events, files };
}

// Helper to get appropriate icon for metric
function getMetricIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('revenue') || lower.includes('profit') || lower.includes('sales') || lower.includes('price')) return DollarSign;
  if (lower.includes('user') || lower.includes('customer') || lower.includes('member')) return Users;
  if (lower.includes('order') || lower.includes('purchase') || lower.includes('transaction')) return ShoppingCart;
  if (lower.includes('growth') || lower.includes('rate') || lower.includes('change')) return Activity;
  if (lower.includes('email') || lower.includes('message')) return Mail;
  if (lower.includes('event') || lower.includes('meeting') || lower.includes('calendar')) return Calendar;
  if (lower.includes('file') || lower.includes('document')) return FileText;
  return TrendingUp;
}
