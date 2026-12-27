export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      app_settings: {
        Row: {
          announcement_enabled: boolean;
          announcement_text: string;
          announcement_tone: string;
          app_title: string;
          default_theme: string;
          feature_goals_habits: boolean;
          feature_not_to_do: boolean;
          feature_pro_themes: boolean;
          feature_signups_enabled: boolean;
          id: number;
          support_email: string;
          updated_at: string;
          waitlist_mode: boolean;
        };
        Insert: {
          announcement_enabled?: boolean;
          announcement_text?: string;
          announcement_tone?: string;
          app_title?: string;
          default_theme?: string;
          feature_goals_habits?: boolean;
          feature_not_to_do?: boolean;
          feature_pro_themes?: boolean;
          feature_signups_enabled?: boolean;
          id?: number;
          support_email?: string;
          updated_at?: string;
          waitlist_mode?: boolean;
        };
        Update: {
          announcement_enabled?: boolean;
          announcement_text?: string;
          announcement_tone?: string;
          app_title?: string;
          default_theme?: string;
          feature_goals_habits?: boolean;
          feature_not_to_do?: boolean;
          feature_pro_themes?: boolean;
          feature_signups_enabled?: boolean;
          id?: number;
          support_email?: string;
          updated_at?: string;
          waitlist_mode?: boolean;
        };
        Relationships: [];
      };
      daily_checkins: {
        Row: {
          checkin_date: string;
          created_at: string;
          id: number;
          intention: string;
          mood: string;
          move_kind: string | null;
          move_minutes: number;
          reflection: string;
          sleep_minutes: number | null;
          steps: number;
          updated_at: string;
          user_id: string;
          water_glasses: number;
        };
        Insert: {
          checkin_date?: string;
          created_at?: string;
          id?: never;
          intention?: string;
          mood?: string;
          move_kind?: string | null;
          move_minutes?: number;
          reflection?: string;
          sleep_minutes?: number | null;
          steps?: number;
          updated_at?: string;
          user_id: string;
          water_glasses?: number;
        };
        Update: {
          checkin_date?: string;
          created_at?: string;
          id?: never;
          intention?: string;
          mood?: string;
          move_kind?: string | null;
          move_minutes?: number;
          reflection?: string;
          sleep_minutes?: number | null;
          steps?: number;
          updated_at?: string;
          user_id?: string;
          water_glasses?: number;
        };
        Relationships: [
          {
            foreignKeyName: "daily_checkins_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      goal_steps: {
        Row: {
          completed_at: string | null;
          created_at: string;
          due_date: string | null;
          goal_id: number;
          id: number;
          is_done: boolean;
          notes: string;
          position: number;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          completed_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          goal_id: number;
          id?: never;
          is_done?: boolean;
          notes?: string;
          position?: number;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          completed_at?: string | null;
          created_at?: string;
          due_date?: string | null;
          goal_id?: number;
          id?: never;
          is_done?: boolean;
          notes?: string;
          position?: number;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_steps_goal_id_fkey";
            columns: ["goal_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "goal_steps_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      goals: {
        Row: {
          category: string;
          color_label: string;
          created_at: string;
          id: number;
          is_primary: boolean;
          status: string;
          target_date: string | null;
          target_year: number;
          title: string;
          updated_at: string;
          user_id: string;
          why_note: string;
        };
        Insert: {
          category?: string;
          color_label?: string;
          created_at?: string;
          id?: never;
          is_primary?: boolean;
          status?: string;
          target_date?: string | null;
          target_year?: number;
          title: string;
          updated_at?: string;
          user_id: string;
          why_note?: string;
        };
        Update: {
          category?: string;
          color_label?: string;
          created_at?: string;
          id?: never;
          is_primary?: boolean;
          status?: string;
          target_date?: string | null;
          target_year?: number;
          title?: string;
          updated_at?: string;
          user_id?: string;
          why_note?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goals_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      habit_logs: {
        Row: {
          completed: boolean;
          created_at: string;
          habit_id: number;
          id: number;
          log_date: string;
          user_id: string;
        };
        Insert: {
          completed?: boolean;
          created_at?: string;
          habit_id: number;
          id?: never;
          log_date?: string;
          user_id: string;
        };
        Update: {
          completed?: boolean;
          created_at?: string;
          habit_id?: number;
          id?: never;
          log_date?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey";
            columns: ["habit_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "habit_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      habits: {
        Row: {
          category: string;
          color_label: string;
          created_at: string;
          cue: string;
          id: number;
          is_archived: boolean;
          target_per_week: number;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          category?: string;
          color_label?: string;
          created_at?: string;
          cue?: string;
          id?: never;
          is_archived?: boolean;
          target_per_week?: number;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          color_label?: string;
          created_at?: string;
          cue?: string;
          id?: never;
          is_archived?: boolean;
          target_per_week?: number;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "habits_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      not_to_do_items: {
        Row: {
          category: string;
          created_at: string;
          date: string;
          id: number;
          is_recurring: boolean;
          kept_status: boolean;
          rule_text: string;
          streak_count: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          category?: string;
          created_at?: string;
          date?: string;
          id?: never;
          is_recurring?: boolean;
          kept_status?: boolean;
          rule_text: string;
          streak_count?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          date?: string;
          id?: never;
          is_recurring?: boolean;
          kept_status?: boolean;
          rule_text?: string;
          streak_count?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "not_to_do_items_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      not_to_do_logs: {
        Row: {
          created_at: string;
          id: number;
          item_id: number;
          kept: boolean;
          log_date: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: never;
          item_id: number;
          kept?: boolean;
          log_date?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: never;
          item_id?: number;
          kept?: boolean;
          log_date?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "not_to_do_logs_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "not_to_do_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "not_to_do_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          category: string;
          checklist: NonNullable<Json>;
          color_label: string;
          completed_at: string | null;
          content: string;
          created_at: string;
          end_time: string | null;
          goal_step_id: number | null;
          id: number;
          is_milestone: boolean;
          priority: string;
          reminder_minutes_before: number | null;
          scheduled_date: string;
          start_time: string | null;
          status: string;
          title: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          category?: string;
          checklist?: NonNullable<Json>;
          color_label?: string;
          completed_at?: string | null;
          content?: string;
          created_at?: string;
          end_time?: string | null;
          goal_step_id?: number | null;
          id?: never;
          is_milestone?: boolean;
          priority?: string;
          reminder_minutes_before?: number | null;
          scheduled_date: string;
          start_time?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          category?: string;
          checklist?: NonNullable<Json>;
          color_label?: string;
          completed_at?: string | null;
          content?: string;
          created_at?: string;
          end_time?: string | null;
          goal_step_id?: number | null;
          id?: never;
          is_milestone?: boolean;
          priority?: string;
          reminder_minutes_before?: number | null;
          scheduled_date?: string;
          start_time?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_goal_step_id_fkey";
            columns: ["goal_step_id"];
            isOneToOne: false;
            referencedRelation: "goal_steps";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      parental_consents: {
        Row: {
          created_at: string;
          decided_at: string | null;
          last_sent_at: string | null;
          manage_token_hash: string | null;
          parent_email: string;
          parent_name: string | null;
          policy_version: string | null;
          relationship: string | null;
          sent_count: number;
          token_expires_at: string | null;
          token_hash: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          last_sent_at?: string | null;
          manage_token_hash?: string | null;
          parent_email: string;
          parent_name?: string | null;
          policy_version?: string | null;
          relationship?: string | null;
          sent_count?: number;
          token_expires_at?: string | null;
          token_hash?: string | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          last_sent_at?: string | null;
          manage_token_hash?: string | null;
          parent_email?: string;
          parent_name?: string | null;
          policy_version?: string | null;
          relationship?: string | null;
          sent_count?: number;
          token_expires_at?: string | null;
          token_hash?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "parental_consents_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      support_messages: {
        Row: {
          body: string;
          created_at: string;
          id: number;
          role: string;
          thread_id: string;
          user_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: never;
          role: string;
          thread_id: string;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: never;
          role?: string;
          thread_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_messages_thread_id_fkey";
            columns: ["thread_id"];
            isOneToOne: false;
            referencedRelation: "support_threads";
            referencedColumns: ["id"];
          },
        ];
      };
      support_answers: {
        Row: {
          answer: string;
          created_at: string;
          enabled: boolean;
          examples: string;
          id: string;
          question: string;
          topic_id: string | null;
          updated_at: string;
        };
        Insert: {
          answer: string;
          created_at?: string;
          enabled?: boolean;
          examples?: string;
          id?: string;
          question: string;
          topic_id?: string | null;
          updated_at?: string;
        };
        Update: {
          answer?: string;
          created_at?: string;
          enabled?: boolean;
          examples?: string;
          id?: string;
          question?: string;
          topic_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      support_assistant: {
        Row: {
          enabled: boolean;
          id: number;
          name: string;
          updated_at: string;
          welcome: string;
        };
        Insert: {
          enabled?: boolean;
          id?: number;
          name: string;
          updated_at?: string;
          welcome: string;
        };
        Update: {
          enabled?: boolean;
          id?: number;
          name?: string;
          updated_at?: string;
          welcome?: string;
        };
        Relationships: [];
      };
      support_threads: {
        Row: {
          assistant_state: Json;
          category: string;
          created_at: string;
          id: string;
          source: string;
          status: string;
          subject: string;
          summary: string;
          updated_at: string;
          urgent: boolean;
          user_id: string;
        };
        Insert: {
          assistant_state?: Json;
          category?: string;
          created_at?: string;
          id?: string;
          source?: string;
          status?: string;
          subject: string;
          summary?: string;
          updated_at?: string;
          urgent?: boolean;
          user_id: string;
        };
        Update: {
          assistant_state?: Json;
          category?: string;
          created_at?: string;
          id?: string;
          source?: string;
          status?: string;
          subject?: string;
          summary?: string;
          updated_at?: string;
          urgent?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "support_threads_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          age_confirmed_at: string | null;
          age_group: string | null;
          heard_from: string | null;
          occupation: string | null;
          study_focus: string | null;
          terms_accepted_at: string | null;
          terms_version: string | null;
          parent_consent_status: string;
          avatar_url: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          last_active_at: string;
          notifications_enabled: boolean;
          onboarding_completed: boolean;
          plan: string;
          reminder_song: string;
          role: string;
          status: string;
          stripe_current_period_end: string | null;
          stripe_customer_id: string | null;
          stripe_price_id: string | null;
          stripe_subscription_id: string | null;
          stripe_subscription_status: string | null;
          theme_preference: string;
          time_format: string;
          updated_at: string;
        };
        Insert: {
          age_confirmed_at?: string | null;
          age_group?: string | null;
          heard_from?: string | null;
          occupation?: string | null;
          study_focus?: string | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          parent_consent_status?: string;
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          last_active_at?: string;
          notifications_enabled?: boolean;
          onboarding_completed?: boolean;
          plan?: string;
          reminder_song?: string;
          role?: string;
          status?: string;
          stripe_current_period_end?: string | null;
          stripe_customer_id?: string | null;
          stripe_price_id?: string | null;
          stripe_subscription_id?: string | null;
          stripe_subscription_status?: string | null;
          theme_preference?: string;
          time_format?: string;
          updated_at?: string;
        };
        Update: {
          age_confirmed_at?: string | null;
          age_group?: string | null;
          heard_from?: string | null;
          occupation?: string | null;
          study_focus?: string | null;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          parent_consent_status?: string;
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          last_active_at?: string;
          notifications_enabled?: boolean;
          onboarding_completed?: boolean;
          plan?: string;
          reminder_song?: string;
          role?: string;
          status?: string;
          stripe_current_period_end?: string | null;
          stripe_customer_id?: string | null;
          stripe_price_id?: string | null;
          stripe_subscription_id?: string | null;
          stripe_subscription_status?: string | null;
          theme_preference?: string;
          time_format?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      waitlist_entries: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: number;
        };
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string;
          id?: never;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: never;
        };
        Relationships: [];
      };
      wellbeing_app_limits: {
        Row: {
          app_key: string;
          app_name: string;
          created_at: string;
          daily_limit_minutes: number;
          id: number;
          is_enabled: boolean;
          schedule_window: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          app_key: string;
          app_name: string;
          created_at?: string;
          daily_limit_minutes?: number;
          id?: never;
          is_enabled?: boolean;
          schedule_window?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          app_key?: string;
          app_name?: string;
          created_at?: string;
          daily_limit_minutes?: number;
          id?: never;
          is_enabled?: boolean;
          schedule_window?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      wellbeing_blocking_rules: {
        Row: {
          allow_core_features: boolean;
          allowed_sections: string;
          block_feed_only: boolean;
          created_at: string;
          id: number;
          is_enabled: boolean;
          schedule_window: string;
          target_key: string;
          target_name: string;
          target_pattern: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          allow_core_features?: boolean;
          allowed_sections?: string;
          block_feed_only?: boolean;
          created_at?: string;
          id?: never;
          is_enabled?: boolean;
          schedule_window?: string;
          target_key: string;
          target_name: string;
          target_pattern: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          allow_core_features?: boolean;
          allowed_sections?: string;
          block_feed_only?: boolean;
          created_at?: string;
          id?: never;
          is_enabled?: boolean;
          schedule_window?: string;
          target_key?: string;
          target_name?: string;
          target_pattern?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      wellbeing_focus_sessions: {
        Row: {
          bypass_attempts: number;
          created_at: string;
          elapsed_minutes: number;
          ended_at: string | null;
          id: number;
          label: string;
          mode: string;
          started_at: string;
          status: string;
          strict_mode: boolean;
          target_minutes: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          bypass_attempts?: number;
          created_at?: string;
          elapsed_minutes?: number;
          ended_at?: string | null;
          id?: never;
          label?: string;
          mode?: string;
          started_at?: string;
          status?: string;
          strict_mode?: boolean;
          target_minutes: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          bypass_attempts?: number;
          created_at?: string;
          elapsed_minutes?: number;
          ended_at?: string | null;
          id?: never;
          label?: string;
          mode?: string;
          started_at?: string;
          status?: string;
          strict_mode?: boolean;
          target_minutes?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      wellbeing_usage_logs: {
        Row: {
          app_key: string;
          app_name: string;
          created_at: string;
          id: number;
          minutes_saved: number;
          minutes_used: number;
          updated_at: string;
          usage_date: string;
          user_id: string;
        };
        Insert: {
          app_key: string;
          app_name: string;
          created_at?: string;
          id?: never;
          minutes_saved?: number;
          minutes_used?: number;
          updated_at?: string;
          usage_date?: string;
          user_id: string;
        };
        Update: {
          app_key?: string;
          app_name?: string;
          created_at?: string;
          id?: never;
          minutes_saved?: number;
          minutes_used?: number;
          updated_at?: string;
          usage_date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      profile_details: {
        Row: {
          address: string | null;
          age: number;
          age_on: string;
          created_at: string;
          email: string | null;
          email_updates: boolean;
          email_updates_at: string | null;
          phone: string | null;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          address?: string | null;
          age: number;
          email?: string | null;
          email_updates?: boolean;
          phone?: string | null;
          user_id: string;
        };
        Update: {
          address?: string | null;
          age?: number;
          email?: string | null;
          email_updates?: boolean;
          phone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profile_details_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      year_plans: {
        Row: {
          created_at: string;
          id: number;
          saving_currency: string;
          saving_for: string;
          saving_goal: number;
          saving_now: number;
          updated_at: string;
          user_id: string;
          vision: Json;
          word: string;
          year: number;
        };
        Insert: {
          created_at?: string;
          id?: never;
          saving_currency?: string;
          saving_for?: string;
          saving_goal?: number;
          saving_now?: number;
          updated_at?: string;
          user_id: string;
          vision?: Json;
          word?: string;
          year: number;
        };
        Update: {
          created_at?: string;
          id?: never;
          saving_currency?: string;
          saving_for?: string;
          saving_goal?: number;
          saving_now?: number;
          updated_at?: string;
          user_id?: string;
          vision?: Json;
          word?: string;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "year_plans_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      delete_my_account: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
