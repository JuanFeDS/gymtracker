// Generado desde la base (Supabase → tipos). Regenerar después de cada migración.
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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          activity_id: string
          created_at: string
          deleted_at: string | null
          done_at: string
          kind: string
          minutes: number
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id?: string
          created_at?: string
          deleted_at?: string | null
          done_at?: string
          kind: string
          minutes: number
          note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          deleted_at?: string | null
          done_at?: string
          kind?: string
          minutes?: number
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          day: string
          kind: string
          used: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          kind: string
          used?: number
          user_id: string
        }
        Update: {
          day?: string
          kind?: string
          used?: number
          user_id?: string
        }
        Relationships: []
      }
      daily_reports: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          day: string
          report_id: string
          tomorrow_gym_available: boolean
          tomorrow_note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          day: string
          report_id?: string
          tomorrow_gym_available?: boolean
          tomorrow_note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          day?: string
          report_id?: string
          tomorrow_gym_available?: boolean
          tomorrow_note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      day_context: {
        Row: {
          created_at: string
          day: string
          day_context_id: string
          note: string | null
          place: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          day_context_id?: string
          note?: string | null
          place: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          day_context_id?: string
          note?: string | null
          place?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      exercises: {
        Row: {
          category: string
          code: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          difficulty: string | null
          equipment: string | null
          exercise_id: string
          is_custom: boolean
          movement_pattern: string | null
          muscle_group: string | null
          name: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          difficulty?: string | null
          equipment?: string | null
          exercise_id?: string
          is_custom?: boolean
          movement_pattern?: string | null
          muscle_group?: string | null
          name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          code?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          difficulty?: string | null
          equipment?: string | null
          exercise_id?: string
          is_custom?: boolean
          movement_pattern?: string | null
          muscle_group?: string | null
          name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      experiments: {
        Row: {
          created_at: string
          ends_on: string | null
          experiment_id: string
          hypothesis: string
          proposed_at: string
          result: Json | null
          started_on: string | null
          status: string
          updated_at: string
          user_id: string
          variable: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on?: string | null
          experiment_id?: string
          hypothesis: string
          proposed_at?: string
          result?: Json | null
          started_on?: string | null
          status?: string
          updated_at?: string
          user_id: string
          variable: string
        }
        Update: {
          created_at?: string
          ends_on?: string | null
          experiment_id?: string
          hypothesis?: string
          proposed_at?: string
          result?: Json | null
          started_on?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          variable?: string
        }
        Relationships: []
      }
      food_preferences: {
        Row: {
          created_at: string
          deleted_at: string | null
          food: string
          note: string | null
          preference_id: string
          status: string
          status_changed_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          food: string
          note?: string | null
          preference_id?: string
          status: string
          status_changed_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          food?: string
          note?: string | null
          preference_id?: string
          status?: string
          status_changed_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      job_runs: {
        Row: {
          failed: number
          job: string
          last_failure_at: string | null
          ran_at: string
          sent: number
        }
        ComputedFields: never
        Insert: {
          failed?: number
          job: string
          last_failure_at?: string | null
          ran_at?: string
          sent?: number
        }
        Update: {
          failed?: number
          job?: string
          last_failure_at?: string | null
          ran_at?: string
          sent?: number
        }
        Relationships: []
      }
      meals: {
        Row: {
          created_at: string
          day: string
          deleted_at: string | null
          description: string
          eaten_at: string
          is_estimated: boolean
          kcal: number | null
          meal_id: string
          moment: string
          protein_g: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          deleted_at?: string | null
          description: string
          eaten_at?: string
          is_estimated?: boolean
          kcal?: number | null
          meal_id?: string
          moment: string
          protein_g?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          deleted_at?: string | null
          description?: string
          eaten_at?: string
          is_estimated?: boolean
          kcal?: number | null
          meal_id?: string
          moment?: string
          protein_g?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      measurements: {
        Row: {
          created_at: string
          deleted_at: string | null
          kind: string
          measured_at: string
          measurement_id: string
          note: string | null
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          kind?: string
          measured_at?: string
          measurement_id?: string
          note?: string | null
          updated_at?: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          kind?: string
          measured_at?: string
          measurement_id?: string
          note?: string | null
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          activity_level: string | null
          birth_year: number | null
          created_at: string
          daily_prompt_cap: number
          digest_email: string | null
          display_name: string | null
          goal_kcal: number | null
          goal_protein_g: number | null
          goal_type: string | null
          goals_rationale: string | null
          goals_updated_at: string | null
          gym_days_per_week: number | null
          height_cm: number | null
          prompt_windows: NonNullable<Json>
          quiet_hours_end: string
          quiet_hours_start: string
          reference_exercise_ids: string[]
          sex: string | null
          sleep_goal_hours: number | null
          target_weight_kg: number | null
          terms_accepted_at: string | null
          terms_version: string | null
          timezone: string
          updated_at: string
          user_id: string
          weekly_pace_kg: number | null
        }
        ComputedFields: never
        Insert: {
          activity_level?: string | null
          birth_year?: number | null
          created_at?: string
          daily_prompt_cap?: number
          digest_email?: string | null
          display_name?: string | null
          goal_kcal?: number | null
          goal_protein_g?: number | null
          goal_type?: string | null
          goals_rationale?: string | null
          goals_updated_at?: string | null
          gym_days_per_week?: number | null
          height_cm?: number | null
          prompt_windows?: NonNullable<Json>
          quiet_hours_end?: string
          quiet_hours_start?: string
          reference_exercise_ids?: string[]
          sex?: string | null
          sleep_goal_hours?: number | null
          target_weight_kg?: number | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          timezone?: string
          updated_at?: string
          user_id: string
          weekly_pace_kg?: number | null
        }
        Update: {
          activity_level?: string | null
          birth_year?: number | null
          created_at?: string
          daily_prompt_cap?: number
          digest_email?: string | null
          display_name?: string | null
          goal_kcal?: number | null
          goal_protein_g?: number | null
          goal_type?: string | null
          goals_rationale?: string | null
          goals_updated_at?: string | null
          gym_days_per_week?: number | null
          height_cm?: number | null
          prompt_windows?: NonNullable<Json>
          quiet_hours_end?: string
          quiet_hours_start?: string
          reference_exercise_ids?: string[]
          sex?: string | null
          sleep_goal_hours?: number | null
          target_weight_kg?: number | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          timezone?: string
          updated_at?: string
          user_id?: string
          weekly_pace_kg?: number | null
        }
        Relationships: []
      }
      prompts: {
        Row: {
          created_at: string
          dimension: string | null
          kind: string
          prompt_id: string
          responded_at: string | null
          sent_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dimension?: string | null
          kind: string
          prompt_id?: string
          responded_at?: string | null
          sent_at?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dimension?: string | null
          kind?: string
          prompt_id?: string
          responded_at?: string | null
          sent_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string | null
          created_at: string
          endpoint: string
          p256dh: string | null
          platform: string
          subscription_id: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth?: string | null
          created_at?: string
          endpoint: string
          p256dh?: string | null
          platform?: string
          subscription_id?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string | null
          created_at?: string
          endpoint?: string
          p256dh?: string | null
          platform?: string
          subscription_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      routine_exercises: {
        Row: {
          created_at: string
          deleted_at: string | null
          exercise_id: string
          routine_exercise_id: string
          routine_id: string
          sort_order: number
          target_reps_max: number | null
          target_reps_min: number | null
          target_sets: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          exercise_id: string
          routine_exercise_id?: string
          routine_id: string
          sort_order: number
          target_reps_max?: number | null
          target_reps_min?: number | null
          target_sets?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          exercise_id?: string
          routine_exercise_id?: string
          routine_id?: string
          sort_order?: number
          target_reps_max?: number | null
          target_reps_min?: number | null
          target_sets?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "routine_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["exercise_id"]
          },
          {
            foreignKeyName: "routine_exercises_routine_id_user_id_fkey"
            columns: ["routine_id", "user_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["routine_id", "user_id"]
          },
        ]
      }
      routines: {
        Row: {
          created_at: string
          deleted_at: string | null
          name: string
          notes: string | null
          routine_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          name: string
          notes?: string | null
          routine_id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          name?: string
          notes?: string | null
          routine_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      skips: {
        Row: {
          created_at: string
          deleted_at: string | null
          kind: string
          planned_for: string
          reason: string | null
          skip_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          kind: string
          planned_for?: string
          reason?: string | null
          skip_id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          kind?: string
          planned_for?: string
          reason?: string | null
          skip_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sleep_logs: {
        Row: {
          bedtime: string | null
          created_at: string
          day: string
          hours: number
          quality: number | null
          sleep_id: string
          updated_at: string
          user_id: string
          wake_time: string | null
        }
        ComputedFields: never
        Insert: {
          bedtime?: string | null
          created_at?: string
          day: string
          hours: number
          quality?: number | null
          sleep_id?: string
          updated_at?: string
          user_id: string
          wake_time?: string | null
        }
        Update: {
          bedtime?: string | null
          created_at?: string
          day?: string
          hours?: number
          quality?: number | null
          sleep_id?: string
          updated_at?: string
          user_id?: string
          wake_time?: string | null
        }
        Relationships: []
      }
      suggestions: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          kind: string
          responded_at: string | null
          shown_at: string
          status: string
          suggestion_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          kind: string
          responded_at?: string | null
          shown_at?: string
          status?: string
          suggestion_id?: string
          user_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          kind?: string
          responded_at?: string | null
          shown_at?: string
          status?: string
          suggestion_id?: string
          user_id?: string
        }
        Relationships: []
      }
      weekly_digests: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          digest_id: string
          emailed_at: string | null
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          digest_id?: string
          emailed_at?: string | null
          user_id: string
          week_start: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          digest_id?: string
          emailed_at?: string | null
          user_id?: string
          week_start?: string
        }
        Relationships: []
      }
      wellbeing_checks: {
        Row: {
          answered_at: string | null
          asked_at: string
          check_id: string
          created_at: string
          dimension: string
          note: string | null
          prompt_id: string | null
          user_id: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          asked_at?: string
          check_id?: string
          created_at?: string
          dimension: string
          note?: string | null
          prompt_id?: string | null
          user_id: string
          value?: number | null
        }
        Update: {
          answered_at?: string | null
          asked_at?: string
          check_id?: string
          created_at?: string
          dimension?: string
          note?: string | null
          prompt_id?: string | null
          user_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wellbeing_checks_prompt_id_user_id_fkey"
            columns: ["prompt_id", "user_id"]
            isOneToOne: false
            referencedRelation: "prompts"
            referencedColumns: ["prompt_id", "user_id"]
          },
        ]
      }
      workout_sets: {
        Row: {
          created_at: string
          deleted_at: string | null
          exercise_id: string
          is_warmup: boolean
          logged_at: string
          reps: number
          rir: number | null
          set_id: string
          set_number: number
          updated_at: string
          user_id: string
          weight_kg: number
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          exercise_id: string
          is_warmup?: boolean
          logged_at?: string
          reps: number
          rir?: number | null
          set_id?: string
          set_number: number
          updated_at?: string
          user_id: string
          weight_kg: number
          workout_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          exercise_id?: string
          is_warmup?: boolean
          logged_at?: string
          reps?: number
          rir?: number | null
          set_id?: string
          set_number?: number
          updated_at?: string
          user_id?: string
          weight_kg?: number
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["exercise_id"]
          },
          {
            foreignKeyName: "workout_sets_workout_id_user_id_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workout_totals"
            referencedColumns: ["workout_id", "user_id"]
          },
          {
            foreignKeyName: "workout_sets_workout_id_user_id_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["workout_id", "user_id"]
          },
        ]
      }
      workouts: {
        Row: {
          created_at: string
          deleted_at: string | null
          ended_at: string | null
          notes: string | null
          routine_id: string | null
          started_at: string
          updated_at: string
          user_id: string
          workout_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          ended_at?: string | null
          notes?: string | null
          routine_id?: string | null
          started_at?: string
          updated_at?: string
          user_id: string
          workout_id?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          ended_at?: string | null
          notes?: string | null
          routine_id?: string | null
          started_at?: string
          updated_at?: string
          user_id?: string
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workouts_routine_id_user_id_fkey"
            columns: ["routine_id", "user_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["routine_id", "user_id"]
          },
        ]
      }
    }
    Views: {
      set_strength: {
        Row: {
          estimated_1rm_kg: number | null
          exercise_id: string | null
          logged_at: string | null
          reps: number | null
          set_id: string | null
          user_id: string | null
          weight_kg: number | null
          workout_id: string | null
        }
        ComputedFields: never
        Insert: {
          estimated_1rm_kg?: never
          exercise_id?: string | null
          logged_at?: string | null
          reps?: number | null
          set_id?: string | null
          user_id?: string | null
          weight_kg?: number | null
          workout_id?: string | null
        }
        Update: {
          estimated_1rm_kg?: never
          exercise_id?: string | null
          logged_at?: string | null
          reps?: number | null
          set_id?: string | null
          user_id?: string | null
          weight_kg?: number | null
          workout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["exercise_id"]
          },
          {
            foreignKeyName: "workout_sets_workout_id_user_id_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workout_totals"
            referencedColumns: ["workout_id", "user_id"]
          },
          {
            foreignKeyName: "workout_sets_workout_id_user_id_fkey"
            columns: ["workout_id", "user_id"]
            isOneToOne: false
            referencedRelation: "workouts"
            referencedColumns: ["workout_id", "user_id"]
          },
        ]
      }
      workout_totals: {
        Row: {
          started_at: string | null
          user_id: string | null
          volume_kg: number | null
          working_sets: number | null
          workout_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      accept_terms: { Args: { version: string }; Returns: undefined }
      check_cron_secret: { Args: { candidate: string }; Returns: boolean }
      consume_ai_quota: { Args: { quota_kind: string }; Returns: boolean }
      consume_ai_quota_for: {
        Args: { quota_kind: string; target: string }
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
    Enums: {},
  },
} as const
