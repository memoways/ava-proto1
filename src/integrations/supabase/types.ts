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
      admin_legacy_access_log: {
        Row: {
          accessed_at: string
          id: string
          tab: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          id?: string
          tab: string
          user_id: string
        }
        Update: {
          accessed_at?: string
          id?: string
          tab?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_settings: {
        Row: {
          environment_id: string
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          environment_id?: string
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          environment_id?: string
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "admin_settings_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_users: {
        Row: {
          created_at: string
          default_environment_id: string
          display_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_environment_id: string
          display_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_environment_id?: string
          display_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_users_default_environment_id_fkey"
            columns: ["default_environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_latencies: {
        Row: {
          context_type: string
          created_at: string
          direction: string
          environment_id: string
          id: string
          metadata_json: Json | null
          session_id: string | null
          stt_text_len: number | null
          t_audio_playback_ms: number | null
          t_stt_ms: number | null
          t_tts_first_byte_ms: number | null
          t_tts_total_ms: number | null
          tts_text_len: number | null
          turn_index: number | null
        }
        ComputedFields: never
        Insert: {
          context_type?: string
          created_at?: string
          direction: string
          environment_id?: string
          id?: string
          metadata_json?: Json | null
          session_id?: string | null
          stt_text_len?: number | null
          t_audio_playback_ms?: number | null
          t_stt_ms?: number | null
          t_tts_first_byte_ms?: number | null
          t_tts_total_ms?: number | null
          tts_text_len?: number | null
          turn_index?: number | null
        }
        Update: {
          context_type?: string
          created_at?: string
          direction?: string
          environment_id?: string
          id?: string
          metadata_json?: Json | null
          session_id?: string | null
          stt_text_len?: number | null
          t_audio_playback_ms?: number | null
          t_stt_ms?: number | null
          t_tts_first_byte_ms?: number | null
          t_tts_total_ms?: number | null
          tts_text_len?: number | null
          turn_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "audio_latencies_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      character_prompts: {
        Row: {
          ce_que_tu_ne_fais_jamais: string
          ce_que_tu_sais_aujourdhui: string | null
          ce_que_tu_sais_utilisateur: string
          character_id: string
          created_at: string
          dynamique_conversation: string
          environment_id: string
          identite_fondamentale: string
          maniere_de_parler: string
          politique_relationnelle: string
          profondeur_par_niveau: string
          qui_tu_es: string
          references_intellectuelles: string
          situation_summary: string
          speech_states: NonNullable<Json>
          sujets_sensibles: string
          timeline: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ce_que_tu_ne_fais_jamais?: string
          ce_que_tu_sais_aujourdhui?: string | null
          ce_que_tu_sais_utilisateur?: string
          character_id: string
          created_at?: string
          dynamique_conversation?: string
          environment_id?: string
          identite_fondamentale?: string
          maniere_de_parler?: string
          politique_relationnelle?: string
          profondeur_par_niveau?: string
          qui_tu_es?: string
          references_intellectuelles?: string
          situation_summary?: string
          speech_states?: NonNullable<Json>
          sujets_sensibles?: string
          timeline?: string
          updated_at?: string
        }
        Update: {
          ce_que_tu_ne_fais_jamais?: string
          ce_que_tu_sais_aujourdhui?: string | null
          ce_que_tu_sais_utilisateur?: string
          character_id?: string
          created_at?: string
          dynamique_conversation?: string
          environment_id?: string
          identite_fondamentale?: string
          maniere_de_parler?: string
          politique_relationnelle?: string
          profondeur_par_niveau?: string
          qui_tu_es?: string
          references_intellectuelles?: string
          situation_summary?: string
          speech_states?: NonNullable<Json>
          sujets_sensibles?: string
          timeline?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_prompts_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_prompts_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      character_reference_lines: {
        Row: {
          character_key: string
          environment_id: string
          notion_page_id: string
          question: string
          reply: string
          sort_order: number
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          character_key: string
          environment_id: string
          notion_page_id: string
          question: string
          reply: string
          sort_order?: number
          synced_at?: string
        }
        Update: {
          character_key?: string
          environment_id?: string
          notion_page_id?: string
          question?: string
          reply?: string
          sort_order?: number
          synced_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_reference_lines_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      character_runtime_profiles: {
        Row: {
          character_key: string
          created_at: string
          display_name: string
          enabled: boolean
          environment_id: string
          id: string
          knowledge_isolation_validated: boolean
          metadata: NonNullable<Json>
          notion_character_id: string | null
          opening_line: string | null
          portrait_url: string | null
          prompt_validated: boolean
          qualitative_tests_validated: boolean
          rag_validated: boolean
          rugosite: number
          state_profile: Json | null
          tts_provider: string | null
          tts_voice_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          character_key: string
          created_at?: string
          display_name: string
          enabled?: boolean
          environment_id?: string
          id?: string
          knowledge_isolation_validated?: boolean
          metadata?: NonNullable<Json>
          notion_character_id?: string | null
          opening_line?: string | null
          portrait_url?: string | null
          prompt_validated?: boolean
          qualitative_tests_validated?: boolean
          rag_validated?: boolean
          rugosite?: number
          state_profile?: Json | null
          tts_provider?: string | null
          tts_voice_id?: string | null
          updated_at?: string
        }
        Update: {
          character_key?: string
          created_at?: string
          display_name?: string
          enabled?: boolean
          environment_id?: string
          id?: string
          knowledge_isolation_validated?: boolean
          metadata?: NonNullable<Json>
          notion_character_id?: string | null
          opening_line?: string | null
          portrait_url?: string | null
          prompt_validated?: boolean
          qualitative_tests_validated?: boolean
          rag_validated?: boolean
          rugosite?: number
          state_profile?: Json | null
          tts_provider?: string | null
          tts_voice_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_runtime_profiles_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_runtime_profiles_notion_character_id_fkey"
            columns: ["notion_character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      characters: {
        Row: {
          backstory: string | null
          branch: string | null
          created_at: string | null
          id: string
          name: string
          notion_id: string | null
          personality: string | null
          system_prompt: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          backstory?: string | null
          branch?: string | null
          created_at?: string | null
          id?: string
          name: string
          notion_id?: string | null
          personality?: string | null
          system_prompt?: string | null
          updated_at?: string | null
        }
        Update: {
          backstory?: string | null
          branch?: string | null
          created_at?: string | null
          id?: string
          name?: string
          notion_id?: string | null
          personality?: string | null
          system_prompt?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      cinematic_feedback: {
        Row: {
          comment_text: string | null
          created_at: string
          id: string
          kind: string
          rater: string | null
          reply_excerpt: string | null
          score: number | null
          session_id: string
          source: string
          structured: Json | null
          turn_id: string | null
          turn_index: number | null
          user_excerpt: string | null
          video_id: string | null
          video_position_ms: number | null
        }
        ComputedFields: never
        Insert: {
          comment_text?: string | null
          created_at?: string
          id?: string
          kind: string
          rater?: string | null
          reply_excerpt?: string | null
          score?: number | null
          session_id: string
          source: string
          structured?: Json | null
          turn_id?: string | null
          turn_index?: number | null
          user_excerpt?: string | null
          video_id?: string | null
          video_position_ms?: number | null
        }
        Update: {
          comment_text?: string | null
          created_at?: string
          id?: string
          kind?: string
          rater?: string | null
          reply_excerpt?: string | null
          score?: number | null
          session_id?: string
          source?: string
          structured?: Json | null
          turn_id?: string | null
          turn_index?: number | null
          user_excerpt?: string | null
          video_id?: string | null
          video_position_ms?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cinematic_feedback_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_turn_traces: {
        Row: {
          character_name: string
          created_at: string
          id: string
          schema_version: number
          session_id: string
          status: string
          trace: NonNullable<Json>
          turn_id: string
          turn_index: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          character_name?: string
          created_at?: string
          id?: string
          schema_version?: number
          session_id: string
          status?: string
          trace: NonNullable<Json>
          turn_id: string
          turn_index: number
          updated_at?: string
        }
        Update: {
          character_name?: string
          created_at?: string
          id?: string
          schema_version?: number
          session_id?: string
          status?: string
          trace?: NonNullable<Json>
          turn_id?: string
          turn_index?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_turn_traces_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      embeddings: {
        Row: {
          character_id: string | null
          chunk_count: number | null
          chunk_index: number | null
          chunking_strategy: string | null
          content: string
          created_at: string | null
          embedding: string | null
          embedding_dimension: number | null
          embedding_dtype: string | null
          embedding_model: string | null
          embedding_profile: string
          embedding_provider: string
          embedding_v: string | null
          id: string
          indexed_at: string | null
          source_id: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          character_id?: string | null
          chunk_count?: number | null
          chunk_index?: number | null
          chunking_strategy?: string | null
          content: string
          created_at?: string | null
          embedding?: string | null
          embedding_dimension?: number | null
          embedding_dtype?: string | null
          embedding_model?: string | null
          embedding_profile?: string
          embedding_provider?: string
          embedding_v?: string | null
          id?: string
          indexed_at?: string | null
          source_id: string
          source_table: string
        }
        Update: {
          character_id?: string | null
          chunk_count?: number | null
          chunk_index?: number | null
          chunking_strategy?: string | null
          content?: string
          created_at?: string | null
          embedding?: string | null
          embedding_dimension?: number | null
          embedding_dtype?: string | null
          embedding_model?: string | null
          embedding_profile?: string
          embedding_provider?: string
          embedding_v?: string | null
          id?: string
          indexed_at?: string | null
          source_id?: string
          source_table?: string
        }
        Relationships: [
          {
            foreignKeyName: "embeddings_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      environments: {
        Row: {
          created_at: string
          id: string
          label: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          label: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          type?: string
        }
        Relationships: []
      }
      eval_items: {
        Row: {
          active: boolean
          category: string | null
          character_name: string
          created_at: string
          gold_answer: string
          id: string
          judge_notes: string
          max_length: number | null
          must_include: string
          must_not: string
          notion_page_id: string
          question: string
          sort_order: number
          synced_at: string
          tone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string | null
          character_name?: string
          created_at?: string
          gold_answer?: string
          id?: string
          judge_notes?: string
          max_length?: number | null
          must_include?: string
          must_not?: string
          notion_page_id: string
          question: string
          sort_order?: number
          synced_at?: string
          tone?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string | null
          character_name?: string
          created_at?: string
          gold_answer?: string
          id?: string
          judge_notes?: string
          max_length?: number | null
          must_include?: string
          must_not?: string
          notion_page_id?: string
          question?: string
          sort_order?: number
          synced_at?: string
          tone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      eval_results: {
        Row: {
          config_label: string
          created_at: string
          error_message: string | null
          factor: string
          gm_brief: Json | null
          id: string
          item_id: string
          judge_json: Json | null
          latencies: Json | null
          max_response: string | null
          overall_score: number | null
          rag_matches: Json | null
          repeat_index: number
          run_id: string
          tokens: Json | null
          validator: Json | null
        }
        ComputedFields: never
        Insert: {
          config_label: string
          created_at?: string
          error_message?: string | null
          factor: string
          gm_brief?: Json | null
          id?: string
          item_id: string
          judge_json?: Json | null
          latencies?: Json | null
          max_response?: string | null
          overall_score?: number | null
          rag_matches?: Json | null
          repeat_index: number
          run_id: string
          tokens?: Json | null
          validator?: Json | null
        }
        Update: {
          config_label?: string
          created_at?: string
          error_message?: string | null
          factor?: string
          gm_brief?: Json | null
          id?: string
          item_id?: string
          judge_json?: Json | null
          latencies?: Json | null
          max_response?: string | null
          overall_score?: number | null
          rag_matches?: Json | null
          repeat_index?: number
          run_id?: string
          tokens?: Json | null
          validator?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "eval_results_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "eval_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eval_results_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "eval_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      eval_runs: {
        Row: {
          actual_cost_usd: number | null
          baseline: NonNullable<Json>
          created_at: string
          created_by: string | null
          current_index: number
          error_message: string | null
          estimated_cost_usd: number | null
          estimated_turns: number | null
          finished_at: string | null
          id: string
          judge_model: string
          ofat_config: NonNullable<Json>
          repeats: number
          started_at: string | null
          status: string
          total_turns: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_cost_usd?: number | null
          baseline?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          current_index?: number
          error_message?: string | null
          estimated_cost_usd?: number | null
          estimated_turns?: number | null
          finished_at?: string | null
          id?: string
          judge_model: string
          ofat_config?: NonNullable<Json>
          repeats?: number
          started_at?: string | null
          status?: string
          total_turns?: number
          updated_at?: string
        }
        Update: {
          actual_cost_usd?: number | null
          baseline?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          current_index?: number
          error_message?: string | null
          estimated_cost_usd?: number | null
          estimated_turns?: number | null
          finished_at?: string | null
          id?: string
          judge_model?: string
          ofat_config?: NonNullable<Json>
          repeats?: number
          started_at?: string | null
          status?: string
          total_turns?: number
          updated_at?: string
        }
        Relationships: []
      }
      experience_events: {
        Row: {
          character_key: string | null
          created_at: string
          event_key: string
          event_type: string
          id: string
          orchestration_version_id: string | null
          payload: NonNullable<Json>
          session_id: string
          turn_id: string | null
          turn_index: number | null
        }
        ComputedFields: never
        Insert: {
          character_key?: string | null
          created_at?: string
          event_key: string
          event_type: string
          id?: string
          orchestration_version_id?: string | null
          payload?: NonNullable<Json>
          session_id: string
          turn_id?: string | null
          turn_index?: number | null
        }
        Update: {
          character_key?: string | null
          created_at?: string
          event_key?: string
          event_type?: string
          id?: string
          orchestration_version_id?: string | null
          payload?: NonNullable<Json>
          session_id?: string
          turn_id?: string | null
          turn_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "experience_events_orchestration_version_id_fkey"
            columns: ["orchestration_version_id"]
            isOneToOne: false
            referencedRelation: "experience_orchestration_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experience_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      experience_orchestration_versions: {
        Row: {
          archived_at: string | null
          config: NonNullable<Json>
          created_at: string
          created_by: string | null
          environment_id: string
          id: string
          name: string
          prompt: string
          published_at: string | null
          source_version_id: string | null
          status: string
          updated_at: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          config?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          environment_id?: string
          id?: string
          name?: string
          prompt: string
          published_at?: string | null
          source_version_id?: string | null
          status?: string
          updated_at?: string
          version_number?: number
        }
        Update: {
          archived_at?: string | null
          config?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          environment_id?: string
          id?: string
          name?: string
          prompt?: string
          published_at?: string | null
          source_version_id?: string | null
          status?: string
          updated_at?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "experience_orchestration_versions_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experience_orchestration_versions_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "experience_orchestration_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      external_test_access_grants: {
        Row: {
          anonymous_user_id: string
          created_at: string
          expires_at: string
          invitation_id: string
        }
        ComputedFields: never
        Insert: {
          anonymous_user_id: string
          created_at?: string
          expires_at: string
          invitation_id: string
        }
        Update: {
          anonymous_user_id?: string
          created_at?: string
          expires_at?: string
          invitation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_test_access_grants_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "external_test_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      external_test_invitations: {
        Row: {
          code_ciphertext: string | null
          code_hash: string
          created_at: string
          created_by_user_id: string
          environment_id: string
          expires_at: string
          id: string
          multi_use: boolean
          redeemed_at: string | null
          redeemed_by_user_id: string | null
          revoked_at: string | null
          tester_label: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          code_ciphertext?: string | null
          code_hash: string
          created_at?: string
          created_by_user_id: string
          environment_id: string
          expires_at?: string
          id?: string
          multi_use?: boolean
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          revoked_at?: string | null
          tester_label: string
          valid_from?: string
        }
        Update: {
          code_ciphertext?: string | null
          code_hash?: string
          created_at?: string
          created_by_user_id?: string
          environment_id?: string
          expires_at?: string
          id?: string
          multi_use?: boolean
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          revoked_at?: string | null
          tester_label?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_test_invitations_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "admin_users"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "external_test_invitations_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      gameplay_steps: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
          notion_id: string | null
          step_order: number | null
          trigger_condition: string | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          notion_id?: string | null
          step_order?: number | null
          trigger_condition?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          notion_id?: string | null
          step_order?: number | null
          trigger_condition?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      llm_usage: {
        Row: {
          cached_tokens: number | null
          completion_tokens: number | null
          cost_usd: number | null
          created_at: string
          error_message: string | null
          feature_key: string
          generation_id: string | null
          id: string
          latency_ms: number | null
          metadata_json: Json | null
          model: string
          prompt_tokens: number | null
          request_type: string
          session_id: string | null
          status: string
          total_tokens: number | null
        }
        ComputedFields: never
        Insert: {
          cached_tokens?: number | null
          completion_tokens?: number | null
          cost_usd?: number | null
          created_at?: string
          error_message?: string | null
          feature_key?: string
          generation_id?: string | null
          id?: string
          latency_ms?: number | null
          metadata_json?: Json | null
          model: string
          prompt_tokens?: number | null
          request_type?: string
          session_id?: string | null
          status?: string
          total_tokens?: number | null
        }
        Update: {
          cached_tokens?: number | null
          completion_tokens?: number | null
          cost_usd?: number | null
          created_at?: string
          error_message?: string | null
          feature_key?: string
          generation_id?: string | null
          id?: string
          latency_ms?: number | null
          metadata_json?: Json | null
          model?: string
          prompt_tokens?: number | null
          request_type?: string
          session_id?: string | null
          status?: string
          total_tokens?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "llm_usage_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      openrouter_cost_error_logs: {
        Row: {
          created_at: string
          error_message: string | null
          error_type: string
          generation_id: string | null
          id: string
          metadata_json: NonNullable<Json>
          occurred_at: string
          session_id: string | null
          source: string
          status_code: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          error_type: string
          generation_id?: string | null
          id?: string
          metadata_json?: NonNullable<Json>
          occurred_at?: string
          session_id?: string | null
          source?: string
          status_code?: number | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          error_type?: string
          generation_id?: string | null
          id?: string
          metadata_json?: NonNullable<Json>
          occurred_at?: string
          session_id?: string | null
          source?: string
          status_code?: number | null
        }
        Relationships: []
      }
      questionnaire_french_readings: {
        Row: {
          created_at: string
          created_by: string | null
          entries: NonNullable<Json>
          locale: string
          model: string | null
          session_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          entries?: NonNullable<Json>
          locale: string
          model?: string | null
          session_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          entries?: NonNullable<Json>
          locale?: string
          model?: string | null
          session_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "questionnaire_french_readings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      rag_index_state: {
        Row: {
          active_profile: string
          chunk_overlap_chars: number
          chunk_size_chars: number
          chunking_strategy: string
          dimension: number
          document_model: string
          dtype: string
          endpoint: string
          id: boolean
          last_rebuild_at: string | null
          previous_profile: string | null
          provider: string
          query_model: string
          status: string
          total_chunks: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_profile: string
          chunk_overlap_chars: number
          chunk_size_chars: number
          chunking_strategy: string
          dimension: number
          document_model: string
          dtype: string
          endpoint: string
          id?: boolean
          last_rebuild_at?: string | null
          previous_profile?: string | null
          provider: string
          query_model: string
          status?: string
          total_chunks?: number
          updated_at?: string
        }
        Update: {
          active_profile?: string
          chunk_overlap_chars?: number
          chunk_size_chars?: number
          chunking_strategy?: string
          dimension?: number
          document_model?: string
          dtype?: string
          endpoint?: string
          id?: boolean
          last_rebuild_at?: string | null
          previous_profile?: string | null
          provider?: string
          query_model?: string
          status?: string
          total_chunks?: number
          updated_at?: string
        }
        Relationships: []
      }
      rag_lab_pinned_questions: {
        Row: {
          character_name: string | null
          created_at: string
          created_by: string | null
          id: string
          message_index: number
          question: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          character_name?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          message_index: number
          question: string
          session_id: string
        }
        Update: {
          character_name?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          message_index?: number
          question?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rag_lab_pinned_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      rag_lab_question_corpus_cache: {
        Row: {
          built_revision: number
          error: string | null
          excluded_question_count: number
          generated_at: string | null
          generation_model: string | null
          id: boolean
          questions: NonNullable<Json>
          refresh_started_at: string | null
          session_count: number
          source_question_count: number
          source_revision: number
          status: string
          unique_question_count: number
          updated_at: string
          user_turn_count: number
        }
        ComputedFields: never
        Insert: {
          built_revision?: number
          error?: string | null
          excluded_question_count?: number
          generated_at?: string | null
          generation_model?: string | null
          id?: boolean
          questions?: NonNullable<Json>
          refresh_started_at?: string | null
          session_count?: number
          source_question_count?: number
          source_revision?: number
          status?: string
          unique_question_count?: number
          updated_at?: string
          user_turn_count?: number
        }
        Update: {
          built_revision?: number
          error?: string | null
          excluded_question_count?: number
          generated_at?: string | null
          generation_model?: string | null
          id?: boolean
          questions?: NonNullable<Json>
          refresh_started_at?: string | null
          session_count?: number
          source_question_count?: number
          source_revision?: number
          status?: string
          unique_question_count?: number
          updated_at?: string
          user_turn_count?: number
        }
        Relationships: []
      }
      rules: {
        Row: {
          category: string | null
          content: string | null
          created_at: string | null
          id: string
          notion_id: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          notion_id?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          notion_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      session_summaries: {
        Row: {
          character_key: string | null
          created_at: string
          id: string
          last_turn: number
          session_id: string
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          character_key?: string | null
          created_at?: string
          id?: string
          last_turn?: number
          session_id: string
          summary?: string
          updated_at?: string
        }
        Update: {
          character_key?: string | null
          created_at?: string
          id?: string
          last_turn?: number
          session_id?: string
          summary?: string
          updated_at?: string
        }
        Relationships: []
      }
      sessions: {
        Row: {
          active_character: string
          admin_note: string | null
          ava_start_variant: string | null
          branch: string | null
          campaign_id: string | null
          character_prompt_versions: NonNullable<Json>
          character_speech_runtime: NonNullable<Json>
          context_type: string
          conversation_log: Json | null
          conversation_memory: NonNullable<Json>
          device_class: string | null
          device_info: Json | null
          diagnostic_trace_enabled: boolean
          duration_seconds: number | null
          ended_at: string | null
          environment_id: string
          first_max_response_at: string | null
          game_over_reason: string | null
          gm_code_version: string | null
          gm_post_turn_log: NonNullable<Json>
          handoff_count: number
          has_seen_film: string | null
          id: string
          locale: string
          memory_last_turn: number
          modalite_voix: string | null
          name: string | null
          narrative_end: boolean | null
          onboarding_duration_ms: number | null
          onboarding_started_at: string | null
          orchestration_version_id: string | null
          output_mode: string
          pending_handoff: Json | null
          personnage_appele: string | null
          player_role: Json | null
          questionnaire_responses: Json | null
          resume_expires_at: string | null
          started_at: string | null
          started_by_user_id: string | null
          streaming_avatar_connect_ms: number | null
          streaming_avatar_fallback_reason: string | null
          streaming_avatar_first_frame_ms: number | null
          streaming_avatar_first_speech_ms: number | null
          streaming_avatar_provider: string | null
          streaming_avatar_session_id: string | null
          teaser_shown: boolean | null
          test_invitation_id: string | null
          tester_label: string | null
          triggers_activated: string[] | null
          trust_level: number | null
          user_id: string | null
          user_posture_mode: string | null
          user_posture_raw: string | null
          variante_onboarding: string | null
        }
        ComputedFields: never
        Insert: {
          active_character?: string
          admin_note?: string | null
          ava_start_variant?: string | null
          branch?: string | null
          campaign_id?: string | null
          character_prompt_versions?: NonNullable<Json>
          character_speech_runtime?: NonNullable<Json>
          context_type?: string
          conversation_log?: Json | null
          conversation_memory?: NonNullable<Json>
          device_class?: string | null
          device_info?: Json | null
          diagnostic_trace_enabled?: boolean
          duration_seconds?: number | null
          ended_at?: string | null
          environment_id?: string
          first_max_response_at?: string | null
          game_over_reason?: string | null
          gm_code_version?: string | null
          gm_post_turn_log?: NonNullable<Json>
          handoff_count?: number
          has_seen_film?: string | null
          id?: string
          locale?: string
          memory_last_turn?: number
          modalite_voix?: string | null
          name?: string | null
          narrative_end?: boolean | null
          onboarding_duration_ms?: number | null
          onboarding_started_at?: string | null
          orchestration_version_id?: string | null
          output_mode?: string
          pending_handoff?: Json | null
          personnage_appele?: string | null
          player_role?: Json | null
          questionnaire_responses?: Json | null
          resume_expires_at?: string | null
          started_at?: string | null
          started_by_user_id?: string | null
          streaming_avatar_connect_ms?: number | null
          streaming_avatar_fallback_reason?: string | null
          streaming_avatar_first_frame_ms?: number | null
          streaming_avatar_first_speech_ms?: number | null
          streaming_avatar_provider?: string | null
          streaming_avatar_session_id?: string | null
          teaser_shown?: boolean | null
          test_invitation_id?: string | null
          tester_label?: string | null
          triggers_activated?: string[] | null
          trust_level?: number | null
          user_id?: string | null
          user_posture_mode?: string | null
          user_posture_raw?: string | null
          variante_onboarding?: string | null
        }
        Update: {
          active_character?: string
          admin_note?: string | null
          ava_start_variant?: string | null
          branch?: string | null
          campaign_id?: string | null
          character_prompt_versions?: NonNullable<Json>
          character_speech_runtime?: NonNullable<Json>
          context_type?: string
          conversation_log?: Json | null
          conversation_memory?: NonNullable<Json>
          device_class?: string | null
          device_info?: Json | null
          diagnostic_trace_enabled?: boolean
          duration_seconds?: number | null
          ended_at?: string | null
          environment_id?: string
          first_max_response_at?: string | null
          game_over_reason?: string | null
          gm_code_version?: string | null
          gm_post_turn_log?: NonNullable<Json>
          handoff_count?: number
          has_seen_film?: string | null
          id?: string
          locale?: string
          memory_last_turn?: number
          modalite_voix?: string | null
          name?: string | null
          narrative_end?: boolean | null
          onboarding_duration_ms?: number | null
          onboarding_started_at?: string | null
          orchestration_version_id?: string | null
          output_mode?: string
          pending_handoff?: Json | null
          personnage_appele?: string | null
          player_role?: Json | null
          questionnaire_responses?: Json | null
          resume_expires_at?: string | null
          started_at?: string | null
          started_by_user_id?: string | null
          streaming_avatar_connect_ms?: number | null
          streaming_avatar_fallback_reason?: string | null
          streaming_avatar_first_frame_ms?: number | null
          streaming_avatar_first_speech_ms?: number | null
          streaming_avatar_provider?: string | null
          streaming_avatar_session_id?: string | null
          teaser_shown?: boolean | null
          test_invitation_id?: string | null
          tester_label?: string | null
          triggers_activated?: string[] | null
          trust_level?: number | null
          user_id?: string | null
          user_posture_mode?: string | null
          user_posture_raw?: string | null
          variante_onboarding?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sessions_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_orchestration_version_id_fkey"
            columns: ["orchestration_version_id"]
            isOneToOne: false
            referencedRelation: "experience_orchestration_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_test_invitation_id_fkey"
            columns: ["test_invitation_id"]
            isOneToOne: false
            referencedRelation: "external_test_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      storyworld: {
        Row: {
          category: string | null
          content: string | null
          created_at: string | null
          id: string
          notion_id: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          notion_id?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          notion_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      translations: {
        Row: {
          created_at: string
          entity_id: string
          environment_id: string
          field: string
          id: string
          locale: string
          origin: string
          reviewed_at: string | null
          reviewed_by: string | null
          scope: string
          source_hash: string
          source_text: string
          stale: boolean
          status: string
          updated_at: string
          validated_at: string | null
          validated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string
          environment_id: string
          field: string
          id?: string
          locale: string
          origin?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scope: string
          source_hash: string
          source_text: string
          stale?: boolean
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          value: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          environment_id?: string
          field?: string
          id?: string
          locale?: string
          origin?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scope?: string
          source_hash?: string
          source_text?: string
          stale?: boolean
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "translations_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      translations_global: {
        Row: {
          created_at: string
          entity_id: string
          field: string
          id: string
          locale: string
          origin: string
          reviewed_at: string | null
          reviewed_by: string | null
          scope: string
          source_hash: string
          source_text: string
          stale: boolean
          status: string
          updated_at: string
          validated_at: string | null
          validated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string
          field: string
          id?: string
          locale: string
          origin?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scope: string
          source_hash: string
          source_text: string
          stale?: boolean
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          value: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          field?: string
          id?: string
          locale?: string
          origin?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scope?: string
          source_hash?: string
          source_text?: string
          stale?: boolean
          status?: string
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      turn_latencies: {
        Row: {
          character: string | null
          context_type: string
          created_at: string
          environment_id: string
          gm_model: string | null
          had_fallback: boolean | null
          id: string
          max_model: string | null
          max_response_len: number | null
          metadata_json: Json | null
          rag_matches_count: number | null
          rag_top_similarity: number | null
          session_id: string | null
          t_gm_post_ms: number | null
          t_gm_pre_ms: number | null
          t_knowledge_build_ms: number | null
          t_max_first_token_ms: number | null
          t_max_llm_ms: number | null
          t_rag_query_ms: number | null
          t_rag_rewrite_ms: number | null
          t_rag_total_ms: number | null
          t_turn_total_ms: number | null
          t_validator_ms: number | null
          turn_index: number | null
          usage_total_tokens: number | null
          user_message_len: number | null
          validator_model: string | null
          voice_modality: string | null
        }
        ComputedFields: never
        Insert: {
          character?: string | null
          context_type?: string
          created_at?: string
          environment_id?: string
          gm_model?: string | null
          had_fallback?: boolean | null
          id?: string
          max_model?: string | null
          max_response_len?: number | null
          metadata_json?: Json | null
          rag_matches_count?: number | null
          rag_top_similarity?: number | null
          session_id?: string | null
          t_gm_post_ms?: number | null
          t_gm_pre_ms?: number | null
          t_knowledge_build_ms?: number | null
          t_max_first_token_ms?: number | null
          t_max_llm_ms?: number | null
          t_rag_query_ms?: number | null
          t_rag_rewrite_ms?: number | null
          t_rag_total_ms?: number | null
          t_turn_total_ms?: number | null
          t_validator_ms?: number | null
          turn_index?: number | null
          usage_total_tokens?: number | null
          user_message_len?: number | null
          validator_model?: string | null
          voice_modality?: string | null
        }
        Update: {
          character?: string | null
          context_type?: string
          created_at?: string
          environment_id?: string
          gm_model?: string | null
          had_fallback?: boolean | null
          id?: string
          max_model?: string | null
          max_response_len?: number | null
          metadata_json?: Json | null
          rag_matches_count?: number | null
          rag_top_similarity?: number | null
          session_id?: string | null
          t_gm_post_ms?: number | null
          t_gm_pre_ms?: number | null
          t_knowledge_build_ms?: number | null
          t_max_first_token_ms?: number | null
          t_max_llm_ms?: number | null
          t_rag_query_ms?: number | null
          t_rag_rewrite_ms?: number | null
          t_rag_total_ms?: number | null
          t_turn_total_ms?: number | null
          t_validator_ms?: number | null
          turn_index?: number | null
          usage_total_tokens?: number | null
          user_message_len?: number | null
          validator_model?: string | null
          voice_modality?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turn_latencies_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_label_vocabulary: {
        Row: {
          emotions: string[]
          id: string
          on_screen: string[]
          stakes: string[]
          themes: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          emotions?: string[]
          id?: string
          on_screen?: string[]
          stakes?: string[]
          themes?: string[]
          updated_at?: string
        }
        Update: {
          emotions?: string[]
          id?: string
          on_screen?: string[]
          stakes?: string[]
          themes?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      video_triggers: {
        Row: {
          after_reply: boolean
          ai_description: string | null
          ambiance: boolean
          characters: string[] | null
          context: string | null
          created_at: string | null
          description: string | null
          dialogue: string | null
          duration_seconds: number | null
          emotions: string[]
          film_day: string | null
          gameplay_step_id: string | null
          id: string
          memory_refs: string[]
          nature: string | null
          notion_id: string | null
          on_screen: string[]
          place: string | null
          placeholder_text: string | null
          post_video_context: string | null
          priority: number | null
          stakes: string[]
          themes: string[] | null
          title: string
          transcription: string | null
          transcription_verified: boolean
          transition_style: string | null
          type: string
          updated_at: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          after_reply?: boolean
          ai_description?: string | null
          ambiance?: boolean
          characters?: string[] | null
          context?: string | null
          created_at?: string | null
          description?: string | null
          dialogue?: string | null
          duration_seconds?: number | null
          emotions?: string[]
          film_day?: string | null
          gameplay_step_id?: string | null
          id?: string
          memory_refs?: string[]
          nature?: string | null
          notion_id?: string | null
          on_screen?: string[]
          place?: string | null
          placeholder_text?: string | null
          post_video_context?: string | null
          priority?: number | null
          stakes?: string[]
          themes?: string[] | null
          title: string
          transcription?: string | null
          transcription_verified?: boolean
          transition_style?: string | null
          type: string
          updated_at?: string | null
          video_url?: string | null
        }
        Update: {
          after_reply?: boolean
          ai_description?: string | null
          ambiance?: boolean
          characters?: string[] | null
          context?: string | null
          created_at?: string | null
          description?: string | null
          dialogue?: string | null
          duration_seconds?: number | null
          emotions?: string[]
          film_day?: string | null
          gameplay_step_id?: string | null
          id?: string
          memory_refs?: string[]
          nature?: string | null
          notion_id?: string | null
          on_screen?: string[]
          place?: string | null
          placeholder_text?: string | null
          post_video_context?: string | null
          priority?: number | null
          stakes?: string[]
          themes?: string[] | null
          title?: string
          transcription?: string | null
          transcription_verified?: boolean
          transition_style?: string | null
          type?: string
          updated_at?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_triggers_gameplay_step_id_fkey"
            columns: ["gameplay_step_id"]
            isOneToOne: false
            referencedRelation: "gameplay_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_error_events: {
        Row: {
          component: string
          context_type: string
          created_at: string
          environment_id: string
          error_message: string | null
          error_type: string
          fallback_used: string | null
          id: string
          metadata_json: NonNullable<Json>
          provider: string | null
          recoverable: boolean | null
          session_id: string | null
          turn_id: string | null
          turn_index: number | null
        }
        ComputedFields: never
        Insert: {
          component: string
          context_type?: string
          created_at?: string
          environment_id?: string
          error_message?: string | null
          error_type: string
          fallback_used?: string | null
          id?: string
          metadata_json?: NonNullable<Json>
          provider?: string | null
          recoverable?: boolean | null
          session_id?: string | null
          turn_id?: string | null
          turn_index?: number | null
        }
        Update: {
          component?: string
          context_type?: string
          created_at?: string
          environment_id?: string
          error_message?: string | null
          error_type?: string
          fallback_used?: string | null
          id?: string
          metadata_json?: NonNullable<Json>
          provider?: string | null
          recoverable?: boolean | null
          session_id?: string | null
          turn_id?: string | null
          turn_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_error_events_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
      voice_turn_events: {
        Row: {
          blocker_step: string | null
          context_type: string
          created_at: string
          environment_id: string
          event_name: string
          id: string
          metadata_json: NonNullable<Json>
          session_id: string | null
          severity: string | null
          turn_id: string
          turn_index: number | null
        }
        ComputedFields: never
        Insert: {
          blocker_step?: string | null
          context_type?: string
          created_at?: string
          environment_id?: string
          event_name?: string
          id?: string
          metadata_json?: NonNullable<Json>
          session_id?: string | null
          severity?: string | null
          turn_id: string
          turn_index?: number | null
        }
        Update: {
          blocker_step?: string | null
          context_type?: string
          created_at?: string
          environment_id?: string
          event_name?: string
          id?: string
          metadata_json?: NonNullable<Json>
          session_id?: string | null
          severity?: string | null
          turn_id?: string
          turn_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "voice_turn_events_environment_id_fkey"
            columns: ["environment_id"]
            isOneToOne: false
            referencedRelation: "environments"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_conversation_seat: {
        Args: {
          p_session_id: string
          p_station_code?: string
          p_wants_video: boolean
        }
        Returns: Json
      }
      admin_conversation_occupancy: {
        Args: { p_environment_id: string }
        Returns: Json
      }
      admin_festival_report: {
        Args: { p_environment_id: string }
        Returns: Json
      }
      admin_incident_alerts: {
        Args: { p_environment_id: string }
        Returns: Json
      }
      claim_incident_alerts: { Args: { p_token: string }; Returns: Json }
      consume_edge_rate_limit: {
        Args: { p_bucket: string; p_client_key: string; p_user_id?: string }
        Returns: Json
      }
      consume_game_rate_limit: {
        Args: { p_bucket: string; p_session_id?: string }
        Returns: Json
      }
      conversation_line_status: {
        Args: { p_session_id: string; p_station_code?: string }
        Returns: Json
      }
      get_character_runtime_readiness: {
        Args: { p_character_key: string }
        Returns: {
          character_key: string
          display_name: string
          opening_line: string
          portrait_url: string
          ready: boolean
          tts_provider: string
          tts_voice_id: string
        }[]
      }
      get_character_runtime_readiness_for_environment: {
        Args: { p_character_key: string; p_environment_id: string }
        Returns: {
          character_id: string
          character_key: string
          display_name: string
          enabled: boolean
          environment_id: string
          notion_page_id: string
          opening_line: string
          portrait_url: string
          prompt_updated_at: string
          ready: boolean
          situation_summary: string
          tts_provider: string
          tts_voice_id: string
        }[]
      }
      get_character_speech_runtime: {
        Args: {
          p_character_key: string
          p_environment_id: string
          p_session_id?: string
        }
        Returns: {
          environment_id: string
          recent_states: Json
          rugosite: number
          settings_version: string
        }[]
      }
      get_character_state_profile: {
        Args: {
          p_character_key: string
          p_environment_id: string
          p_session_id?: string
        }
        Returns: Json
      }
      get_pinned_orchestration_runtime: {
        Args: { p_session_id: string }
        Returns: {
          config: Json
          prompt: string
          version_id: string
          version_number: number
        }[]
      }
      get_published_active_characters: {
        Args: { p_environment_id: string }
        Returns: Json
      }
      heartbeat_conversation_seat: {
        Args: { p_session_id: string }
        Returns: Json
      }
      mark_incident_alert_sent: {
        Args: { p_id: number; p_phase: string; p_token: string }
        Returns: undefined
      }
      match_embeddings: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          content: string
          id: string
          similarity: number
          source_id: string
          source_table: string
        }[]
      }
      match_embeddings_scoped: {
        Args: {
          match_count?: number
          match_threshold?: number
          p_character_id?: string
          p_embedding_profile?: string
          query_embedding: string
        }
        Returns: {
          character_id: string
          content: string
          id: string
          similarity: number
          source_id: string
          source_table: string
        }[]
      }
      match_embeddings_voyage: {
        Args: {
          match_count?: number
          match_threshold?: number
          p_character_id?: string
          p_embedding_profile?: string
          query_embedding: string
        }
        Returns: {
          character_id: string
          content: string
          id: string
          similarity: number
          source_id: string
          source_table: string
        }[]
      }
      patch_conversation_turn_trace: {
        Args: {
          p_path: string[]
          p_session_id: string
          p_turn_index: number
          p_value: Json
        }
        Returns: undefined
      }
      persist_conversation_memory_v4: {
        Args: {
          p_expected_last_turn?: number
          p_expected_memory: Json
          p_next_last_turn?: number
          p_next_memory: Json
          p_post_turn_log?: Json
          p_session_id: string
        }
        Returns: {
          conversation_memory: Json
          memory_last_turn: number
        }[]
      }
      pin_current_orchestration_version: {
        Args: { p_session_id: string }
        Returns: string
      }
      public_access_attempt: {
        Args: { p_client_key: string; p_success?: boolean }
        Returns: Json
      }
      publish_experience_orchestration_version: {
        Args: { p_version_id: string }
        Returns: string
      }
      questionnaire_conversation: {
        Args: { p_session_id: string }
        Returns: string
      }
      redeem_external_test_invitation: {
        Args: {
          p_anonymous_user_id: string
          p_code_hash: string
          p_invitation_id: string
        }
        Returns: {
          access_expires_at: string
          creator_display_name: string
          environment_id: string
          invitation_id: string
          tester_label: string
        }[]
      }
      release_conversation_seat: {
        Args: { p_reason?: string; p_session_id: string }
        Returns: undefined
      }
      replace_character_embeddings: {
        Args: {
          p_character_id: string
          p_embedding_profile: string
          p_records: Json
        }
        Returns: number
      }
      report_conversation_usage: {
        Args: {
          p_kind: string
          p_model: string
          p_provider: string
          p_seconds: number
          p_segment_id: string
          p_session_id: string
        }
        Returns: undefined
      }
      save_questionnaire_for_conversation: {
        Args: { p_conversation_id: string; p_data: Json; p_session_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
