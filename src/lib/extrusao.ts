import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PrensaFiltro = "todas" | "P1" | "P2";
export type TurnoFiltro = "todos" | "1" | "2" | "3";

export interface Filtros {
  inicio?: string; // yyyy-mm-dd
  fim?: string; // yyyy-mm-dd
  prensa?: PrensaFiltro;
  turno?: TurnoFiltro;
  liga?: string;
  ferramentaBase?: string;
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
  ferramenta_base: string | null;
  fusao: string | null;
  data_apontamento: string | null;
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
  /** Weighted productivity: Σ peso líquido × 60 ÷ Σ tempo_min (kg/h). */
  produtividadeMedia: number | null;
  eficienciaSerra: number | null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const texto = (v: unknown): string | undefined => {
  if (v == null) return undefined;
  const t = String(v).trim().slice(0, 80);
  return t || undefined;
};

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
  const liga = texto(search["liga"]);
  if (liga) out.liga = liga;
  const ferramentaBase = texto(search["ferramentaBase"]);
  if (ferramentaBase) out.ferramentaBase = ferramentaBase;
  return out;
}

/**
 * KPI rules:
 * - Peso bruto / líquido: soma simples.
 * - Produtividade média: ponderada pelo tempo = Σ peso líquido × 60 ÷ Σ tempo_min (não é média simples).
 * - Eficiência da serra: Σ peso líquido / Σ peso bruto × 100.
 */
export function computeKpis(rows: RegistroProducao[]): Kpis {
  let bruto = 0;
  let liquido = 0;
  let tempo = 0;
  for (const r of rows) {
    bruto += Number(r.peso_bruto_kg ?? 0);
    liquido += Number(r.peso_liquido_kg ?? 0);
    tempo += Number(r.tempo_min ?? 0);
  }
  return {
    registros: rows.length,
    pesoBrutoTotal: bruto,
    pesoLiquidoTotal: liquido,
    produtividadeMedia: tempo > 0 ? (liquido * 60) / tempo : null,
    eficienciaSerra: bruto > 0 ? (liquido / bruto) * 100 : null,
  };
}

/** Source view: per-record prod_serra_kgh recalculated from weight and time, plus the parsed production date. */
const FONTE = "vw_producao_calculada";

const COLUMNS =
  "id,data_producao,data_apontamento,prensa_id,turno,produto,op,ferramenta,ferramenta_base,fusao,liga,tipo_perfil,tempo_min,peso_bruto_kg,peso_liquido_kg,peso_liquido_nominal_kg,prod_prensa_kgh,prod_serra_kgh,real_perc";

const PAGE = 1000;

export interface PeriodoFiltro {
  inicio?: string | undefined;
  fim?: string | undefined;
}

/**
 * Loads every record within the date range. Categorical filters (prensa, turno, liga,
 * ferramenta base) are applied in memory with `aplicarFiltros`, so they react instantly
 * and can drive cascading options.
 */
export async function fetchProducao(f: PeriodoFiltro): Promise<RegistroProducao[]> {
  const pagina = (from: number, count = false) => {
    let q = supabase
      .from(FONTE)
      .select(COLUMNS, count ? { count: "exact" } : undefined)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (f.inicio) q = q.gte("data_producao", f.inicio);
    if (f.fim) q = q.lte("data_producao", f.fim);
    return q;
  };
  const first = await pagina(0, true);
  if (first.error) throw new Error(first.error.message);
  const all = [...((first.data ?? []) as unknown as RegistroProducao[])];
  const total = first.count ?? all.length;
  const offsets: number[] = [];
  for (let from = PAGE; from < total; from += PAGE) offsets.push(from);
  const rest = await Promise.all(offsets.map((o) => pagina(o)));
  for (const r of rest) {
    if (r.error) throw new Error(r.error.message);
    all.push(...((r.data ?? []) as unknown as RegistroProducao[]));
  }
  return all;
}

// ---------- In-memory filters & cascading options ----------

type CampoCategorico = "prensa" | "turno" | "liga" | "ferramentaBase";

const valorCampo = (r: RegistroProducao, c: CampoCategorico): string | null => {
  const v = c === "prensa" ? r.prensa_id : c === "turno" ? r.turno : c === "liga" ? r.liga : r.ferramenta_base;
  const t = v?.trim();
  return t ? t : null;
};

const passa = (r: RegistroProducao, f: Filtros, ignorar?: CampoCategorico) =>
  (["prensa", "turno", "liga", "ferramentaBase"] as const).every((c) => {
    if (c === ignorar) return true;
    const sel = f[c];
    if (!sel || sel === "todas" || sel === "todos") return true;
    return valorCampo(r, c) === sel;
  });

