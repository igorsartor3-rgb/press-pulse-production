import { Factory, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Filtros, FiltrosPatch, PrensaFiltro, TurnoFiltro } from "@/lib/extrusao";

interface DashboardHeaderProps {
  filtros: Filtros;
  periodo: { min: string | null; max: string | null };
  onChange: (patch: FiltrosPatch) => void;
  onReset: () => void;
}

export function DashboardHeader({ filtros, periodo, onChange, onReset }: DashboardHeaderProps) {
  return (
    <header className="border-b border-border bg-card/60 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-5 px-6 py-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-11 place-items-center rounded-xl bg-gradient-primary text-primary-foreground surface-glow">
            <Factory className="size-5" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              Dashboard ESAF <span className="text-muted-foreground">-</span>{" "}
              <span className="text-gradient-primary">Extrusão</span>
            </h1>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="inline-block size-1.5 rounded-full bg-success animate-pulse-dot" />
              Monitoramento de produção · Alumínio
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="f-inicio" className="text-xs text-muted-foreground">Data inicial</Label>
            <Input
              id="f-inicio"
              type="date"
              className="h-9 w-40 font-mono text-sm"
              value={filtros.inicio ?? ""}
              min={periodo.min ?? undefined}
              max={filtros.fim ?? periodo.max ?? undefined}
              onChange={(e) => onChange({ inicio: e.target.value || undefined })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="f-fim" className="text-xs text-muted-foreground">Data final</Label>
            <Input
              id="f-fim"
              type="date"
              className="h-9 w-40 font-mono text-sm"
              value={filtros.fim ?? ""}
              min={filtros.inicio ?? periodo.min ?? undefined}
              max={periodo.max ?? undefined}
              onChange={(e) => onChange({ fim: e.target.value || undefined })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Prensa</Label>
            <Select
              value={filtros.prensa ?? "todas"}
              onValueChange={(v) => onChange({ prensa: v === "todas" ? undefined : (v as PrensaFiltro) })}
            >
              <SelectTrigger className="h-9 w-32" aria-label="Prensa">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                <SelectItem value="P1">P1</SelectItem>
                <SelectItem value="P2">P2</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Turno</Label>
            <Select
              value={filtros.turno ?? "todos"}
              onValueChange={(v) => onChange({ turno: v === "todos" ? undefined : (v as TurnoFiltro) })}
            >
              <SelectTrigger className="h-9 w-32" aria-label="Turno">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="1">Turno 1</SelectItem>
                <SelectItem value="2">Turno 2</SelectItem>
                <SelectItem value="3">Turno 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" size="sm" className="h-9" onClick={onReset}>
            <RotateCcw className="size-3.5" />
            Limpar
          </Button>
        </div>
      </div>
    </header>
  );
}
