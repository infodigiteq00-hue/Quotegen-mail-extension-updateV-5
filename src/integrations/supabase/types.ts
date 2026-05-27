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
      doc_sequences: {
        Row: {
          doc_type: Database["public"]["Enums"]["doc_type"]
          last_no: number
          org_id: string
          year: number
        }
        Insert: {
          doc_type: Database["public"]["Enums"]["doc_type"]
          last_no?: number
          org_id: string
          year: number
        }
        Update: {
          doc_type?: Database["public"]["Enums"]["doc_type"]
          last_no?: number
          org_id?: string
          year?: number
        }
        Relationships: []
      }
      document_status_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          document_id: string
          from_status: Database["public"]["Enums"]["doc_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["doc_status"]
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          document_id: string
          from_status?: Database["public"]["Enums"]["doc_status"] | null
          id?: string
          note?: string | null
          to_status: Database["public"]["Enums"]["doc_status"]
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          document_id?: string
          from_status?: Database["public"]["Enums"]["doc_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["doc_status"]
        }
        Relationships: [
          {
            foreignKeyName: "document_status_history_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          client_name: string | null
          company_name: string | null
          contact_person: string | null
          created_at: string
          currency: string | null
          delivery_terms: string | null
          doc_date: string | null
          doc_no: string
          doc_type: Database["public"]["Enums"]["doc_type"]
          email: string | null
          exported_at: string | null
          freight: number | null
          gst_no: string | null
          id: string
          org_id: string
          parent_id: string | null
          payload: Json
          payment_terms: string | null
          phone: string | null
          prepared_by: string | null
          project_name: string | null
          revision_no: number
          revision_of: string | null
          rfq_ref: string | null
          status: Database["public"]["Enums"]["doc_status"]
          subtotal: number | null
          tax: number | null
          title: string | null
          total: number | null
          updated_at: string
          validity: string | null
        }
        Insert: {
          client_name?: string | null
          company_name?: string | null
          contact_person?: string | null
          created_at?: string
          currency?: string | null
          delivery_terms?: string | null
          doc_date?: string | null
          doc_no: string
          doc_type?: Database["public"]["Enums"]["doc_type"]
          email?: string | null
          exported_at?: string | null
          freight?: number | null
          gst_no?: string | null
          id?: string
          org_id: string
          parent_id?: string | null
          payload?: Json
          payment_terms?: string | null
          phone?: string | null
          prepared_by?: string | null
          project_name?: string | null
          revision_no?: number
          revision_of?: string | null
          rfq_ref?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          subtotal?: number | null
          tax?: number | null
          title?: string | null
          total?: number | null
          updated_at?: string
          validity?: string | null
        }
        Update: {
          client_name?: string | null
          company_name?: string | null
          contact_person?: string | null
          created_at?: string
          currency?: string | null
          delivery_terms?: string | null
          doc_date?: string | null
          doc_no?: string
          doc_type?: Database["public"]["Enums"]["doc_type"]
          email?: string | null
          exported_at?: string | null
          freight?: number | null
          gst_no?: string | null
          id?: string
          org_id?: string
          parent_id?: string | null
          payload?: Json
          payment_terms?: string | null
          phone?: string | null
          prepared_by?: string | null
          project_name?: string | null
          revision_no?: number
          revision_of?: string | null
          rfq_ref?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          subtotal?: number | null
          tax?: number | null
          title?: string | null
          total?: number | null
          updated_at?: string
          validity?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_revision_of_fkey"
            columns: ["revision_of"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      match_feedback: {
        Row: {
          action: string
          confidence: number | null
          created_at: string
          created_by: string | null
          document_id: string | null
          id: string
          line_item_id: string | null
          org_id: string
          requirement_snapshot: Json | null
          suggested_product_id: string | null
        }
        Insert: {
          action: string
          confidence?: number | null
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          line_item_id?: string | null
          org_id: string
          requirement_snapshot?: Json | null
          suggested_product_id?: string | null
        }
        Update: {
          action?: string
          confidence?: number | null
          created_at?: string
          created_by?: string | null
          document_id?: string | null
          id?: string
          line_item_id?: string | null
          org_id?: string
          requirement_snapshot?: Json | null
          suggested_product_id?: string | null
        }
        Relationships: []
      }
      onboarding_requests: {
        Row: {
          company_name: string
          created_at: string
          email: string
          full_name: string
          id: string
          industry: string | null
          notes: string | null
          phone: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["onboarding_status"]
          team_size: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          company_name: string
          created_at?: string
          email: string
          full_name: string
          id?: string
          industry?: string | null
          notes?: string | null
          phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["onboarding_status"]
          team_size?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          company_name?: string
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          industry?: string | null
          notes?: string | null
          phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["onboarding_status"]
          team_size?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      org_branding: {
        Row: {
          created_at: string
          org_id: string
          settings: Json
          updated_at: string
        }
        Insert: {
          created_at?: string
          org_id: string
          settings?: Json
          updated_at?: string
        }
        Update: {
          created_at?: string
          org_id?: string
          settings?: Json
          updated_at?: string
        }
        Relationships: []
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          org_id: string
          role: Database["public"]["Enums"]["app_role"]
          token: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id: string
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          ai_matcher_enabled: boolean
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          industry: string | null
          name: string
          status: Database["public"]["Enums"]["org_status"]
          team_size: string | null
          updated_at: string
        }
        Insert: {
          ai_matcher_enabled?: boolean
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          name: string
          status?: Database["public"]["Enums"]["org_status"]
          team_size?: string | null
          updated_at?: string
        }
        Update: {
          ai_matcher_enabled?: boolean
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          industry?: string | null
          name?: string
          status?: Database["public"]["Enums"]["org_status"]
          team_size?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          ai_notes: string | null
          availability: string | null
          category: string | null
          certifications: string[] | null
          created_at: string | null
          currency: string | null
          delivery_timeline: string | null
          description: string | null
          flow_max: number | null
          flow_min: number | null
          flow_unit: string | null
          hazardous_ok: boolean | null
          hygienic: boolean | null
          id: string
          image_url: string | null
          industries: string[] | null
          media: string[] | null
          moc: string[] | null
          model: string | null
          name: string
          org_id: string | null
          preferred: boolean | null
          pressure_max: number | null
          pressure_min: number | null
          pressure_unit: string | null
          series: string | null
          specific_terms: string | null
          synonyms: string[] | null
          tags: string[] | null
          temp_max: number | null
          temp_min: number | null
          unit: string | null
          unit_price: number | null
          updated_at: string | null
        }
        Insert: {
          ai_notes?: string | null
          availability?: string | null
          category?: string | null
          certifications?: string[] | null
          created_at?: string | null
          currency?: string | null
          delivery_timeline?: string | null
          description?: string | null
          flow_max?: number | null
          flow_min?: number | null
          flow_unit?: string | null
          hazardous_ok?: boolean | null
          hygienic?: boolean | null
          id?: string
          image_url?: string | null
          industries?: string[] | null
          media?: string[] | null
          moc?: string[] | null
          model?: string | null
          name: string
          org_id?: string | null
          preferred?: boolean | null
          pressure_max?: number | null
          pressure_min?: number | null
          pressure_unit?: string | null
          series?: string | null
          specific_terms?: string | null
          synonyms?: string[] | null
          tags?: string[] | null
          temp_max?: number | null
          temp_min?: number | null
          unit?: string | null
          unit_price?: number | null
          updated_at?: string | null
        }
        Update: {
          ai_notes?: string | null
          availability?: string | null
          category?: string | null
          certifications?: string[] | null
          created_at?: string | null
          currency?: string | null
          delivery_timeline?: string | null
          description?: string | null
          flow_max?: number | null
          flow_min?: number | null
          flow_unit?: string | null
          hazardous_ok?: boolean | null
          hygienic?: boolean | null
          id?: string
          image_url?: string | null
          industries?: string[] | null
          media?: string[] | null
          moc?: string[] | null
          model?: string | null
          name?: string
          org_id?: string | null
          preferred?: boolean | null
          pressure_max?: number | null
          pressure_min?: number | null
          pressure_unit?: string | null
          series?: string | null
          specific_terms?: string | null
          synonyms?: string[] | null
          tags?: string[] | null
          temp_max?: number | null
          temp_min?: number | null
          unit?: string | null
          unit_price?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          exports_used: number
          full_name: string | null
          id: string
          org_id: string | null
          phone: string | null
          plan: string
          quotations_generated: number
          status: Database["public"]["Enums"]["profile_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          exports_used?: number
          full_name?: string | null
          id: string
          org_id?: string | null
          phone?: string | null
          plan?: string
          quotations_generated?: number
          status?: Database["public"]["Enums"]["profile_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          exports_used?: number
          full_name?: string | null
          id?: string
          org_id?: string | null
          phone?: string | null
          plan?: string
          quotations_generated?: number
          status?: Database["public"]["Enums"]["profile_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          org_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          org_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          org_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_org: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_active_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_admin: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      next_doc_no: {
        Args: {
          _doc_type: Database["public"]["Enums"]["doc_type"]
          _org_id: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "super_admin" | "firm_admin" | "member"
      doc_status:
        | "draft"
        | "sent"
        | "under_discussion"
        | "revised"
        | "approved"
        | "converted_po"
        | "converted_invoice"
        | "closed"
        | "rejected"
      doc_type:
        | "quotation"
        | "sales_invoice"
        | "purchase_invoice"
        | "purchase_order"
        | "proforma_invoice"
        | "delivery_challan"
        | "work_order"
        | "dispatch_document"
      onboarding_status: "pending" | "approved" | "rejected" | "needs_info"
      org_status: "pending" | "active" | "suspended" | "rejected"
      profile_status: "pending" | "active" | "inactive"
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
    Enums: {
      app_role: ["super_admin", "firm_admin", "member"],
      doc_status: [
        "draft",
        "sent",
        "under_discussion",
        "revised",
        "approved",
        "converted_po",
        "converted_invoice",
        "closed",
        "rejected",
      ],
      doc_type: [
        "quotation",
        "sales_invoice",
        "purchase_invoice",
        "purchase_order",
        "proforma_invoice",
        "delivery_challan",
        "work_order",
        "dispatch_document",
      ],
      onboarding_status: ["pending", "approved", "rejected", "needs_info"],
      org_status: ["pending", "active", "suspended", "rejected"],
      profile_status: ["pending", "active", "inactive"],
    },
  },
} as const
