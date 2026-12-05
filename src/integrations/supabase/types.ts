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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          new_value: Json | null
          previous_value: Json | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          new_value?: Json | null
          previous_value?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          new_value?: Json | null
          previous_value?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attention_items: {
        Row: {
          code: string | null
          condition: string
          created_at: string
          detail: string | null
          due_date: string | null
          id: string
          link: string | null
          milestone_id: string | null
          owner_id: string | null
          owner_label: string | null
          sort_order: number
          status: string
          task_id: string | null
        }
        Insert: {
          code?: string | null
          condition: string
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          link?: string | null
          milestone_id?: string | null
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
          status?: string
          task_id?: string | null
        }
        Update: {
          code?: string | null
          condition?: string
          created_at?: string
          detail?: string | null
          due_date?: string | null
          id?: string
          link?: string | null
          milestone_id?: string | null
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
          status?: string
          task_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attention_items_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attention_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attention_items_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      baseline_records: {
        Row: {
          code: string
          data: Json
          kind: string
          sort_order: number
        }
        Insert: {
          code: string
          data: Json
          kind: string
          sort_order?: number
        }
        Update: {
          code?: string
          data?: Json
          kind?: string
          sort_order?: number
        }
        Relationships: []
      }
      budget_lines: {
        Row: {
          actual_aed: number | null
          approved_aed: number | null
          basis: string | null
          category: string | null
          code: string | null
          created_at: string
          estimated_aed: number | null
          id: string
          line_item: string
          notes: string | null
          owner_label: string | null
          sort_order: number
          timing: string | null
        }
        Insert: {
          actual_aed?: number | null
          approved_aed?: number | null
          basis?: string | null
          category?: string | null
          code?: string | null
          created_at?: string
          estimated_aed?: number | null
          id?: string
          line_item: string
          notes?: string | null
          owner_label?: string | null
          sort_order?: number
          timing?: string | null
        }
        Update: {
          actual_aed?: number | null
          approved_aed?: number | null
          basis?: string | null
          category?: string | null
          code?: string | null
          created_at?: string
          estimated_aed?: number | null
          id?: string
          line_item?: string
          notes?: string | null
          owner_label?: string | null
          sort_order?: number
          timing?: string | null
        }
        Relationships: []
      }
      decisions: {
        Row: {
          approvers: string | null
          code: string | null
          created_at: string
          due_date: string | null
          evidence: string | null
          id: string
          options: string | null
          outcome: string | null
          raised_on: string | null
          sort_order: number
          status: string
          title: string
        }
        Insert: {
          approvers?: string | null
          code?: string | null
          created_at?: string
          due_date?: string | null
          evidence?: string | null
          id?: string
          options?: string | null
          outcome?: string | null
          raised_on?: string | null
          sort_order?: number
          status?: string
          title: string
        }
        Update: {
          approvers?: string | null
          code?: string | null
          created_at?: string
          due_date?: string | null
          evidence?: string | null
          id?: string
          options?: string | null
          outcome?: string | null
          raised_on?: string | null
          sort_order?: number
          status?: string
          title?: string
        }
        Relationships: []
      }
      milestones: {
        Row: {
          acceptance_evidence: string | null
          code: string | null
          created_at: string
          dependencies: string | null
          id: string
          owner_id: string | null
          owner_label: string | null
          sort_order: number
          status: string
          target_date: string | null
          title: string
          workstream_id: string | null
        }
        Insert: {
          acceptance_evidence?: string | null
          code?: string | null
          created_at?: string
          dependencies?: string | null
          id?: string
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
          status?: string
          target_date?: string | null
          title: string
          workstream_id?: string | null
        }
        Update: {
          acceptance_evidence?: string | null
          code?: string | null
          created_at?: string
          dependencies?: string | null
          id?: string
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
          status?: string
          target_date?: string | null
          title?: string
          workstream_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "milestones_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "milestones_workstream_id_fkey"
            columns: ["workstream_id"]
            isOneToOne: false
            referencedRelation: "workstreams"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          emailed_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          link: string | null
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          emailed_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          email: string
          id: string
          notification_prefs: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          email: string
          id: string
          notification_prefs?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          notification_prefs?: Json
          updated_at?: string
        }
        Relationships: []
      }
      raid_items: {
        Row: {
          category: string | null
          code: string | null
          created_at: string
          id: string
          impact: string | null
          likelihood: string | null
          linked_tasks: string | null
          mitigation: string | null
          owner_id: string | null
          owner_label: string | null
          sort_order: number
          status: string
          title: string
        }
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string
          id?: string
          impact?: string | null
          likelihood?: string | null
          linked_tasks?: string | null
          mitigation?: string | null
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
          status?: string
          title: string
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string
          id?: string
          impact?: string | null
          likelihood?: string | null
          linked_tasks?: string | null
          mitigation?: string | null
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "raid_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stage_gates: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          code: string | null
          created_at: string
          evidence_required: string | null
          id: string
          owner_label: string | null
          question: string | null
          sort_order: number
          status: string
          target_date: string | null
          title: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          code?: string | null
          created_at?: string
          evidence_required?: string | null
          id?: string
          owner_label?: string | null
          question?: string | null
          sort_order?: number
          status?: string
          target_date?: string | null
          title: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          code?: string | null
          created_at?: string
          evidence_required?: string | null
          id?: string
          owner_label?: string | null
          question?: string | null
          sort_order?: number
          status?: string
          target_date?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "stage_gates_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          task_id: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          task_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          task_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      task_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          id: string
          task_id: string
        }
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          id?: string
          task_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_comments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          code: string | null
          completed_at: string | null
          completed_by: string | null
          created_at: string
          deleted_at: string | null
          deliverable: string | null
          dependencies: string | null
          description: string | null
          due_date: string | null
          id: string
          milestone_id: string | null
          notes: string | null
          owner_id: string | null
          owner_label: string | null
          phase: string | null
          planned_start: string | null
          priority: string
          status: string
          support: string | null
          title: string
          updated_at: string
          workstream_id: string | null
        }
        Insert: {
          code?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          deleted_at?: string | null
          deliverable?: string | null
          dependencies?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          notes?: string | null
          owner_id?: string | null
          owner_label?: string | null
          phase?: string | null
          planned_start?: string | null
          priority?: string
          status?: string
          support?: string | null
          title: string
          updated_at?: string
          workstream_id?: string | null
        }
        Update: {
          code?: string | null
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          deleted_at?: string | null
          deliverable?: string | null
          dependencies?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          milestone_id?: string | null
          notes?: string | null
          owner_id?: string | null
          owner_label?: string | null
          phase?: string | null
          planned_start?: string | null
          priority?: string
          status?: string
          support?: string | null
          title?: string
          updated_at?: string
          workstream_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_completed_by_fkey"
            columns: ["completed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_workstream_id_fkey"
            columns: ["workstream_id"]
            isOneToOne: false
            referencedRelation: "workstreams"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workstreams: {
        Row: {
          code: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          owner_id: string | null
          owner_label: string | null
          sort_order: number
        }
        Insert: {
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
        }
        Update: {
          code?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          owner_id?: string | null
          owner_label?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "workstreams_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _notify: {
        Args: {
          p_actor: string
          p_body: string
          p_entity_id: string
          p_entity_type: string
          p_link: string
          p_title: string
          p_type: string
          p_user: string
        }
        Returns: string
      }
      _require_user: { Args: never; Returns: string }
      add_attachment: {
        Args: {
          p_file_name: string
          p_file_path: string
          p_file_size: number
          p_task_id: string
        }
        Returns: Json
      }
      add_comment: {
        Args: { p_body: string; p_task_id: string }
        Returns: Json
      }
      admin_notifications_log: {
        Args: { p_limit?: number }
        Returns: {
          created_at: string
          emailed_at: string
          id: string
          link: string
          read_at: string
          recipient: string
          title: string
          type: string
          user_id: string
        }[]
      }
      admin_run_daily_reminders: { Args: never; Returns: Json }
      admin_set_role: {
        Args: {
          p_grant: boolean
          p_role: Database["public"]["Enums"]["app_role"]
          p_user_id: string
        }
        Returns: Json
      }
      assign_task: {
        Args: { p_owner_id: string; p_task_id: string }
        Returns: Json
      }
      create_task: { Args: { p: Json }; Returns: Json }
      data_integrity: { Args: never; Returns: Json }
      decide_stage_gate: {
        Args: { p_gate_id: string; p_status: string }
        Returns: Json
      }
      delete_comment: { Args: { p_comment_id: string }; Returns: Json }
      directory: {
        Args: never
        Returns: {
          display_name: string
          id: string
        }[]
      }
      has_any_role: { Args: { lookup_user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          lookup_role: Database["public"]["Enums"]["app_role"]
          lookup_user_id: string
        }
        Returns: boolean
      }
      is_manager: { Args: { lookup_user_id: string }; Returns: boolean }
      mark_notification_emailed: {
        Args: { p_notification_id: string }
        Returns: undefined
      }
      my_access: { Args: never; Returns: Json }
      notification_email_payload: {
        Args: { p_notification_id: string }
        Returns: Json
      }
      resolve_attention_item: {
        Args: { p_item_id: string; p_status: string }
        Returns: Json
      }
      run_baseline_import: { Args: never; Returns: Json }
      run_daily_reminders: { Args: never; Returns: Json }
      soft_delete_task: { Args: { p_task_id: string }; Returns: Json }
      update_task: { Args: { p: Json; p_task_id: string }; Returns: Json }
      update_task_status: {
        Args: { p_status: string; p_task_id: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "manager" | "member" | "viewer"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "manager", "member", "viewer"],
    },
  },
} as const
