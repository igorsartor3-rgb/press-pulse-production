import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FiltroCombobox, FiltroSelect } from "@/components/dashboard/FiltroControles";
import { PerfilImagem } from "@/components/dashboard/PerfilImagem";
import { TabelaConsolidada } from "@/components/dashboard/TabelaConsolidada";
import {
  agruparPorFerramentaBase,
  agruparPorSequencia,
  buscarApontamentos,
  ordenarFerramentasBase,
  SEM_FERRAMENTA_BASE,
  type ColunaFerramentaBase,
  formatDateBR,
  formatDec1,
  formatKg,
  ordenarApontamentos,
  type ColunaApontamento,
  type DirecaoOrdem,
  type Filtros,
  type FiltrosPatch,
  type OpcoesFiltro,
  type PrensaFiltro,
  type RegistroProducao,
  type TurnoFiltro,
  alternarValor,
} from "@/lib/extrusao";
import { cn } from "@/lib/utils";

const TAMANHOS = [25, 50, 100];
const vazio = <span className="text-muted-foreground/60">—</span>;

interface Coluna<K extends string> {
  key: K;
  label: string;
  numeric?: boolean;
}

const COLUNAS_DETALHE: Coluna<ColunaApontamento>[] = [
  { key: "produto", label: "Produto" },
  { key: "ferramenta", label: "Ferramenta (sequência)" },
  { key: "op", label: "OP" },
  { key: "data", label: "Data" },
  { key: "fusao", label: "Fusão" },
  { key: "tempo_min", label: "Tempo (min)", numeric: true },
  { key: "peso_liquido_kg", label: "Peso Líquido (kg)", numeric: true },
  { key: "prod_serra_kgh", label: "Prod. Serra (Kg/h)", numeric: true },
];

const COLUNAS_BASE: Coluna<ColunaFerramentaBase>[] = [
  { key: "ferramentaBase", label: "Ferramenta base" },
  { key: "corridas", label: "Corridas", numeric: true },
  { key: "pesoBruto", label: "Peso Bruto (kg)", numeric: true },
  { key: "pesoLiquido", label: "Peso Líquido (kg)", numeric: true },
  { key: "tempoMin", label: "Tempo total (min)", numeric: true },
  { key: "produtividade", label: "Produtividade (Kg/h)", numeric: true },
];

interface Props {
  rows: RegistroProducao[];
  filtros: Filtros;
  opcoes: OpcoesFiltro;
  onChange: (patch: FiltrosPatch) => void;
}

/**
 * Overview: one line per ferramenta base (sequences summed). Once a ferramenta base is
 * selected (filter or click), shows its individual apontamentos with sequence and OP.
 */
export function ApontamentosTable({ rows, filtros, opcoes, onChange }: Props) {
  const [busca, setBusca] = useState("");
  const encontrados = useMemo(() => buscarApontamentos(rows, busca), [rows, busca]);
  const detalhe = Boolean(filtros.ferramentaBase);

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Busca rápida: OP, ferramenta base, sequência, produto, data ou fusão"
            aria-label="Busca rápida"
            className="h-9 pl-9 text-sm"
          />
        </div>
        <FiltroSelect
          ariaLabel="Prensa da tabela"
          allLabel="Todas as prensas"
          value={filtros.prensa}
          options={opcoes.prensa.filter((p) => p === "P1" || p === "P2")}
          onChange={(v) => onChange({ prensa: v as PrensaFiltro | undefined })}
          className="w-40"
        />
        <FiltroSelect
          ariaLabel="Liga da tabela"
          allLabel="Todas as ligas"
          value={filtros.liga}
          options={opcoes.liga}
          format={(l) => `Liga ${l}`}
          onChange={(v) => onChange({ liga: v })}
          className="w-36"
        />
        <FiltroCombobox
          ariaLabel="Ferramenta base da tabela"
          allLabel="Todas as ferramentas base"
          value={filtros.ferramentaBase}
          options={opcoes.ferramentaBase}
          onChange={(v) => onChange({ ferramentaBase: v })}
          className="w-56"
        />
      </div>

      {detalhe ? (
        <TabelaDetalhada rows={encontrados} total={rows.length} busca={busca} filtros={filtros} onChange={onChange} />
      ) : (
        <TabelaAgrupada rows={encontrados} busca={busca} onSelecionar={(base) => onChange({ ferramentaBase: base })} />
      )}
    </div>
  );
}

