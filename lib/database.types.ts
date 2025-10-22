export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      agent_sessions: {
        Row: {
          agent_type: string
          created_at: string | null
          file_count: number | null
          id: string
          image_count: number | null
          last_activity_at: string | null
          message_count: number | null
          status: string | null
          title: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          agent_type: string
          created_at?: string | null
          file_count?: number | null
          id?: string
          image_count?: number | null
          last_activity_at?: string | null
          message_count?: number | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          agent_type?: string
          created_at?: string | null
          file_count?: number | null
          id?: string
          image_count?: number | null
          last_activity_at?: string | null
          message_count?: number | null
          status?: string | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_sessions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          agent_type: string
          created_at: string | null
          description: string | null
          id: string
          is_enabled: boolean | null
          last_used_at: string | null
          max_tokens: number | null
          model_name: string | null
          name: string
          settings: Json | null
          status: string | null
          system_prompt: string | null
          temperature: number | null
          updated_at: string | null
          usage_count: number | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          agent_type: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          max_tokens?: number | null
          model_name?: string | null
          name: string
          settings?: Json | null
          status?: string | null
          system_prompt?: string | null
          temperature?: number | null
          updated_at?: string | null
          usage_count?: number | null
          user_id: string
          workspace_id: string
        }
        Update: {
          agent_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          max_tokens?: number | null
          model_name?: string | null
          name?: string
          settings?: Json | null
          status?: string | null
          system_prompt?: string | null
          temperature?: number | null
          updated_at?: string | null
          usage_count?: number | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action_type: string
          changes: Json | null
          created_at: string | null
          id: string
          ip_address: unknown
          metadata: Json | null
          resource_id: string | null
          resource_type: string
          user_agent: string | null
          user_id: string | null
          workspace_id: string | null
        }
        Insert: {
          action_type: string
          changes?: Json | null
          created_at?: string | null
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          resource_id?: string | null
          resource_type: string
          user_agent?: string | null
          user_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          action_type?: string
          changes?: Json | null
          created_at?: string | null
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string
          user_agent?: string | null
          user_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      automations: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
          schedule: Json | null
          stats: Json | null
          status: string | null
          type: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          schedule?: Json | null
          stats?: Json | null
          status?: string | null
          type?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          schedule?: Json | null
          stats?: Json | null
          status?: string | null
          type?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          metadata: Json | null
          role: string
          session_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "agent_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      competitive_analysis: {
        Row: {
          ai_recommendations: Json | null
          competitors: Json | null
          created_at: string | null
          data_sources: string[] | null
          id: string
          insights: string | null
          last_updated_at: string | null
          market_data: Json | null
          swot_analysis: Json | null
          title: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          ai_recommendations?: Json | null
          competitors?: Json | null
          created_at?: string | null
          data_sources?: string[] | null
          id?: string
          insights?: string | null
          last_updated_at?: string | null
          market_data?: Json | null
          swot_analysis?: Json | null
          title?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          ai_recommendations?: Json | null
          competitors?: Json | null
          created_at?: string | null
          data_sources?: string[] | null
          id?: string
          insights?: string | null
          last_updated_at?: string | null
          market_data?: Json | null
          swot_analysis?: Json | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      generated_images: {
        Row: {
          aspect_ratio: string | null
          created_at: string | null
          generation_params: Json | null
          height: number | null
          id: string
          message_id: string | null
          model: string
          prompt: string
          public_url: string | null
          session_id: string | null
          storage_path: string
          user_id: string
          width: number | null
          workspace_id: string | null
        }
        Insert: {
          aspect_ratio?: string | null
          created_at?: string | null
          generation_params?: Json | null
          height?: number | null
          id?: string
          message_id?: string | null
          model: string
          prompt: string
          public_url?: string | null
          session_id?: string | null
          storage_path: string
          user_id: string
          width?: number | null
          workspace_id?: string | null
        }
        Update: {
          aspect_ratio?: string | null
          created_at?: string | null
          generation_params?: Json | null
          height?: number | null
          id?: string
          message_id?: string | null
          model?: string
          prompt?: string
          public_url?: string | null
          session_id?: string | null
          storage_path?: string
          user_id?: string
          width?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "generated_images_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "agent_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generated_images_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      growth_data: {
        Row: {
          created_at: string | null
          id: string
          kpis: Json | null
          metrics: Json | null
          month: number | null
          notes: string | null
          strategies: Json | null
          targets: Json | null
          updated_at: string | null
          user_id: string
          workspace_id: string
          year: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          kpis?: Json | null
          metrics?: Json | null
          month?: number | null
          notes?: string | null
          strategies?: Json | null
          targets?: Json | null
          updated_at?: string | null
          user_id: string
          workspace_id: string
          year?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          kpis?: Json | null
          metrics?: Json | null
          month?: number | null
          notes?: string | null
          strategies?: Json | null
          targets?: Json | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string
          year?: number | null
        }
        Relationships: []
      }
      integration_credentials: {
        Row: {
          created_at: string | null
          encrypted_credentials: string | null
          expires_at: string | null
          id: string
          integration_id: string
          refresh_token_encrypted: string | null
          scopes: string[] | null
          token_type: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          encrypted_credentials?: string | null
          expires_at?: string | null
          id?: string
          integration_id: string
          refresh_token_encrypted?: string | null
          scopes?: string[] | null
          token_type?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          encrypted_credentials?: string | null
          expires_at?: string | null
          id?: string
          integration_id?: string
          refresh_token_encrypted?: string | null
          scopes?: string[] | null
          token_type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_credentials_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: true
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          created_at: string | null
          error_count: number | null
          error_message: string | null
          id: string
          integration_name: string
          integration_type: string | null
          is_active: boolean | null
          last_sync_at: string | null
          provider: string | null
          scopes: string[] | null
          settings: Json | null
          status: string | null
          sync_frequency: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          error_count?: number | null
          error_message?: string | null
          id?: string
          integration_name: string
          integration_type?: string | null
          is_active?: boolean | null
          last_sync_at?: string | null
          provider?: string | null
          scopes?: string[] | null
          settings?: Json | null
          status?: string | null
          sync_frequency?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          error_count?: number | null
          error_message?: string | null
          id?: string
          integration_name?: string
          integration_type?: string | null
          is_active?: boolean | null
          last_sync_at?: string | null
          provider?: string | null
          scopes?: string[] | null
          settings?: Json | null
          status?: string | null
          sync_frequency?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      onboarding_progress: {
        Row: {
          completed_at: string | null
          created_at: string | null
          current_step: string | null
          id: string
          is_complete: boolean | null
          skipped_at: string | null
          step_data: Json | null
          steps_completed: string[] | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          current_step?: string | null
          id?: string
          is_complete?: boolean | null
          skipped_at?: string | null
          step_data?: Json | null
          steps_completed?: string[] | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          current_step?: string | null
          id?: string
          is_complete?: boolean | null
          skipped_at?: string | null
          step_data?: Json | null
          steps_completed?: string[] | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          charts: Json | null
          content: Json | null
          created_at: string | null
          id: string
          status: string | null
          summary: string | null
          title: string
          type: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          charts?: Json | null
          content?: Json | null
          created_at?: string | null
          id?: string
          status?: string | null
          summary?: string | null
          title: string
          type?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          charts?: Json | null
          content?: Json | null
          created_at?: string | null
          id?: string
          status?: string | null
          summary?: string | null
          title?: string
          type?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          ai_generated: boolean | null
          ai_prompt: string | null
          content: string
          created_at: string | null
          engagement_metrics: Json | null
          hashtags: string[] | null
          id: string
          media_urls: string[] | null
          platform_post_ids: Json | null
          platforms: string[] | null
          published_at: string | null
          scheduled_for: string | null
          status: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          ai_generated?: boolean | null
          ai_prompt?: string | null
          content: string
          created_at?: string | null
          engagement_metrics?: Json | null
          hashtags?: string[] | null
          id?: string
          media_urls?: string[] | null
          platform_post_ids?: Json | null
          platforms?: string[] | null
          published_at?: string | null
          scheduled_for?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          ai_generated?: boolean | null
          ai_prompt?: string | null
          content?: string
          created_at?: string | null
          engagement_metrics?: Json | null
          hashtags?: string[] | null
          id?: string
          media_urls?: string[] | null
          platform_post_ids?: Json | null
          platforms?: string[] | null
          published_at?: string | null
          scheduled_for?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      swot_analysis: {
        Row: {
          ai_generated: boolean | null
          created_at: string | null
          id: string
          notes: string | null
          opportunities: string[] | null
          strengths: string[] | null
          threats: string[] | null
          title: string | null
          updated_at: string | null
          user_id: string
          weaknesses: string[] | null
          workspace_id: string
        }
        Insert: {
          ai_generated?: boolean | null
          created_at?: string | null
          id?: string
          notes?: string | null
          opportunities?: string[] | null
          strengths?: string[] | null
          threats?: string[] | null
          title?: string | null
          updated_at?: string | null
          user_id: string
          weaknesses?: string[] | null
          workspace_id: string
        }
        Update: {
          ai_generated?: boolean | null
          created_at?: string | null
          id?: string
          notes?: string | null
          opportunities?: string[] | null
          strengths?: string[] | null
          threats?: string[] | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
          weaknesses?: string[] | null
          workspace_id?: string
        }
        Relationships: []
      }
      uploads: {
        Row: {
          created_at: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          id: string
          mime_type: string | null
          original_name: string | null
          processed_at: string | null
          processing_metadata: Json | null
          public_url: string | null
          status: string | null
          storage_path: string
          tags: string[] | null
          thumbnail_url: string | null
          updated_at: string | null
          uploaded_at: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          mime_type?: string | null
          original_name?: string | null
          processed_at?: string | null
          processing_metadata?: Json | null
          public_url?: string | null
          status?: string | null
          storage_path: string
          tags?: string[] | null
          thumbnail_url?: string | null
          updated_at?: string | null
          uploaded_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          mime_type?: string | null
          original_name?: string | null
          processed_at?: string | null
          processing_metadata?: Json | null
          public_url?: string | null
          status?: string | null
          storage_path?: string
          tags?: string[] | null
          thumbnail_url?: string | null
          updated_at?: string | null
          uploaded_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      user_files: {
        Row: {
          created_at: string | null
          extracted_text: string | null
          file_name: string
          file_size: number
          file_type: string
          id: string
          metadata: Json | null
          processing_status: string | null
          session_id: string | null
          storage_path: string
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string | null
          extracted_text?: string | null
          file_name: string
          file_size: number
          file_type: string
          id?: string
          metadata?: Json | null
          processing_status?: string | null
          session_id?: string | null
          storage_path: string
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string | null
          extracted_text?: string | null
          file_name?: string
          file_size?: number
          file_type?: string
          id?: string
          metadata?: Json | null
          processing_status?: string | null
          session_id?: string | null
          storage_path?: string
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_files_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "agent_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_files_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_integrations: {
        Row: {
          access_token: string | null
          connected_at: string | null
          created_at: string | null
          id: string
          integration_type: string
          last_used_at: string | null
          metadata: Json | null
          refresh_token: string | null
          scopes: string[] | null
          status: string | null
          token_expiry: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          access_token?: string | null
          connected_at?: string | null
          created_at?: string | null
          id?: string
          integration_type: string
          last_used_at?: string | null
          metadata?: Json | null
          refresh_token?: string | null
          scopes?: string[] | null
          status?: string | null
          token_expiry?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          access_token?: string | null
          connected_at?: string | null
          created_at?: string | null
          id?: string
          integration_type?: string
          last_used_at?: string | null
          metadata?: Json | null
          refresh_token?: string | null
          scopes?: string[] | null
          status?: string | null
          token_expiry?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profiles: {
        Row: {
          bio: string | null
          company: string | null
          created_at: string | null
          id: string
          job_title: string | null
          preferences: Json | null
          social_links: Json | null
          updated_at: string | null
          user_id: string
          website: string | null
        }
        Insert: {
          bio?: string | null
          company?: string | null
          created_at?: string | null
          id?: string
          job_title?: string | null
          preferences?: Json | null
          social_links?: Json | null
          updated_at?: string | null
          user_id: string
          website?: string | null
        }
        Update: {
          bio?: string | null
          company?: string | null
          created_at?: string | null
          id?: string
          job_title?: string | null
          preferences?: Json | null
          social_links?: Json | null
          updated_at?: string | null
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          display_name: string | null
          email: string
          full_name: string | null
          id: string
          last_login_at: string | null
          onboarding_completed: boolean | null
          preferences: Json | null
          provider: string | null
          role: string | null
          subscription: Json | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email: string
          full_name?: string | null
          id: string
          last_login_at?: string | null
          onboarding_completed?: boolean | null
          preferences?: Json | null
          provider?: string | null
          role?: string | null
          subscription?: Json | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          display_name?: string | null
          email?: string
          full_name?: string | null
          id?: string
          last_login_at?: string | null
          onboarding_completed?: boolean | null
          preferences?: Json | null
          provider?: string | null
          role?: string | null
          subscription?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          created_at: string | null
          id: string
          invited_at: string | null
          invited_by: string | null
          joined_at: string | null
          permissions: Json | null
          role: string | null
          status: string | null
          updated_at: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          permissions?: Json | null
          role?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          permissions?: Json | null
          role?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      workspace_settings: {
        Row: {
          ai_preferences: Json | null
          business_goals: string[] | null
          business_stage: string | null
          city: string | null
          country: string | null
          created_at: string | null
          id: string
          key_metrics: string[] | null
          location_coordinates: Json | null
          market_focus: string | null
          notification_preferences: Json | null
          region: string | null
          theme: Json | null
          timeframe: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          ai_preferences?: Json | null
          business_goals?: string[] | null
          business_stage?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          key_metrics?: string[] | null
          location_coordinates?: Json | null
          market_focus?: string | null
          notification_preferences?: Json | null
          region?: string | null
          theme?: Json | null
          timeframe?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          ai_preferences?: Json | null
          business_goals?: string[] | null
          business_stage?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          id?: string
          key_metrics?: string[] | null
          location_coordinates?: Json | null
          market_focus?: string | null
          notification_preferences?: Json | null
          region?: string | null
          theme?: Json | null
          timeframe?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      workspaces: {
        Row: {
          ai_instructions: string | null
          business_name: string | null
          business_url: string | null
          color: string | null
          created_at: string | null
          description: string | null
          goals: string[] | null
          icon: string | null
          id: string
          industry: string | null
          location: Json | null
          name: string
          owner_id: string
          settings: Json | null
          stage: string | null
          type: string | null
          updated_at: string | null
        }
        Insert: {
          ai_instructions?: string | null
          business_name?: string | null
          business_url?: string | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          goals?: string[] | null
          icon?: string | null
          id?: string
          industry?: string | null
          location?: Json | null
          name: string
          owner_id: string
          settings?: Json | null
          stage?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          ai_instructions?: string | null
          business_name?: string | null
          business_url?: string | null
          color?: string | null
          created_at?: string | null
          description?: string | null
          goals?: string[] | null
          icon?: string | null
          id?: string
          industry?: string | null
          location?: Json | null
          name?: string
          owner_id?: string
          settings?: Json | null
          stage?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      disconnect_user_integration: {
        Args: { p_integration_type: string; p_user_id: string }
        Returns: boolean
      }
      get_user_by_auth_id: {
        Args: { p_auth_id: string }
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          id: string
          preferred_name: string
          role: string
          status: string
        }[]
      }
      get_user_integrations_with_tokens: {
        Args: { p_user_id: string }
        Returns: {
          access_token: string
          integration_type: string
          refresh_token: string
          scopes: string[]
          status: string
          token_expiry: string
        }[]
      }
      get_user_workspaces: {
        Args: { p_user_id: string }
        Returns: {
          brand_color: string
          business_name: string
          id: string
          industry: string
          logo_url: string
          name: string
          plan: string
          role: string
          slug: string
          workspace_type: string
        }[]
      }
      log_audit_event: {
        Args: {
          p_action_type: string
          p_changes?: Json
          p_metadata?: Json
          p_resource_id: string
          p_resource_type: string
          p_user_id: string
          p_workspace_id: string
        }
        Returns: string
      }
      upsert_user_integration: {
        Args: {
          p_access_token: string
          p_integration_type: string
          p_refresh_token?: string
          p_scopes?: string[]
          p_token_expiry?: string
          p_user_id: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
