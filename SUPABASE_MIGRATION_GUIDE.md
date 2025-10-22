# Supabase Migration Guide

## Step-by-Step Implementation

### 1. Supabase Project Setup

#### Create Project
- Go to [supabase.com](https://supabase.com)
- Create new project
- Save your Project URL and Anon Key

#### Update Environment Variables
Create `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

#### Install Supabase Client
```bash
npm install @supabase/supabase-js @supabase/ssr
```

### 2. Create Database Tables

Copy each CREATE TABLE statement from `SUPABASE_SCHEMA.md` into the Supabase SQL Editor and run:

**Tables to create (in order):**
1. `users`
2. `workspaces`
3. `workspace_members`
4. `workspace_settings`
5. `onboarding_progress`
6. `user_profiles`
7. `agents`
8. `automations`
9. `social_posts`
10. `reports`
11. `competitive_analysis`
12. `swot_analysis`
13. `growth_data`
14. `integrations`
15. `integration_credentials`
16. `uploads`
17. `audit_logs`

### 3. Configure Authentication

#### Enable Auth Providers
In Supabase Dashboard → Authentication → Providers:
1. Enable Google OAuth
2. Enable Microsoft OAuth
3. Enable Email/Password

#### Set Redirect URLs
For development:
```
http://localhost:3000/auth/callback
http://localhost:3000/auth/callback?provider=google
http://localhost:3000/auth/callback?provider=microsoft
```

For production:
```
https://yourdomain.com/auth/callback
```

### 4. Set Up Row Level Security (RLS)

Enable RLS on all tables:
```sql
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
-- ... repeat for all tables
```

Create basic policies (see SUPABASE_SCHEMA.md for detailed policies):

#### Example User Policy
```sql
CREATE POLICY "Users can view their own data"
ON users FOR SELECT
USING (auth.uid() = id);

CREATE POLICY "Users can update their own data"
ON users FOR UPDATE
USING (auth.uid() = id);
```

#### Example Workspace Policy
```sql
CREATE POLICY "Users can view workspaces they own or belong to"
ON workspaces FOR SELECT
USING (
  auth.uid() IN (
    SELECT owner_id FROM workspaces WHERE id = workspaces.id
    UNION
    SELECT user_id FROM workspace_members WHERE workspace_id = workspaces.id
  )
);
```

### 5. Update Zustand Store

Replace localStorage persist with Supabase sync:

**Before (localStorage):**
```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useOnboardingStore = create(
  persist(
    (set, get) => ({
      // ... store logic
    }),
    { name: 'onboarding-store' }
  )
);
```

**After (Supabase):**
```typescript
import { create } from 'zustand';
import { onboardingService } from '@/lib/supabase-db';
import { useAuth } from '@/hooks/use-auth'; // Your auth hook

export const useOnboardingStore = create((set, get) => ({
  // ... store logic

  saveProgress: async (data: any) => {
    const { user } = useAuth();
    const workspaceId = get().workspaceId;
    
    if (!user || !workspaceId) return;
    
    try {
      await onboardingService.saveOnboardingProgress(
        user.id,
        workspaceId,
        data
      );
      set({ progress: data });
    } catch (error) {
      console.error('Failed to save progress:', error);
    }
  },

  loadProgress: async () => {
    const { user } = useAuth();
    const workspaceId = get().workspaceId;
    
    if (!user || !workspaceId) return;
    
    try {
      const progress = await onboardingService.getOnboardingProgress(
        user.id,
        workspaceId
      );
      set({ progress });
    } catch (error) {
      console.error('Failed to load progress:', error);
    }
  },
}));
```

### 6. Update Components

Replace localStorage calls with Supabase service calls:

**Before:**
```typescript
const saveData = (data: any) => {
  const db = new LocalStorageDB();
  db.saveAutomation(data);
};
```

**After:**
```typescript
const saveData = async (data: any) => {
  const { user } = useAuth();
  const workspace = useWorkspaceStore((state) => state.current);
  
  await automationService.createAutomation(
    workspace.id,
    user.id,
    data
  );
};
```

### 7. Create Migration Script

Save all localStorage data to Supabase:

```typescript
// lib/migrate-to-supabase.ts
import { automationService, socialPostsService } from '@/lib/supabase-db';

export async function migrateDataToSupabase(userId: string, workspaceId: string) {
  // Load from localStorage
  const db = new LocalStorageDB();
  
  // Migrate automations
  const automations = db.getAutomations();
  for (const automation of automations) {
    await automationService.createAutomation(workspaceId, userId, automation);
  }
  
  // Migrate social posts
  const posts = db.getSocialPosts();
  for (const post of posts) {
    await socialPostsService.createPost(workspaceId, userId, post);
  }
  
  // Migrate other data...
  
  // Clear localStorage (only after verification)
  localStorage.clear();
}
```

### 8. Remove localStorage References

**Files to update/remove:**
- Delete `lib/local-storage.ts`
- Update `lib/store.ts` to remove localStorage imports
- Update `app/providers.tsx` to remove localStorage initialization
- Search for `LocalStorageDB` and replace with Supabase services
- Search for `localStorage.` and replace with Supabase calls

### 9. Create Real-time Subscriptions (Optional)

For live updates on shared workspaces:

```typescript
// lib/realtime-subscriptions.ts
import { supabase } from '@/lib/supabase-db';

export function subscribeToAutomations(
  workspaceId: string,
  callback: (data: any) => void
) {
  return supabase
    .from('automations')
    .on('*', (payload) => {
      if (payload.new.workspace_id === workspaceId) {
        callback(payload.new);
      }
    })
    .subscribe();
}

export function subscribeToSocialPosts(
  workspaceId: string,
  callback: (data: any) => void
) {
  return supabase
    .from('social_posts')
    .on('*', (payload) => {
      if (payload.new.workspace_id === workspaceId) {
        callback(payload.new);
      }
    })
    .subscribe();
}
```

### 10. Add Error Handling & Loading States

Create a hook for async operations:

```typescript
// hooks/use-supabase-query.ts
import { useState, useEffect } from 'react';

export function useSupabaseQuery<T>(
  queryFn: () => Promise<T>,
  dependencies: any[] = []
) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function fetch() {
      try {
        setLoading(true);
        const result = await queryFn();
        if (isMounted) {
          setData(result);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError(err as Error);
          setData(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetch();

    return () => {
      isMounted = false;
    };
  }, dependencies);

  return { data, loading, error };
}
```

Usage:
```typescript
const { data: automations, loading, error } = useSupabaseQuery(
  () => automationService.getAutomations(workspaceId, userId),
  [workspaceId, userId]
);

if (loading) return <LoadingSpinner />;
if (error) return <ErrorMessage error={error} />;
```

## Migration Checklist

- [ ] Create Supabase project and get keys
- [ ] Add environment variables to `.env.local`
- [ ] Install `@supabase/supabase-js` and `@supabase/ssr`
- [ ] Create all 17 database tables
- [ ] Enable authentication providers
- [ ] Configure redirect URLs
- [ ] Set up Row Level Security policies
- [ ] Create `lib/supabase-db.ts` service layer
- [ ] Create `hooks/use-supabase-query.ts` hook
- [ ] Update Zustand stores to use Supabase
- [ ] Update all components to use Supabase services
- [ ] Create and test migration script
- [ ] Run data migration from localStorage
- [ ] Test all functionality
- [ ] Remove localStorage references
- [ ] Deploy to production

## Performance Tips

1. **Use Batch Operations:** Insert multiple records at once
   ```typescript
   const { data, error } = await supabase
     .from('automations')
     .insert(automationsList);
   ```

2. **Optimize Queries:** Select only needed columns
   ```typescript
   // Good
   const { data } = await supabase
     .from('automations')
     .select('id, name, status');
   
   // Avoid
   const { data } = await supabase
     .from('automations')
     .select('*');
   ```

3. **Add Indexes:** Already included in SUPABASE_SCHEMA.md

4. **Cache Results:** Use React Query or SWR
   ```typescript
   import { useQuery } from '@tanstack/react-query';
   
   const { data } = useQuery({
     queryKey: ['automations', workspaceId],
     queryFn: () => automationService.getAutomations(workspaceId, userId),
     staleTime: 5 * 60 * 1000, // 5 minutes
   });
   ```

## Troubleshooting

### Connection Issues
- Verify `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Check that Supabase project is running
- Ensure RLS policies don't block queries

### Authentication Issues
- Verify redirect URLs in Supabase Auth settings
- Check that OAuth apps are properly configured
- Ensure auth_id matches user ID in database

### Performance Issues
- Add missing indexes from SUPABASE_SCHEMA.md
- Reduce query result set with `.select()`
- Implement query caching with React Query
- Consider partitioning large tables by date

### Data Inconsistency
- Run migration script in test environment first
- Verify all data transferred correctly
- Test with sample data before full migration
- Keep localStorage backup until verified

## Next Steps

1. Complete Supabase setup (steps 1-4)
2. Implement service layer (step 5-6)
3. Update components (step 7)
4. Run migration (step 8)
5. Test thoroughly
6. Deploy to production

Need help? Contact Supabase support or check documentation at [supabase.com/docs](https://supabase.com/docs)