// ---------- Overview grouped by ferramenta base ----------

function TabelaAgrupada({ rows, busca, onSelecionar }: { rows: RegistroProducao[]; busca: string; onSelecionar: (base: string) => void }) {
  const [ordem, setOrdem] = useState<{ coluna: ColunaFerramentaBase; dir: DirecaoOrdem }>({ coluna: "pesoLiquido", dir: "desc" });
  const linhas = useMemo(() => ordenarFerramentasBase(agruparPorFerramentaBase(rows), ordem.coluna, ordem.dir), [rows, ordem]);
  const pag = usePaginacao(linhas.length, [rows, busca, ordem]);
  const pageRows = linhas.slice(pag.inicio, pag.inicio + pag.tamanho);

  return (
    <>
      <Table>
        <Cabecalho colunas={COLUNAS_BASE} ordem={ordem} onOrdenar={(c, n) => setOrdem((o) => proximaOrdem(o, c, n))} />
        <TableBody>
          {pageRows.length === 0 ? (
            <SemLinhas colSpan={COLUNAS_BASE.length} />
          ) : (
            pageRows.map((l) => {
              const clicavel = l.ferramentaBase !== SEM_FERRAMENTA_BASE;
              return (
                <TableRow
                  key={l.ferramentaBase}
                  onClick={clicavel ? () => onSelecionar(l.ferramentaBase) : undefined}
                  className={cn(clicavel && "cursor-pointer")}
                >
                  <TableCell className="px-5 py-2.5 font-mono text-xs text-foreground">
                    {clicavel ? (
                      <button
                        type="button"
                        title="Ver sequências e OPs desta ferramenta"
                        className="inline-flex items-center gap-2 text-left font-medium hover:text-primary"
                      >
                        <PerfilImagem ferramentaBase={l.ferramentaBase} />
                        <span>{l.ferramentaBase}</span>
                        <ChevronRight className="size-3 text-muted-foreground" />
                      </button>
                    ) : (
                      <span className="text-muted-foreground">{l.ferramentaBase}</span>
                    )}
                  </TableCell>
                  <TableCell className="px-5 py-2.5 text-right font-mono text-xs">{l.corridas.toLocaleString("pt-BR")}</TableCell>
                  <TableCell className="px-5 py-2.5 text-right font-mono text-xs">{formatKg(l.pesoBruto)}</TableCell>
                  <TableCell className="px-5 py-2.5 text-right font-mono text-xs text-foreground">{formatKg(l.pesoLiquido)}</TableCell>
                  <TableCell className="px-5 py-2.5 text-right font-mono text-xs">{formatKg(l.tempoMin)}</TableCell>
                  <TableCell className="px-5 py-2.5 text-right font-mono text-xs text-primary">
                    {l.produtividade == null ? vazio : formatDec1(l.produtividade)}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
      <Rodape pag={pag} total={linhas.length} unidade="ferramentas base" extra={busca ? `(${rows.length.toLocaleString("pt-BR")} apontamentos na busca)` : undefined} />
    </>
  );
}

// ---------- Detail for one ferramenta base ----------

function TabelaDetalhada({
  rows,
  total,
  busca,
  filtros,
  onChange,
}: {
  rows: RegistroProducao[];
  total: number;
  busca: string;
  filtros: Filtros;
  onChange: (patch: FiltrosPatch) => void;
}) {
  const [ordem, setOrdem] = useState<{ coluna: ColunaApontamento; dir: DirecaoOrdem }>({ coluna: "data", dir: "desc" });
  const visiveis = useMemo(() => ordenarApontamentos(rows, ordem.coluna, ordem.dir), [rows, ordem]);
  const pag = usePaginacao(visiveis.length, [rows, busca, ordem]);
  const pageRows = visiveis.slice(pag.inicio, pag.inicio + pag.tamanho);
  const sequencias = useMemo(() => new Set(rows.map((r) => r.ferramenta?.trim()).filter(Boolean)).size, [rows]);
  const consolidado = useMemo(() => agruparPorSequencia(rows), [rows]);
  const ops = useMemo(() => new Set(rows.map((r) => r.op?.trim()).filter(Boolean)).size, [rows]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/30 px-5 py-2.5 text-xs">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-muted-foreground">
          <PerfilImagem ferramentaBase={filtros.ferramentaBase} />
          <span>
            Ferramenta base <span className="font-semibold text-primary">{filtros.ferramentaBase}</span> ·{" "}
            {rows.length.toLocaleString("pt-BR")} corridas · {sequencias.toLocaleString("pt-BR")} sequências ·{" "}
            {ops.toLocaleString("pt-BR")} OPs
          </span>
        </span>
        <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => onChange({ ferramentaBase: undefined })}>
          <ArrowLeft className="size-3.5" />
          Voltar para todas as ferramentas base
        </Button>
      </div>
      <div className="border-b border-border">
        <p className="px-5 pt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Consolidado por ferramenta / sequência</p>
        <TabelaConsolidada linhas={consolidado} rotulo="Ferramenta / sequência" />
      </div>
      <Table>
        <Cabecalho colunas={COLUNAS_DETALHE} ordem={ordem} onOrdenar={(c, n) => setOrdem((o) => proximaOrdem(o, c, n, c === "data"))} />
        <TableBody>
          {pageRows.length === 0 ? (
            <SemLinhas colSpan={COLUNAS_DETALHE.length} />
          ) : (
            pageRows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="max-w-[24rem] px-5 py-2.5 text-sm text-foreground">
                  <div className="truncate" title={r.produto ?? undefined}>{r.produto ?? vazio}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {(r.prensa_id === "P1" || r.prensa_id === "P2") && (
                      <Badge ativo={filtros.prensa === r.prensa_id} titulo="Filtrar prensa" onClick={() => onChange({ prensa: alternarValor(filtros.prensa, r.prensa_id as PrensaFiltro) })}>
                        {r.prensa_id}
                      </Badge>
                    )}
                    {(r.turno === "1" || r.turno === "2" || r.turno === "3") && (
                      <Badge ativo={filtros.turno === r.turno} titulo="Filtrar turno" onClick={() => onChange({ turno: alternarValor(filtros.turno, r.turno as TurnoFiltro) })}>
                        T{r.turno}
                      </Badge>
                    )}
                    {r.liga?.trim() && (
                      <Badge ativo={filtros.liga === r.liga.trim()} titulo="Filtrar liga" onClick={() => onChange({ liga: alternarValor(filtros.liga, r.liga!.trim()) })}>
                        {r.liga.trim()}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="px-5 py-2.5 font-mono text-xs">{r.ferramenta ?? vazio}</TableCell>
                <TableCell className="px-5 py-2.5 font-mono text-xs text-foreground">{r.op?.trim() || vazio}</TableCell>
                <TableCell className="px-5 py-2.5 font-mono text-xs">
                  {r.data_producao ? formatDateBR(r.data_producao) : (r.data_apontamento ?? vazio)}
                </TableCell>
                <TableCell className="px-5 py-2.5 font-mono text-xs">{r.fusao ?? vazio}</TableCell>
                <TableCell className="px-5 py-2.5 text-right font-mono text-xs">
                  {r.tempo_min == null ? vazio : formatKg(Number(r.tempo_min))}
                </TableCell>
                <TableCell className="px-5 py-2.5 text-right font-mono text-xs text-foreground">
                  {r.peso_liquido_kg == null ? vazio : formatDec1(Number(r.peso_liquido_kg))}
                </TableCell>
                <TableCell className="px-5 py-2.5 text-right font-mono text-xs">
                  {r.prod_serra_kgh == null ? vazio : formatDec1(Number(r.prod_serra_kgh))}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Rodape
        pag={pag}
        total={visiveis.length}
        unidade="apontamentos"
        extra={busca && visiveis.length !== total ? `(de ${total.toLocaleString("pt-BR")} filtrados)` : undefined}
      />
    </>
  );
}

// ---------- Shared pieces ----------

function proximaOrdem<K extends string>(o: { coluna: K; dir: DirecaoOrdem }, coluna: K, numeric?: boolean, descPadrao?: boolean) {
  return o.coluna === coluna
    ? { coluna, dir: (o.dir === "asc" ? "desc" : "asc") as DirecaoOrdem }
    : { coluna, dir: (numeric || descPadrao ? "desc" : "asc") as DirecaoOrdem };
}

function Cabecalho<K extends string>({
  colunas,
  ordem,
  onOrdenar,
}: {
  colunas: Coluna<K>[];
  ordem: { coluna: K; dir: DirecaoOrdem };
  onOrdenar: (coluna: K, numeric?: boolean) => void;
}) {
  return (
    <TableHeader>
      <TableRow className="hover:bg-transparent">
        {colunas.map((c) => {
          const ativa = ordem.coluna === c.key;
          const Icone = !ativa ? ArrowUpDown : ordem.dir === "asc" ? ArrowUp : ArrowDown;
          return (
            <TableHead
              key={c.key}
              aria-sort={ativa ? (ordem.dir === "asc" ? "ascending" : "descending") : "none"}
              className={cn("h-10 px-5", c.numeric && "text-right")}
            >
              <button
                type="button"
                onClick={() => onOrdenar(c.key, c.numeric)}
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide transition-colors hover:text-foreground",
                  ativa ? "text-primary" : "text-muted-foreground",
                  c.numeric && "flex-row-reverse",
                )}
              >
                {c.label}
                <Icone className={cn("size-3", !ativa && "opacity-40")} />
              </button>
            </TableHead>
          );
        })}
      </TableRow>
    </TableHeader>
  );
}

function SemLinhas({ colSpan }: { colSpan: number }) {
  return (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={colSpan} className="h-32 text-center text-sm text-muted-foreground">
        Nenhum apontamento para os filtros e a busca atuais.
      </TableCell>
    </TableRow>
  );
}

type Paginacao = ReturnType<typeof usePaginacao>;

function usePaginacao(total: number, deps: unknown[]) {
  const [pagina, setPagina] = useState(1);
  const [tamanho, setTamanho] = useState(25);
  // Back to the first page whenever the data set, search or sort changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPagina(1), [...deps, tamanho]);
  const totalPaginas = Math.max(1, Math.ceil(total / tamanho));
  const atual = Math.min(pagina, totalPaginas);
  return { atual, totalPaginas, tamanho, setTamanho, setPagina, inicio: (atual - 1) * tamanho };
}

function Rodape({ pag, total, unidade, extra }: { pag: Paginacao; total: number; unidade: string; extra?: string | undefined }) {
  const { atual, totalPaginas, tamanho, setTamanho, setPagina, inicio } = pag;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted-foreground">
      <span className="font-mono">
        {total === 0
          ? `0 ${unidade}`
          : `${(inicio + 1).toLocaleString("pt-BR")}–${Math.min(inicio + tamanho, total).toLocaleString("pt-BR")} de ${total.toLocaleString("pt-BR")} ${unidade}`}
        {extra && ` ${extra}`}
      </span>
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span>Linhas</span>
          <Select value={String(tamanho)} onValueChange={(v) => setTamanho(Number(v))}>
            <SelectTrigger className="h-8 w-20" aria-label="Linhas por página">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TAMANHOS.map((t) => (
                <SelectItem key={t} value={String(t)}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <span className="font-mono">
          Página {atual} de {totalPaginas}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="size-8" aria-label="Primeira página" disabled={atual === 1} onClick={() => setPagina(1)}>
            <ChevronsLeft className="size-3.5" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Página anterior" disabled={atual === 1} onClick={() => setPagina(atual - 1)}>
            <ChevronLeft className="size-3.5" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Próxima página" disabled={atual === totalPaginas} onClick={() => setPagina(atual + 1)}>
            <ChevronRight className="size-3.5" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" aria-label="Última página" disabled={atual === totalPaginas} onClick={() => setPagina(totalPaginas)}>
            <ChevronsRight className="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function Badge({ ativo, titulo, onClick, children }: { ativo: boolean; titulo: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={ativo ? "Clique para limpar o filtro" : titulo}
      aria-pressed={ativo}
      onClick={onClick}
      className={cn(
        "rounded border px-1.5 py-px font-mono text-[10px] leading-4 transition-colors",
        ativo ? "border-primary bg-primary/15 text-primary" : "border-border bg-secondary/60 text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
