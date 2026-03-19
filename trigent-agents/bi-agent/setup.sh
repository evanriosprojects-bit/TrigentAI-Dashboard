#!/bin/bash

# TrigentAI BI Agent - Local Setup Script
# This script sets up the development environment for the BI Agent

set -e

echo "🚀 TrigentAI BI Agent - Local Setup"
echo "===================================="

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check Python version
echo -e "\n${YELLOW}Checking Python version...${NC}"
python_version=$(python3 --version 2>&1 | cut -d ' ' -f 2 | cut -d '.' -f 1-2)
required_version="3.10"

if [[ "$(printf '%s\n' "$required_version" "$python_version" | sort -V | head -n1)" == "$required_version" ]]; then
    echo -e "${GREEN}✓ Python $python_version detected${NC}"
else
    echo -e "${RED}✗ Python 3.10+ required. Please install Python 3.10 or higher.${NC}"
    exit 1
fi

# Navigate to bi-agent directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Create virtual environment
echo -e "\n${YELLOW}Creating virtual environment...${NC}"
if [ -d "venv" ]; then
    echo "Virtual environment already exists. Removing..."
    rm -rf venv
fi
python3 -m venv venv
echo -e "${GREEN}✓ Virtual environment created${NC}"

# Activate virtual environment
echo -e "\n${YELLOW}Activating virtual environment...${NC}"
source venv/bin/activate
echo -e "${GREEN}✓ Virtual environment activated${NC}"

# Upgrade pip
echo -e "\n${YELLOW}Upgrading pip...${NC}"
pip install --upgrade pip

# Install dependencies
echo -e "\n${YELLOW}Installing dependencies...${NC}"
pip install -r requirements.txt
echo -e "${GREEN}✓ Dependencies installed${NC}"

# Create .env file if it doesn't exist
if [ ! -f ".env" ]; then
    echo -e "\n${YELLOW}Creating .env file from template...${NC}"
    cp .env.example .env
    echo -e "${GREEN}✓ .env file created - please update with your credentials${NC}"
else
    echo -e "\n${GREEN}✓ .env file already exists${NC}"
fi

# Create tokens directory
echo -e "\n${YELLOW}Creating tokens directory...${NC}"
mkdir -p tokens
echo -e "${GREEN}✓ Tokens directory created${NC}"

# Create outputs directory for visualizations
echo -e "\n${YELLOW}Creating outputs directory...${NC}"
mkdir -p outputs
echo -e "${GREEN}✓ Outputs directory created${NC}"

echo -e "\n${GREEN}===================================="
echo "✓ Setup complete!"
echo "===================================="
echo -e "${NC}"
echo "Next steps:"
echo "1. Edit .env file with your Google Cloud credentials"
echo "2. Activate the virtual environment: source venv/bin/activate"
echo "3. Run tests: pytest tests/ -v"
echo "4. Start the agent: python agent.py"
echo ""
echo "Required Google Cloud setup:"
echo "- Enable Vertex AI API"
echo "- Create a service account with Vertex AI permissions"
echo "- Download the service account key JSON"
echo ""
echo "Optional APIs to enable:"
echo "- Gmail API (for email integration)"
echo "- Google Drive API (for file integration)"
echo "- Google Sheets API (for spreadsheet integration)"
echo "- Google Docs API (for document integration)"
echo "- Google Calendar API (for calendar integration)"
echo "- Custom Search API (for web search)"
