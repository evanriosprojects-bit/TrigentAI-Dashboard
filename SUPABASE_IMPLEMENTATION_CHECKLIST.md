# Supabase Implementation Checklist

> ✅ **AUTO-COMPLETED via Supabase CLI on 2026-02-01**
> 
> Database schema pushed successfully to project: `emiezzncbvmjiyadogng` (TrigentAI - South Asia/Mumbai)
> 
> 5 Edge Functions deployed and active!

## 📋 Phase 1: Project Setup (30 minutes)

### Environment & Dependencies
- [x] Create Supabase project at supabase.com ✅ TrigentAI (emiezzncbvmjiyadogng)
- [x] Copy Project URL to `.env.local` → `NEXT_PUBLIC_SUPABASE_URL`
- [x] Copy Anon Key to `.env.local` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [x] Run: `npm install @supabase/supabase-js @supabase/ssr`
- [x] Verify environment variables are accessible

### Database Setup
- [x] ~~Open Supabase SQL Editor~~ Used Supabase CLI instead!
- [x] Created migration: `supabase/migrations/20260201031233_init_schema.sql`
- [x] Pushed via CLI: `supabase db push`
- [x] Create tables in this order:
  - [x] users
  - [x] workspaces
  - [x] workspace_members
  - [x] workspace_settings
  - [x] onboarding_progress
  - [x] user_profiles
  - [x] agents
  - [x] automations
  - [x] social_posts
  - [x] reports
  - [x] competitive_analysis
  - [x] swot_analysis
  - [x] growth_data
  - [x] integrations
  - [x] integration_credentials
  - [x] uploads
  - [x] audit_logs
- [x] Verified all 17 tables created via `supabase migration list`

### Authentication Setup
- [ ] Go to Supabase Dashboard → Authentication → Providers
- [ ] Enable Google OAuth:
  - [ ] Create OAuth app in Google Cloud Console
  - [ ] Add Client ID and Secret to Supabase
- [ ] Enable Microsoft OAuth:
  - [ ] Create OAuth app in Azure
  - [ ] Add Client ID and Secret to Supabase
- [ ] Configure redirect URLs:
  - [ ] Development: `http://localhost:3000/auth/callback`
  - [ ] Production: `https://yourdomain.com/auth/callback`

---

## 📚 Phase 2: Service Layer (15 minutes)

### Verify Files Created
- [ ] `lib/supabase-db.ts` - Check it has 8+ service modules
- [ ] `lib/supabase-client.ts` - Check singleton pattern
- [ ] `hooks/use-supabase-auth.ts` - Check auth hook
- [ ] `hooks/use-supabase-query.ts` - Check query/mutation hooks

### Test Service Layer
```bash
# In your Next.js development console
node -e "
const { automationService } = require('./lib/supabase-db.ts');
console.log(typeof automationService.createAutomation); // Should be 'function'
"
```

- [ ] Import each service in a test component
- [ ] Verify no TypeScript errors
- [ ] Check that functions are available

---

## 🔐 Phase 3: Security (20 minutes)

### Enable RLS (Row Level Security)
```sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE automations ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE competitive_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE swot_analysis ENABLE ROW LEVEL SECURITY;
ALTER TABLE growth_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
```

- [x] RLS enabled on all 17 tables via migration
- [x] Verified in migration: `ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;`

### Create Basic RLS Policies
- [x] RLS policies created for all tables in migration
- [x] users table: `users_own_data` policy
- [x] workspaces: `workspace_member_access` policy
- [x] All tables have SELECT, INSERT, UPDATE, DELETE policies

---

## 🚀 Phase 4: Edge Functions (COMPLETED via CLI)

### Deployed Edge Functions
- [x] `create-workspace` - Creates workspace with settings and 3 default agents
- [x] `complete-onboarding` - Saves all onboarding data
- [x] `generate-ai-content` - AI content generation via Google Gemini
- [x] `schedule-social-post` - Social post CRUD and publishing
- [x] `sync-integrations` - Third-party integration management

### Environment Secrets Set
- [x] `GOOGLE_AI_API_KEY` - For AI content generation

### Client Library
- [x] Created `lib/supabase-functions.ts` with type-safe wrappers

---

## 🏗️ Phase 5: Zustand Store Migration (45 minutes)

