import { describe, expect, it } from "vitest";
import {
  aplicarFiltros,
  alternarValor,
  opcoesCascata,
  parseFiltros,
  producaoComProdutividade,
  type RegistroProducao,
} from "./extrusao";
const row = (p: Partial<RegistroProducao>): RegistroProducao => ({
  id: 1,
  data_producao: "2026-01-05",
  prensa_id: "P1",
  turno: "1",
  produto: null,
  op: null,
  ferramenta: null,
  ferramenta_base: null,
  fusao: null,
  data_apontamento: null,
  liga: "6063",
  tipo_perfil: "SOLIDO",
  unidade_negocio: "INTERNO",
  tempo_min: 60,
  peso_bruto_kg: 1200,
  peso_liquido_kg: 1000,
  peso_liquido_nominal_kg: null,
  prod_prensa_kgh: null,
  prod_serra_kgh: null,
  real_perc: null,
  ...p,
});
describe("Produção mensal combinada", () => {
  const rows = [
    row({ peso_liquido_kg: 1000, tempo_min: 30 }),
    row({ peso_liquido_kg: 1500, tempo_min: 90 }),
    row({ prensa_id: "P2", peso_liquido_kg: 2200, tempo_min: 60 }),
    row({ data_producao: "2026-02-04", tempo_min: 0 }),
  ];
  it("calcula P1 e P2 separadamente e pondera por tempo, não médias simples", () => {
    expect(producaoComProdutividade(rows, "liquido", "mes")).toEqual([
      {
        chave: "2026-01",
        P1: 2500,
        P2: 2200,
        total: 4700,
        produtividadeP1: 1250,
        produtividadeP2: 2200,
      },
      {
        chave: "2026-02",
        P1: 1000,
        P2: 0,
        total: 1000,
        produtividadeP1: null,
        produtividadeP2: null,
      },
    ]);
  });
  it("peso bruto não altera a produtividade líquida", () => {
    expect(producaoComProdutividade(rows, "bruto", "mes")[0]).toEqual({
      chave: "2026-01",
      P1: 2400,
      P2: 1200,
      total: 3600,
      produtividadeP1: 1250,
      produtividadeP2: 2200,
    });
  });
});
describe("Filtros de perfil e unidade", () => {
  const rows = [
    row({ id: 1, tipo_perfil: "SOLIDO" }),
    row({ id: 2, tipo_perfil: "SÓLIDO", unidade_negocio: "EXTERNO" }),
    row({ id: 3, tipo_perfil: "TUBULAR", unidade_negocio: "MISTO" }),
  ];
  it("Sólida corresponde a SOLIDO e SÓLIDO", () => {
    expect(aplicarFiltros(rows, { tipoPerfil: "SOLIDO" }).map((r) => r.id)).toEqual([1, 2]);
  });
  it("Tubular não inclui perfis sólidos", () => {
    expect(aplicarFiltros(rows, { tipoPerfil: "TUBULAR" }).map((r) => r.id)).toEqual([3]);
  });
  it("sincroniza unidade e perfil com os demais filtros", () => {
    expect(
      aplicarFiltros(rows, { tipoPerfil: "SOLIDO", unidadeNegocio: "EXTERNO", liga: "6063" }).map(
        (r) => r.id,
      ),
    ).toEqual([2]);
  });
  it("MISTO filtra registros dessa unidade", () => {
    expect(aplicarFiltros(rows, { unidadeNegocio: "MISTO" }).map((r) => r.id)).toEqual([3]);
  });
  it("mantém cascata e opção ativa para limpar", () => {
    const o = opcoesCascata(rows, { tipoPerfil: "SOLIDO" });
    expect(o.tipoPerfil).toEqual(["SOLIDO", "TUBULAR"]);
    expect(o.unidadeNegocio).toEqual(["EXTERNO", "INTERNO"]);
  });
  it("normaliza URL e rejeita categorias inválidas", () => {
    expect(parseFiltros({ tipoPerfil: "SÓLIDO", unidadeNegocio: "externo" })).toEqual({
      tipoPerfil: "SOLIDO",
      unidadeNegocio: "EXTERNO",
    });
    expect(parseFiltros({ tipoPerfil: "OUTRO", unidadeNegocio: "OUTRO" })).toEqual({});
  });
  it("clicar novamente limpa a categoria e restaura os registros", () => {
    const selecionado = parseFiltros({ tipoPerfil: alternarValor("SOLIDO", "SOLIDO") });
    expect(aplicarFiltros(rows, selecionado)).toHaveLength(3);
  });
});
