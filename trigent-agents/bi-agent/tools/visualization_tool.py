"""
Visualization Tool for BI Agent
Creates Recharts-compatible chart data, metrics, tables, and dashboards.
"""

import json
from typing import Dict, Any, List, Optional

from google.genai import types


# Default color palette
DEFAULT_COLORS = [
    "#E93841",  # Red (primary)
    "#3B82F6",  # Blue
    "#10B981",  # Emerald
    "#F59E0B",  # Amber
    "#8B5CF6",  # Purple
    "#EC4899",  # Pink
    "#6366F1",  # Indigo
    "#14B8A6",  # Teal
]


class VisualizationTool:
    """
    Tool for creating data visualizations in Recharts-compatible format.

    Outputs structured JSON that the Next.js frontend renders
    directly with Recharts components (BarChart, LineChart, PieChart, etc.).
    """

    def __init__(self):
        self.chart_counter = 0

    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            types.FunctionDeclaration(
                name="create_chart",
                description="Create a data visualization chart (bar, line, pie, area, radar, scatter)",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "chart_type": types.Schema(
                            type=types.Type.STRING,
                            enum=["bar", "line", "pie", "area", "radar", "scatter"],
                            description="Type of chart to create",
                        ),
                        "data": types.Schema(
                            type=types.Type.OBJECT,
                            description="Data for the chart. Should contain 'x'/'labels' for categories and 'y'/'values' for numeric values. For multi-series, include named keys.",
                        ),
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="Chart title",
                        ),
                        "x_label": types.Schema(
                            type=types.Type.STRING,
                            description="Label for x-axis",
                        ),
                        "y_label": types.Schema(
                            type=types.Type.STRING,
                            description="Label for y-axis",
                        ),
                        "colors": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Custom hex colors for the chart series",
                        ),
                    },
                    required=["chart_type", "data"],
                ),
            ),
            types.FunctionDeclaration(
                name="create_dashboard",
                description="Create a dashboard with multiple visualizations (charts, metrics, tables)",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="Dashboard title",
                        ),
                        "charts": types.Schema(
                            type=types.Type.ARRAY,
                            description="Array of chart/metric/table configurations",
                        ),
                    },
                    required=["title", "charts"],
                ),
            ),
            types.FunctionDeclaration(
                name="create_kpi_card",
                description="Create a KPI (Key Performance Indicator) metric card",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="KPI title / label",
                        ),
                        "value": types.Schema(
                            type=types.Type.STRING,
                            description="Formatted KPI value (e.g. '$1.2M')",
                        ),
                        "change": types.Schema(
                            type=types.Type.STRING,
                            description="Change description (e.g. '+12.5%')",
                        ),
                        "trend": types.Schema(
                            type=types.Type.STRING,
                            enum=["up", "down", "neutral"],
                            description="Trend direction",
                        ),
                        "period": types.Schema(
                            type=types.Type.STRING,
                            description="Comparison period (e.g. 'vs last quarter')",
                        ),
                    },
                    required=["title", "value"],
                ),
            ),
            types.FunctionDeclaration(
                name="create_table",
                description="Create a data table visualization",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="Table title",
                        ),
                        "headers": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Column headers",
                        ),
                        "rows": types.Schema(
                            type=types.Type.ARRAY,
                            description="Table data rows (each row is an array of cell values)",
                        ),
                    },
                    required=["headers", "rows"],
                ),
            ),
            types.FunctionDeclaration(
                name="suggest_visualization",
                description="Suggest the best visualization type for given data",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "data_description": types.Schema(
                            type=types.Type.STRING,
                            description="Description of the data to visualize",
                        ),
                        "data_types": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Types of data columns (categorical, numeric, temporal, etc.)",
                        ),
                        "purpose": types.Schema(
                            type=types.Type.STRING,
                            description="Purpose of the visualization (comparison, trend, distribution, etc.)",
                        ),
                    },
                    required=["data_description"],
                ),
            ),
        ]

    def has_function(self, name: str) -> bool:
        """Check if this tool has a function with the given name."""
        return name in [
            "create_chart",
            "create_dashboard",
            "create_kpi_card",
            "create_table",
            "suggest_visualization",
        ]

    async def execute(self, function_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
        """Execute a tool function."""
        try:
            if function_name == "create_chart":
                return await self.create_chart(**args)
            elif function_name == "create_dashboard":
                return await self.create_dashboard(**args)
            elif function_name == "create_kpi_card":
                return await self.create_kpi_card(**args)
            elif function_name == "create_table":
                return await self.create_table(**args)
            elif function_name == "suggest_visualization":
                return await self.suggest_visualization(**args)
            else:
                return {"error": f"Unknown function: {function_name}"}
        except Exception as e:
            return {"error": str(e)}

    # ------------------------------------------------------------------
    # Chart
    # ------------------------------------------------------------------

    async def create_chart(
        self,
        chart_type: str,
        data: Dict[str, Any],
        title: Optional[str] = None,
        x_label: Optional[str] = None,
        y_label: Optional[str] = None,
        colors: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Create a Recharts-compatible chart payload.

        The ``data`` dict coming from the LLM can have several shapes:
        - ``{"x": [...], "y": [...]}``  (single series)
        - ``{"labels": [...], "values": [...]}``  (single series, alternate keys)
        - ``{"x": [...], "series": {"Revenue": [...], "Cost": [...]}}``  (multi-series)
        - ``{"items": [{"name": "...", "value": ...}, ...]}``  (pre-shaped)

        All are normalised into a flat list of dicts that Recharts expects:
        ``[{"name": "Q1", "value": 100, "revenue": 100, "cost": 50}, ...]``
        """
        self.chart_counter += 1
        chart_colors = colors or DEFAULT_COLORS

        recharts_data = self._normalize_data(data)

        visualization = {
            "type": "chart",
            "config": {
                "chartType": chart_type,
                "title": title or f"{chart_type.title()} Chart",
                "xAxisLabel": x_label or "",
                "yAxisLabel": y_label or "",
                "colors": chart_colors,
            },
            "data": recharts_data,
        }

        return {"visualization": visualization}

    def _normalize_data(self, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        """
        Convert various data shapes into the flat-dict list Recharts needs.

        Each entry must have at least ``name`` (category label) and ``value``.
        Additional numeric keys are preserved for multi-series rendering.
        """
        # Already pre-shaped as a list of dicts
        if "items" in data and isinstance(data["items"], list):
            rows = data["items"]
            # Ensure every row has a "name" key
            for row in rows:
                if "name" not in row:
                    row["name"] = str(row.get("label", ""))
            return rows

        labels = data.get("x") or data.get("labels") or []
        values = data.get("y") or data.get("values") or []
        series: Dict[str, list] = data.get("series", {})

        # If labels is empty but we have series data, generate indices
        if not labels and (values or series):
            length = len(values) if values else (len(next(iter(series.values()))) if series else 0)
            labels = [str(i + 1) for i in range(length)]

        result: List[Dict[str, Any]] = []
        for i, label in enumerate(labels):
            row: Dict[str, Any] = {"name": str(label)}

            # Single-series value
            if i < len(values):
                row["value"] = values[i]

            # Multi-series values
            for series_name, series_values in series.items():
                key = series_name.lower().replace(" ", "_")
                if i < len(series_values):
                    row[key] = series_values[i]

            # If we only have multi-series but no single "value", pick the first series as value
            if "value" not in row and series:
                first_key = list(series.keys())[0].lower().replace(" ", "_")
                row["value"] = row.get(first_key, 0)

            result.append(row)

        return result

    # ------------------------------------------------------------------
    # KPI / Metric
    # ------------------------------------------------------------------

    async def create_kpi_card(
        self,
        title: str,
        value: str,
        change: Optional[str] = None,
        trend: Optional[str] = None,
        period: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create a KPI metric card in the frontend-expected format."""
        visualization = {
            "type": "metric",
            "data": {
                "label": title,
                "value": value,
                "change": change or "",
                "trend": trend or "neutral",
                "period": period or "",
            },
        }
        return {"visualization": visualization}

    # ------------------------------------------------------------------
    # Table
    # ------------------------------------------------------------------

    async def create_table(
        self,
        headers: List[str],
        rows: List[List[Any]],
        title: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create a data table in the frontend-expected format."""
        # Coerce every cell to a string for safe serialisation
        safe_rows = [
            [str(cell) for cell in row]
            for row in rows
        ]

        visualization = {
            "type": "table",
            "data": {
                "title": title or "Data Table",
                "headers": headers,
                "rows": safe_rows,
            },
        }
        return {"visualization": visualization}

    # ------------------------------------------------------------------
    # Dashboard (composite)
    # ------------------------------------------------------------------

    async def create_dashboard(
        self,
        title: str,
        charts: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """
        Create a dashboard containing multiple sections.

        Each entry in ``charts`` should be a dict that can be dispatched to
        create_chart, create_kpi_card, or create_table depending on its keys.
        """
        sections: List[Dict[str, Any]] = []

        for chart_config in charts:
            section_type = chart_config.get("type", chart_config.get("chart_type"))

            if section_type in ("metric", "kpi"):
                result = await self.create_kpi_card(
                    title=chart_config.get("title", ""),
                    value=chart_config.get("value", ""),
                    change=chart_config.get("change"),
                    trend=chart_config.get("trend"),
                    period=chart_config.get("period"),
                )
            elif section_type == "table":
                result = await self.create_table(
                    headers=chart_config.get("headers", []),
                    rows=chart_config.get("rows", []),
                    title=chart_config.get("title"),
                )
            else:
                # Treat as chart
                result = await self.create_chart(
                    chart_type=section_type or "bar",
                    data=chart_config.get("data", {}),
                    title=chart_config.get("title"),
                    x_label=chart_config.get("x_label"),
                    y_label=chart_config.get("y_label"),
                    colors=chart_config.get("colors"),
                )

            if "visualization" in result:
                sections.append(result["visualization"])

        visualization = {
            "type": "dashboard",
            "data": {
                "title": title,
                "sections": sections,
            },
        }
        return {"visualization": visualization}

    # ------------------------------------------------------------------
    # Suggestion helper
    # ------------------------------------------------------------------

    async def suggest_visualization(
        self,
        data_description: str,
        data_types: Optional[List[str]] = None,
        purpose: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Suggest the best visualization type for given data."""
        suggestions: List[Dict[str, Any]] = []

        purpose_lower = (purpose or "").lower()
        desc_lower = data_description.lower()

        if "comparison" in purpose_lower or "compare" in desc_lower:
            suggestions.append({"type": "bar", "reason": "Bar charts are excellent for comparing values across categories", "confidence": 0.9})
            suggestions.append({"type": "table", "reason": "Tables allow precise comparison of values", "confidence": 0.7})

        if "trend" in purpose_lower or "time" in desc_lower or "over time" in desc_lower:
            suggestions.append({"type": "line", "reason": "Line charts are ideal for showing trends over time", "confidence": 0.95})
            suggestions.append({"type": "area", "reason": "Area charts emphasize the magnitude of change over time", "confidence": 0.8})

        if "distribution" in purpose_lower or "spread" in desc_lower:
            suggestions.append({"type": "bar", "reason": "Bar charts can show distributions across buckets", "confidence": 0.85})
            suggestions.append({"type": "scatter", "reason": "Scatter plots can reveal distribution patterns", "confidence": 0.7})

        if "proportion" in purpose_lower or "percentage" in desc_lower or "share" in desc_lower:
            suggestions.append({"type": "pie", "reason": "Pie charts show proportions of a whole", "confidence": 0.85})

        if "correlation" in purpose_lower or "relationship" in desc_lower:
            suggestions.append({"type": "scatter", "reason": "Scatter plots reveal correlations between variables", "confidence": 0.9})

        if "performance" in purpose_lower or "multi" in desc_lower:
            suggestions.append({"type": "radar", "reason": "Radar charts compare multiple dimensions at once", "confidence": 0.8})

        # Default suggestions
        if not suggestions:
            suggestions = [
                {"type": "bar", "reason": "Bar charts are versatile and easy to understand", "confidence": 0.7},
                {"type": "line", "reason": "Line charts work well for most numeric data", "confidence": 0.6},
                {"type": "table", "reason": "Tables provide a detailed view of the data", "confidence": 0.5},
            ]

        suggestions.sort(key=lambda s: s["confidence"], reverse=True)

        return {
            "data": {
                "data_description": data_description,
                "purpose": purpose_lower,
                "suggestions": suggestions,
                "recommended": suggestions[0]["type"] if suggestions else "bar",
            }
        }
