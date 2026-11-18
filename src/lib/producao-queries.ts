import { queryOptions } from "@tanstack/react-query";
import { getPeriodoDisponivel, getProducao, getUltimaAtualizacao } from "@/lib/producao.functions";

export interface PeriodoFiltro {
  inicio?: string | undefined;
  fim?: string | undefined;
}

export const producaoQueryOptions = (f: PeriodoFiltro) =>
  queryOptions({
    queryKey: ["producao_extrusao", f.inicio ?? null, f.fim ?? null],
    queryFn: () => getProducao({ data: { inicio: f.inicio, fim: f.fim } }),
    staleTime: 60_000,
  });

export const periodoQueryOptions = () =>
  queryOptions({
    queryKey: ["producao_extrusao", "periodo"],
    queryFn: () => getPeriodoDisponivel(),
    staleTime: 5 * 60_000,
  });

export const ultimaAtualizacaoQueryOptions = () =>
  queryOptions({
    queryKey: ["producao_extrusao", "ultima_atualizacao"],
    queryFn: () => getUltimaAtualizacao(),
    staleTime: 60_000,
  });
