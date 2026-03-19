"""
TrigentAI BI Agent Test Suite
"""

import pytest
import asyncio
from pathlib import Path
import sys

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent.parent))

from tools.document_tool import DocumentTool
from tools.google_workspace_tool import GoogleWorkspaceTool
from tools.web_search_tool import WebSearchTool
from tools.visualization_tool import VisualizationTool


class TestDocumentTool:
    """Tests for DocumentTool."""
    
    @pytest.fixture
    def tool(self):
        return DocumentTool()
    
    def test_has_function(self, tool):
        assert tool.has_function("analyze_document")
        assert tool.has_function("extract_data")
        assert tool.has_function("get_document_schema")
        assert not tool.has_function("unknown_function")
    
    def test_get_declarations(self, tool):
        declarations = tool.get_declarations()
        assert len(declarations) == 3
        assert declarations[0].name == "analyze_document"
    
    @pytest.mark.asyncio
    async def test_analyze_nonexistent_file(self, tool):
        result = await tool.analyze_document("/nonexistent/file.csv")
        assert "error" in result
        assert "not found" in result["error"].lower()


class TestGoogleWorkspaceTool:
    """Tests for GoogleWorkspaceTool."""
    
    @pytest.fixture
    def tool(self):
        return GoogleWorkspaceTool()
    
    def test_has_function(self, tool):
        assert tool.has_function("search_emails")
        assert tool.has_function("list_drive_files")
        assert tool.has_function("read_spreadsheet")
        assert tool.has_function("read_document")
        assert tool.has_function("get_calendar_events")
        assert not tool.has_function("unknown_function")
    
    def test_get_declarations(self, tool):
        declarations = tool.get_declarations()
        assert len(declarations) >= 10
    
    @pytest.mark.asyncio
    async def test_search_emails(self, tool):
        result = await tool.search_emails("test query")
        assert "data" in result
        assert "emails" in result["data"]
        assert isinstance(result["data"]["emails"], list)
    
    @pytest.mark.asyncio
    async def test_list_drive_files(self, tool):
        result = await tool.list_drive_files()
        assert "data" in result
        assert "files" in result["data"]
    
    @pytest.mark.asyncio
    async def test_get_calendar_events(self, tool):
        result = await tool.get_calendar_events(days_ahead=7)
        assert "data" in result
        assert "events" in result["data"]


class TestWebSearchTool:
    """Tests for WebSearchTool."""
    
    @pytest.fixture
    def tool(self):
        return WebSearchTool()
    
    def test_has_function(self, tool):
        assert tool.has_function("web_search")
        assert tool.has_function("search_news")
        assert tool.has_function("analyze_competitor")
        assert tool.has_function("market_research")
        assert not tool.has_function("unknown_function")
    
    @pytest.mark.asyncio
    async def test_web_search(self, tool):
        result = await tool.web_search("business intelligence trends")
        assert "data" in result
        assert "results" in result["data"]
        assert isinstance(result["data"]["results"], list)
    
    @pytest.mark.asyncio
    async def test_search_news(self, tool):
        result = await tool.search_news("technology", days=7)
        assert "data" in result
        assert "articles" in result["data"]
    
    @pytest.mark.asyncio
    async def test_analyze_competitor(self, tool):
        result = await tool.analyze_competitor("Test Company")
        assert "data" in result
        assert "company" in result["data"]
    
    @pytest.mark.asyncio
    async def test_market_research(self, tool):
        result = await tool.market_research("SaaS")
        assert "data" in result
        assert "industry" in result["data"]


class TestVisualizationTool:
    """Tests for VisualizationTool."""
    
    @pytest.fixture
    def tool(self):
        return VisualizationTool()
    
    def test_has_function(self, tool):
        assert tool.has_function("create_chart")
        assert tool.has_function("create_dashboard")
        assert tool.has_function("create_kpi_card")
        assert tool.has_function("create_table")
        assert tool.has_function("suggest_visualization")
        assert not tool.has_function("unknown_function")
    
    @pytest.mark.asyncio
    async def test_create_bar_chart(self, tool):
        result = await tool.create_chart(
            chart_type="bar",
            data={"x": ["A", "B", "C"], "y": [10, 20, 30]},
            title="Test Bar Chart"
        )
        assert "visualization" in result
        assert result["visualization"]["type"] == "bar"
        assert "config" in result["visualization"]
    
    @pytest.mark.asyncio
    async def test_create_line_chart(self, tool):
        result = await tool.create_chart(
            chart_type="line",
            data={"x": [1, 2, 3, 4, 5], "y": [10, 25, 15, 30, 20]},
            title="Test Line Chart"
        )
        assert "visualization" in result
        assert result["visualization"]["type"] == "line"
    
    @pytest.mark.asyncio
    async def test_create_pie_chart(self, tool):
        result = await tool.create_chart(
            chart_type="pie",
            data={"labels": ["A", "B", "C"], "values": [30, 50, 20]}
        )
        assert "visualization" in result
        assert result["visualization"]["type"] == "pie"
    
    @pytest.mark.asyncio
    async def test_create_kpi_card(self, tool):
        result = await tool.create_kpi_card(
            title="Revenue",
            value="$1.2M",
            change=15.5,
            trend="up"
        )
        assert "visualization" in result
        assert result["visualization"]["type"] == "kpi"
        assert result["visualization"]["trend_color"] == "#9CF35B"
    
    @pytest.mark.asyncio
    async def test_create_table(self, tool):
        result = await tool.create_table(
            headers=["Name", "Value"],
            rows=[["A", 10], ["B", 20]],
            title="Test Table"
        )
        assert "visualization" in result
        assert result["visualization"]["type"] == "table"
        assert result["visualization"]["row_count"] == 2
    
    @pytest.mark.asyncio
    async def test_suggest_visualization_comparison(self, tool):
        result = await tool.suggest_visualization(
            data_description="Sales by region",
            purpose="comparison"
        )
        assert "data" in result
        assert "suggestions" in result["data"]
        assert result["data"]["recommended"] == "bar"
    
    @pytest.mark.asyncio
    async def test_suggest_visualization_trend(self, tool):
        result = await tool.suggest_visualization(
            data_description="Revenue over time",
            purpose="trend"
        )
        assert "data" in result
        assert result["data"]["recommended"] == "line"


# Run tests
if __name__ == "__main__":
    pytest.main([__file__, "-v"])
