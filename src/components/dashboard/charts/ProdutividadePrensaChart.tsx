import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { alternarValor, formatDec1, produtividadePorPrensa, type Filtros, type FiltrosPatch, type RegistroProducao } from "@/lib/extrusao";
import { EmptyChart } from "./ProducaoDiariaChart";

const config = {
  P1: { label: "Prensa P1", color: "var(--chart-1)" },
  P2: { label: "Prensa P2", color: "var(--chart-2)" },
} satisfies ChartConfig;

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

export function ProdutividadePrensaChart({ rows, filtros, onChange }: { rows: RegistroProducao[]; filtros: Filtros; onChange: (p: FiltrosPatch) => void }) {
  const ativa = filtros.prensa === "P1" || filtros.prensa === "P2" ? filtros.prensa : undefined;
  const data = useMemo(() => produtividadePorPrensa(rows), [rows]);
  if (data.length === 0) return <EmptyChart />;

  const p1 = data.find((d) => d.prensa === "P1");
  const p2 = data.find((d) => d.prensa === "P2");
  const diff = p1 && p2 && p2.media > 0 ? ((p1.media - p2.media) / p2.media) * 100 : null;

  return (
    <div className="flex h-full flex-col gap-3">
      <ChartContainer config={config} className="aspect-auto h-56 w-full">
        <BarChart data={data} margin={{ top: 24, left: 4, right: 4 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="prensa" tickLine={false} axisLine={false} tickMargin={8} className="font-mono" />
          <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => compact.format(v)} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)", opacity: 0.4 }}
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(_, __, item) => {
                  const d = item.payload as (typeof data)[number];
                  return (
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-foreground">{config[d.prensa].label}</span>
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {formatDec1(d.media)} kg/h · {d.registros.toLocaleString("pt-BR")} apont.
                      </span>
                    </div>
                  );
                }}
              />
            }
          />
          <Bar
            dataKey="media"
            radius={[6, 6, 0, 0]}
            maxBarSize={72}
            className="cursor-pointer"
            onClick={(d: { prensa?: "P1" | "P2" }) => d?.prensa && onChange({ prensa: alternarValor(ativa, d.prensa) })}
          >
            {data.map((d) => (
              <Cell key={d.prensa} fill={`var(--color-${d.prensa})`} opacity={!ativa || ativa === d.prensa ? 1 : 0.35} />
            ))}
            <LabelList
              dataKey="media"
              position="top"
              className="fill-foreground font-mono"
              fontSize={12}
              formatter={(v: number) => formatDec1(v)}
            />
          </Bar>
        </BarChart>
      </ChartContainer>
      <p className="text-center font-mono text-xs text-muted-foreground">
        {diff == null ? (
          "Produtividade ponderada (kg/h) · clique numa barra para filtrar"
        ) : (
          <>
            P1 está{" "}
            <span className={diff >= 0 ? "text-primary" : "text-destructive"}>
              {formatDec1(Math.abs(diff))}% {diff >= 0 ? "acima" : "abaixo"}
            </span>{" "}
            da P2
          </>
        )}
      </p>
    </div>
  );
}