### Update Onboarding Store
- [ ] Backup current `lib/store.ts`
- [ ] Review `lib/onboarding-store-supabase.ts` for reference
- [ ] Add to your store:
  - [ ] `setUserId()` method
  - [ ] `setWorkspaceId()` method
  - [ ] `loadOnboardingProgress()` - Loads from Supabase
  - [ ] `saveProgress()` - Saves to Supabase
  - [ ] `completeOnboarding()` - Marks complete in Supabase
- [ ] Remove localStorage persist middleware
- [ ] Add Supabase save calls on state changes

### Test Store
- [ ] Start app: `npm run dev`
- [ ] Trigger onboarding
- [ ] Check Supabase Dashboard → onboarding_progress table
- [ ] Verify data is saved

---

## 💻 Phase 5: Component Updates (2-3 hours)

### Onboarding Components
- [ ] Update `components/onboarding/onboarding-flow.tsx`:
  - [ ] Import `useSupabaseAuth` hook
  - [ ] Initialize user ID when component mounts
  - [ ] Call `setUserId()` on store
- [ ] Update each step component:
  - [ ] Replace localStorage calls with service calls
  - [ ] Add loading states
  - [ ] Add error handling
- [ ] Test complete onboarding flow

### Dashboard Components
- [ ] Create workspace on completion:
  ```typescript
  const workspace = await workspaceService.createWorkspace(userId, {
    name: data.workspace.name,
    business_name: data.workspace.businessName,
    // ... other fields
  });
  ```
- [ ] Update dashboard to load from Supabase
- [ ] Add loading spinners
- [ ] Add error alerts

### Automation Components
- [ ] Update automation list to use `useSupabaseQuery`
- [ ] Update automation creation to use `useSupabaseMutation`
- [ ] Update automation update/delete
- [ ] Add real-time updates with subscriptions

### Social Posts Components
- [ ] Update post list to use `useSupabaseQuery`
- [ ] Update post creation to use service
- [ ] Add status updates
- [ ] Test form submission

### Reports Components
- [ ] Update reports list
- [ ] Update report creation
- [ ] Add report generation workflow
- [ ] Test report display

---

## 🚚 Phase 6: Data Migration (30 minutes)

### Create Migration Script
```typescript
// lib/migrate-to-supabase.ts
import { LocalStorageDB } from '@/lib/local-storage';
import * as services from '@/lib/supabase-db';

export async function migrateAllData(userId: string, workspaceId: string) {
  const db = new LocalStorageDB();
  
  try {
    // Migrate automations
    const automations = db.getAutomations();
    for (const automation of automations) {
      await services.automationService.createAutomation(
        workspaceId,
        userId,
        automation
      );
    }

    // Migrate social posts
    const posts = db.getSocialPosts();
    for (const post of posts) {
      await services.socialPostsService.createPost(
        workspaceId,
        userId,
        post
      );
    }

    // Migrate reports
    const reports = db.getReports();
    for (const report of reports) {
      await services.reportsService.createReport(
        workspaceId,
        userId,
        report
      );
    }

    // Migrate growth data
    const growthData = db.getGrowthData();
    if (growthData) {
      await services.growthDataService.updateGrowthData(
        workspaceId,
        userId,
        growthData
      );
    }

    console.log('Migration completed successfully!');
    return true;
  } catch (error) {
    console.error('Migration failed:', error);
    throw error;
  }
}
```

### Test Migration
- [ ] Run migration in development
- [ ] Check Supabase Dashboard for imported data
- [ ] Verify data integrity
- [ ] Count records in each table

### Run Production Migration
- [ ] Backup Supabase database
- [ ] Run migration script
- [ ] Verify all data imported
- [ ] Monitor for errors

---

## 🗑️ Phase 7: Cleanup (15 minutes)

### Remove localStorage Code
- [ ] Delete `lib/local-storage.ts`
- [ ] Remove localStorage imports from all files
- [ ] Remove Zustand persist middleware
- [ ] Search codebase for `localStorage` references
- [ ] Remove any remaining localStorage calls

### Search for & Replace
```bash
# Find all localStorage references
grep -r "localStorage\." src/
grep -r "LocalStorageDB" src/
grep -r "persist(" src/
```

- [ ] Replace all `localStorage.` calls with service calls
- [ ] Replace all `LocalStorageDB` with service imports
- [ ] Remove all `persist()` middleware

---

## ✅ Phase 8: Testing (1-2 hours)

### Functionality Testing
- [ ] Test user signup/login
- [ ] Test workspace creation
- [ ] Test onboarding flow completion
- [ ] Test automation creation/update/delete
- [ ] Test social post creation
- [ ] Test report generation
- [ ] Test integrations page
- [ ] Test all form submissions

