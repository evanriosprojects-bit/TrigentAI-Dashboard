# TrigentAI Dashboard - Supabase Database Schema

This document defines the complete database schema for migrating from localStorage to Supabase. All data is organized into interconnected tables with proper relationships, constraints, and RLS policies.

---

## 📋 Table of Contents
1. [Core Tables](#core-tables)
2. [Onboarding Tables](#onboarding-tables)
3. [Agent & Automation Tables](#agent--automation-tables)
4. [Content & Social Tables](#content--social-tables)
5. [Integration Tables](#integration-tables)
6. [Analysis Tables](#analysis-tables)
7. [Row Level Security (RLS) Policies](#row-level-security-rls-policies)
8. [Indexes & Performance](#indexes--performance)

---

## Core Tables

### 1. `users`
Core user profile and authentication data.

```sql
CREATE TABLE users (
  -- Identification
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  
  -- Profile
  full_name TEXT NOT NULL,
  preferred_name TEXT,
  avatar_url TEXT,
  
  -- Role & Status
  role VARCHAR(50) DEFAULT 'user' CHECK (role IN ('founder', 'manager', 'analyst', 'student', 'other')),
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  
  -- Auth Provider
  auth_provider VARCHAR(50) DEFAULT 'email' CHECK (auth_provider IN ('email', 'google', 'microsoft', 'apple')),
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_login TIMESTAMP,
  
  -- Metadata
  metadata JSONB
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_auth_id ON users(auth_id);
CREATE INDEX idx_users_status ON users(status);
```

---

### 2. `workspaces`
Workspace/organization information for multi-tenant support.

```sql
CREATE TABLE workspaces (
  -- Identification
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(100) UNIQUE NOT NULL,
  
  -- Ownership
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Basic Info
  name TEXT NOT NULL,
  business_name TEXT,
  description TEXT,
  
  -- Configuration
  workspace_type VARCHAR(50) NOT NULL CHECK (workspace_type IN ('personal', 'startup', 'agency', 'enterprise')),
  industry TEXT,
  
  -- Branding
  brand_color VARCHAR(7),
  logo_url TEXT,
  site_url TEXT,
  
  -- Subscription
  plan VARCHAR(50) DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'business')),
  billing_cycle VARCHAR(50) DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),
  trial_started_at TIMESTAMP,
  trial_ends_at TIMESTAMP,
  plan_activated_at TIMESTAMP,
  
  -- Status
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Metadata
  metadata JSONB
);

CREATE INDEX idx_workspaces_owner_id ON workspaces(owner_id);
CREATE INDEX idx_workspaces_slug ON workspaces(slug);
CREATE INDEX idx_workspaces_plan ON workspaces(plan);
CREATE INDEX idx_workspaces_status ON workspaces(status);
```

---

### 3. `workspace_members`
Multi-user workspace membership and roles.

```sql
CREATE TABLE workspace_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Role in workspace
  role VARCHAR(50) DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'editor', 'member', 'viewer')),
  
  -- Permissions (JSON for flexibility)
  permissions JSONB DEFAULT '[]',
  
  -- Status
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'invited')),
  invitation_token VARCHAR(255) UNIQUE,
  invitation_expires_at TIMESTAMP,
  
  -- Timestamps
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  invited_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(workspace_id, user_id)
);

CREATE INDEX idx_workspace_members_workspace_id ON workspace_members(workspace_id);
CREATE INDEX idx_workspace_members_user_id ON workspace_members(user_id);
CREATE INDEX idx_workspace_members_status ON workspace_members(status);
```

---

## Onboarding Tables

### 4. `onboarding_progress`
Track user onboarding journey and completion status.

```sql
CREATE TABLE onboarding_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Current state
  current_step VARCHAR(50) DEFAULT 'welcome',
  steps_completed TEXT[] DEFAULT '{}',
  is_complete BOOLEAN DEFAULT FALSE,
  
  -- Step data (stored as JSONB for flexibility)
  step_data JSONB DEFAULT '{}',
  
  -- Timestamps
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(user_id, workspace_id)
);

CREATE INDEX idx_onboarding_progress_user_id ON onboarding_progress(user_id);
CREATE INDEX idx_onboarding_progress_workspace_id ON onboarding_progress(workspace_id);
CREATE INDEX idx_onboarding_progress_is_complete ON onboarding_progress(is_complete);
```

---

### 5. `user_profiles`
Extended user profile information from onboarding.

```sql
CREATE TABLE user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Profile data
  full_name TEXT NOT NULL,
  preferred_name TEXT,
  email_verified BOOLEAN DEFAULT FALSE,
  email_verified_at TIMESTAMP,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(user_id, workspace_id)
);

CREATE INDEX idx_user_profiles_user_id ON user_profiles(user_id);
CREATE INDEX idx_user_profiles_workspace_id ON user_profiles(workspace_id);
```

---

### 6. `workspace_settings`
Location, market, and other workspace-specific settings.

```sql
CREATE TABLE workspace_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL UNIQUE REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Location & Market
  country TEXT,
  country_code VARCHAR(2),
  state TEXT,
  city TEXT,
  latitude DECIMAL(9, 6),
  longitude DECIMAL(9, 6),
  primary_market VARCHAR(50) CHECK (primary_market IN ('local', 'national', 'global')),
  location_auto_detected BOOLEAN DEFAULT FALSE,
  
  -- Business Goals
  primary_goals TEXT[] DEFAULT '{}',
  business_stage VARCHAR(50) CHECK (business_stage IN ('idea', 'early', 'scaling', 'established')),
  additional_context TEXT,
  
  -- Preferences
  theme VARCHAR(20) DEFAULT 'dark' CHECK (theme IN ('light', 'dark', 'system')),
  notifications_enabled BOOLEAN DEFAULT TRUE,
  marketing_emails BOOLEAN DEFAULT TRUE,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

CREATE INDEX idx_workspace_settings_workspace_id ON workspace_settings(workspace_id);
CREATE INDEX idx_workspace_settings_country ON workspace_settings(country_code);
```

---

## Agent & Automation Tables

### 7. `automations`
User-created automations and workflows.

```sql
CREATE TABLE automations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Basic info
  name TEXT NOT NULL,
  description TEXT,
  automation_type VARCHAR(100),
  
  -- Configuration
  trigger_type VARCHAR(100),
  trigger_config JSONB,
  actions JSONB NOT NULL,
  
  -- Status
  status VARCHAR(50) DEFAULT 'inactive' CHECK (status IN ('active', 'inactive', 'paused', 'error')),
  enabled BOOLEAN DEFAULT FALSE,
  
  -- Execution tracking
  last_run_at TIMESTAMP,
  last_run_status VARCHAR(50),
  run_count INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Metadata
  metadata JSONB
);

CREATE INDEX idx_automations_workspace_id ON automations(workspace_id);
CREATE INDEX idx_automations_user_id ON automations(user_id);
CREATE INDEX idx_automations_status ON automations(status);
CREATE INDEX idx_automations_enabled ON automations(enabled);
```

---

### 8. `agents`
AI agent configurations and settings (BI, AI, GX agents).

```sql
CREATE TABLE agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Agent type
  agent_type VARCHAR(50) NOT NULL CHECK (agent_type IN ('bi', 'ai', 'gx')),
  name TEXT NOT NULL,
  description TEXT,
  
  -- Configuration
  model_name VARCHAR(100),
  system_prompt TEXT,
  temperature DECIMAL(3, 2) DEFAULT 0.7,
  max_tokens INTEGER DEFAULT 2048,
  
  -- Settings
  enabled BOOLEAN DEFAULT TRUE,
  auto_run BOOLEAN DEFAULT FALSE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'idle' CHECK (status IN ('idle', 'running', 'error')),
  
  -- Metadata
  metadata JSONB,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_agents_workspace_id ON agents(workspace_id);
CREATE INDEX idx_agents_agent_type ON agents(agent_type);
```

---

## Content & Social Tables

### 9. `social_posts`
Generated social media content and posts.

```sql
CREATE TABLE social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Content
  title TEXT,
  content TEXT NOT NULL,
  
  -- Social platforms
  platforms TEXT[] NOT NULL,
  scheduled_for TIMESTAMP,
  
  -- Status
  status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'failed')),
  published_at TIMESTAMP,
  
  -- Engagement
  likes INTEGER DEFAULT 0,
  comments INTEGER DEFAULT 0,
  shares INTEGER DEFAULT 0,
  impressions INTEGER DEFAULT 0,
  
  -- External references
  external_post_ids JSONB,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  -- Metadata
  metadata JSONB
);

CREATE INDEX idx_social_posts_workspace_id ON social_posts(workspace_id);
CREATE INDEX idx_social_posts_user_id ON social_posts(user_id);
CREATE INDEX idx_social_posts_status ON social_posts(status);
CREATE INDEX idx_social_posts_scheduled_for ON social_posts(scheduled_for);
CREATE INDEX idx_social_posts_platforms ON social_posts USING GIN(platforms);
```

---

### 10. `reports`
Generated reports and analytics summaries.

```sql
CREATE TABLE reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Report info
  title TEXT NOT NULL,
  report_type VARCHAR(100),
  description TEXT,
  
  -- Content
  content JSONB NOT NULL,
  summary TEXT,
  key_metrics JSONB,
  
  -- Data range
  date_from DATE,
  date_to DATE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'final', 'archived')),
  shared_with TEXT[] DEFAULT '{}',
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  generated_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_reports_workspace_id ON reports(workspace_id);
CREATE INDEX idx_reports_user_id ON reports(user_id);
CREATE INDEX idx_reports_report_type ON reports(report_type);
CREATE INDEX idx_reports_date_range ON reports(date_from, date_to);
```

---

## Integration Tables

### 11. `integrations`
Connected third-party service integrations.

```sql
CREATE TABLE integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Integration info
  integration_name VARCHAR(100) NOT NULL,
  integration_type VARCHAR(100),
  icon_url TEXT,
  
  -- Connection status
  status VARCHAR(50) DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error', 'expired')),
  is_active BOOLEAN DEFAULT FALSE,
  
  -- Credentials (encrypted)
  credential_id UUID,
  
  -- Configuration
  settings JSONB,
  sync_frequency VARCHAR(50),
  last_sync_at TIMESTAMP,
  next_sync_at TIMESTAMP,
  
  -- Error tracking
  last_error TEXT,
  last_error_at TIMESTAMP,
  error_count INTEGER DEFAULT 0,
  
  -- Timestamps
  connected_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(workspace_id, integration_name)
);

CREATE INDEX idx_integrations_workspace_id ON integrations(workspace_id);
CREATE INDEX idx_integrations_status ON integrations(status);
CREATE INDEX idx_integrations_is_active ON integrations(is_active);
```

---

### 12. `integration_credentials`
Securely stored integration credentials.

```sql
CREATE TABLE integration_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  integration_id UUID NOT NULL REFERENCES integrations(id) ON DELETE CASCADE,
  
  -- Encrypted credentials (use Supabase encryption)
  encrypted_credentials TEXT NOT NULL,
  
  -- Metadata
  scopes TEXT[] DEFAULT '{}',
  expires_at TIMESTAMP,
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_integration_credentials_workspace_id ON integration_credentials(workspace_id);
CREATE INDEX idx_integration_credentials_integration_id ON integration_credentials(integration_id);
```

---

## Analysis Tables

### 13. `competitive_analysis`
Competitive analysis and market data.

```sql
CREATE TABLE competitive_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Analysis info
  title TEXT NOT NULL,
  competitors TEXT[] NOT NULL,
  
  -- Analysis data
  analysis JSONB NOT NULL,
  strengths JSONB,
  weaknesses JSONB,
  opportunities JSONB,
  threats JSONB,
  
  -- Timestamps
  analyzed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_competitive_analysis_workspace_id ON competitive_analysis(workspace_id);
CREATE INDEX idx_competitive_analysis_user_id ON competitive_analysis(user_id);
```

---

### 14. `swot_analysis`
SWOT analysis data and findings.

```sql
CREATE TABLE swot_analysis (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- SWOT analysis
  strengths TEXT[] NOT NULL,
  weaknesses TEXT[] NOT NULL,
  opportunities TEXT[] NOT NULL,
  threats TEXT[] NOT NULL,
  
  -- Analysis details
  industry TEXT,
  market_segment TEXT,
  
  -- Recommendations
  recommendations JSONB,
  action_items JSONB,
  
  -- Timestamps
  analyzed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_swot_analysis_workspace_id ON swot_analysis(workspace_id);
CREATE INDEX idx_swot_analysis_user_id ON swot_analysis(user_id);
```

---

### 15. `growth_data`
Growth tracking and metrics data.

```sql
CREATE TABLE growth_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- Growth metrics
  targets JSONB DEFAULT '[]',
  strategies JSONB DEFAULT '[]',
  metrics JSONB DEFAULT '[]',
  
  -- Tracking
  month DATE,
  year INTEGER,
  
  -- Performance
  performance_data JSONB,
  achievement_rate DECIMAL(5, 2),
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_growth_data_workspace_id ON growth_data(workspace_id);
CREATE INDEX idx_growth_data_user_id ON growth_data(user_id);
CREATE INDEX idx_growth_data_month_year ON growth_data(month, year);
```

---

## File & Upload Tables

### 16. `uploads`
File uploads and attachments.

```sql
CREATE TABLE uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- File info
  file_name TEXT NOT NULL,
  file_size BIGINT,
  file_type VARCHAR(100),
  file_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  
  -- Processing
  status VARCHAR(50) DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'processing', 'processed', 'failed')),
  processing_metadata JSONB,
  
  -- Timestamps
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_uploads_workspace_id ON uploads(workspace_id);
CREATE INDEX idx_uploads_user_id ON uploads(user_id);
CREATE INDEX idx_uploads_status ON uploads(status);
```

---

## Activity Audit Tables

### 17. `audit_logs`
Track all user actions for compliance and debugging.

```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  
  -- Action info
  action_type VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100),
  resource_id UUID,
  
  -- Change details
  changes JSONB,
  metadata JSONB,
  
  -- IP & User Agent
  ip_address INET,
  user_agent TEXT,
  
  -- Timestamp
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_workspace_id ON audit_logs(workspace_id);
CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action_type ON audit_logs(action_type);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
```

---

## Row Level Security (RLS) Policies

### Enable RLS on all tables

```sql
-- Core tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;

-- Onboarding tables
ALTER TABLE onboarding_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_settings ENABLE ROW LEVEL SECURITY;

-- Agent & Automation tables
ALTER TABLE automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;

-- Content & Social tables
ALTER TABLE social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

-- Integration tables
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_credentials ENABLE ROW LEVEL SECURITY;

-- Analysis tables
ALTER TABLE competitive_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE swot_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE growth_data ENABLE ROW LEVEL SECURITY;

-- File tables
ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;

-- Audit tables
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
```

---

### RLS Policy Examples

```sql
-- Users can only view/update their own profile
CREATE POLICY users_user_access ON users
  USING (auth.uid()::text = id::text);

-- Users can view workspaces they're a member of
CREATE POLICY workspace_member_access ON workspaces
  USING (
    id IN (
      SELECT workspace_id FROM workspace_members 
      WHERE user_id = (SELECT id FROM users WHERE auth_id = auth.uid())
    )
    OR owner_id = (SELECT id FROM users WHERE auth_id = auth.uid())
  );

-- Users can only access their workspace's data
CREATE POLICY automation_access ON automations
  USING (
    workspace_id IN (
      SELECT workspace_id FROM workspace_members 
      WHERE user_id = (SELECT id FROM users WHERE auth_id = auth.uid())
    )
  );

-- Similar patterns for all other tables...
```

---

## Indexes & Performance

### Key Indexes for Query Performance

```sql
-- Foreign key indexes (automatically created)
CREATE INDEX idx_users_auth_id ON users(auth_id);
CREATE INDEX idx_workspaces_owner_id ON workspaces(owner_id);
CREATE INDEX idx_workspace_members_workspace_id ON workspace_members(workspace_id);
CREATE INDEX idx_workspace_members_user_id ON workspace_members(user_id);

-- Status/State indexes
CREATE INDEX idx_workspaces_status ON workspaces(status);
CREATE INDEX idx_workspace_members_status ON workspace_members(status);
CREATE INDEX idx_automations_status ON automations(status);
CREATE INDEX idx_integrations_status ON integrations(status);
CREATE INDEX idx_social_posts_status ON social_posts(status);

-- Date range indexes
CREATE INDEX idx_social_posts_scheduled_for ON social_posts(scheduled_for);
CREATE INDEX idx_growth_data_month_year ON growth_data(month, year);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);

-- Text search indexes (optional, for large content)
CREATE INDEX idx_social_posts_content_search ON social_posts USING gin(to_tsvector('english', content));
CREATE INDEX idx_reports_summary_search ON reports USING gin(to_tsvector('english', summary));

-- JSONB indexes for fast queries on nested data
CREATE INDEX idx_automations_trigger_config ON automations USING gin(trigger_config);
CREATE INDEX idx_integrations_settings ON integrations USING gin(settings);
```

---

## Migration Path from localStorage

### Step-by-step migration strategy:

1. **Create all Supabase tables** using the SQL above
2. **Create API endpoints** in Next.js for CRUD operations
3. **Update Zustand store** to use Supabase instead of localStorage
4. **Create data sync service** to fetch from Supabase on app load
5. **Run data migration script** to move existing localStorage data to Supabase
6. **Update all components** to use new data fetching patterns
7. **Remove localStorage dependencies** from the codebase

---

## Environment Variables

```env
# .env.local
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

---

## Performance Considerations

- All timestamps use UTC timezone
- JSONB columns for flexible schema extensions
- Proper indexing on foreign keys and frequently queried columns
- RLS policies to ensure data isolation
- Consider connection pooling with PgBouncer for high traffic
- Use database transactions for multi-table operations
- Archive old audit logs quarterly to maintain performance

---

## Next Steps

1. Create the Supabase project and run SQL migrations
2. Set up RLS policies based on your authentication system
3. Create TypeScript types from Supabase schema
4. Build Supabase service layer in `/lib/supabase-db.ts`
5. Update React components to use Supabase queries
6. Implement real-time subscriptions where needed
7. Set up automated backups and monitoring

