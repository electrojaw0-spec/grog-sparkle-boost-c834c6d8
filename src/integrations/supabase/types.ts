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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      access_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          plan: string
          redeemed_at: string | null
          used: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          plan: string
          redeemed_at?: string | null
          used?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          plan?: string
          redeemed_at?: string | null
          used?: boolean
        }
        Relationships: []
      }
      devices: {
        Row: {
          created_at: string
          id: string
          secret_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          secret_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          secret_hash?: string
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          author_id: string
          content: string | null
          created_at: string
          id: string
          image_path: string | null
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          post_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          comment_count: number
          content: string | null
          created_at: string
          id: string
          image_path: string | null
          like_count: number
          subject_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comment_count?: number
          content?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          like_count?: number
          subject_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          comment_count?: number
          content?: string | null
          created_at?: string
          id?: string
          image_path?: string | null
          like_count?: number
          subject_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_id: number
          course: string | null
          created_at: string
          display_name: string
          id: string
          school: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_id?: number
          course?: string | null
          created_at?: string
          display_name?: string
          id: string
          school?: string | null
          updated_at?: string
        }
        Update: {
          avatar_id?: number
          course?: string | null
          created_at?: string
          display_name?: string
          id?: string
          school?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tournament_events: {
        Row: {
          avatar: number
          content: string
          created_at: string
          device_id: string
          id: string
          kind: string
          name: string
          player_id: string | null
          room_id: string
        }
        ComputedFields: never
        Insert: {
          avatar?: number
          content: string
          created_at?: string
          device_id: string
          id?: string
          kind: string
          name: string
          player_id?: string | null
          room_id: string
        }
        Update: {
          avatar?: number
          content?: string
          created_at?: string
          device_id?: string
          id?: string
          kind?: string
          name?: string
          player_id?: string | null
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_events_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "tournament_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_members: {
        Row: {
          device_id: string
          last_chat_at: string | null
          last_reaction_at: string | null
          last_seen: string
          role: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          last_chat_at?: string | null
          last_reaction_at?: string | null
          last_seen?: string
          role: string
          room_id: string
        }
        Update: {
          device_id?: string
          last_chat_at?: string | null
          last_reaction_at?: string | null
          last_seen?: string
          role?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_members_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "tournament_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_predictions: {
        Row: {
          avatar: number
          created_at: string
          device_id: string
          match_id: number
          name: string
          pick: number
          room_id: string
          round: number
        }
        ComputedFields: never
        Insert: {
          avatar?: number
          created_at?: string
          device_id: string
          match_id: number
          name: string
          pick: number
          room_id: string
          round: number
        }
        Update: {
          avatar?: number
          created_at?: string
          device_id?: string
          match_id?: number
          name?: string
          pick?: number
          room_id?: string
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "tournament_predictions_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "tournament_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      tournament_rooms: {
        Row: {
          code: string
          created_at: string
          host_id: string
          id: string
          state: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          host_id: string
          id?: string
          state: NonNullable<Json>
          version?: number
        }
        Update: {
          code?: string
          created_at?: string
          host_id?: string
          id?: string
          state?: NonNullable<Json>
          version?: number
        }
        Relationships: []
      }
      tournament_votes: {
        Row: {
          device_id: string
          player_id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          device_id: string
          player_id: string
          room_id: string
        }
        Update: {
          device_id?: string
          player_id?: string
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament_votes_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "tournament_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      versus_rooms: {
        Row: {
          code: string
          created_at: string
          current_round: number
          current_turn: number
          id: string
          last_pick: number | null
          p1_pick: number | null
          p1_secret_hash: string | null
          p2_pick: number | null
          p2_secret_hash: string | null
          phase: string
          player1_name: string
          player2_name: string | null
          question_indexes: number[]
          round_deadline: string | null
          scores: number[]
          status: string
          subject_id: string
          time_limit_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          current_round?: number
          current_turn?: number
          id?: string
          last_pick?: number | null
          p1_pick?: number | null
          p1_secret_hash?: string | null
          p2_pick?: number | null
          p2_secret_hash?: string | null
          phase?: string
          player1_name: string
          player2_name?: string | null
          question_indexes?: number[]
          round_deadline?: string | null
          scores?: number[]
          status?: string
          subject_id: string
          time_limit_seconds?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          current_round?: number
          current_turn?: number
          id?: string
          last_pick?: number | null
          p1_pick?: number | null
          p1_secret_hash?: string | null
          p2_pick?: number | null
          p2_secret_hash?: string | null
          phase?: string
          player1_name?: string
          player2_name?: string | null
          question_indexes?: number[]
          round_deadline?: string | null
          scores?: number[]
          status?: string
          subject_id?: string
          time_limit_seconds?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      submit_versus_answer: {
        Args: {
          p_correct: number
          p_pick: number
          p_room: string
          p_round: number
          p_seat: number
        }
        Returns: {
          code: string
          created_at: string
          current_round: number
          current_turn: number
          id: string
          last_pick: number | null
          p1_pick: number | null
          p1_secret_hash: string | null
          p2_pick: number | null
          p2_secret_hash: string | null
          phase: string
          player1_name: string
          player2_name: string | null
          question_indexes: number[]
          round_deadline: string | null
          scores: number[]
          status: string
          subject_id: string
          time_limit_seconds: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "versus_rooms"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tournament_audience_submit: {
        Args: {
          p_avatar: number
          p_content?: string
          p_device: string
          p_kind: string
          p_match?: number
          p_name: string
          p_pick?: number
          p_player?: string
          p_room: string
          p_round?: number
        }
        Returns: boolean
      }
      tournament_audience_view: {
        Args: {
          p_device: string
          p_match?: number
          p_room: string
          p_round?: number
        }
        Returns: Json
      }
      tournament_compare_swap: {
        Args: { p_id: string; p_state: Json; p_version: number }
        Returns: boolean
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