/** Applies prensa, turno, liga and ferramenta base filters (dates are already applied by the query). */
export function aplicarFiltros(rows: RegistroProducao[], f: Filtros): RegistroProducao[] {
  return rows.filter((r) => passa(r, f));
}

export interface OpcoesFiltro {
  prensa: string[];
  turno: string[];
  liga: string[];
  ferramentaBase: string[];
}

const ordemNatural = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true });

/**
 * Cascading options: each filter lists only values that exist among records matching
 * all the *other* selected filters. The currently selected value is always kept so it can be seen and cleared.
 */
export function opcoesCascata(rows: RegistroProducao[], f: Filtros): OpcoesFiltro {
  const campos = ["prensa", "turno", "liga", "ferramentaBase"] as const;
  const sets = { prensa: new Set<string>(), turno: new Set<string>(), liga: new Set<string>(), ferramentaBase: new Set<string>() };
  for (const r of rows) {
    for (const c of campos) {
      const v = valorCampo(r, c);
      if (v && passa(r, f, c)) sets[c].add(v);
    }
  }
  for (const c of campos) {
    const sel = f[c];
    if (sel && sel !== "todas" && sel !== "todos") sets[c].add(sel);
  }
  return {
    prensa: [...sets.prensa].sort(ordemNatural),
    turno: [...sets.turno].sort(ordemNatural),
    liga: [...sets.liga].sort(ordemNatural),
    ferramentaBase: [...sets.ferramentaBase].sort(ordemNatural),
  };
}

// ---------- Detail table: quick search & sorting ----------

export type ColunaApontamento =
  | "produto"
  | "ferramenta"
  | "data"
  | "fusao"
  | "tempo_min"
  | "peso_liquido_kg"
  | "prod_serra_kgh";

export type DirecaoOrdem = "asc" | "desc";

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Quick search over the visible text columns (produto, ferramenta, data, fusão). Case- and accent-insensitive. */
export function buscarApontamentos(rows: RegistroProducao[], termo: string): RegistroProducao[] {
  const t = normalizar(termo.trim());
  if (!t) return rows;
  return rows.filter((r) => {
    const data = r.data_producao ? `${formatDateBR(r.data_producao)} ${r.data_producao}` : (r.data_apontamento ?? "");
    const alvo = [r.produto, r.ferramenta, r.fusao, data].filter(Boolean).join(" ");
    return normalizar(alvo).includes(t);
  });
}

const valorOrdem = (r: RegistroProducao, c: ColunaApontamento): string | number | null => {
  switch (c) {
    case "data":
      return r.data_producao ?? r.data_apontamento;
    case "tempo_min":
    case "peso_liquido_kg":
    case "prod_serra_kgh":
      return r[c] == null ? null : Number(r[c]);
    default:
      return r[c]?.trim() || null;
  }
};

/** Sorts by a table column; empty values always go last, ties keep the original order. */
export function ordenarApontamentos(
  rows: RegistroProducao[],
  coluna: ColunaApontamento,
  direcao: DirecaoOrdem,
): RegistroProducao[] {
  const sinal = direcao === "asc" ? 1 : -1;
  return rows
    .map((r, i) => ({ r, i, v: valorOrdem(r, coluna) }))
    .sort((a, b) => {
      if (a.v == null && b.v == null) return a.i - b.i;
      if (a.v == null) return 1;
      if (b.v == null) return -1;
      const cmp =
        typeof a.v === "number" && typeof b.v === "number"
          ? a.v - b.v
          : ordemNatural(String(a.v), String(b.v));
      return cmp !== 0 ? cmp * sinal : a.i - b.i;
    })
    .map((x) => x.r);
}

