import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, LabelList, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { alternarValor, distribuicaoPor, formatDec1, formatKg, type Filtros, type FiltrosPatch, type RegistroProducao } from "@/lib/extrusao";
import { EmptyChart } from "./ProducaoDiariaChart";
import { cn } from "@/lib/utils";

const CORES: string[] = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];

const cor = (i: number): string => CORES[i % CORES.length] ?? "var(--chart-1)";

function TooltipLinha({ nome, peso, percentual }: { nome: string; peso: number; percentual: number }) {
  return (
    <div className="flex w-full flex-col gap-0.5">
      <span className="font-medium text-foreground">{nome}</span>
      <span className="font-mono tabular-nums text-muted-foreground">
        {formatKg(peso)} kg · {formatDec1(percentual)}%
      </span>
    </div>
  );
}

export function MixProducaoChart({ rows, filtros, onChange }: { rows: RegistroProducao[]; filtros: Filtros; onChange: (p: FiltrosPatch) => void }) {
  const clicarLiga = (nome?: string) => {
    if (nome && nome !== "Outras" && nome !== "Não informado") onChange({ liga: alternarValor(filtros.liga, nome) });
  };
  const perfis = useMemo(() => distribuicaoPor(rows, "tipo_perfil"), [rows]);
  const ligas = useMemo(() => distribuicaoPor(rows, "liga", 5), [rows]);
  const unidades = useMemo(() => distribuicaoPor(rows, "unidade_negocio"), [rows]);
  const [ativo, setAtivo] = useState<number | null>(null);

  if (rows.length === 0) return <EmptyChart />;

  const total = perfis.reduce((s, x) => s + x.peso, 0);
  const destaque = ativo != null ? perfis[ativo] : null;

  const perfilConfig: ChartConfig = Object.fromEntries(
    perfis.map((p, i) => [p.nome, { label: p.nome, color: cor(i) }]),
  );
  const ligaConfig = { peso: { label: "Peso líquido", color: "var(--chart-2)" } } satisfies ChartConfig;

  return (
    <div className="flex h-full flex-col gap-6">
      <div>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Tipo de perfil
        </h3>
        <div className="flex items-center gap-4">
          <div className="relative size-40 shrink-0">
            <ChartContainer config={perfilConfig} className="aspect-square size-40">
              <PieChart>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      hideLabel
                      formatter={(_, __, item) => {
                        const p = item.payload as (typeof perfis)[number];
                        return <TooltipLinha {...p} />;
                      }}
                    />
                  }
                />
                <Pie
                  data={perfis}
                  dataKey="peso"
                  nameKey="nome"
                  innerRadius={50}
                  outerRadius={72}
                  paddingAngle={2}
                  strokeWidth={0}
                  onMouseEnter={(_, i) => setAtivo(i)}
                  onMouseLeave={() => setAtivo(null)}
                >
                  {perfis.map((p, i) => (
                    <Cell
                      key={p.nome}
                      fill={cor(i)}
                      opacity={ativo == null || ativo === i ? 1 : 0.35}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="font-mono text-lg font-semibold tabular-nums text-foreground">
                  {destaque ? `${formatDec1(destaque.percentual)}%` : `${formatDec1(total / 1000)} t`}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {destaque ? destaque.nome : "kg líquido"}
                </div>
              </div>
            </div>
          </div>
          <ul className="flex-1 space-y-2">
            {perfis.map((p, i) => (
              <li
                key={p.nome}
                onMouseEnter={() => setAtivo(i)}
                onMouseLeave={() => setAtivo(null)}
                className={cn(
                  "rounded-md border border-border px-3 py-2 transition-colors",
                  ativo === i ? "bg-secondary" : "bg-secondary/40",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm text-foreground">
                    <span className="size-2.5 rounded-sm" style={{ background: cor(i) }} />
                    {p.nome}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                    {formatDec1(p.percentual)}%
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                  {formatKg(p.peso)} kg · {p.registros.toLocaleString("pt-BR")} apont.
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Principais ligas
        </h3>
        <ChartContainer config={ligaConfig} className="aspect-auto w-full" style={{ height: ligas.length * 40 + 8 }}>
          <BarChart data={ligas} layout="vertical" margin={{ left: 0, right: 56, top: 0, bottom: 0 }}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="nome"
              tickLine={false}
              axisLine={false}
              width={64}
              className="cursor-pointer font-mono"
              onClick={(t: { value?: string }) => clicarLiga(t?.value)}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)", opacity: 0.4 }}
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(_, __, item) => <TooltipLinha {...(item.payload as (typeof ligas)[number])} />}
                />
              }
            />
            <Bar dataKey="peso" radius={4} barSize={22} className="cursor-pointer" onClick={(d: { nome?: string }) => clicarLiga(d?.nome)}>
              {ligas.map((l, i) => (
                <Cell key={l.nome} fill={cor(i + 1)} opacity={!filtros.liga || filtros.liga === l.nome ? 1 : 0.35} />
              ))}
              <LabelList
                dataKey="percentual"
                position="right"
                className="fill-foreground font-mono"
                fontSize={11}
                formatter={(v: number) => `${formatDec1(v)}%`}
              />
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Unidade de negócio
        </h3>
        <div
          className="flex h-3 w-full overflow-hidden rounded-full bg-secondary"
          role="img"
          aria-label={unidades.map((u) => `${u.nome} ${formatDec1(u.percentual)}%`).join(", ")}
        >
          {unidades.map((u, i) => (
            <div
              key={u.nome}
              title={`${u.nome}: ${formatDec1(u.percentual)}%`}
              style={{ width: `${u.percentual}%`, background: cor(i + 2) }}
            />
          ))}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {unidades.map((u, i) => (
            <li key={u.nome} className="rounded-md border border-border bg-secondary/40 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm text-foreground">
                  <span className="size-2.5 rounded-sm" style={{ background: cor(i + 2) }} />
                  {u.nome}
                </span>
                <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {formatDec1(u.percentual)}%
                </span>
              </div>
              <div className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                {formatKg(u.peso)} kg
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
