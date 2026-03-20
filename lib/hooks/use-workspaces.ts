'use client';

import { useState, useEffect } from 'react';
import { useAuthStore } from '@/lib/store';
import DatabaseService from '@/lib/database';
import type { WorkspaceRow } from '@/lib/supabase';

export function useWorkspaces() {
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const { user, currentWorkspace, setCurrentWorkspace } = useAuthStore();

  useEffect(() => {
    loadWorkspaces();
  }, [user]);

  const loadWorkspaces = async () => {
    if (!user) {
      setWorkspaces([]);
      setLoading(false);
      return;
    }

    try {
      const userWorkspaces = await DatabaseService.getUserWorkspaces(user.id);
      setWorkspaces(userWorkspaces);
      
      // Set first workspace as current if none selected
      if (!currentWorkspace && userWorkspaces.length > 0) {
        setCurrentWorkspace(userWorkspaces[0] as any);
      }
    } catch (error) {
      console.error('Error loading workspaces:', error);
    } finally {
      setLoading(false);
    }
  };

  const createWorkspace = async (name: string, description?: string) => {
    if (!user) {
      throw new Error('User not authenticated');
    }

    try {
      const workspace = await DatabaseService.createWorkspace(user.id, {
        name,
        description,
        settings: {
          visibility: 'private',
        },
      });

      await loadWorkspaces();
      return workspace.id;
    } catch (error) {
      console.error('Error creating workspace:', error);
      throw error;
    }
  };

  const updateWorkspace = async (workspaceId: string, updates: Partial<WorkspaceRow>) => {
    try {
      await DatabaseService.updateWorkspace(workspaceId, updates);
      await loadWorkspaces();
    } catch (error) {
      console.error('Error updating workspace:', error);
      throw error;
    }
  };

  const deleteWorkspace = async (workspaceId: string) => {
    try {
      await DatabaseService.deleteWorkspace(workspaceId);
      
      // If deleted workspace was current, select another
      if (currentWorkspace?.id === workspaceId) {
        const remaining = workspaces.filter(w => w.id !== workspaceId);
        setCurrentWorkspace(remaining[0] as any || null);
      }
      
      await loadWorkspaces();
    } catch (error) {
      console.error('Error deleting workspace:', error);
      throw error;
    }
  };

  return {
    workspaces,
    loading,
    currentWorkspace,
    setCurrentWorkspace,
    createWorkspace,
    updateWorkspace,
    deleteWorkspace,
    reload: loadWorkspaces,
  };
}