export async function fetchPeriodoDisponivel(): Promise<{ min: string | null; max: string | null }> {
  const [minRes, maxRes] = await Promise.all([
    supabase
      .from(FONTE)
      .select("data_producao")
      .not("data_producao", "is", null)
      .order("data_producao", { ascending: true })
      .limit(1),
    supabase
      .from(FONTE)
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

/** Most recent record write time (ISO timestamp), or null when the table is empty. */
export async function fetchUltimaAtualizacao(): Promise<string | null> {
  const { data, error } = await supabase
    .from(FONTE)
    .select("timestamp")
    .not("timestamp", "is", null)
    .order("timestamp", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  return (data?.[0]?.timestamp as string | undefined) ?? null;
}

export const ultimaAtualizacaoQueryOptions = () =>
  queryOptions({
    queryKey: ["producao_extrusao", "ultima_atualizacao"],
    queryFn: fetchUltimaAtualizacao,
    staleTime: 60_000,
  });

export const producaoQueryOptions = (f: PeriodoFiltro) =>
  queryOptions({
    queryKey: ["producao_extrusao", f.inicio ?? null, f.fim ?? null],
    queryFn: () => fetchProducao({ inicio: f.inicio, fim: f.fim }),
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

const dataHoraSP = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "DD/MM/AAAA às HH:MM" in Brasília time (fixed zone so server and browser render the same text). */
export function formatDataHora(iso: string): string {
  const parts = dataHoraSP.formatToParts(new Date(iso));
  const v = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return `${v("day")}/${v("month")}/${v("year")} às ${v("hour")}:${v("minute")}`;
}

// ---------- Chart aggregations ----------

export type MetricaPeso = "liquido" | "bruto";

export type Granularidade = "dia" | "mes";

/** Overview (no date filter) groups by month; any date filter switches to individual days. */
export const granularidadeDe = (f: Filtros): Granularidade => (f.inicio || f.fim ? "dia" : "mes");

export interface PontoProducao {
  chave: string; // yyyy-mm-dd (dia) ou yyyy-mm (mês)
  P1: number;
  P2: number;
  total: number;
}

const pesoDe = (r: RegistroProducao, m: MetricaPeso) =>
  Number((m === "bruto" ? r.peso_bruto_kg : r.peso_liquido_kg) ?? 0);

/** Production per press (kg) per day or month, sorted chronologically. Missing press in a bucket gets 0. */
export function producaoPorPeriodo(
  rows: RegistroProducao[],
  metrica: MetricaPeso = "liquido",
  granularidade: Granularidade = "dia",
): PontoProducao[] {
  const map = new Map<string, PontoProducao>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const chave = granularidade === "mes" ? r.data_producao.slice(0, 7) : r.data_producao;
    const p = map.get(chave) ?? { chave, P1: 0, P2: 0, total: 0 };
    const v = pesoDe(r, metrica);
    if (r.prensa_id === "P1") p.P1 += v;
    else if (r.prensa_id === "P2") p.P2 += v;
    p.total += v;
    map.set(chave, p);
  }
  return [...map.values()].sort((a, b) => a.chave.localeCompare(b.chave));
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

/** "2026-01" → "Jan/26". */
export const formatMesAno = (chave: string) => {
  const [y, m] = chave.split("-");
  return `${MESES[Number(m) - 1] ?? m}/${y?.slice(2)}`;
};

/** Axis/tooltip label for a production bucket key. */
export const rotuloPeriodo = (chave: string, g: Granularidade, curto = false) =>
  g === "mes" ? formatMesAno(chave) : curto ? formatDateBR(chave).slice(0, 5) : formatDateBR(chave);

export interface LinhaResumo {
  nome: string;
  registros: number;
  pesoBruto: number;
  pesoLiquido: number;
  eficiencia: number | null;
  produtividade: number | null;
  participacao: number;
}

/** Summary per press or alloy using the same formulas as the KPIs; sorted by net weight desc. */
export function resumoPor(rows: RegistroProducao[], campo: "prensa_id" | "liga"): LinhaResumo[] {
  const map = new Map<string, { registros: number; bruto: number; liquido: number; tempo: number }>();
  let total = 0;
  for (const r of rows) {
    const nome = r[campo]?.trim() || "Não informado";
    const cur = map.get(nome) ?? { registros: 0, bruto: 0, liquido: 0, tempo: 0 };
    cur.registros += 1;
    cur.bruto += Number(r.peso_bruto_kg ?? 0);
    cur.liquido += Number(r.peso_liquido_kg ?? 0);
    cur.tempo += Number(r.tempo_min ?? 0);
    total += Number(r.peso_liquido_kg ?? 0);
    map.set(nome, cur);
  }
  return [...map.entries()]
    .map(([nome, x]) => ({
      nome,
      registros: x.registros,
      pesoBruto: x.bruto,
      pesoLiquido: x.liquido,
      eficiencia: x.bruto > 0 ? (x.liquido / x.bruto) * 100 : null,
      produtividade: x.tempo > 0 ? (x.liquido * 60) / x.tempo : null,
      participacao: total > 0 ? (x.liquido / total) * 100 : 0,
    }))
    .sort((a, b) => b.pesoLiquido - a.pesoLiquido || ordemNatural(a.nome, b.nome));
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
