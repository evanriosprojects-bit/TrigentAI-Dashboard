# TrigentAI Scalable Architecture for 100K+ Concurrent Users

## Overview

This document outlines the architecture design for scaling TrigentAI agents to support hundreds of thousands of concurrent users on Google Cloud Platform (GCP).

## Architecture Diagram

```
                                    ┌─────────────────────────────────────────────────────────────┐
                                    │                      Global Load Balancer                    │
                                    │                    (Cloud Load Balancing)                    │
                                    └─────────────────────────────────────────────────────────────┘
                                                              │
                        ┌─────────────────────────────────────┼─────────────────────────────────────┐
                        │                                     │                                     │
                        ▼                                     ▼                                     ▼
        ┌───────────────────────────┐       ┌───────────────────────────┐       ┌───────────────────────────┐
        │     Cloud CDN + Cache     │       │     Cloud CDN + Cache     │       │     Cloud CDN + Cache     │
        │       (us-central1)       │       │       (europe-west1)      │       │       (asia-east1)        │
        └───────────────────────────┘       └───────────────────────────┘       └───────────────────────────┘
                        │                                     │                                     │
                        ▼                                     ▼                                     ▼
        ┌───────────────────────────┐       ┌───────────────────────────┐       ┌───────────────────────────┐
        │     Cloud Run Service     │       │     Cloud Run Service     │       │     Cloud Run Service     │
        │       (Auto-scaling)      │       │       (Auto-scaling)      │       │       (Auto-scaling)      │
        │     0-1000 instances      │       │     0-1000 instances      │       │     0-1000 instances      │
        │                           │       │                           │       │                           │
        │  ┌─────────────────────┐  │       │  ┌─────────────────────┐  │       │  ┌─────────────────────┐  │
        │  │    BI Agent Pod     │  │       │  │    BI Agent Pod     │  │       │  │    BI Agent Pod     │  │
        │  │  - Python FastAPI   │  │       │  │  - Python FastAPI   │  │       │  │  - Python FastAPI   │  │
        │  │  - Google ADK       │  │       │  │  - Google ADK       │  │       │  │  - Google ADK       │  │
        │  │  - gws CLI          │  │       │  │  - gws CLI          │  │       │  │  - gws CLI          │  │
        │  └─────────────────────┘  │       │  └─────────────────────┘  │       │  └─────────────────────┘  │
        │  ┌─────────────────────┐  │       │  ┌─────────────────────┐  │       │  ┌─────────────────────┐  │
        │  │    AI Agent Pod     │  │       │  │    AI Agent Pod     │  │       │  │    AI Agent Pod     │  │
        │  └─────────────────────┘  │       │  └─────────────────────┘  │       │  └─────────────────────┘  │
        │  ┌─────────────────────┐  │       │  ┌─────────────────────┐  │       │  ┌─────────────────────┐  │
        │  │    GX Agent Pod     │  │       │  │    GX Agent Pod     │  │       │  │    GX Agent Pod     │  │
        │  └─────────────────────┘  │       │  └─────────────────────┘  │       │  └─────────────────────┘  │
        └───────────────────────────┘       └───────────────────────────┘       └───────────────────────────┘
                        │                                     │                                     │
                        │                                     │                                     │
                        └─────────────────────────────────────┼─────────────────────────────────────┘
                                                              │
                        ┌─────────────────────────────────────┼─────────────────────────────────────┐
                        │                                     │                                     │
                        ▼                                     ▼                                     ▼
        ┌───────────────────────────┐       ┌───────────────────────────┐       ┌───────────────────────────┐
        │   Cloud Pub/Sub Topics    │       │      Memorystore Redis    │       │    Cloud SQL (Primary)    │
        │   - Request Queue         │       │   (Session Cache Layer)   │       │   - Supabase Postgres     │
        │   - Response Queue        │       │   - User Sessions         │       │   - User Data             │
        │   - Async Processing      │       │   - OAuth Tokens Cache    │       │   - Integration Tokens    │
        └───────────────────────────┘       │   - Rate Limiting         │       │   - Chat History          │
                                            └───────────────────────────┘       └───────────────────────────┘
                        │                                     │                                     │
                        ▼                                     ▼                                     ▼
        ┌───────────────────────────┐       ┌───────────────────────────┐       ┌───────────────────────────┐
        │   Cloud Functions         │       │      Secret Manager       │       │     Cloud Storage         │
        │   - Webhook Handlers      │       │   - API Keys              │       │   - File Uploads          │
        │   - Background Jobs       │       │   - OAuth Secrets         │       │   - Generated Reports     │
        │   - Scheduled Tasks       │       │   - Service Accounts      │       │   - User Documents        │
        └───────────────────────────┘       └───────────────────────────┘       └───────────────────────────┘
```

## Key Components

### 1. Global Load Balancing
- **Google Cloud Load Balancing** distributes traffic globally
- Anycast IP for low-latency routing to nearest region
- SSL termination at edge
- HTTP(S) health checks for backend services

