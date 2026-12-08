
export type PrensaFiltro = "todas" | "P1" | "P2";
export type TurnoFiltro = "todos" | "1" | "2" | "3";

export interface Filtros {
  inicio?: string; // yyyy-mm-dd
  fim?: string; // yyyy-mm-dd
  prensa?: PrensaFiltro;
  turno?: TurnoFiltro;
  liga?: string;
  ferramentaBase?: string;
  tipoPerfil?: "SOLIDO" | "TUBULAR";
  unidadeNegocio?: "INTERNO" | "EXTERNO" | "MISTO";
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
  unidade_negocio: string | null;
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
  const tipoPerfil = normalizarTipoPerfil(search["tipoPerfil"]);
  if (tipoPerfil === "SOLIDO" || tipoPerfil === "TUBULAR") out.tipoPerfil = tipoPerfil;
  const unidadeNegocio = normalizarUnidade(search["unidadeNegocio"]);
  if (unidadeNegocio === "INTERNO" || unidadeNegocio === "EXTERNO" || unidadeNegocio === "MISTO") out.unidadeNegocio = unidadeNegocio;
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

// ---------- In-memory filters & cascading options ----------

export const normalizarTipoPerfil = (v: unknown): string =>
  String(v ?? "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/^SOLIDA$/, "SOLIDO");
export const normalizarUnidade = (v: unknown): string => String(v ?? "").trim().toUpperCase();

const CAMPOS_FILTRO = ["prensa", "turno", "liga", "ferramentaBase", "tipoPerfil", "unidadeNegocio"] as const;
type CampoCategorico = (typeof CAMPOS_FILTRO)[number];

const valorCampo = (r: RegistroProducao, c: CampoCategorico): string | null => {
  if (c === "tipoPerfil") return normalizarTipoPerfil(r.tipo_perfil) || null;
  if (c === "unidadeNegocio") return normalizarUnidade(r.unidade_negocio) || null;
  const v = c === "prensa" ? r.prensa_id : c === "turno" ? r.turno : c === "liga" ? r.liga : r.ferramenta_base;
  const t = v?.trim();
  return t ? t : null;
};

const passa = (r: RegistroProducao, f: Filtros, ignorar?: CampoCategorico) =>
  CAMPOS_FILTRO.every((c) => {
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
  tipoPerfil: string[];
  unidadeNegocio: string[];
}

const ordemNatural = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true });

/**
 * Cascading options: each filter lists only values that exist among records matching
 * all the *other* selected filters. The currently selected value is always kept so it can be seen and cleared.
 */
export function opcoesCascata(rows: RegistroProducao[], f: Filtros): OpcoesFiltro {
  const campos = CAMPOS_FILTRO;
  const sets = { prensa: new Set<string>(), turno: new Set<string>(), liga: new Set<string>(), ferramentaBase: new Set<string>(), tipoPerfil: new Set<string>(), unidadeNegocio: new Set<string>() };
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
    tipoPerfil: [...sets.tipoPerfil].sort(ordemNatural),
    unidadeNegocio: [...sets.unidadeNegocio].sort(ordemNatural),
  };
}

// ---------- Detail table: quick search & sorting ----------

export type ColunaApontamento =
  | "produto"
  | "ferramenta"
  | "op"
  | "data"
  | "fusao"
  | "tempo_min"
  | "peso_liquido_kg"
  | "prod_serra_kgh";

export type DirecaoOrdem = "asc" | "desc";

