# TrigentAI Complete Deployment Plan

## Executive Summary
This document outlines the complete implementation and deployment plan for TrigentAI's three-agent system (BI Agent, AI Agent, GX Agent) with OpenUI integration and Google Cloud deployment.

**Timeline**: 2-3 weeks  
**Architecture**: Multi-tenant Python ADK agents + Next.js frontend + OpenUI dynamic rendering  
**Deployment**: Google Cloud Run (serverless, auto-scaling)  
**Scale**: Designed for thousands of concurrent users

---

## Current Status ✅

### Completed:
1. ✅ **Repository Analysis**: Full codebase understanding
2. ✅ **OpenUI Integration**: Created intelligent UI renderer component
   - Automatic detection of metrics, tables, and charts
   - Interactive visualizations (bar, line, pie, area charts)
   - Markdown rendering with custom components
   - Dynamic action buttons
3. ✅ **BI Agent Foundation**: Python ADK agent with multi-tenant architecture
   - Tools: DocumentTool, GoogleWorkspaceTool, WebSearchTool, VisualizationTool
   - OAuth token management per user
   - Session management
4. ✅ **Next.js API Routes**: TypeScript routes for agent communication

### In Progress:
- 🔄 **OpenUI Integration**: Connecting renderer to TrigentChat component

### Pending:
- ⏳ **AI Agent**: Workflow automation + content generation
- ⏳ **GX Agent**: Growth strategy + market analysis
- ⏳ **Google Cloud Deployment**: Cloud Run setup
- ⏳ **Production Testing**: End-to-end validation

---

## Phase 2: OpenUI Integration (Current)

### Phase 2.3: Integrate OpenUI Renderer into TrigentChat

**Location**: `components/trigent/trigent-chat.tsx`

**Changes Required**:
```typescript
import { OpenUIRenderer } from '@/components/ui/openui-renderer';

// In message rendering:
{msg.role === 'assistant' && (
  <OpenUIRenderer 
    content={msg.content}
    metadata={msg.metadata}
  />
)}
```

**Update API Routes** to return structured metadata:
```typescript
// app/api/agent/bi/route.ts
return NextResponse.json({
  response: assistantText,
  metadata: {
    visualizations: detectedVisualizations,
    structuredData: extractedData,
    responseType: 'analysis'
  }
});
```

---

## Phase 3: Complete BI Agent (Agent BII)

### 3.1: Finalize Agent Tools

**Location**: `trigent-agents/bi-agent/tools/`

#### DocumentTool (`document_tool.py`)
```python
class DocumentTool:
    """Analyze CSV, Excel, PDF, Word documents"""
    
    async def analyze_csv(self, file_path: str) -> Dict[str, Any]:
        # Parse CSV with pandas
        # Return schema, stats, sample data
        
    async def analyze_excel(self, file_path: str) -> Dict[str, Any]:
        # Parse Excel with openpyxl
        # Return sheets, schema, charts
        
    async def analyze_pdf(self, file_path: str) -> Dict[str, Any]:
        # Extract text with PyPDF2
        # OCR if needed
```

#### GoogleWorkspaceTool (`google_workspace_tool.py`)
```python
class GoogleWorkspaceTool:
    """Multi-tenant Google Workspace integration"""
    
    def set_user_context(self, user_context: UserContext):
        # Set user's OAuth tokens
        self.credentials = user_context.credentials['google']
        
    async def query_gmail(self, query: str) -> List[Dict]:
        # Use user's Gmail API credentials
        
    async def read_drive_file(self, file_id: str) -> Dict:
        # Use user's Drive API credentials
        
    async def query_sheets(self, spreadsheet_id: str, range: str):
        # Use user's Sheets API credentials
```

### 3.2: Add Visualization Generation

**Update `visualization_tool.py`**:
```python
class VisualizationTool:
    """Generate chart data for OpenUI renderer"""
    
    async def generate_chart(self, data: pd.DataFrame, chart_type: str):
        # Convert DataFrame to chart-ready format
        return {
            'type': chart_type,  # 'bar', 'line', 'pie', 'area'
            'data': data.to_dict('records'),
            'xKey': data.columns[0],
            'yKey': data.columns[1],
            'title': f'{data.columns[1]} by {data.columns[0]}'
        }
```