### 2. Multi-Region Deployment
Deploy Cloud Run services in 3+ regions for global coverage:
- **us-central1** (Americas)
- **europe-west1** (EMEA)
- **asia-east1** (APAC)

### 3. Cloud Run Auto-Scaling
```yaml
# Cloud Run Service Configuration
apiVersion: serving.knative.dev/v1
kind: Service
metadata:
  name: bi-agent
spec:
  template:
    metadata:
      annotations:
        # Scaling configuration
        autoscaling.knative.dev/minScale: "0"
        autoscaling.knative.dev/maxScale: "1000"
        autoscaling.knative.dev/target: "80"
        autoscaling.knative.dev/targetUtilizationPercentage: "70"
        
        # Container resources
        run.googleapis.com/cpu-throttling: "false"
        run.googleapis.com/execution-environment: gen2
        run.googleapis.com/startup-cpu-boost: "true"
    spec:
      containerConcurrency: 80  # Requests per container
      timeoutSeconds: 300
      containers:
        - image: gcr.io/trigentai-app/bi-agent:latest
          resources:
            limits:
              cpu: "4"
              memory: "8Gi"
          ports:
            - containerPort: 8080
```

### 4. Redis Session Cache (Memorystore)
```python
# Redis session management for scalability
import redis
from typing import Optional
import json

class SessionManager:
    def __init__(self, redis_url: str):
        self.redis = redis.from_url(redis_url)
        self.session_ttl = 3600  # 1 hour
        
    async def get_session(self, session_id: str) -> Optional[dict]:
        """Get session from Redis cache."""
        data = self.redis.get(f"session:{session_id}")
        return json.loads(data) if data else None
        
    async def set_session(self, session_id: str, data: dict) -> None:
        """Store session in Redis cache."""
        self.redis.setex(
            f"session:{session_id}",
            self.session_ttl,
            json.dumps(data)
        )
        
    async def cache_oauth_token(self, user_id: str, token: dict) -> None:
        """Cache OAuth token for quick access."""
        self.redis.setex(
            f"oauth:{user_id}",
            token.get("expires_in", 3600),
            json.dumps(token)
        )
```

### 5. Async Processing with Pub/Sub
For long-running operations (file processing, report generation):

```python
from google.cloud import pubsub_v1
import json

class AsyncTaskQueue:
    def __init__(self, project_id: str):
        self.publisher = pubsub_v1.PublisherClient()
        self.topic_path = self.publisher.topic_path(project_id, "agent-tasks")
        
    async def enqueue_task(self, task_type: str, payload: dict) -> str:
        """Queue a task for async processing."""
        message = {
            "task_type": task_type,
            "payload": payload,
            "created_at": datetime.now().isoformat()
        }
        
        future = self.publisher.publish(
            self.topic_path,
            json.dumps(message).encode("utf-8")
        )
        
        return future.result()  # Returns message ID
```

### 6. Rate Limiting
Implement per-user rate limiting with Redis:

```python
class RateLimiter:
    def __init__(self, redis_client, max_requests: int = 60, window_seconds: int = 60):
        self.redis = redis_client
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        
    async def is_allowed(self, user_id: str) -> bool:
        """Check if user is within rate limits."""
        key = f"ratelimit:{user_id}"
        
        # Use Redis sliding window
        current = self.redis.incr(key)
        
        if current == 1:
            self.redis.expire(key, self.window_seconds)
            
        return current <= self.max_requests
        
    async def get_remaining(self, user_id: str) -> int:
        """Get remaining requests for user."""
        key = f"ratelimit:{user_id}"
        current = int(self.redis.get(key) or 0)
        return max(0, self.max_requests - current)
```

## Scaling Strategy

### Horizontal Scaling
- Cloud Run automatically scales from 0 to 1000 instances per region
- Each instance handles 80 concurrent requests
- Total capacity: 3 regions × 1000 instances × 80 req/instance = **240,000 concurrent requests**

### Connection Pooling
```python
# Database connection pooling
from sqlalchemy.pool import QueuePool
from sqlalchemy.ext.asyncio import create_async_engine

engine = create_async_engine(
    DATABASE_URL,
    poolclass=QueuePool,
    pool_size=10,           # Connections per worker
    max_overflow=20,        # Extra connections allowed
    pool_pre_ping=True,     # Check connection health
    pool_recycle=3600,      # Recycle connections hourly
)
```

### Cold Start Optimization
```yaml
# Cloud Run configuration for fast cold starts
annotations:
  run.googleapis.com/startup-cpu-boost: "true"
  run.googleapis.com/execution-environment: gen2
  
# Minimum instances to avoid cold starts
autoscaling.knative.dev/minScale: "2"  # Keep 2 warm instances per region
```

## Cost Optimization

### Estimated Monthly Costs (100K DAU)

