/**
 * Production reads run on the server with the service-role client: the database grants
 * no direct access to the public key, so the browser can only see what these functions return.
 * They are read-only and expose only the columns the dashboard needs.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { RegistroProducao } from "@/lib/extrusao";

/** Source view: per-record prod_serra_kgh recalculated from weight and time, plus the parsed production date. */
const FONTE = "vw_producao_calculada";

const COLUMNS =
  "id,data_producao,data_apontamento,prensa_id,turno,produto,op,ferramenta,ferramenta_base,fusao,liga,tipo_perfil,unidade_negocio,tempo_min,peso_bruto_kg,peso_liquido_kg,peso_liquido_nominal_kg,prod_prensa_kgh,prod_serra_kgh,real_perc";

const PAGE = 1000;
const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
const periodoSchema = z.object({ inicio: data, fim: data });

const falha = (contexto: string, message: string): never => {
  console.error(`[producao] ${contexto}: ${message}`);
  throw new Error("Não foi possível carregar os dados de produção.");
};

/** Every record within the optional date range (categorical filters are applied in memory). */
export const getProducao = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => periodoSchema.parse(input ?? {}))
  .handler(async ({ data: f }): Promise<RegistroProducao[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const pagina = (from: number, count = false) => {
      let q = supabaseAdmin
        .from(FONTE)
        .select(COLUMNS, count ? { count: "exact" } : undefined)
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (f.inicio) q = q.gte("data_producao", f.inicio);
      if (f.fim) q = q.lte("data_producao", f.fim);
      return q;
    };
    const first = await pagina(0, true);
    if (first.error) falha("producao", first.error.message);
    const all = [...((first.data ?? []) as unknown as RegistroProducao[])];
    const total = first.count ?? all.length;
    const offsets: number[] = [];
    for (let from = PAGE; from < total; from += PAGE) offsets.push(from);
    const rest = await Promise.all(offsets.map((o) => pagina(o)));
    for (const r of rest) {
      if (r.error) falha("producao", r.error.message);
      all.push(...((r.data ?? []) as unknown as RegistroProducao[]));
    }
    return all;
  });

/** First and last production dates available. */
export const getPeriodoDisponivel = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ min: string | null; max: string | null }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const extremo = (ascending: boolean) =>
      supabaseAdmin
        .from(FONTE)
        .select("data_producao")
        .not("data_producao", "is", null)
        .order("data_producao", { ascending })
        .limit(1);
    const [minRes, maxRes] = await Promise.all([extremo(true), extremo(false)]);
    if (minRes.error) falha("periodo", minRes.error.message);
    if (maxRes.error) falha("periodo", maxRes.error.message);
    return {
      min: (minRes.data?.[0]?.data_producao as string | undefined) ?? null,
      max: (maxRes.data?.[0]?.data_producao as string | undefined) ?? null,
    };
  },
);

/** Most recent record write time (ISO timestamp), or null when the table is empty. */
export const getUltimaAtualizacao = createServerFn({ method: "GET" }).handler(async (): Promise<string | null> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows, error } = await supabaseAdmin
    .from(FONTE)
    .select("timestamp")
    .not("timestamp", "is", null)
    .order("timestamp", { ascending: false })
    .limit(1);
  if (error) falha("ultima_atualizacao", error.message);
  return (rows?.[0]?.timestamp as string | undefined) ?? null;
});
