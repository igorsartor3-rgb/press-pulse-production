import { useMemo } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  alternarValor,
  formatKg,
  producaoPorPeriodo,
  type Filtros,
  type FiltrosPatch,
  rotuloPeriodo,
  type Granularidade,
  type MetricaPeso,
  type RegistroProducao,
} from "@/lib/extrusao";
import { cn } from "@/lib/utils";

const config = {
  P1: { label: "Prensa P1", color: "var(--chart-1)" },
  P2: { label: "Prensa P2", color: "var(--chart-2)" },
} satisfies ChartConfig;

type Serie = keyof typeof config;

const compactKg = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });


export function MetricaToggle({ value, onChange }: { value: MetricaPeso; onChange: (v: MetricaPeso) => void }) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      value={value}
      onValueChange={(v) => v && onChange(v as MetricaPeso)}
      aria-label="Métrica de peso"
    >
      <ToggleGroupItem value="liquido" className="h-7 px-2.5 text-xs">Líquido</ToggleGroupItem>
      <ToggleGroupItem value="bruto" className="h-7 px-2.5 text-xs">Bruto</ToggleGroupItem>
    </ToggleGroup>
  );
}

interface Props {
  rows: RegistroProducao[];
  metrica: MetricaPeso;
  granularidade: Granularidade;
  filtros: Filtros;
  onChange: (p: FiltrosPatch) => void;
}

/** Production per press: monthly bars in the overview, daily area once a date filter is set. */
export function ProducaoDiariaChart({ rows, metrica, granularidade, filtros, onChange }: Props) {
  const prensaSel = filtros.prensa === "P1" || filtros.prensa === "P2" ? filtros.prensa : undefined;
  const data = useMemo(() => producaoPorPeriodo(rows, metrica, granularidade), [rows, metrica, granularidade]);
  const presentes = useMemo(
    () => (["P1", "P2"] as Serie[]).filter((s) => data.some((d) => d[s] > 0)),
    [data],
  );
  const toggle = (s: Serie) => onChange({ prensa: alternarValor(prensaSel, s) });

  if (data.length === 0) {
    return <EmptyChart />;
  }

  const totais = { P1: 0, P2: 0 };
  for (const d of data) {
    totais.P1 += d.P1;
    totais.P2 += d.P2;
  }

  // Recharts reads axis/tooltip config from direct children, so these are elements, not components.
  const eixoX = (
    <XAxis
      dataKey="chave"
      tickLine={false}
      axisLine={false}
      tickMargin={8}
      minTickGap={granularidade === "mes" ? 4 : 24}
      tickFormatter={(v: string) => rotuloPeriodo(v, granularidade, true)}
    />
  );
  const eixoY = (
    <YAxis tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => compactKg.format(v)} />
  );
  const tooltip = (
    <ChartTooltip
      cursor={granularidade === "mes" ? { fill: "var(--muted)", opacity: 0.4 } : { strokeDasharray: "4 4" }}
      content={
        <ChartTooltipContent
          indicator="dot"
          labelFormatter={(_, payload) => {
            const d = payload?.[0]?.payload as { chave?: string } | undefined;
            return d?.chave ? rotuloPeriodo(d.chave, granularidade) : "";
          }}
          formatter={(value, name) => (
            <div className="flex w-full items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ background: `var(--color-${String(name)})` }} />
                {config[name as Serie]?.label ?? name}
              </span>
              <span className="font-mono font-medium tabular-nums text-foreground">
                {formatKg(Number(value))} kg
              </span>
            </div>
          )}
        />
      }
    />
  );

  return (
    <div className="flex h-full min-h-80 flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {presentes.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => toggle(s)}
            aria-pressed={prensaSel === s}
            title="Clique para filtrar esta prensa"
            className={cn(
              "flex items-center gap-2 rounded-md border bg-secondary/50 px-3 py-1.5 text-left transition-colors hover:bg-secondary",
              prensaSel === s ? "border-primary" : "border-border",
            )}
          >
            <span className="size-2.5 rounded-sm" style={{ background: config[s].color }} />
            <span className="text-xs text-muted-foreground">{config[s].label}</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
              {formatKg(totais[s])} kg
            </span>
          </button>
        ))}
      </div>
      <ChartContainer config={config} className="aspect-auto min-h-72 w-full flex-1">
        {granularidade === "mes" ? (
          <BarChart data={data} margin={{ left: 4, right: 12, top: 8 }} barGap={4}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            {eixoX}
            {eixoY}
            {tooltip}
            {presentes.map((s) => (
              <Bar
                key={s}
                dataKey={s}
                fill={`var(--color-${s})`}
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
                className="cursor-pointer"
                onClick={() => toggle(s)}
              />
            ))}
          </BarChart>
        ) : (
          <AreaChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
            <defs>
              {presentes.map((s) => (
                <linearGradient key={s} id={`fill-${s}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={`var(--color-${s})`} stopOpacity={0.45} />
                  <stop offset="95%" stopColor={`var(--color-${s})`} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            {eixoX}
            {eixoY}
            {tooltip}
            {presentes.map((s) => (
              <Area
                key={s}
                dataKey={s}
                type="monotone"
                stroke={`var(--color-${s})`}
                strokeWidth={2}
                fill={`url(#fill-${s})`}
                className="cursor-pointer"
                onClick={() => toggle(s)}
                activeDot={{ r: 4 }}
              />
            ))}
          </AreaChart>
        )}
      </ChartContainer>
    </div>
  );
}

export function EmptyChart() {
  return (
    <div className="grid-blueprint grid h-full min-h-48 place-items-center rounded-lg border border-dashed border-border">
      <span className="rounded-md bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
        Sem apontamentos para os filtros selecionados
      </span>
    </div>
  );
}
