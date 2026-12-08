import {
  createFileRoute,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  BarChart3,
  Gauge,
  Layers,
  LineChart,
  PieChart,
  Scale,
  Table2,
  Timer,
  Weight,
} from "lucide-react";

import { ApontamentosTable } from "@/components/dashboard/ApontamentosTable";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { ExportarPdfDialog } from "@/components/dashboard/ExportarPdfDialog";
import { KpiFiltroCard } from "@/components/dashboard/KpiFiltroCard";
import { KpiCardSkeleton } from "@/components/dashboard/KpiCard";
import { PanelSlot } from "@/components/dashboard/PanelSlot";
import { TabelaConsolidada } from "@/components/dashboard/TabelaConsolidada";
import { EficienciaChart } from "@/components/dashboard/charts/EficienciaChart";
import { MixProducaoChart } from "@/components/dashboard/charts/MixProducaoChart";
import { ProdutividadePrensaChart } from "@/components/dashboard/charts/ProdutividadePrensaChart";
import { TurnoChart } from "@/components/dashboard/charts/TurnoChart";
import { TempoTrabalhoChart } from "@/components/dashboard/charts/TempoTrabalhoChart";
import {
  MetricaToggle,
  ProducaoDiariaChart,
} from "@/components/dashboard/charts/ProducaoDiariaChart";
import { Button } from "@/components/ui/button";
import {
  aplicarFiltros,
  computeKpis,
  formatMesAno,
  historicoMensal,
  opcoesCascata,
  formatDataHora,
  formatDateBR,
  formatDec1,
  granularidadeDe,
  formatKg,
  parseFiltros,
  type Filtros,
  type FiltrosPatch,
  type MetricaPeso,
} from "@/lib/extrusao";
import {
  periodoQueryOptions,
  producaoQueryOptions,
  ultimaAtualizacaoQueryOptions,
} from "@/lib/producao-queries";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): Filtros => parseFiltros(search),
  // Only the date range hits the database; other filters are applied in memory.
  loaderDeps: ({ search }) => ({ inicio: search.inicio, fim: search.fim }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(producaoQueryOptions(deps)),
      context.queryClient.ensureQueryData(periodoQueryOptions()),
      context.queryClient.ensureQueryData(ultimaAtualizacaoQueryOptions()),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Dashboard ESAF - Extrusão | Monitoramento de Produção" },
      {
        name: "description",
        content:
          "Painel de monitoramento da extrusão de alumínio: peso bruto, peso líquido, produtividade e eficiência da serra por prensa e turno.",
      },
      { property: "og:title", content: "Dashboard ESAF - Extrusão" },
      {
        property: "og:description",
        content: "Indicadores de produção da extrusão de alumínio por prensa, turno e período.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  pendingComponent: DashboardPending,
  errorComponent: DashboardError,
  notFoundComponent: () => (
    <div className="p-10 text-center text-muted-foreground">Nenhum dado encontrado.</div>
  ),
  component: Dashboard,
});

function useFiltroNav() {
  const navigate = useNavigate({ from: "/" });
  return {
    onChange: (patch: FiltrosPatch) =>
      navigate({ search: (prev) => parseFiltros({ ...prev, ...patch }) }),
    onReset: () => navigate({ search: {} }),
  };
}