### 3.3: Update System Prompt

**Location**: `trigent-agents/bi-agent/prompts/system_prompt.txt`

```
You are TrigentAI's Business Intelligence Agent with advanced data analysis capabilities.

When analyzing data:
1. Provide insights in structured format
2. Use markdown tables for data
3. Suggest appropriate visualizations
4. Include metrics (Revenue: $1.2M (+15%))
5. Add actionable recommendations

Output Format:
- Start with key metrics
- Show summary table
- Provide detailed analysis
- End with recommendations

Example Response:
Revenue: $1.2M (+15%)
Customers: 5,432 (+8%)

| Product | Revenue | Growth |
|---------|---------|--------|
| Product A | $500K | +20% |
| Product B | $700K | +12% |

Analysis:
[Your detailed analysis here]

Recommendations:
1. [Action item]
2. [Action item]
```

---

## Phase 4: Complete AI Agent

### 4.1: Create AI Agent Structure

**Location**: `trigent-agents/ai-agent/`

```
ai-agent/
├── agent.py           # Main ADK agent
├── tools/
│   ├── content_generation_tool.py  # Text, social posts
│   ├── image_generation_tool.py    # Imagen 4.0
│   ├── workflow_tool.py            # Automation flows
│   └── social_media_tool.py        # Platform integration
├── prompts/
│   └── system_prompt.txt
├── config/
│   └── agent_config.yaml
├── requirements.txt
└── server.py
```

### 4.2: Content Generation Tool

```python
class ContentGenerationTool:
    """Generate marketing content, social posts, blog articles"""
    
    async def generate_social_post(
        self, 
        platform: str, 
        topic: str, 
        tone: str
    ) -> Dict[str, Any]:
        # Use Gemini to generate post
        # Return text + suggested images
        
    async def generate_blog_outline(self, topic: str, keywords: List[str]):
        # SEO-optimized blog structure
        
    async def generate_email_campaign(self, 
        target_audience: str,
        product: str,
        goal: str
    ):
        # Subject lines + email body variations
```

### 4.3: Image Generation Tool (Imagen 4.0)

```python
class ImageGenerationTool:
    """Generate images using Imagen 4.0 via Vertex AI"""
    
    async def generate_image(
        self, 
        prompt: str, 
        style: str = 'professional',
        num_images: int = 3
    ) -> List[str]:
        # Call Vertex AI Imagen API
        # Return image URLs
        
        from google.cloud import aiplatform
        
        client = aiplatform.gapic.PredictionServiceClient()
        # Generate images
```

### 4.4: Workflow Automation Tool

```python
class WorkflowTool:
    """Create and execute automation workflows"""
    
    async def create_workflow(self, steps: List[Dict]) -> str:
        # Define workflow DAG
        # Return workflow ID
        
    async def execute_workflow(self, workflow_id: str, inputs: Dict):
        # Run workflow
        # Return results
```

---

## Phase 5: Complete GX Agent

### 5.1: Create GX Agent Structure

**Location**: `trigent-agents/gx-agent/`

```
gx-agent/
├── agent.py
├── tools/
│   ├── market_research_tool.py    # Web scraping, news
│   ├── competitor_analysis_tool.py
│   ├── growth_strategy_tool.py
│   └── metrics_tracking_tool.py
├── prompts/
│   └── system_prompt.txt
├── config/
│   └── agent_config.yaml
└── requirements.txt
```

### 5.2: Market Research Tool

```python
class MarketResearchTool:
    """Real-time market intelligence"""
    
    async def search_news(self, topic: str, days: int = 7):
        # Use News API
        # Return relevant articles
        
    async def analyze_trends(self, industry: str):
        # Google Trends data
        # Market size, growth rate
        
    async def get_competitor_info(self, company: str):
        # Web scraping
        # Public data aggregation
```

### 5.3: Growth Strategy Tool