const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Quick search over produto, ferramenta (sequência), ferramenta base, OP, data and fusão. Case- and accent-insensitive. */
export function buscarApontamentos(rows: RegistroProducao[], termo: string): RegistroProducao[] {
  const t = normalizar(termo.trim());
  if (!t) return rows;
  return rows.filter((r) => {
    const data = r.data_producao ? `${formatDateBR(r.data_producao)} ${r.data_producao}` : (r.data_apontamento ?? "");
    const alvo = [r.produto, r.ferramenta, r.ferramenta_base, r.op, r.fusao, data].filter(Boolean).join(" ");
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

/** "INTERNO" → "Interno"; keeps mixed-case values as they are. */
const capitalizar = (v: string) => (v === v.toUpperCase() ? v.charAt(0) + v.slice(1).toLowerCase() : v);

/**
 * Net-weight distribution by a categorical field, sorted desc.
 * Categories beyond `top` are grouped into "Outras".
 */
export function distribuicaoPor(
  rows: RegistroProducao[],
  campo: "tipo_perfil" | "liga" | "unidade_negocio",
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
        : campo === "unidade_negocio"
          ? capitalizar(raw)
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

/** Weighted productivity per press, same formula as the KPI card: Σ peso líquido × 60 ÷ Σ tempo_min. Presses without time are omitted. */
export function produtividadePorPrensa(rows: RegistroProducao[]): ProdutividadePrensa[] {
  const acc = { P1: { liq: 0, tempo: 0, n: 0 }, P2: { liq: 0, tempo: 0, n: 0 } };
  for (const r of rows) {
    if (r.prensa_id !== "P1" && r.prensa_id !== "P2") continue;
    acc[r.prensa_id].liq += Number(r.peso_liquido_kg ?? 0);
    acc[r.prensa_id].tempo += Number(r.tempo_min ?? 0);
    acc[r.prensa_id].n += 1;
  }
  return (["P1", "P2"] as const)
    .filter((p) => acc[p].tempo > 0)
    .map((p) => ({ prensa: p, media: (acc[p].liq * 60) / acc[p].tempo, registros: acc[p].n }));
}

/** Cross-filter toggle: clicking the active value clears it. */
export function alternarValor<T extends string>(atual: T | undefined, valor: T): T | undefined {
  return atual === valor ? undefined : valor;
}

export interface PontoEficiencia {
  chave: string; // yyyy-mm-dd (dia) ou yyyy-mm (mês)
  eficiencia: number | null;
  pesoBruto: number;
  pesoLiquido: number;
}

/** Saw efficiency per day or month = Σ peso líquido ÷ Σ peso bruto × 100 in the bucket; null when it has no gross weight. */
export function eficienciaPorPeriodo(rows: RegistroProducao[], granularidade: Granularidade = "dia"): PontoEficiencia[] {
  const map = new Map<string, { bruto: number; liquido: number }>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const chave = granularidade === "mes" ? r.data_producao.slice(0, 7) : r.data_producao;
    const cur = map.get(chave) ?? { bruto: 0, liquido: 0 };
    cur.bruto += Number(r.peso_bruto_kg ?? 0);
    cur.liquido += Number(r.peso_liquido_kg ?? 0);
    map.set(chave, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([chave, x]) => ({
      chave,
      pesoBruto: x.bruto,
      pesoLiquido: x.liquido,
      eficiencia: x.bruto > 0 ? (x.liquido / x.bruto) * 100 : null,
    }));
}

export interface PontoTempo {
  chave: string; // yyyy-mm-dd (dia) ou yyyy-mm (mês)
  P1: number; // horas
  P2: number; // horas
  total: number; // horas
}

/** Worked time per press in hours (Σ tempo_min ÷ 60) per day or month, sorted chronologically. */
export function tempoTrabalhoPorPeriodo(rows: RegistroProducao[], granularidade: Granularidade = "dia"): PontoTempo[] {
  const map = new Map<string, PontoTempo>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const chave = granularidade === "mes" ? r.data_producao.slice(0, 7) : r.data_producao;
    const p = map.get(chave) ?? { chave, P1: 0, P2: 0, total: 0 };
    const h = Number(r.tempo_min ?? 0) / 60;
    if (r.prensa_id === "P1") p.P1 += h;
    else if (r.prensa_id === "P2") p.P2 += h;
    p.total += h;
    map.set(chave, p);
  }
  return [...map.values()].sort((a, b) => a.chave.localeCompare(b.chave));
}

// ---------- Detail table: grouped by ferramenta base ----------

export interface LinhaFerramentaBase {
  ferramentaBase: string;
  corridas: number;
  pesoBruto: number;
  pesoLiquido: number;
  tempoMin: number;
  /** Σ peso líquido × 60 ÷ Σ tempo_min (kg/h). */
  produtividade: number | null;
}

export const SEM_FERRAMENTA_BASE = "Não informada";

/** One line per ferramenta base (sequences summed): runs, weights, total time and weighted productivity. */
export function agruparPorFerramentaBase(rows: RegistroProducao[]): LinhaFerramentaBase[] {
  const map = new Map<string, LinhaFerramentaBase>();
  for (const r of rows) {
    const nome = r.ferramenta_base?.trim() || SEM_FERRAMENTA_BASE;
    const cur = map.get(nome) ?? { ferramentaBase: nome, corridas: 0, pesoBruto: 0, pesoLiquido: 0, tempoMin: 0, produtividade: null };
    cur.corridas += 1;
    cur.pesoBruto += Number(r.peso_bruto_kg ?? 0);
    cur.pesoLiquido += Number(r.peso_liquido_kg ?? 0);
    cur.tempoMin += Number(r.tempo_min ?? 0);
    map.set(nome, cur);
  }
  return [...map.values()].map((x) => ({
    ...x,
    produtividade: x.tempoMin > 0 ? (x.pesoLiquido * 60) / x.tempoMin : null,
  }));
}

export type ColunaFerramentaBase = "ferramentaBase" | "corridas" | "pesoBruto" | "pesoLiquido" | "tempoMin" | "produtividade";

/** Sorts grouped lines; empty productivity goes last, ties keep the original order. */
export function ordenarFerramentasBase(
  linhas: LinhaFerramentaBase[],
  coluna: ColunaFerramentaBase,
  direcao: DirecaoOrdem,
): LinhaFerramentaBase[] {
  const sinal = direcao === "asc" ? 1 : -1;
  return linhas
    .map((l, i) => ({ l, i, v: l[coluna] }))
    .sort((a, b) => {
      if (a.v == null && b.v == null) return a.i - b.i;
      if (a.v == null) return 1;
      if (b.v == null) return -1;
      const cmp = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : ordemNatural(String(a.v), String(b.v));
      return cmp !== 0 ? cmp * sinal : a.i - b.i;
    })
    .map((x) => x.l);
}

// ---------- PDF report helpers ----------

/** Selected weight per press divided by the number of distinct months present in the rows (kg/mês). */
export function mediaMensalPorPrensa(rows: RegistroProducao[], metrica: MetricaPeso = "liquido"): { meses: number; P1: number; P2: number } {
  const meses = new Set<string>();
  const tot = { P1: 0, P2: 0 };
  for (const r of rows) {
    if (r.data_producao) meses.add(r.data_producao.slice(0, 7));
    const v = pesoDe(r, metrica);
    if (r.prensa_id === "P1") tot.P1 += v;
    else if (r.prensa_id === "P2") tot.P2 += v;
  }
  const n = meses.size;
  return { meses: n, P1: n ? tot.P1 / n : 0, P2: n ? tot.P2 / n : 0 };
}

export interface PontoLiga {
  chave: string;
  pesoLiquido: number;
  produtividade: number | null;
}

/** Net weight and weighted productivity per period (for a press × alloy combined chart). */
export function serieVolumeProdutividade(rows: RegistroProducao[], g: Granularidade): PontoLiga[] {
  const map = new Map<string, { liq: number; tempo: number }>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const chave = g === "mes" ? r.data_producao.slice(0, 7) : r.data_producao;
    const c = map.get(chave) ?? { liq: 0, tempo: 0 };
    c.liq += Number(r.peso_liquido_kg ?? 0);
    c.tempo += Number(r.tempo_min ?? 0);
    map.set(chave, c);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([chave, c]) => ({ chave, pesoLiquido: c.liq, produtividade: c.tempo > 0 ? (c.liq * 60) / c.tempo : null }));
}

/** True when the range is exactly one calendar year (01/01 → 31/12 of the same year). */
export const ehAnoFechado = (inicio: string | null | undefined, fim: string | null | undefined) =>
  !!inicio && !!fim && inicio.slice(0, 4) === fim.slice(0, 4) && inicio.slice(5) === "01-01" && fim.slice(5) === "12-31";

/** The month of `fimIso` and the `anteriores` months before it, oldest first ("2026-08" … "2026-11"). */
export function mesesHistorico(fimIso: string, anteriores = 3): string[] {
  const y = Number(fimIso.slice(0, 4));
  const m = Number(fimIso.slice(5, 7)) - 1;
  const out: string[] = [];
  for (let i = anteriores; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/** Last day of a "yyyy-mm" month as yyyy-mm-dd. */
export const fimDoMes = (mes: string) => {
  const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0));
  return `${mes}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

export interface IntervaloHistorico {
  inicio: string;
  fim: string;
  meses: string[];
}

/** Full four-month range for the PDF top-10 history; null for a closed calendar year or incomplete period. */
export function intervaloHistorico(periodo: { inicio: string | null; fim: string | null }): IntervaloHistorico | null {
  if (!periodo.inicio || !periodo.fim || ehAnoFechado(periodo.inicio, periodo.fim)) return null;
  const meses = mesesHistorico(periodo.fim);
  const primeiro = meses[0];
  const ultimo = meses.at(-1);
  if (!primeiro || !ultimo) return null;
  return { inicio: `${primeiro}-01`, fim: fimDoMes(ultimo), meses };
}

export type ClasseUnidade = "INTERNO" | "EXTERNO" | "MISTO" | "-";

export interface LinhaTopFerramenta {
  ferramentaBase: string;
  unidade: ClasseUnidade;
  pesoLiquido: number;
  produtividade: number | null;
  /** Net weight per month key, from the history rows. */
  porMes: Record<string, number>;
}

/**
 * Top N ferramentas base by net weight (sequences summed). Unidade de negócio is INTERNO/EXTERNO when every
 * record agrees, MISTO when both appear. `historico` rows feed the per-month columns.
 */
export function topFerramentasBase(
  rows: RegistroProducao[],
  n = 10,
  historico: RegistroProducao[] = [],
  meses: string[] = [],
): LinhaTopFerramenta[] {
  const map = new Map<string, { liq: number; tempo: number; un: Set<string> }>();
  for (const r of rows) {
    const nome = r.ferramenta_base?.trim() || SEM_FERRAMENTA_BASE;
    const c = map.get(nome) ?? { liq: 0, tempo: 0, un: new Set<string>() };
    c.liq += Number(r.peso_liquido_kg ?? 0);
    c.tempo += Number(r.tempo_min ?? 0);
    const u = r.unidade_negocio?.trim().toUpperCase();
    if (u) c.un.add(u);
    map.set(nome, c);
  }
  const top = [...map.entries()].sort((a, b) => b[1].liq - a[1].liq || ordemNatural(a[0], b[0])).slice(0, n);
  const nomes = new Set(top.map(([k]) => k));
  const hist = new Map<string, Record<string, number>>();
  for (const r of historico) {
    const nome = r.ferramenta_base?.trim() || SEM_FERRAMENTA_BASE;
    const mes = r.data_producao?.slice(0, 7);
    if (!nomes.has(nome) || !mes || !meses.includes(mes)) continue;
    const rec = hist.get(nome) ?? {};
    rec[mes] = (rec[mes] ?? 0) + Number(r.peso_liquido_kg ?? 0);
    hist.set(nome, rec);
  }
  return top.map(([ferramentaBase, c]) => {
    const unidade: ClasseUnidade =
      c.un.size === 0 ? "-" : c.un.size > 1 ? "MISTO" : c.un.has("INTERNO") ? "INTERNO" : c.un.has("EXTERNO") ? "EXTERNO" : "MISTO";
    const porMes: Record<string, number> = {};
    for (const m of meses) porMes[m] = hist.get(ferramentaBase)?.[m] ?? 0;
    return { ferramentaBase, unidade, pesoLiquido: c.liq, produtividade: c.tempo > 0 ? (c.liq * 60) / c.tempo : null, porMes };
  });
}

// ---------- Consolidated tables (sequence / month) ----------

export interface LinhaConsolidada {
  chave: string;
  apontamentos: number;
  tempoMin: number;
  pesoBruto: number;
  pesoLiquido: number;
  /** Σ líquido ÷ Σ bruto × 100. */
  eficiencia: number | null;
  /** Σ líquido × 60 ÷ Σ tempo_min (kg/h). */
  produtividade: number | null;
}

function consolidar(rows: RegistroProducao[], chaveDe: (r: RegistroProducao) => string | null): LinhaConsolidada[] {
  const map = new Map<string, LinhaConsolidada>();
  for (const r of rows) {
    const k = chaveDe(r);
    if (k == null) continue;
    const c = map.get(k) ?? { chave: k, apontamentos: 0, tempoMin: 0, pesoBruto: 0, pesoLiquido: 0, eficiencia: null, produtividade: null };
    c.apontamentos += 1;
    c.tempoMin += Number(r.tempo_min ?? 0);
    c.pesoBruto += Number(r.peso_bruto_kg ?? 0);
    c.pesoLiquido += Number(r.peso_liquido_kg ?? 0);
    map.set(k, c);
  }
  return [...map.values()].map(fecharLinha);
}

function fecharLinha(c: LinhaConsolidada): LinhaConsolidada {
  return {
    ...c,
    eficiencia: c.pesoBruto > 0 ? (c.pesoLiquido / c.pesoBruto) * 100 : null,
    produtividade: c.tempoMin > 0 ? (c.pesoLiquido * 60) / c.tempoMin : null,
  };
}

/** One line per ferramenta/sequência, heaviest net weight first. */
export function agruparPorSequencia(rows: RegistroProducao[]): LinhaConsolidada[] {
  return consolidar(rows, (r) => r.ferramenta?.trim() || "Sem sequência").sort((a, b) => b.pesoLiquido - a.pesoLiquido);
}

/** One line per month (yyyy-mm, chronological); rows without a date are skipped. */
export function historicoMensal(rows: RegistroProducao[]): LinhaConsolidada[] {
  return consolidar(rows, (r) => r.data_producao?.slice(0, 7) ?? null).sort((a, b) => a.chave.localeCompare(b.chave));
}

/** Total line: sums, with efficiency and productivity recomputed from the sums (weighted). */
export function totalConsolidado(linhas: LinhaConsolidada[]): LinhaConsolidada {
  const t = linhas.reduce(
    (a, l) => ({ ...a, apontamentos: a.apontamentos + l.apontamentos, tempoMin: a.tempoMin + l.tempoMin, pesoBruto: a.pesoBruto + l.pesoBruto, pesoLiquido: a.pesoLiquido + l.pesoLiquido }),
    { chave: "Total", apontamentos: 0, tempoMin: 0, pesoBruto: 0, pesoLiquido: 0, eficiencia: null, produtividade: null } as LinhaConsolidada,
  );
  return fecharLinha(t);
}

/** Shared screen/PDF series: volumes remain in kg; productivity is weighted independently per press/bucket. */
export function producaoComProdutividade(rows: RegistroProducao[], metrica: MetricaPeso, granularidade: Granularidade) {
  const grupos = new Map<string, RegistroProducao[]>();
  for (const r of rows) {
    if (!r.data_producao) continue;
    const chave = granularidade === "mes" ? r.data_producao.slice(0, 7) : r.data_producao;
    const grupo = grupos.get(chave) ?? [];
    grupo.push(r);
    grupos.set(chave, grupo);
  }
  return producaoPorPeriodo(rows, metrica, granularidade).map((p) => {
    const medias = produtividadePorPrensa(grupos.get(p.chave) ?? []);
    return { ...p, produtividadeP1: medias.find((x) => x.prensa === "P1")?.media ?? null,
      produtividadeP2: medias.find((x) => x.prensa === "P2")?.media ?? null };
  });
}
