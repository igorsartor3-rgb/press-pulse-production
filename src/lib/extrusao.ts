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

// ---------- Chart aggregations ----------

export type MetricaPeso = "liquido" | "bruto";

export interface PontoDiario {
  data: string; // yyyy-mm-dd
  P1: number;
  P2: number;
  total: number;
}

const pesoDe = (r: RegistroProducao, m: MetricaPeso) =>
  Number((m === "bruto" ? r.peso_bruto_kg : r.peso_liquido_kg) ?? 0);

/** Daily production per press (kg), sorted by date. Days with data for only one press get 0 for the other. */
export function producaoDiariaPorPrensa(rows: RegistroProducao[], metrica: MetricaPeso = "liquido"): PontoDiario[] {
  const map = new Map<string, PontoDiario>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const p = map.get(r.data_producao) ?? { data: r.data_producao, P1: 0, P2: 0, total: 0 };
    const v = pesoDe(r, metrica);
    if (r.prensa_id === "P1") p.P1 += v;
    else if (r.prensa_id === "P2") p.P2 += v;
    p.total += v;
    map.set(r.data_producao, p);
  }
  return [...map.values()].sort((a, b) => a.data.localeCompare(b.data));
}

export interface FatiaDistribuicao {
  nome: string;
  peso: number;
  registros: number;
  percentual: number;
}

const NOMES_PERFIL: Record<string, string> = { TUBULAR: "Tubular", SOLIDO: "Sólido", SÓLIDO: "Sólido" };

/**
 * Net-weight distribution by a categorical field, sorted desc.
 * Categories beyond `top` are grouped into "Outras".
 */
export function distribuicaoPor(
  rows: RegistroProducao[],
  campo: "tipo_perfil" | "liga",
  top = 5,
): FatiaDistribuicao[] {
  const map = new Map<string, { peso: number; registros: number }>();
  let total = 0;
  for (const r of rows) {
    const raw = r[campo]?.trim();
    const nome = !raw
      ? "Não informado"
      : campo === "tipo_perfil"
        ? (NOMES_PERFIL[raw.toUpperCase()] ?? raw)
        : raw;
    const v = Number(r.peso_liquido_kg ?? 0);
    const cur = map.get(nome) ?? { peso: 0, registros: 0 };
    cur.peso += v;
    cur.registros += 1;
    map.set(nome, cur);
    total += v;
  }
  const sorted = [...map.entries()]
    .map(([nome, x]) => ({ nome, ...x }))
    .sort((a, b) => b.peso - a.peso);
  const head = sorted.slice(0, top);
  const rest = sorted.slice(top);
  if (rest.length) {
    head.push({
      nome: "Outras",
      peso: rest.reduce((s, x) => s + x.peso, 0),
      registros: rest.reduce((s, x) => s + x.registros, 0),
    });
  }
  return head.map((x) => ({ ...x, percentual: total > 0 ? (x.peso / total) * 100 : 0 }));
}

export interface FatiaTurno {
  turno: "1" | "2" | "3";
  nome: string;
  peso: number;
  registros: number;
  percentual: number;
}

/** Net-weight share per shift (1, 2, 3). Shifts without records are omitted. */
export function distribuicaoPorTurno(rows: RegistroProducao[]): FatiaTurno[] {
  const turnos = ["1", "2", "3"] as const;
  const acc = new Map<string, { peso: number; registros: number }>();
  let total = 0;
  for (const r of rows) {
    const t = r.turno?.trim();
    if (t !== "1" && t !== "2" && t !== "3") continue;
    const v = Number(r.peso_liquido_kg ?? 0);
    const cur = acc.get(t) ?? { peso: 0, registros: 0 };
    cur.peso += v;
    cur.registros += 1;
    acc.set(t, cur);
    total += v;
  }
  return turnos
    .filter((t) => acc.has(t))
    .map((t) => {
      const x = acc.get(t)!;
      return { turno: t, nome: `Turno ${t}`, ...x, percentual: total > 0 ? (x.peso / total) * 100 : 0 };
    });
}

export interface ProdutividadePrensa {
  prensa: "P1" | "P2";
  media: number;
  registros: number;
}

/** Arithmetic mean of prod_prensa_kgh per press, ignoring empty values. Presses without values are omitted. */
export function produtividadePorPrensa(rows: RegistroProducao[]): ProdutividadePrensa[] {
  const acc = { P1: { soma: 0, n: 0 }, P2: { soma: 0, n: 0 } };
  for (const r of rows) {
    if (r.prensa_id !== "P1" && r.prensa_id !== "P2") continue;
    if (r.prod_prensa_kgh == null) continue;
    acc[r.prensa_id].soma += Number(r.prod_prensa_kgh);
    acc[r.prensa_id].n += 1;
  }
  return (["P1", "P2"] as const)
    .filter((p) => acc[p].n > 0)
    .map((p) => ({ prensa: p, media: acc[p].soma / acc[p].n, registros: acc[p].n }));
}

export interface PontoEficiencia {
  data: string; // yyyy-mm-dd
  eficiencia: number | null;
  pesoBruto: number;
  pesoLiquido: number;
}

/** Daily saw efficiency = Σ peso líquido ÷ Σ peso bruto × 100 per day; null when the day has no gross weight. */
export function eficienciaDiaria(rows: RegistroProducao[]): PontoEficiencia[] {
  const map = new Map<string, { bruto: number; liquido: number }>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const cur = map.get(r.data_producao) ?? { bruto: 0, liquido: 0 };
    cur.bruto += Number(r.peso_bruto_kg ?? 0);
    cur.liquido += Number(r.peso_liquido_kg ?? 0);
    map.set(r.data_producao, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([data, x]) => ({
      data,
      pesoBruto: x.bruto,
      pesoLiquido: x.liquido,
      eficiencia: x.bruto > 0 ? (x.liquido / x.bruto) * 100 : null,
    }));
}