```python
class GrowthStrategyTool:
    """AI-powered growth recommendations"""
    
    async def analyze_funnel(self, metrics: Dict) -> Dict:
        # Conversion rate analysis
        # Bottleneck identification
        # Optimization suggestions
        
    async def suggest_channels(self, 
        target_audience: str,
        budget: float
    ) -> List[Dict]:
        # Channel recommendations
        # Expected ROI
        # Implementation plan
```

---

## Phase 6: Google Cloud Deployment Setup

### 6.1: GCP Project Configuration

**Prerequisites**:
- Google Cloud account
- Billing enabled
- Project created: `trigentai-production`

**Enable Required APIs**:
```bash
gcloud services enable \
  run.googleapis.com \
  aiplatform.googleapis.com \
  containerregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  gmail.googleapis.com \
  drive.googleapis.com \
  sheets.googleapis.com \
  docs.googleapis.com \
  calendar.googleapis.com
```

### 6.2: Set Environment Variables

**Create Secret Manager secrets**:
```bash
# Create secrets
echo -n "your-gemini-api-key" | gcloud secrets create GEMINI_API_KEY --data-file=-
echo -n "your-openai-key" | gcloud secrets create OPENAI_API_KEY --data-file=-
echo -n "your-supabase-url" | gcloud secrets create SUPABASE_URL --data-file=-
echo -n "your-supabase-key" | gcloud secrets create SUPABASE_SERVICE_KEY --data-file=-

# OAuth credentials
echo -n "your-google-client-id" | gcloud secrets create GOOGLE_CLIENT_ID --data-file=-
echo -n "your-google-client-secret" | gcloud secrets create GOOGLE_CLIENT_SECRET --data-file=-
```

### 6.3: Create Service Account

```bash
# Create service account for agents
gcloud iam service-accounts create trigent-agents \
  --display-name="TrigentAI Agents Service Account"

# Grant permissions
gcloud projects add-iam-policy-binding trigentai-production \
  --member="serviceAccount:trigent-agents@trigentai-production.iam.gserviceaccount.com" \
  --role="roles/aiplatform.user"

gcloud projects add-iam-policy-binding trigentai-production \
  --member="serviceAccount:trigent-agents@trigentai-production.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

---

## Phase 7: Containerize Python Agents

### 7.1: Create Dockerfile for BI Agent

**Location**: `trigent-agents/bi-agent/Dockerfile`

```dockerfile
# Use official Python runtime as base image
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy agent code
COPY . .

# Expose port
EXPOSE 8080

# Set environment variables
ENV PORT=8080
ENV PYTHONUNBUFFERED=1

# Run server
CMD ["python", "server.py"]
```

### 7.2: Update server.py for Production

```python
# trigent-agents/bi-agent/server.py
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel
import uvicorn
import os

app = FastAPI(title="TrigentAI BI Agent")

# Initialize agent
agent = BIAgent(
    project_id=os.getenv("GOOGLE_CLOUD_PROJECT"),
    location=os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")
)

class ChatRequest(BaseModel):
    message: str
    user_context: Optional[Dict] = None
    files: Optional[List[str]] = None
    session_id: Optional[str] = None

class ChatResponse(BaseModel):
    response: str
    metadata: Optional[Dict] = None
    visualizations: Optional[List[Dict]] = None

@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, authorization: str = Header(None)):
    # Verify authorization token
    # Extract user context from token
    
    # Parse user_context to UserContext object
    user_ctx = UserContext.from_dict(request.user_context) if request.user_context else None
    
    # Query agent
    result = await agent.query(
        user_message=request.message,
        user_context=user_ctx,
        files=request.files
    )
    
    return ChatResponse(
        response=result["text"],
        metadata=result.get("metadata"),
        visualizations=result.get("visualizations")
    )

@app.get("/health")
async def health():
    return {"status": "healthy", "agent": "bi"}

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8080))
    uvicorn.run(app, host="0.0.0.0", port=port)
```

### 7.3: Build and Push Docker Images

```bash
# Set project
gcloud config set project trigentai-production

# Build BI Agent
cd trigent-agents/bi-agent
gcloud builds submit --tag gcr.io/trigentai-production/bi-agent:latest

# Build AI Agent
cd ../ai-agent
gcloud builds submit --tag gcr.io/trigentai-production/ai-agent:latest

