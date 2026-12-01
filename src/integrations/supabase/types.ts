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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      producao_extrusao: {
        Row: {
          cor: string | null
          data_apontamento: string | null
          data_sequencia: string | null
          ferramenta: string | null
          ferramenta_base: string | null
          fusao: string | null
          hora: string | null
          id: number
          liga: string | null
          op: string
          peso_bruto_kg: number | null
          peso_liquido_kg: number | null
          peso_liquido_nominal_kg: number | null
          prensa_id: string | null
          prod_prensa_kgh: number | null
          prod_serra_kgh: number | null
          produto: string | null
          real_perc: number | null
          tarugo_1_qtd: number | null
          tarugo_2_qtd: number | null
          tempo_min: number | null
          timestamp: string
          tipo_perfil: string | null
          turno: string | null
          unidade_negocio: string | null
          vida_util_ferramenta: number | null
        }
        ComputedFields: never
        Insert: {
          cor?: string | null
          data_apontamento?: string | null
          data_sequencia?: string | null
          ferramenta?: string | null
          ferramenta_base?: string | null
          fusao?: string | null
          hora?: string | null
          id?: number
          liga?: string | null
          op: string
          peso_bruto_kg?: number | null
          peso_liquido_kg?: number | null
          peso_liquido_nominal_kg?: number | null
          prensa_id?: string | null
          prod_prensa_kgh?: number | null
          prod_serra_kgh?: number | null
          produto?: string | null
          real_perc?: number | null
          tarugo_1_qtd?: number | null
          tarugo_2_qtd?: number | null
          tempo_min?: number | null
          timestamp?: string
          tipo_perfil?: string | null
          turno?: string | null
          unidade_negocio?: string | null
          vida_util_ferramenta?: number | null
        }
        Update: {
          cor?: string | null
          data_apontamento?: string | null
          data_sequencia?: string | null
          ferramenta?: string | null
          ferramenta_base?: string | null
          fusao?: string | null
          hora?: string | null
          id?: number
          liga?: string | null
          op?: string
          peso_bruto_kg?: number | null
          peso_liquido_kg?: number | null
          peso_liquido_nominal_kg?: number | null
          prensa_id?: string | null
          prod_prensa_kgh?: number | null
          prod_serra_kgh?: number | null
          produto?: string | null
          real_perc?: number | null
          tarugo_1_qtd?: number | null
          tarugo_2_qtd?: number | null
          tempo_min?: number | null
          timestamp?: string
          tipo_perfil?: string | null
          turno?: string | null
          unidade_negocio?: string | null
          vida_util_ferramenta?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      vw_producao_calculada: {
        Row: {
          cor: string | null
          data_apontamento: string | null
          data_producao: string | null
          data_sequencia: string | null
          ferramenta: string | null
          ferramenta_base: string | null
          fusao: string | null
          hora: string | null
          id: number | null
          liga: string | null
          op: string | null
          peso_bruto_kg: number | null
          peso_liquido_kg: number | null
          peso_liquido_nominal_kg: number | null
          prensa_id: string | null
          prod_prensa_kgh: number | null
          prod_serra_kgh: number | null
          produto: string | null
          real_perc: number | null
          tarugo_1_qtd: number | null
          tarugo_2_qtd: number | null
          tempo_min: number | null
          timestamp: string | null
          tipo_perfil: string | null
          turno: string | null
          unidade_negocio: string | null
          vida_util_ferramenta: number | null
        }
        ComputedFields: never
        Insert: {
          cor?: string | null
          data_apontamento?: string | null
          data_producao?: never
          data_sequencia?: string | null
          ferramenta?: string | null
          ferramenta_base?: string | null
          fusao?: string | null
          hora?: string | null
          id?: number | null
          liga?: string | null
          op?: string | null
          peso_bruto_kg?: number | null
          peso_liquido_kg?: number | null
          peso_liquido_nominal_kg?: number | null
          prensa_id?: string | null
          prod_prensa_kgh?: number | null
          prod_serra_kgh?: never
          produto?: string | null
          real_perc?: number | null
          tarugo_1_qtd?: number | null
          tarugo_2_qtd?: number | null
          tempo_min?: number | null
          timestamp?: string | null
          tipo_perfil?: string | null
          turno?: string | null
          unidade_negocio?: string | null
          vida_util_ferramenta?: number | null
        }
        Update: {
          cor?: string | null
          data_apontamento?: string | null
          data_producao?: never
          data_sequencia?: string | null
          ferramenta?: string | null
          ferramenta_base?: string | null
          fusao?: string | null
          hora?: string | null
          id?: number | null
          liga?: string | null
          op?: string | null
          peso_bruto_kg?: number | null
          peso_liquido_kg?: number | null
          peso_liquido_nominal_kg?: number | null
          prensa_id?: string | null
          prod_prensa_kgh?: number | null
          prod_serra_kgh?: never
          produto?: string | null
          real_perc?: number | null
          tarugo_1_qtd?: number | null
          tarugo_2_qtd?: number | null
          tempo_min?: number | null
          timestamp?: string | null
          tipo_perfil?: string | null
          turno?: string | null
          unidade_negocio?: string | null
          vida_util_ferramenta?: number | null
        }
        Relationships: []
      }
      vw_producao_extrusao: {
        Row: {
          cor: string | null
          data_apontamento: string | null
          data_producao: string | null
          data_sequencia: string | null
          ferramenta: string | null
          ferramenta_base: string | null
          fusao: string | null
          hora: string | null
          id: number | null
          liga: string | null
          op: string | null
          peso_bruto_kg: number | null
          peso_liquido_kg: number | null
          peso_liquido_nominal_kg: number | null
          prensa_id: string | null
          prod_prensa_kgh: number | null
          prod_serra_kgh: number | null
          produto: string | null
          real_perc: number | null
          tarugo_1_qtd: number | null
          tarugo_2_qtd: number | null
          tempo_min: number | null
          timestamp: string | null
          tipo_perfil: string | null
          turno: string | null
          unidade_negocio: string | null
          vida_util_ferramenta: number | null
        }
        ComputedFields: never
        Insert: {
          cor?: string | null
          data_apontamento?: string | null
          data_producao?: never
          data_sequencia?: string | null
          ferramenta?: string | null
          ferramenta_base?: string | null
          fusao?: string | null
          hora?: string | null
          id?: number | null
          liga?: string | null
          op?: string | null
          peso_bruto_kg?: number | null
          peso_liquido_kg?: number | null
          peso_liquido_nominal_kg?: number | null
          prensa_id?: string | null
          prod_prensa_kgh?: number | null
          prod_serra_kgh?: number | null
          produto?: string | null
          real_perc?: number | null
          tarugo_1_qtd?: number | null
          tarugo_2_qtd?: number | null
          tempo_min?: number | null
          timestamp?: string | null
          tipo_perfil?: string | null
          turno?: string | null
          unidade_negocio?: string | null
          vida_util_ferramenta?: number | null
        }
        Update: {
          cor?: string | null
          data_apontamento?: string | null
          data_producao?: never
          data_sequencia?: string | null
          ferramenta?: string | null
          ferramenta_base?: string | null
          fusao?: string | null
          hora?: string | null
          id?: number | null
          liga?: string | null
          op?: string | null
          peso_bruto_kg?: number | null
          peso_liquido_kg?: number | null
          peso_liquido_nominal_kg?: number | null
          prensa_id?: string | null
          prod_prensa_kgh?: number | null
          prod_serra_kgh?: number | null
          produto?: string | null
          real_perc?: number | null
          tarugo_1_qtd?: number | null
          tarugo_2_qtd?: number | null
          tempo_min?: number | null
          timestamp?: string | null
          tipo_perfil?: string | null
          turno?: string | null
          unidade_negocio?: string | null
          vida_util_ferramenta?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      [_ in never]: never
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
