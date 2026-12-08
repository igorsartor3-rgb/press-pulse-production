import type { ReactNode } from "react";
import { Clock, Factory, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FiltroCombobox, FiltroSelect } from "@/components/dashboard/FiltroControles";
import type {
  Filtros,
  FiltrosPatch,
  OpcoesFiltro,
  PrensaFiltro,
  TurnoFiltro,
} from "@/lib/extrusao";

interface DashboardHeaderProps {
  filtros: Filtros;
  periodo: { min: string | null; max: string | null };
  opcoes: OpcoesFiltro;
  onChange: (patch: FiltrosPatch) => void;
  onReset: () => void;
  /** Already formatted "DD/MM/AAAA às HH:MM", or null when unknown. */
  ultimaAtualizacao: string | null;
  acoes?: ReactNode;
}

export function DashboardHeader({
  filtros,
  periodo,
  opcoes,
  onChange,
  onReset,
  ultimaAtualizacao,
  acoes,
}: DashboardHeaderProps) {
  // With no date filter, the inputs show the full available range (the default view).
  const inicio = filtros.inicio ?? periodo.min ?? "";
  const fim = filtros.fim ?? periodo.max ?? "";
  const ativos = Object.keys(filtros).length > 0;

  return (
    <header className="border-b border-border bg-card/60 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-6 py-5 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-11 place-items-center rounded-xl bg-gradient-primary text-primary-foreground surface-glow">
            <Factory className="size-5" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              Dashboard ESAF <span className="text-muted-foreground">-</span>{" "}
              <span className="text-gradient-primary">Extrusão</span>
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-2">
                <span className="inline-block size-1.5 rounded-full bg-success animate-pulse-dot" />
                Monitoramento de produção · Alumínio
              </span>
              {ultimaAtualizacao && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-0.5 font-mono text-[11px]">
                  <Clock className="size-3 text-steel" />
                  Última atualização: <span className="text-foreground">{ultimaAtualizacao}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-inicio" className="text-xs text-muted-foreground">
              Data inicial
            </Label>
            <Input
              id="f-inicio"
              type="date"
              className="h-9 w-40 font-mono text-sm"
              value={inicio}
              min={periodo.min ?? undefined}
              max={fim || undefined}
              onChange={(e) => onChange({ inicio: e.target.value || undefined })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-fim" className="text-xs text-muted-foreground">
              Data final
            </Label>
            <Input
              id="f-fim"
              type="date"
              className="h-9 w-40 font-mono text-sm"
              value={fim}
              min={inicio || undefined}
              max={periodo.max ?? undefined}
              onChange={(e) => onChange({ fim: e.target.value || undefined })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Prensa</Label>
            <FiltroSelect
              ariaLabel="Prensa"
              allLabel="Todas"
              value={filtros.prensa}
              options={opcoes.prensa.filter((p) => p === "P1" || p === "P2")}
              onChange={(v) => onChange({ prensa: v as PrensaFiltro | undefined })}
              className="w-28"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Turno</Label>
            <FiltroSelect
              ariaLabel="Turno"
              allLabel="Todos"
              value={filtros.turno}
              options={opcoes.turno.filter((t) => t === "1" || t === "2" || t === "3")}
              format={(t) => `Turno ${t}`}
              onChange={(v) => onChange({ turno: v as TurnoFiltro | undefined })}
              className="w-28"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Liga</Label>
            <FiltroSelect
              ariaLabel="Liga"
              allLabel="Todas"
              value={filtros.liga}
              options={opcoes.liga}
              onChange={(v) => onChange({ liga: v })}
              className="w-28"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Ferramenta base</Label>
            <FiltroCombobox
              ariaLabel="Ferramenta base"
              allLabel="Todas"
              value={filtros.ferramentaBase}
              options={opcoes.ferramentaBase}
              onChange={(v) => onChange({ ferramentaBase: v })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Tipo de perfil</Label>
            <FiltroSelect
              ariaLabel="Tipo de perfil"
              allLabel="Todas"
              value={filtros.tipoPerfil}
              options={opcoes.tipoPerfil.filter((v) => v === "SOLIDO" || v === "TUBULAR")}
              format={(v) => (v === "SOLIDO" ? "Sólida" : "Tubular")}
              onChange={(v) => onChange({ tipoPerfil: v as Filtros["tipoPerfil"] })}
              className="w-32"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs text-muted-foreground">Unidade de negócio</Label>
            <FiltroSelect
              ariaLabel="Unidade de negócio"
              allLabel="Todas"
              value={filtros.unidadeNegocio}
              options={opcoes.unidadeNegocio.filter(
                (v) => v === "INTERNO" || v === "EXTERNO" || v === "MISTO",
              )}
              onChange={(v) => onChange({ unidadeNegocio: v as Filtros["unidadeNegocio"] })}
              className="w-36"
            />
          </div>
          <Button variant="outline" size="sm" className="h-9" onClick={onReset} disabled={!ativos}>
            <RotateCcw className="size-3.5" />
            Limpar
          </Button>
          {acoes}
        </div>
      </div>
    </header>
  );
}