function Dashboard() {
  const filtros = Route.useSearch();
  const { data: periodoRows } = useSuspenseQuery(producaoQueryOptions(filtros));
  const { data: periodo } = useSuspenseQuery(periodoQueryOptions());
  const { data: ultimoRegistro } = useSuspenseQuery(ultimaAtualizacaoQueryOptions());
  const ultimaAtualizacao = ultimoRegistro ? formatDataHora(ultimoRegistro) : null;
  const granularidade = granularidadeDe(filtros);
  const { onChange, onReset } = useFiltroNav();
  const rows = useMemo(() => aplicarFiltros(periodoRows, filtros), [periodoRows, filtros]);
  const opcoes = useMemo(() => opcoesCascata(periodoRows, filtros), [periodoRows, filtros]);
  const kpis = useMemo(() => computeKpis(rows), [rows]);
  const [metrica, setMetrica] = useState<MetricaPeso>("liquido");

  const periodoLabel =
    filtros.inicio || filtros.fim
      ? `${formatDateBR(filtros.inicio ?? periodo.min ?? "")} → ${formatDateBR(filtros.fim ?? periodo.max ?? "")}`
      : periodo.min && periodo.max
        ? `${formatDateBR(periodo.min)} → ${formatDateBR(periodo.max)}`
        : "Todo o período";

  return (
    <div className="min-h-screen">
      <DashboardHeader
        filtros={filtros}
        periodo={periodo}
        opcoes={opcoes}
        onChange={onChange}
        onReset={onReset}
        ultimaAtualizacao={ultimaAtualizacao}
        acoes={
          <ExportarPdfDialog
            rows={rows}
            filtros={filtros}
            periodo={{ inicio: filtros.inicio ?? periodo.min, fim: filtros.fim ?? periodo.max }}
            ultimaAtualizacao={ultimaAtualizacao}
            metrica={metrica}
          />
        }
      />

      <main className="mx-auto max-w-[1600px] space-y-6 px-6 py-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-xs text-muted-foreground">
          <span>
            Período: <span className="text-foreground">{periodoLabel}</span>
          </span>
          <span>
            Prensa: <span className="text-foreground">{filtros.prensa ?? "Todas"}</span>
          </span>
          <span>
            Turno: <span className="text-foreground">{filtros.turno ?? "Todos"}</span>
          </span>
          <span>
            Liga: <span className="text-foreground">{filtros.liga ?? "Todas"}</span>
          </span>
          <span>
            Ferramenta base: <span className="text-foreground">{filtros.ferramentaBase ?? "Todas"}</span>
          </span>
          <span>
            Tipo de perfil: <span className="text-foreground">{filtros.tipoPerfil === "SOLIDO" ? "Sólida" : filtros.tipoPerfil === "TUBULAR" ? "Tubular" : "Todas"}</span>
          </span>
          <span>
            Unidade de negócio: <span className="text-foreground">{filtros.unidadeNegocio ?? "Todas"}</span>
          </span>
          <span>
            Apontamentos: <span className="text-primary">{kpis.registros.toLocaleString("pt-BR")}</span>
          </span>
        </div>

        <section aria-label="Indicadores principais" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiFiltroCard rows={periodoRows} filtros={filtros} opcoes={opcoes} onChange={onChange}
            campo="pesoBrutoTotal" label="Peso Bruto Total"
            value={formatKg(kpis.pesoBrutoTotal)}
            unit="kg"
            icon={Weight}
          />
          <KpiFiltroCard rows={periodoRows} filtros={filtros} opcoes={opcoes} onChange={onChange}
            campo="pesoLiquidoTotal" label="Peso Líquido Total"
            value={formatKg(kpis.pesoLiquidoTotal)}
            unit="kg"
            icon={Scale}
          />
          <KpiFiltroCard rows={periodoRows} filtros={filtros} opcoes={opcoes} onChange={onChange}
            campo="produtividadeMedia" label="Produtividade Média"
            value={kpis.produtividadeMedia == null ? "—" : formatDec1(kpis.produtividadeMedia)}
            unit="kg/h"
            icon={Gauge}
          />
          <KpiFiltroCard rows={periodoRows} filtros={filtros} opcoes={opcoes} onChange={onChange}
            campo="eficienciaSerra" label="Eficiência Média Serra"
            value={kpis.eficienciaSerra == null ? "—" : formatDec1(kpis.eficienciaSerra)}
            unit="%"
            icon={Activity}
            highlight
          />
        </section>

        <div className="grid gap-4 lg:grid-cols-3">
          <PanelSlot
            title={granularidade === "mes" ? "Produção mensal por prensa" : "Produção diária por prensa"}
            description={`Peso ${metrica === "liquido" ? "líquido" : "bruto"} por ${granularidade === "mes" ? "mês" : "dia"} de apontamento (t)${granularidade === "mes" ? " · escolha uma data para ver por dia" : ""}`}
            icon={LineChart}
            className="lg:col-span-2"
            contentClassName="flex min-h-0 flex-col"
            actions={<MetricaToggle value={metrica} onChange={setMetrica} />}
          >
            <ProducaoDiariaChart rows={rows} metrica={metrica} granularidade={granularidade} filtros={filtros} onChange={onChange} />
          </PanelSlot>
          <PanelSlot
            title="Mix de produção"
            description="Tipo de perfil, ligas e unidade de negócio (peso líquido) · clique numa liga para filtrar"
            icon={Layers}
          >
            <MixProducaoChart rows={rows} filtros={filtros} onChange={onChange} />
          </PanelSlot>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <PanelSlot title="Distribuição por turno" description="Participação no peso líquido · clique para filtrar" icon={PieChart}>
            <TurnoChart rows={rows} filtros={filtros} onChange={onChange} />
          </PanelSlot>
          <PanelSlot title="Produtividade por prensa" description="Peso líquido × 60 ÷ tempo · clique para filtrar (kg/h)" icon={BarChart3}>
            <ProdutividadePrensaChart rows={rows} filtros={filtros} onChange={onChange} />
          </PanelSlot>
          <PanelSlot
            title="Eficiência ao longo do tempo"
            description={`Eficiência da serra por ${granularidade === "mes" ? "mês" : "dia"} de apontamento (%)`}
            icon={Activity}
          >
            <EficienciaChart rows={rows} granularidade={granularidade} />
          </PanelSlot>
        </div>

        <PanelSlot
          title="Tempo de trabalho (horas)"
          description={`Tempo apontado ÷ 60 por ${granularidade === "mes" ? "mês" : "dia"} e prensa · clique numa prensa para filtrar`}
          icon={Timer}
        >
          <TempoTrabalhoChart rows={rows} granularidade={granularidade} filtros={filtros} onChange={onChange} />
        </PanelSlot>

        <PanelSlot
          title="Histórico mês a mês"
          description="Respeita o período e os filtros atuais · total com eficiência e produtividade ponderadas"
          icon={CalendarDays}
          flush
        >
          <TabelaConsolidada linhas={historicoMensal(rows)} rotulo="Mês" formatarChave={formatMesAno} comBruto />
        </PanelSlot>

        <PanelSlot
          title="Apontamentos detalhados"
          description={
            filtros.ferramentaBase
              ? `Sequências e OPs da ferramenta base ${filtros.ferramentaBase} · clique nos títulos para ordenar`
              : "Agrupado por ferramenta base · clique numa ferramenta para ver sequências e OPs"
          }
          icon={Table2}
          flush
        >
          <ApontamentosTable rows={rows} filtros={filtros} opcoes={opcoes} onChange={onChange} />
        </PanelSlot>
      </main>
    </div>
  );
}

function DashboardPending() {
  return (
    <div className="min-h-screen">
      <div className="h-[92px] border-b border-border bg-card/60" />
      <main className="mx-auto max-w-[1600px] space-y-6 px-6 py-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <KpiCardSkeleton key={i} />
          ))}
        </div>
      </main>
    </div>
  );
}

function DashboardError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="grid min-h-screen place-items-center px-6">
      <div className="surface-card max-w-md p-8 text-center">
        <h1 className="font-display text-lg font-semibold text-foreground">
          Não foi possível carregar os dados
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
        <Button className="mt-6" onClick={() => router.invalidate()}>
          Tentar novamente
        </Button>
      </div>
    </div>
  );
}
