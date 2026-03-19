"""
Visualization Tool for BI Agent
Creates interactive charts, graphs, and dashboards
"""

import os
import json
from typing import Dict, Any, List, Optional, Union
from datetime import datetime

from google.genai import types


class VisualizationTool:
    """
    Tool for creating data visualizations.
    
    Capabilities:
    - Bar charts, line charts, pie charts
    - Scatter plots, histograms
    - Heatmaps, treemaps
    - Interactive dashboards
    - Export to various formats
    """
    
    def __init__(self):
        self.output_dir = os.getenv("VISUALIZATION_OUTPUT_DIR", "./visualizations")
        self.chart_counter = 0
    
    def get_declarations(self) -> List[types.FunctionDeclaration]:
        """Return function declarations for this tool."""
        return [
            types.FunctionDeclaration(
                name="create_chart",
                description="Create a data visualization chart",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "chart_type": types.Schema(
                            type=types.Type.STRING,
                            enum=["bar", "line", "pie", "scatter", "histogram", "heatmap", "treemap", "area", "donut"],
                            description="Type of chart to create"
                        ),
                        "data": types.Schema(
                            type=types.Type.OBJECT,
                            description="Data for the chart (x values, y values, labels, etc.)"
                        ),
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="Chart title"
                        ),
                        "x_label": types.Schema(
                            type=types.Type.STRING,
                            description="Label for x-axis"
                        ),
                        "y_label": types.Schema(
                            type=types.Type.STRING,
                            description="Label for y-axis"
                        ),
                        "colors": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Custom colors for the chart"
                        ),
                    },
                    required=["chart_type", "data"]
                )
            ),
            types.FunctionDeclaration(
                name="create_dashboard",
                description="Create a dashboard with multiple visualizations",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="Dashboard title"
                        ),
                        "charts": types.Schema(
                            type=types.Type.ARRAY,
                            description="Array of chart configurations"
                        ),
                        "layout": types.Schema(
                            type=types.Type.STRING,
                            enum=["grid", "rows", "columns"],
                            description="Dashboard layout type"
                        ),
                    },
                    required=["title", "charts"]
                )
            ),
            types.FunctionDeclaration(
                name="create_kpi_card",
                description="Create a KPI (Key Performance Indicator) card",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="KPI title"
                        ),
                        "value": types.Schema(
                            type=types.Type.STRING,
                            description="KPI value"
                        ),
                        "change": types.Schema(
                            type=types.Type.NUMBER,
                            description="Percentage change (positive or negative)"
                        ),
                        "trend": types.Schema(
                            type=types.Type.STRING,
                            enum=["up", "down", "stable"],
                            description="Trend direction"
                        ),
                        "icon": types.Schema(
                            type=types.Type.STRING,
                            description="Icon name for the KPI"
                        ),
                    },
                    required=["title", "value"]
                )
            ),
            types.FunctionDeclaration(
                name="create_table",
                description="Create a data table visualization",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(
                            type=types.Type.STRING,
                            description="Table title"
                        ),
                        "headers": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Table column headers"
                        ),
                        "rows": types.Schema(
                            type=types.Type.ARRAY,
                            description="Table data rows"
                        ),
                        "sortable": types.Schema(
                            type=types.Type.BOOLEAN,
                            description="Whether columns are sortable"
                        ),
                    },
                    required=["headers", "rows"]
                )
            ),
            types.FunctionDeclaration(
                name="suggest_visualization",
                description="Suggest the best visualization type for given data",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "data_description": types.Schema(
                            type=types.Type.STRING,
                            description="Description of the data to visualize"
                        ),
                        "data_types": types.Schema(
                            type=types.Type.ARRAY,
                            items=types.Schema(type=types.Type.STRING),
                            description="Types of data columns (categorical, numeric, temporal, etc.)"
                        ),
                        "purpose": types.Schema(
                            type=types.Type.STRING,
                            description="Purpose of the visualization (comparison, trend, distribution, etc.)"
                        ),
                    },
                    required=["data_description"]
                )
            ),
        ]
    
    def has_function(self, name: str) -> bool:
        """Check if this tool has a function with the given name."""
        return name in [
            "create_chart", "create_dashboard", "create_kpi_card",
            "create_table", "suggest_visualization"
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
    
    async def create_chart(
        self,
        chart_type: str,
        data: Dict[str, Any],
        title: Optional[str] = None,
        x_label: Optional[str] = None,
        y_label: Optional[str] = None,
        colors: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Create a chart visualization.
        
        Returns Plotly chart configuration that can be rendered client-side.
        """
        self.chart_counter += 1
        chart_id = f"chart_{self.chart_counter}_{datetime.now().strftime('%Y%m%d%H%M%S')}"
        
        # Default color palette (TrigentAI brand colors)
        default_colors = [
            "#9CF35B",  # Trigent Green
            "#25C6F7",  # Cyan
            "#E93841",  # Red
            "#A855F7",  # Purple
            "#F59E0B",  # Orange
            "#10B981",  # Emerald
            "#EC4899",  # Pink
            "#6366F1",  # Indigo
        ]
        
        chart_colors = colors or default_colors
        
        # Build Plotly configuration based on chart type
        plotly_config = self._build_plotly_config(
            chart_type, data, title, x_label, y_label, chart_colors
        )
        
        return {
            "visualization": {
                "id": chart_id,
                "type": chart_type,
                "title": title or f"{chart_type.title()} Chart",
                "config": plotly_config,
                "created_at": datetime.now().isoformat()
            }
        }
    
    def _build_plotly_config(
        self,
        chart_type: str,
        data: Dict[str, Any],
        title: Optional[str],
        x_label: Optional[str],
        y_label: Optional[str],
        colors: List[str]
    ) -> Dict[str, Any]:
        """Build Plotly chart configuration."""
        
        # Extract common data
        x = data.get("x", data.get("labels", []))
        y = data.get("y", data.get("values", []))
        
        # Base layout
        layout = {
            "title": {"text": title, "font": {"color": "#FFFFFF"}},
            "paper_bgcolor": "rgba(0,0,0,0)",
            "plot_bgcolor": "rgba(0,0,0,0)",
            "font": {"color": "#9CA3AF"},
            "xaxis": {
                "title": x_label,
                "gridcolor": "rgba(156, 163, 175, 0.1)",
                "zerolinecolor": "rgba(156, 163, 175, 0.2)"
            },
            "yaxis": {
                "title": y_label,
                "gridcolor": "rgba(156, 163, 175, 0.1)",
                "zerolinecolor": "rgba(156, 163, 175, 0.2)"
            },
            "showlegend": True,
            "legend": {"font": {"color": "#9CA3AF"}}
        }
        
        # Build traces based on chart type
        if chart_type == "bar":
            traces = [{
                "type": "bar",
                "x": x,
                "y": y,
                "marker": {"color": colors[0]}
            }]
        
        elif chart_type == "line":
            traces = [{
                "type": "scatter",
                "mode": "lines+markers",
                "x": x,
                "y": y,
                "line": {"color": colors[0], "width": 2},
                "marker": {"size": 6}
            }]
        
        elif chart_type == "area":
            traces = [{
                "type": "scatter",
                "mode": "lines",
                "x": x,
                "y": y,
                "fill": "tozeroy",
                "line": {"color": colors[0]},
                "fillcolor": f"rgba(156, 243, 91, 0.3)"
            }]
        
        elif chart_type in ["pie", "donut"]:
            traces = [{
                "type": "pie",
                "labels": x,
                "values": y,
                "marker": {"colors": colors[:len(x)]},
                "hole": 0.4 if chart_type == "donut" else 0
            }]
            # Remove axis for pie charts
            layout.pop("xaxis", None)
            layout.pop("yaxis", None)
        
        elif chart_type == "scatter":
            traces = [{
                "type": "scatter",
                "mode": "markers",
                "x": x,
                "y": y,
                "marker": {
                    "color": colors[0],
                    "size": 10,
                    "opacity": 0.7
                }
            }]
        
        elif chart_type == "histogram":
            traces = [{
                "type": "histogram",
                "x": y,  # histogram uses single dimension
                "marker": {"color": colors[0]}
            }]
        
        elif chart_type == "heatmap":
            z = data.get("z", [[]])
            traces = [{
                "type": "heatmap",
                "x": x,
                "y": data.get("y_categories", []),
                "z": z,
                "colorscale": [
                    [0, "#1a1a1a"],
                    [0.5, "#9CF35B"],
                    [1, "#25C6F7"]
                ]
            }]
        
        elif chart_type == "treemap":
            traces = [{
                "type": "treemap",
                "labels": x,
                "parents": data.get("parents", [""] * len(x)),
                "values": y,
                "marker": {"colors": colors}
            }]
        
        else:
            # Default to bar chart
            traces = [{
                "type": "bar",
                "x": x,
                "y": y,
                "marker": {"color": colors[0]}
            }]
        
        return {
            "data": traces,
            "layout": layout
        }
    
    async def create_dashboard(
        self,
        title: str,
        charts: List[Dict[str, Any]],
        layout: str = "grid"
    ) -> Dict[str, Any]:
        """Create a dashboard with multiple visualizations."""
        dashboard_id = f"dashboard_{datetime.now().strftime('%Y%m%d%H%M%S')}"
        
        # Process each chart
        processed_charts = []
        for i, chart_config in enumerate(charts):
            chart_result = await self.create_chart(**chart_config)
            if "visualization" in chart_result:
                processed_charts.append(chart_result["visualization"])
        
        return {
            "visualization": {
                "id": dashboard_id,
                "type": "dashboard",
                "title": title,
                "layout": layout,
                "charts": processed_charts,
                "created_at": datetime.now().isoformat()
            }
        }
    
    async def create_kpi_card(
        self,
        title: str,
        value: str,
        change: Optional[float] = None,
        trend: Optional[str] = None,
        icon: Optional[str] = None
    ) -> Dict[str, Any]:
        """Create a KPI card visualization."""
        kpi_id = f"kpi_{datetime.now().strftime('%Y%m%d%H%M%S')}"
        
        # Determine trend color
        trend_color = "#9CF35B" if trend == "up" else "#E93841" if trend == "down" else "#9CA3AF"
        
        return {
            "visualization": {
                "id": kpi_id,
                "type": "kpi",
                "title": title,
                "value": value,
                "change": change,
                "trend": trend,
                "trend_color": trend_color,
                "icon": icon,
                "created_at": datetime.now().isoformat()
            }
        }
    
    async def create_table(
        self,
        headers: List[str],
        rows: List[List[Any]],
        title: Optional[str] = None,
        sortable: bool = True
    ) -> Dict[str, Any]:
        """Create a data table visualization."""
        table_id = f"table_{datetime.now().strftime('%Y%m%d%H%M%S')}"
        
        return {
            "visualization": {
                "id": table_id,
                "type": "table",
                "title": title,
                "headers": headers,
                "rows": rows,
                "sortable": sortable,
                "row_count": len(rows),
                "created_at": datetime.now().isoformat()
            }
        }
    
    async def suggest_visualization(
        self,
        data_description: str,
        data_types: Optional[List[str]] = None,
        purpose: Optional[str] = None
    ) -> Dict[str, Any]:
        """Suggest the best visualization type for given data."""
        
        suggestions = []
        
        # Analyze purpose
        purpose = (purpose or "").lower()
        data_desc = data_description.lower()
        
        if "comparison" in purpose or "compare" in data_desc:
            suggestions.append({
                "type": "bar",
                "reason": "Bar charts are excellent for comparing values across categories",
                "confidence": 0.9
            })
            suggestions.append({
                "type": "table",
                "reason": "Tables allow precise comparison of values",
                "confidence": 0.7
            })
        
        if "trend" in purpose or "time" in data_desc or "over time" in data_desc:
            suggestions.append({
                "type": "line",
                "reason": "Line charts are ideal for showing trends over time",
                "confidence": 0.95
            })
            suggestions.append({
                "type": "area",
                "reason": "Area charts emphasize the magnitude of change over time",
                "confidence": 0.8
            })
        
        if "distribution" in purpose or "spread" in data_desc:
            suggestions.append({
                "type": "histogram",
                "reason": "Histograms show the distribution of values",
                "confidence": 0.9
            })
            suggestions.append({
                "type": "scatter",
                "reason": "Scatter plots can reveal distribution patterns",
                "confidence": 0.7
            })
        
        if "proportion" in purpose or "percentage" in data_desc or "share" in data_desc:
            suggestions.append({
                "type": "pie",
                "reason": "Pie charts are good for showing proportions of a whole",
                "confidence": 0.85
            })
            suggestions.append({
                "type": "donut",
                "reason": "Donut charts are a modern alternative to pie charts",
                "confidence": 0.8
            })
        
        if "correlation" in purpose or "relationship" in data_desc:
            suggestions.append({
                "type": "scatter",
                "reason": "Scatter plots reveal correlations between variables",
                "confidence": 0.9
            })
            suggestions.append({
                "type": "heatmap",
                "reason": "Heatmaps can show correlation matrices",
                "confidence": 0.75
            })
        
        if "hierarchy" in purpose or "breakdown" in data_desc:
            suggestions.append({
                "type": "treemap",
                "reason": "Treemaps are excellent for hierarchical data",
                "confidence": 0.85
            })
        
        # Default suggestions if none matched
        if not suggestions:
            suggestions = [
                {"type": "bar", "reason": "Bar charts are versatile and easy to understand", "confidence": 0.7},
                {"type": "line", "reason": "Line charts work well for most numeric data", "confidence": 0.6},
                {"type": "table", "reason": "Tables provide a detailed view of the data", "confidence": 0.5},
            ]
        
        # Sort by confidence
        suggestions.sort(key=lambda x: x["confidence"], reverse=True)
        
        return {
            "data": {
                "data_description": data_description,
                "purpose": purpose,
                "suggestions": suggestions,
                "recommended": suggestions[0]["type"] if suggestions else "bar"
            }
        }
