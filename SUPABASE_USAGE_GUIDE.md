// SUPABASE_USAGE_GUIDE.md
# Supabase Implementation Usage Guide

## 📚 Table of Contents
1. [Setup Overview](#setup-overview)
2. [Core Concepts](#core-concepts)
3. [Authentication](#authentication)
4. [Querying Data](#querying-data)
5. [Mutations](#mutations)
6. [Real-time Updates](#real-time-updates)
7. [Error Handling](#error-handling)
8. [Examples](#examples)

---

## Setup Overview

### Files Created
```
lib/
  supabase-db.ts              # Service layer with 8+ modules
  supabase-client.ts          # Client singleton
  onboarding-store-supabase.ts # Zustand store example

hooks/
  use-supabase-auth.ts        # Auth state management
  use-supabase-query.ts       # Data fetching + mutations

SUPABASE_SCHEMA.md              # 17 tables with SQL
SUPABASE_MIGRATION_GUIDE.md     # Step-by-step setup
SUPABASE_IMPLEMENTATION_COMPLETE.md # Quick reference
```

### Environment Setup
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

---

## Core Concepts

### 1. Service Layer (`lib/supabase-db.ts`)
Pre-built functions for all database operations:
- **Pattern:** `serviceName.method(params)`
- **Returns:** Promise<Data>
- **Includes:** Error handling, validation, type safety

### 2. Custom Hooks
Reusable React hooks for queries and mutations:
- **useSupabaseAuth()** - Session management
- **useSupabaseQuery<T>()** - Data fetching
- **useSupabaseMutation<T, S>()** - Create/update/delete

### 3. Multi-tenancy
All operations scoped by:
- **workspaceId** - Tenant isolation
- **userId** - User isolation
- **RLS Policies** - Database-level security

---

## Authentication

### Get Current User
```typescript
import { useSupabaseAuth } from '@/hooks/use-supabase-auth';

export function MyComponent() {
  const { user, userId, isLoading, isAuthenticated } = useSupabaseAuth();

  if (isLoading) return <Spinner />;
  if (!isAuthenticated) return <SignInPrompt />;

  return <div>Welcome, {user?.email}</div>;
}
```

### Sign Out
```typescript
const { signOut } = useSupabaseAuth();

const handleSignOut = async () => {
  try {
    await signOut();
    router.push('/sign-in');
  } catch (error) {
    console.error('Sign out failed:', error);
  }
};
```

### Refresh Session
```typescript
const { refreshSession } = useSupabaseAuth();

const handleRefresh = async () => {
  await refreshSession();
};
```

---

## Querying Data

### Basic Query
```typescript
import { useSupabaseQuery } from '@/hooks/use-supabase-query';
import { automationService } from '@/lib/supabase-db';

export function AutomationsList() {
  const { data: automations, isLoading, error } = useSupabaseQuery(
    () => automationService.getAutomations(workspaceId, userId),
    [workspaceId, userId]
  );

  if (isLoading) return <Spinner />;
  if (error) return <ErrorMessage error={error} />;

  return (
    <ul>
      {automations?.map(automation => (
        <li key={automation.id}>{automation.name}</li>
      ))}
    </ul>
  );
}
```

### Query with Options
```typescript
const { data, isLoading, error, refetch } = useSupabaseQuery(
  () => automationService.getAutomations(workspaceId, userId),
  [workspaceId, userId],
  {
    enabled: !!workspaceId, // Only fetch when we have workspace
    refetchInterval: 30000,  // Refetch every 30 seconds
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 3,                // Retry failed requests 3 times
  }
);

return (
  <button onClick={() => refetch()}>
    Refresh Data
  </button>
);
```

### Multiple Queries
```typescript
export function DashboardPage() {
  const { data: automations } = useSupabaseQuery(
    () => automationService.getAutomations(workspaceId, userId),
    [workspaceId, userId]
  );

  const { data: posts } = useSupabaseQuery(
    () => socialPostsService.getPosts(workspaceId, userId),
    [workspaceId, userId]
  );

  const { data: reports } = useSupabaseQuery(
    () => reportsService.getReports(workspaceId, userId),
    [workspaceId, userId]
  );

  return (
    <div>
      <AutomationsSection automations={automations} />
      <PostsSection posts={posts} />
      <ReportsSection reports={reports} />
    </div>
  );
}
```

---

## Mutations

### Create Operation
```typescript
import { useSupabaseMutation } from '@/hooks/use-supabase-query';
import { automationService } from '@/lib/supabase-db';

export function CreateAutomationForm() {
  const { mutate, isLoading, error } = useSupabaseMutation(
    (data) => automationService.createAutomation(workspaceId, userId, data),
    {
      onSuccess: (automation) => {
        console.log('Created automation:', automation);
        showSuccess('Automation created!');
        refetchAutomations();
      },
      onError: (error) => {
        showError('Failed to create automation: ' + error.message);
      },
    }
  );

  const handleSubmit = async (formData: any) => {
    try {
      await mutate(formData);
    } catch (error) {
      // Error already handled by onError callback
    }
  };

  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      handleSubmit(new FormData(e.currentTarget));
    }}>
      {error && <ErrorAlert error={error} />}
      <input name="name" required />
      <button disabled={isLoading}>
        {isLoading ? 'Creating...' : 'Create Automation'}
      </button>
    </form>
  );
}
```

### Update Operation
```typescript
const { mutate: updateAutomation } = useSupabaseMutation(
  (updates) => automationService.updateAutomation(automationId, updates),
  {
    onSuccess: () => {
      showSuccess('Automation updated!');
      refetchAutomations();
    },
  }
);

const handleUpdate = async (name: string) => {
  await updateAutomation({ name });
};
```

### Delete Operation
```typescript
const { mutate: deleteAutomation } = useSupabaseMutation(
  () => automationService.deleteAutomation(automationId),
  {
    onSuccess: () => {
      showSuccess('Automation deleted!');
      refetchAutomations();
    },
  }
);

const handleDelete = async () => {
  if (confirm('Are you sure?')) {
    await deleteAutomation();
  }
};
```

---

## Real-time Updates

### Subscribe to Changes
```typescript
import { useEffect } from 'react';
import { getSupabaseClient } from '@/lib/supabase-client';

export function AutomationsWithRealtime() {
  const [automations, setAutomations] = useState([]);

  useEffect(() => {
    // Load initial data
    automationService.getAutomations(workspaceId, userId)
      .then(setAutomations);

    // Subscribe to changes
    const supabase = getSupabaseClient();
    const subscription = supabase
      .from('automations')
      .on('*', (payload) => {
        if (payload.new.workspace_id === workspaceId) {
          setAutomations(prev => {
            // Update if exists, add if new
            const index = prev.findIndex(a => a.id === payload.new.id);
            if (index >= 0) {
              const updated = [...prev];
              updated[index] = payload.new;
              return updated;
            } else {
              return [...prev, payload.new];
            }
          });
        }
      })
      .subscribe();

    return () => subscription.unsubscribe();
  }, [workspaceId, userId]);

  return (
    <ul>
      {automations.map(a => (
        <li key={a.id}>{a.name}</li>
      ))}
    </ul>
  );
}
```

---

## Error Handling

### Service-Level Errors
```typescript
// All service methods throw on error
try {
  const automation = await automationService.createAutomation(...);
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  console.error('Creation failed:', message);
  
  // Handle specific error codes
  if (error.code === 'PGRST116') {
    // Not found
  } else if (error.code === '23505') {
    // Duplicate key
  }
}
```

### Hook-Level Errors
```typescript
const { data, error, isError } = useSupabaseQuery(...);

if (isError) {
  return (
    <Alert>
      <AlertTitle>Failed to load data</AlertTitle>
      <AlertDescription>
        {error?.message || 'Please try again later'}
      </AlertDescription>
    </Alert>
  );
}
```

### Mutation Errors
```typescript
const { mutate, error, isError } = useSupabaseMutation(
  async (data) => automationService.createAutomation(...),
  {
    onError: (error) => {
      if (error.message.includes('UNIQUE constraint failed')) {
        showError('An automation with this name already exists');
      } else {
        showError('Failed to create automation: ' + error.message);
      }
    },
  }
);
```

---

## Examples

### Complete Example: Automations Page
```typescript
'use client';

import { useState } from 'react';
import { useSupabaseAuth } from '@/hooks/use-supabase-auth';
import { useSupabaseQuery, useSupabaseMutation } from '@/hooks/use-supabase-query';
import { automationService } from '@/lib/supabase-db';
import { useWorkspaceStore } from '@/lib/store';

export default function AutomationsPage() {
  const { user } = useSupabaseAuth();
  const workspace = useWorkspaceStore((s) => s.currentWorkspace);
  const [showForm, setShowForm] = useState(false);

  // Query automations
  const { data: automations, isLoading, refetch } = useSupabaseQuery(
    () => automationService.getAutomations(workspace.id, user?.id || ''),
    [workspace.id, user?.id]
  );

  // Mutation: Create automation
  const { mutate: createAutomation, isLoading: isCreating } = useSupabaseMutation(
    (data) => automationService.createAutomation(workspace.id, user?.id || '', data),
    {
      onSuccess: () => {
        setShowForm(false);
        refetch();
      },
    }
  );

  // Mutation: Delete automation
  const { mutate: deleteAutomation } = useSupabaseMutation(
    (id) => automationService.deleteAutomation(id),
    {
      onSuccess: () => refetch(),
    }
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Automations</h1>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn btn-primary"
        >
          + New Automation
        </button>
      </div>

      {showForm && (
        <AutomationForm
          onSubmit={(data) => createAutomation(data)}
          isLoading={isCreating}
          onCancel={() => setShowForm(false)}
        />
      )}

      {isLoading ? (
        <Spinner />
      ) : automations?.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid gap-4">
          {automations.map((automation) => (
            <AutomationCard
              key={automation.id}
              automation={automation}
              onDelete={() => deleteAutomation(automation.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
```

### Example: Using with Zustand
```typescript
// lib/workspace-store-supabase.ts
import { create } from 'zustand';
import { workspaceService } from '@/lib/supabase-db';

export const useWorkspaceStore = create((set, get) => ({
  currentWorkspace: null,
  workspaces: [],

  loadWorkspaces: async (userId: string) => {
    try {
      const workspaces = await workspaceService.getUserWorkspaces(userId);
      set({ workspaces });
      
      // Set first workspace as current
      if (workspaces.length > 0) {
        set({ currentWorkspace: workspaces[0] });
      }
    } catch (error) {
      console.error('Failed to load workspaces:', error);
    }
  },

  setCurrentWorkspace: (workspace) => {
    set({ currentWorkspace: workspace });
  },

  createWorkspace: async (userId: string, data: any) => {
    try {
      const workspace = await workspaceService.createWorkspace(userId, data);
      set((state) => ({
        workspaces: [...state.workspaces, workspace],
        currentWorkspace: workspace,
      }));
      return workspace;
    } catch (error) {
      console.error('Failed to create workspace:', error);
      throw error;
    }
  },
}));
```

### Example: Loading Progress on App Start
```typescript
// app/layout.tsx
'use client';

import { useEffect } from 'react';
import { useSupabaseAuth } from '@/hooks/use-supabase-auth';
import { useOnboardingStore } from '@/lib/store';
import { useWorkspaceStore } from '@/lib/workspace-store-supabase';

export default function RootLayout({ children }) {
  const { user, isLoading: authLoading } = useSupabaseAuth();
  const { setUserId, loadOnboardingProgress } = useOnboardingStore();
  const { loadWorkspaces } = useWorkspaceStore();

  useEffect(() => {
    if (authLoading) return;

    if (user) {
      // Set user ID in stores
      setUserId(user.id);

      // Load user's workspaces
      loadWorkspaces(user.id);

      // Load onboarding progress if not complete
      loadOnboardingProgress();
    }
  }, [user, authLoading]);

  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
```

---

## Performance Tips

1. **Use Correct Dependencies**
   ```typescript
   // Good - refetch when needed
   useSupabaseQuery(queryFn, [workspaceId, userId]);
   
   // Avoid - refetch on every render
   useSupabaseQuery(queryFn, []);
   ```

2. **Cache with staleTime**
   ```typescript
   useSupabaseQuery(queryFn, deps, {
     staleTime: 5 * 60 * 1000, // Don't refetch for 5 min
   });
   ```

3. **Paginate Large Results**
   ```typescript
   const [page, setPage] = useState(0);
   const pageSize = 20;
   
   const { data: automations } = useSupabaseQuery(
     () => automationService.getPaginatedAutomations(
       workspaceId, userId, page, pageSize
     ),
     [workspaceId, userId, page]
   );
   ```

4. **Batch Mutations**
   ```typescript
   const results = await Promise.all(
     automations.map(a => automationService.updateAutomation(a.id, updates))
   );
   ```

---

## Debugging Tips

### Enable Logging
```typescript
// lib/supabase-client.ts - Add logging
const supabaseClient = createBrowserClient(url, key);

// Log all queries (development only)
if (process.env.NODE_ENV === 'development') {
  supabaseClient.on('debug', (message) => {
    console.debug('[Supabase]', message);
  });
}
```

### Check Network Tab
- Monitor real-time subscription WebSocket
- Check response payload sizes
- Look for N+1 query problems

### Verify RLS Policies
```typescript
// If getting 403 errors, RLS policies may be blocking queries
// Check Supabase Dashboard > Authentication > Policies
```

---

## Next Steps

1. Set up Supabase project (see SUPABASE_MIGRATION_GUIDE.md)
2. Review service functions in lib/supabase-db.ts
3. Study examples above
4. Start building components using hooks
5. Test thoroughly before deploying

**You're ready to build! 🚀**
