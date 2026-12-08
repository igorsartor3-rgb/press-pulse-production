import { useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { KpiCard } from "./KpiCard";
import {
  aplicarFiltros,
  alternarValor,
  computeKpis,
  formatDec1,
  formatKg,
  parseFiltros,
  type Filtros,
  type FiltrosPatch,
  type Kpis,
  type OpcoesFiltro,
  type RegistroProducao,
} from "@/lib/extrusao";
import { cn } from "@/lib/utils";

type Categoria = "prensa" | "tipoPerfil" | "unidadeNegocio";
type Props = ComponentProps<typeof KpiCard> & {
  campo: Exclude<keyof Kpis, "registros">;
  rows: RegistroProducao[];
  filtros: Filtros;
  opcoes: OpcoesFiltro;
  onChange: (patch: FiltrosPatch) => void;
};
const grupos: { campo: Categoria; titulo: string }[] = [
  { campo: "prensa", titulo: "Prensa" },
  { campo: "tipoPerfil", titulo: "Tipo de perfil" },
  { campo: "unidadeNegocio", titulo: "Unidade de negócio" },
];

/** Every KPI offers explicit category choices; totals never imply an arbitrary category. */
export function KpiFiltroCard({ campo, rows, filtros, opcoes, onChange, ...card }: Props) {
  const [open, setOpen] = useState(false);
  const ativo = Boolean(filtros.prensa || filtros.tipoPerfil || filtros.unidadeNegocio);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          aria-label={`Filtrar por ${card.label}`}
          aria-pressed={ativo}
          className={cn(
            "block h-auto w-full whitespace-normal p-0 text-left hover:bg-transparent [&>div]:h-full",
            ativo && "rounded-xl ring-1 ring-primary",
          )}
        >
          <KpiCard {...card} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] space-y-4">
        <h3 className="font-display text-sm font-semibold">{card.label}</h3>
        {grupos.map((g) => (
          <div key={g.campo} className="space-y-2">
            <h4 className="text-xs text-muted-foreground">{g.titulo}</h4>
            <div className="grid grid-cols-2 gap-2">
              {opcoes[g.campo]
                .filter((v) =>
                  g.campo === "prensa"
                    ? v === "P1" || v === "P2"
                    : g.campo === "tipoPerfil"
                      ? v === "SOLIDO" || v === "TUBULAR"
                      : ["INTERNO", "EXTERNO", "MISTO"].includes(v),
                )
                .map((v) => {
                  const label = v === "SOLIDO" ? "Sólida" : v === "TUBULAR" ? "Tubular" : v;
                  const valor = computeKpis(
                    aplicarFiltros(rows, parseCategoria(filtros, g.campo, v)),
                  )[campo];
                  return (
                    <Button
                      key={v}
                      variant="outline"
                      aria-pressed={filtros[g.campo] === v}
                      className={cn(
                        "h-auto flex-col items-start gap-1 whitespace-normal px-3 py-2",
                        filtros[g.campo] === v && "border-primary bg-primary/10",
                      )}
                      onClick={() => {
                        onChange({ [g.campo]: alternarValor(filtros[g.campo], v) } as FiltrosPatch);
                        setOpen(false);
                      }}
                    >
                      <span>{label}</span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {valor == null
                          ? "—"
                          : campo === "pesoBrutoTotal" || campo === "pesoLiquidoTotal"
                            ? formatKg(valor)
                            : formatDec1(valor)}{" "}
                        {card.unit}
                      </span>
                    </Button>
                  );
                })}
            </div>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
function parseCategoria(filtros: Filtros, campo: Categoria, valor: string): Filtros {
  return parseFiltros({ ...filtros, [campo]: valor });
}