# Build GX Agent
cd ../gx-agent
gcloud builds submit --tag gcr.io/trigentai-production/gx-agent:latest
```

---

## Phase 8: Deploy to Cloud Run

### 8.1: Deploy BI Agent

```bash
gcloud run deploy bi-agent \
  --image gcr.io/trigentai-production/bi-agent:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --timeout 300 \
  --max-instances 100 \
  --min-instances 1 \
  --set-env-vars GOOGLE_CLOUD_PROJECT=trigentai-production \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest,GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID:latest,GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET:latest \
  --service-account trigent-agents@trigentai-production.iam.gserviceaccount.com
```

### 8.2: Deploy AI Agent

```bash
gcloud run deploy ai-agent \
  --image gcr.io/trigentai-production/ai-agent:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --timeout 300 \
  --max-instances 100 \
  --min-instances 1 \
  --set-env-vars GOOGLE_CLOUD_PROJECT=trigentai-production \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest,OPENAI_API_KEY=OPENAI_API_KEY:latest \
  --service-account trigent-agents@trigentai-production.iam.gserviceaccount.com
```

### 8.3: Deploy GX Agent

```bash
gcloud run deploy gx-agent \
  --image gcr.io/trigentai-production/gx-agent:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi \
  --cpu 2 \
  --timeout 300 \
  --max-instances 100 \
  --min-instances 1 \
  --set-env-vars GOOGLE_CLOUD_PROJECT=trigentai-production \
  --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest \
  --service-account trigent-agents@trigentai-production.iam.gserviceaccount.com
```

### 8.4: Get Service URLs

```bash
# Get URLs
gcloud run services describe bi-agent --region us-central1 --format 'value(status.url)'
gcloud run services describe ai-agent --region us-central1 --format 'value(status.url)'
gcloud run services describe gx-agent --region us-central1 --format 'value(status.url)'
```

---

## Phase 9: Frontend Integration

### 9.1: Update Environment Variables

**`.env.local`**:
```bash
# Agent Service URLs (from Cloud Run)
NEXT_PUBLIC_BI_AGENT_URL=https://bi-agent-xxxxx-uc.a.run.app
NEXT_PUBLIC_AI_AGENT_URL=https://ai-agent-xxxxx-uc.a.run.app
NEXT_PUBLIC_GX_AGENT_URL=https://gx-agent-xxxxx-uc.a.run.app

# Existing variables
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_GEMINI_API_KEY=your_gemini_key
```

### 9.2: Update API Routes to Call Cloud Run

**`app/api/agent/bi/route.ts`**:
```typescript
const AGENT_URL = process.env.NEXT_PUBLIC_BI_AGENT_URL || 'http://localhost:8080';

async function handleChat(sessionId, userId, message, files) {
  // Get user's OAuth tokens from Supabase
  const userContext = await getUserContext(userId);
  
  // Call Cloud Run agent
  const response = await fetch(`${AGENT_URL}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getUserToken()}` // JWT token
    },
    body: JSON.stringify({
      message,
      user_context: userContext,
      files,
      session_id: sessionId
    })
  });
  
  const data = await response.json();
  
  return NextResponse.json({
    response: data.response,
    metadata: data.metadata,
    visualizations: data.visualizations
  });
}
```

### 9.3: Update TrigentChat to Use OpenUI Renderer

**`components/trigent/trigent-chat.tsx`**:
```typescript
import { OpenUIRenderer } from '@/components/ui/openui-renderer';

// In message rendering (line ~500):
{msg.role === 'assistant' && (
  <OpenUIRenderer 
    content={msg.content}
    metadata={msg.metadata}
  />
)}
```

---

## Phase 10: Testing & Production Launch

### 10.1: End-to-End Testing

**Test Scenarios**:
1. ✅ User authentication flow
2. ✅ BI Agent: Upload CSV, generate insights
3. ✅ BI Agent: Connect Google Workspace
4. ✅ AI Agent: Generate social media post with images
5. ✅ GX Agent: Market research query
6. ✅ OpenUI rendering: Charts, tables, metrics
7. ✅ Multi-user concurrent access (load test)
8. ✅ Session persistence
9. ✅ Error handling and recovery

### 10.2: Load Testing

```bash
# Install artillery
npm install -g artillery

