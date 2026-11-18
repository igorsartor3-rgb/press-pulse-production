import { useMemo, useState } from "react";
import { Cell, Pie, PieChart } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { alternarValor, distribuicaoPorTurno, formatDec1, formatKg, type Filtros, type FiltrosPatch, type RegistroProducao } from "@/lib/extrusao";
import { EmptyChart } from "./ProducaoDiariaChart";
import { cn } from "@/lib/utils";

const COR_TURNO: Record<"1" | "2" | "3", string> = {
  "1": "var(--chart-1)",
  "2": "var(--chart-3)",
  "3": "var(--chart-4)",
};

export function TurnoChart({ rows, filtros, onChange }: { rows: RegistroProducao[]; filtros: Filtros; onChange: (p: FiltrosPatch) => void }) {
  const sel = filtros.turno === "1" || filtros.turno === "2" || filtros.turno === "3" ? filtros.turno : undefined;
  const clicar = (t: "1" | "2" | "3") => onChange({ turno: alternarValor(sel, t) });
  const fatias = useMemo(() => distribuicaoPorTurno(rows), [rows]);
  const [ativo, setAtivo] = useState<number | null>(null);

  if (fatias.length === 0) return <EmptyChart />;

  const total = fatias.reduce((s, x) => s + x.peso, 0);
  const destaque = ativo != null ? fatias[ativo] : null;
  const config: ChartConfig = Object.fromEntries(
    fatias.map((f) => [f.nome, { label: f.nome, color: COR_TURNO[f.turno] }]),
  );

  return (
    <div className="flex h-full flex-col items-center gap-4">
      <div className="relative size-48">
        <ChartContainer config={config} className="aspect-square size-48">
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  hideLabel
                  formatter={(_, __, item) => {
                    const f = item.payload as (typeof fatias)[number];
                    return (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-medium text-foreground">{f.nome}</span>
                        <span className="font-mono tabular-nums text-muted-foreground">
                          {formatKg(f.peso)} kg · {formatDec1(f.percentual)}%
                        </span>
                      </div>
                    );
                  }}
                />
              }
            />
            <Pie
              data={fatias}
              dataKey="peso"
              nameKey="nome"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={2}
              strokeWidth={0}
              onMouseEnter={(_, i) => setAtivo(i)}
              onMouseLeave={() => setAtivo(null)}
              onClick={(_, i) => { const f = fatias[i]; if (f) clicar(f.turno); }}
              className="cursor-pointer"
            >
              {fatias.map((f, i) => (
                <Cell key={f.turno} fill={COR_TURNO[f.turno]} opacity={ativo == null || ativo === i ? 1 : 0.35} />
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
      <ul className="grid w-full grid-cols-3 gap-2">
        {fatias.map((f, i) => (
          <li key={f.turno}>
           <button
            type="button"
            onClick={() => clicar(f.turno)}
            aria-pressed={sel === f.turno}
            onMouseEnter={() => setAtivo(i)}
            onMouseLeave={() => setAtivo(null)}
            className={cn(
              "w-full rounded-md border px-2.5 py-2 text-left transition-colors",
              sel === f.turno ? "border-primary" : "border-border",
              ativo === i ? "bg-secondary" : "bg-secondary/40",
            )}
          >
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-2 rounded-sm" style={{ background: COR_TURNO[f.turno] }} />
              {f.nome}
            </div>
            <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
              {formatDec1(f.percentual)}%
            </div>
            <div className="font-mono text-[11px] tabular-nums text-muted-foreground">{formatKg(f.peso)} kg</div>
           </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