| Component | Configuration | Est. Monthly Cost |
|-----------|--------------|-------------------|
| Cloud Run (BI Agent) | 3 regions, avg 50 instances | $3,000 |
| Cloud Run (AI Agent) | 3 regions, avg 30 instances | $1,800 |
| Cloud Run (GX Agent) | 3 regions, avg 20 instances | $1,200 |
| Memorystore Redis | 3 regions, Standard tier | $1,500 |
| Cloud SQL (Postgres) | 1 primary + 2 read replicas | $800 |
| Cloud Pub/Sub | 10M messages/day | $100 |
| Cloud Storage | 1TB stored | $20 |
| Cloud Load Balancing | Global HTTPS LB | $50 |
| Cloud Monitoring | Logs + metrics | $100 |
| **Total** | | **~$8,570/month** |

### Cost Reduction Strategies
1. **Scale to zero** when traffic is low (nights/weekends)
2. **Committed use discounts** for Memorystore and Cloud SQL
3. **Spot VMs** for background processing Cloud Functions
4. **Cloud CDN** to cache static responses

## Monitoring & Observability

### Key Metrics to Track
```yaml
metrics:
  - name: request_latency
    type: histogram
    description: "End-to-end request latency"
    
  - name: agent_response_time
    type: histogram
    description: "Time for agent to generate response"
    
  - name: active_sessions
    type: gauge
    description: "Current active user sessions"
    
  - name: token_refresh_count
    type: counter
    description: "OAuth token refresh operations"
    
  - name: rate_limit_exceeded
    type: counter
    description: "Requests rejected by rate limiter"
```

### Alerting Policies
```yaml
alerts:
  - name: High Error Rate
    condition: error_rate > 1%
    duration: 5m
    severity: critical
    
  - name: High Latency
    condition: p99_latency > 5s
    duration: 10m
    severity: warning
    
  - name: Instance Scaling
    condition: instance_count > 800  # 80% of max
    duration: 5m
    severity: warning
```

## Security Considerations

### 1. Network Security
- VPC Service Controls for data exfiltration prevention
- Private Google Access for internal communication
- Cloud Armor WAF for DDoS protection

### 2. Authentication Flow
```
User → Frontend → Next.js API → Cloud Run Agent → Google Workspace
                       │
                       └── Supabase Auth (User Identity)
                       └── OAuth Tokens (User's Google Access)
```

### 3. Secrets Management
- All API keys in Secret Manager
- Workload Identity for service-to-service auth
- No hardcoded credentials

## Deployment Strategy

### Blue-Green Deployment
```bash
# Deploy new version
gcloud run deploy bi-agent \
  --image gcr.io/trigentai-app/bi-agent:$NEW_VERSION \
  --no-traffic

# Gradual traffic migration
gcloud run services update-traffic bi-agent \
  --to-revisions bi-agent-$NEW_VERSION=10

# Full rollout after validation
gcloud run services update-traffic bi-agent \
  --to-revisions bi-agent-$NEW_VERSION=100
```

### Infrastructure as Code (Terraform)
```hcl
# terraform/cloud_run.tf
resource "google_cloud_run_service" "bi_agent" {
  for_each = toset(["us-central1", "europe-west1", "asia-east1"])
  
  name     = "bi-agent"
  location = each.value

  template {
    spec {
      container_concurrency = 80
      containers {
        image = "gcr.io/${var.project_id}/bi-agent:latest"
        
        resources {
          limits = {
            cpu    = "4"
            memory = "8Gi"
          }
        }
      }
    }
    
    metadata {
      annotations = {
        "autoscaling.knative.dev/maxScale" = "1000"
        "run.googleapis.com/cpu-throttling" = "false"
      }
    }
  }

  traffic {
    percent         = 100
    latest_revision = true
  }
}
```

## Implementation Phases

### Phase 1: Foundation (Week 1-2)
- [ ] Set up multi-region Cloud Run services
- [ ] Deploy Memorystore Redis in each region
- [ ] Configure Global Load Balancer
- [ ] Implement session management

### Phase 2: Optimization (Week 3-4)
- [ ] Add Pub/Sub for async processing
- [ ] Implement rate limiting
- [ ] Set up Cloud Monitoring dashboards
- [ ] Configure alerting policies

### Phase 3: Scale Testing (Week 5-6)
- [ ] Load test with 10K concurrent users
- [ ] Load test with 50K concurrent users
- [ ] Load test with 100K concurrent users
- [ ] Performance optimization based on results

### Phase 4: Production Hardening (Week 7-8)
- [ ] Enable Cloud Armor WAF
- [ ] Set up VPC Service Controls
- [ ] Implement blue-green deployment
- [ ] Document runbooks for operations

## Conclusion

This architecture supports 100K+ concurrent users with:
- **High Availability**: Multi-region deployment with automatic failover
- **Auto-Scaling**: 0 to 240K concurrent requests capacity
- **Low Latency**: Edge caching and regional deployment
- **Cost Efficiency**: Scale-to-zero and committed use discounts
- **Security**: Defense in depth with Cloud Armor, IAM, and Secret Manager