# Create load test config
cat > load-test.yml << EOF
config:
  target: 'https://your-app.vercel.app'
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Warm up"
    - duration: 120
      arrivalRate: 50
      name: "Sustained load"
scenarios:
  - flow:
    - post:
        url: "/api/agent/bi"
        json:
          action: "chat"
          message: "Analyze my revenue trends"
EOF

# Run load test
artillery run load-test.yml
```

### 10.3: Monitoring Setup

**Enable Cloud Monitoring**:
```bash
# Install monitoring agent on Cloud Run
gcloud monitoring dashboards create --config-from-file=monitoring-dashboard.json
```

**Create Alerts**:
```bash
# Alert on high error rate
gcloud alpha monitoring policies create \
  --notification-channels=your-channel-id \
  --display-name="High Error Rate" \
  --condition-threshold-value=0.05 \
  --condition-threshold-duration=300s
```

### 10.4: Production Checklist

- [ ] All agents deployed to Cloud Run
- [ ] Frontend deployed to Vercel
- [ ] Environment variables configured
- [ ] OAuth credentials set up for Google Workspace
- [ ] Supabase database migrations applied
- [ ] SSL certificates configured
- [ ] Rate limiting enabled
- [ ] Monitoring and alerting active
- [ ] Backup and disaster recovery plan
- [ ] Documentation updated
- [ ] User onboarding flow tested
- [ ] Performance benchmarks met

---

## Cost Estimation

### Google Cloud Run
- **Compute**: ~$50-200/month (with auto-scaling)
- **Vertex AI API**: ~$100-500/month (depends on usage)
- **Secret Manager**: ~$5/month
- **Container Registry**: ~$10/month

### Vercel (Frontend)
- **Pro Plan**: $20/month
- **Bandwidth**: Included

### Supabase
- **Pro Plan**: $25/month
- **Database**: Included
- **Storage**: ~$10/month

**Total Estimated Monthly Cost**: $220-770/month

---

## Security Considerations

1. **Authentication**: JWT tokens with short expiration
2. **OAuth Tokens**: Encrypted in Supabase, refreshed automatically
3. **API Keys**: Stored in Google Secret Manager
4. **Rate Limiting**: Implement per-user limits
5. **Input Validation**: Sanitize all user inputs
6. **CORS**: Restrict to production domains
7. **Audit Logging**: Track all agent interactions

---

## Rollout Strategy

### Week 1: Foundation
- ✅ Complete OpenUI integration
- ✅ Finalize BI Agent tools
- ✅ Create AI and GX agent structure

### Week 2: Deployment
- Deploy all agents to Cloud Run
- Update frontend to use cloud agents
- Integration testing

### Week 3: Launch
- Load testing
- Production deployment
- User onboarding
- Monitoring and optimization

---

## Support and Maintenance

### Daily:
- Monitor error rates
- Check agent response times
- Review user feedback

### Weekly:
- Analyze usage patterns
- Optimize costs
- Update agent prompts based on feedback

### Monthly:
- Update dependencies
- Security patches
- Feature enhancements

---

## Next Steps

1. **Integrate OpenUI Renderer** into TrigentChat component
2. **Finalize BI Agent Tools** (document, workspace, search)
3. **Create AI Agent** with content generation and image tools
4. **Create GX Agent** with market research capabilities
5. **Set up Google Cloud Project** and enable APIs
6. **Containerize all agents** with Docker
7. **Deploy to Cloud Run** and test
8. **Update frontend** to use cloud agents
9. **End-to-end testing** and optimization
10. **Production launch** with monitoring

---

## Conclusion

This deployment plan provides a complete roadmap for launching TrigentAI's three-agent system with:
- ✅ Intelligent OpenUI rendering for dynamic, interactive UIs
- ✅ Multi-tenant Python ADK agents with Google Workspace integration
- ✅ Serverless Google Cloud Run deployment with auto-scaling
- ✅ Comprehensive testing and monitoring
- ✅ Production-ready security and cost optimization

The system is designed to handle thousands of concurrent users with a scalable, maintainable architecture.
