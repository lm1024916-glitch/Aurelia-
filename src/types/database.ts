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
          id: number;
          is_milestone: boolean;
          priority: string;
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
          id?: never;
          is_milestone?: boolean;
          priority?: string;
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
          id?: never;
          is_milestone?: boolean;
          priority?: string;
          scheduled_date?: string;
          start_time?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      users: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          last_active_at: string;
          notifications_enabled: boolean;
          onboarding_completed: boolean;
          plan: string;
          role: string;
          status: string;
          theme_preference: string;
          time_format: string;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          last_active_at?: string;
          notifications_enabled?: boolean;
          onboarding_completed?: boolean;
          plan?: string;
          role?: string;
          status?: string;
          theme_preference?: string;
          time_format?: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          last_active_at?: string;
          notifications_enabled?: boolean;
          onboarding_completed?: boolean;
          plan?: string;
          role?: string;
          status?: string;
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
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
