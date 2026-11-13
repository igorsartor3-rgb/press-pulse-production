import { useMemo } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import {
  computeKpis,
  eficienciaDiaria,
  formatDateBR,
  formatDec1,
  formatKg,
  type RegistroProducao,
} from "@/lib/extrusao";
import { EmptyChart } from "./ProducaoDiariaChart";

const config = {
  eficiencia: { label: "Eficiência", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function EficienciaChart({ rows }: { rows: RegistroProducao[] }) {
  const data = useMemo(() => eficienciaDiaria(rows), [rows]);
  const media = useMemo(() => computeKpis(rows).eficienciaSerra, [rows]);
  const valores = data.map((d) => d.eficiencia).filter((v): v is number => v != null);
  if (valores.length === 0) return <EmptyChart />;

  const min = Math.max(0, Math.floor(Math.min(...valores) - 2));
  const max = Math.min(100, Math.ceil(Math.max(...valores) + 2));

  return (
    <div className="flex h-full flex-col gap-3">
      <ChartContainer config={config} className="aspect-auto h-56 w-full">
        <LineChart data={data} margin={{ top: 8, left: 4, right: 12 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis
            dataKey="data"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={20}
            tickFormatter={(v: string) => formatDateBR(v).slice(0, 5)}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            domain={[min, max]}
            tickFormatter={(v: number) => `${v}%`}
          />
          {media != null && (
            <ReferenceLine
              y={media}
              stroke="var(--muted-foreground)"
              strokeDasharray="4 4"
              label={{
                value: `média ${formatDec1(media)}%`,
                position: "insideBottomRight",
                fill: "var(--muted-foreground)",
                fontSize: 10,
              }}
            />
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
                      <span className="font-medium text-foreground">{formatDateBR(d.data)}</span>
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
            dot={data.length <= 31 ? { r: 2.5 } : false}
            activeDot={{ r: 4 }}
            connectNulls
          />
        </LineChart>
      </ChartContainer>
      <p className="text-center font-mono text-xs text-muted-foreground">
        Peso líquido ÷ peso bruto por dia · linha tracejada = média do período
      </p>
    </div>
  );
}