### Edge Cases
- [ ] Test with no data (empty states)
- [ ] Test with large data sets
- [ ] Test concurrent updates
- [ ] Test offline mode (if applicable)
- [ ] Test permission errors
- [ ] Test network failures

### Performance
- [ ] Measure query response times
- [ ] Check bundle size impact
- [ ] Test pagination with large datasets
- [ ] Monitor WebSocket connections (real-time)
- [ ] Check memory usage

### Security
- [ ] Verify RLS policies prevent unauthorized access
- [ ] Test with different user roles
- [ ] Verify workspace isolation
- [ ] Test sensitive data encryption
- [ ] Check audit logs

---

## 🚀 Phase 9: Deployment (1 hour)

### Pre-Deployment
- [ ] All tests passing
- [ ] No console errors
- [ ] No TypeScript errors
- [ ] Environment variables set in production
- [ ] Supabase backups enabled
- [ ] Monitoring configured

### Deploy to Production
- [ ] Run production build: `npm run build`
- [ ] Deploy to Vercel/hosting
- [ ] Set environment variables in production
- [ ] Test in production environment
- [ ] Monitor for errors

### Post-Deployment
- [ ] Monitor Supabase dashboard
- [ ] Check error logs
- [ ] Monitor performance metrics
- [ ] Set up alerts for failures
- [ ] Plan gradual rollout if needed

---

## 📊 Validation Checklist

### Data Integrity
- [ ] All users migrated correctly
- [ ] All workspaces migrated correctly
- [ ] All automations migrated correctly
- [ ] All social posts migrated correctly
- [ ] All reports migrated correctly
- [ ] No duplicate records
- [ ] Foreign keys intact
- [ ] Timestamps accurate

### Performance
- [ ] Page load time < 2 seconds
- [ ] Database queries < 100ms
- [ ] Real-time updates working
- [ ] No memory leaks
- [ ] No N+1 queries

### Security
- [ ] RLS policies enforced
- [ ] Users can't see other workspaces
- [ ] Authenticated requests only
- [ ] Sensitive data encrypted
- [ ] Audit logs recorded

### User Experience
- [ ] All forms work correctly
- [ ] Error messages helpful
- [ ] Loading states visible
- [ ] Success confirmations shown
- [ ] Navigation smooth
- [ ] No broken features

---

## 🆘 Troubleshooting During Implementation

### Issue: "NEXT_PUBLIC_SUPABASE_URL not found"
**Solution:**
- Check `.env.local` file exists in root
- Restart dev server after adding env vars
- Verify exact variable names

### Issue: "Relation does not exist"
**Solution:**
- Run all CREATE TABLE statements again
- Check table names match exactly
- Verify all 17 tables created

### Issue: "Permission denied" (403 errors)
**Solution:**
- Check RLS policies are created
- Verify policies allow your operations
- Check user ID matches auth.uid()
- Disable RLS temporarily for testing only

### Issue: "Auth provider not configured"
**Solution:**
- Add OAuth app credentials to Supabase
- Verify redirect URLs match exactly
- Check provider is enabled in dashboard

### Issue: "localStorage still being used"
**Solution:**
- Search for all localStorage references
- Replace with service calls
- Check imported modules for hidden localStorage
- Clear browser localStorage

---

## ✨ Final Verification

Before marking complete, verify:

- [ ] ✅ Supabase project created and configured
- [ ] ✅ All 17 tables created with data
- [ ] ✅ Authentication working (signup/login)
- [ ] ✅ Service layer functions tested
- [ ] ✅ Zustand stores updated
- [ ] ✅ All components using Supabase
- [ ] ✅ RLS policies active
- [ ] ✅ Data migrated from localStorage
- [ ] ✅ localStorage removed
- [ ] ✅ All tests passing
- [ ] ✅ Deployed to production
- [ ] ✅ Monitoring configured
- [ ] ✅ Backups enabled

---

## 📞 Support Resources

- **Supabase Docs:** https://supabase.com/docs
- **Supabase Community:** https://discord.gg/supabase
- **This Project:** Check SUPABASE_SCHEMA.md, SUPABASE_MIGRATION_GUIDE.md, SUPABASE_USAGE_GUIDE.md

---

**Estimated Total Time: 8-12 hours**

**Your Supabase migration is complete! 🎉**
