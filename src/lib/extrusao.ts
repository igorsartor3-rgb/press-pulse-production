import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PrensaFiltro = "todas" | "P1" | "P2";
export type TurnoFiltro = "todos" | "1" | "2" | "3";

export interface Filtros {
  inicio?: string; // yyyy-mm-dd
  fim?: string; // yyyy-mm-dd
  prensa?: PrensaFiltro;
  turno?: TurnoFiltro;
}

export type FiltrosPatch = { [K in keyof Filtros]?: Filtros[K] | undefined };

export interface RegistroProducao {
  id: number;
  data_producao: string | null;
  prensa_id: string | null;
  turno: string | null;
  produto: string | null;
  op: string | null;
  ferramenta: string | null;
  liga: string | null;
  tipo_perfil: string | null;
  tempo_min: number | null;
  peso_bruto_kg: number | null;
  peso_liquido_kg: number | null;
  peso_liquido_nominal_kg: number | null;
  prod_prensa_kgh: number | null;
  prod_serra_kgh: number | null;
  real_perc: number | null;
}

export interface Kpis {
  registros: number;
  pesoBrutoTotal: number;
  pesoLiquidoTotal: number;
  mediaProdutividadeSerra: number | null;
  eficienciaSerra: number | null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseFiltros(search: Record<string, unknown>): Filtros {
  const out: Filtros = {};
  const { inicio, fim, prensa } = search as Record<string, unknown> & {
    inicio?: unknown; fim?: unknown; prensa?: unknown; turno?: unknown;
  };
  const rawTurno = search["turno"];
  if (typeof inicio === "string" && DATE_RE.test(inicio)) out.inicio = inicio;
  if (typeof fim === "string" && DATE_RE.test(fim)) out.fim = fim;
  if (prensa === "P1" || prensa === "P2") out.prensa = prensa;
  const turno = rawTurno == null ? undefined : String(rawTurno);
  if (turno === "1" || turno === "2" || turno === "3") out.turno = turno;
  return out;
}

/**
 * KPI rules:
 * - Peso bruto / líquido: soma simples.
 * - Média de produtividade da serra: média aritmética de prod_serra_kgh (ignora vazios).
 * - Eficiência da serra: Σ peso líquido / Σ peso bruto × 100.
 */
export function computeKpis(rows: RegistroProducao[]): Kpis {
  let bruto = 0;
  let liquido = 0;
  let somaSerra = 0;
  let nSerra = 0;
  for (const r of rows) {
    bruto += Number(r.peso_bruto_kg ?? 0);
    liquido += Number(r.peso_liquido_kg ?? 0);
    if (r.prod_serra_kgh != null) {
      somaSerra += Number(r.prod_serra_kgh);
      nSerra += 1;
    }
  }
  return {
    registros: rows.length,
    pesoBrutoTotal: bruto,
    pesoLiquidoTotal: liquido,
    mediaProdutividadeSerra: nSerra > 0 ? somaSerra / nSerra : null,
    eficienciaSerra: bruto > 0 ? (liquido / bruto) * 100 : null,
  };
}

const COLUMNS =
  "id,data_producao,prensa_id,turno,produto,op,ferramenta,liga,tipo_perfil,tempo_min,peso_bruto_kg,peso_liquido_kg,peso_liquido_nominal_kg,prod_prensa_kgh,prod_serra_kgh,real_perc";

const PAGE = 1000;

export async function fetchProducao(f: FiltrosPatch): Promise<RegistroProducao[]> {
  const all: RegistroProducao[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase
      .from("vw_producao_extrusao")
      .select(COLUMNS)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (f.inicio) q = q.gte("data_producao", f.inicio);
    if (f.fim) q = q.lte("data_producao", f.fim);
    if (f.prensa && f.prensa !== "todas") q = q.eq("prensa_id", f.prensa);
    if (f.turno && f.turno !== "todos") q = q.eq("turno", f.turno);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const page = (data ?? []) as unknown as RegistroProducao[];
    all.push(...page);
    if (page.length < PAGE) break;
  }
  return all;
}

export async function fetchPeriodoDisponivel(): Promise<{ min: string | null; max: string | null }> {
  const [minRes, maxRes] = await Promise.all([
    supabase
      .from("vw_producao_extrusao")
      .select("data_producao")
      .not("data_producao", "is", null)
      .order("data_producao", { ascending: true })
      .limit(1),
    supabase
      .from("vw_producao_extrusao")
      .select("data_producao")
      .not("data_producao", "is", null)
      .order("data_producao", { ascending: false })
      .limit(1),
  ]);
  if (minRes.error) throw new Error(minRes.error.message);
  if (maxRes.error) throw new Error(maxRes.error.message);
  return {
    min: minRes.data?.[0]?.data_producao ?? null,
    max: maxRes.data?.[0]?.data_producao ?? null,
  };
}

export const producaoQueryOptions = (f: FiltrosPatch) =>
  queryOptions({
    queryKey: ["producao_extrusao", f.inicio ?? null, f.fim ?? null, f.prensa ?? "todas", f.turno ?? "todos"],
    queryFn: () => fetchProducao(f),
    staleTime: 60_000,
  });

export const periodoQueryOptions = () =>
  queryOptions({
    queryKey: ["producao_extrusao", "periodo"],
    queryFn: fetchPeriodoDisponivel,
    staleTime: 5 * 60_000,
  });

const nf0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatKg = (v: number) => nf0.format(v);
export const formatDec1 = (v: number) => nf1.format(v);
export const formatDateBR = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};
