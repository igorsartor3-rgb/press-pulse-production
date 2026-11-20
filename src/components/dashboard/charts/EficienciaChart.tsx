import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import {
  computeKpis,
  eficienciaPorPeriodo,
  formatDec1,
  formatKg,
  rotuloPeriodo,
  type Granularidade,
  type RegistroProducao,
} from "@/lib/extrusao";
import { EmptyChart } from "./ProducaoDiariaChart";

const config = {
  eficiencia: { label: "Eficiência", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** Saw efficiency per month in the overview, per day once a date filter is set. */
export function EficienciaChart({ rows, granularidade }: { rows: RegistroProducao[]; granularidade: Granularidade }) {
  const data = useMemo(() => eficienciaPorPeriodo(rows, granularidade), [rows, granularidade]);
  const media = useMemo(() => computeKpis(rows).eficienciaSerra, [rows]);
  const valores = data.map((d) => d.eficiencia).filter((v): v is number => v != null);
  if (valores.length === 0) return <EmptyChart />;

  const min = Math.max(0, Math.floor(Math.min(...valores) - 2));
  const max = Math.min(100, Math.ceil(Math.max(...valores) + 2));
  const comPontos = granularidade === "mes" || data.length <= 31;

  return (
    <div className="flex h-full flex-col gap-3">
      <ChartContainer config={config} className="aspect-auto h-56 w-full">
        <LineChart data={data} margin={{ top: 8, left: 4, right: 12 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="chave"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={granularidade === "mes" ? 4 : 20}
            tickFormatter={(v: string) => rotuloPeriodo(v, granularidade, true)}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            domain={[min, max]}
            tickFormatter={(v: number) => `${v}%`}
          />
          {media != null && (
            <ReferenceLine y={media} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
          )}
          <ChartTooltip
            cursor={{ strokeDasharray: "4 4" }}
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(_, __, item) => {
                  const d = item.payload as (typeof data)[number];
                  return (
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">{rotuloPeriodo(d.chave, granularidade)}</span>
                      <span className="font-mono tabular-nums text-foreground">
                        {d.eficiencia == null ? "—" : `${formatDec1(d.eficiencia)}%`}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                        {formatKg(d.pesoLiquido)} / {formatKg(d.pesoBruto)} kg
                      </span>
                    </div>
                  );
                }}
              />
            }
          />
          <Line
            dataKey="eficiencia"
            type="monotone"
            stroke="var(--color-eficiencia)"
            strokeWidth={2}
            dot={comPontos ? { r: granularidade === "mes" ? 3.5 : 2.5 } : false}
            activeDot={{ r: 4.5 }}
            connectNulls
          />
        </LineChart>
      </ChartContainer>
      <p className="text-center font-mono text-xs text-muted-foreground">
        {media != null ? `Média do período: ${formatDec1(media)}% (linha tracejada)` : "Peso líquido ÷ peso bruto"}
      </p>
    </div>
  );
}
