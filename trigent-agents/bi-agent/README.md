# Trigent BI Agent

A Business Intelligence Agent built with Google's Agent Development Kit (ADK) for the TrigentAI Dashboard.

## Overview

The BI Agent is an intelligent assistant that helps users analyze their business data through:
- **Document Analysis**: Upload and analyze CSV, Excel, PDF files
- **Google Workspace Integration**: Connect to Gmail, Drive, Sheets, Docs, Calendar
- **Web Search**: Search the internet for business insights and news
- **Interactive Visualizations**: Generate charts, graphs, and dashboards
- **Natural Language Queries**: Ask questions in plain English

## Features

### 1. Document Processing
- Upload CSV, Excel, PDF, Word documents
- Automatic data extraction and analysis
- Schema detection and data profiling

### 2. Google Workspace Tools
- **Gmail**: Analyze email patterns, extract business communications
- **Google Drive**: Access and analyze files stored in Drive
- **Google Sheets**: Query and visualize spreadsheet data
- **Google Docs**: Extract insights from documents
- **Google Calendar**: Analyze meeting patterns, scheduling

### 3. Web Search & News
- Real-time web search for market research
- News aggregation for industry updates
- Competitor analysis

### 4. Interactive Visualizations
- Charts (bar, line, pie, scatter)
- Dashboards
- Data tables with filtering
- Export to PDF/PNG

## Architecture

```
bi-agent/
├── agent.py           # Main ADK agent definition
├── tools/             # Custom tools for the agent
│   ├── document_tool.py
│   ├── google_workspace_tool.py
│   ├── web_search_tool.py
│   └── visualization_tool.py
├── prompts/           # Agent prompts and instructions
│   └── system_prompt.txt
├── config/            # Configuration files
│   └── agent_config.yaml
├── tests/             # Test cases
│   └── test_agent.py
└── requirements.txt   # Python dependencies
```

## Setup

### Prerequisites
- Python 3.10+
- Google Cloud Project with APIs enabled
- Google ADK installed

### Installation

```bash
# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Set environment variables
export GOOGLE_CLOUD_PROJECT=your-project-id
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
```

### Running Locally

```bash
# Run the agent
python agent.py

# Or use ADK CLI
adk run agent.py
```

## API Keys Required

1. **Google Cloud Project**:
   - Vertex AI API
   - Gmail API
   - Google Drive API
   - Google Sheets API
   - Google Docs API
   - Google Calendar API

2. **Search APIs** (optional):
   - Google Custom Search API
   - News API

## Usage

```python
from bi_agent import BIAgent

# Initialize agent
agent = BIAgent()

# Query the agent
response = agent.query("What were our top 5 products by revenue last quarter?")
print(response)

# Analyze uploaded file
response = agent.analyze_file("sales_data.csv")
print(response)
```

## Deployment

### Local Testing
```bash
python -m pytest tests/
```

### Deploy to Vertex AI Agent Engine
```bash
adk deploy --project your-project-id --region us-central1
```

## License

MIT License - TrigentAI
