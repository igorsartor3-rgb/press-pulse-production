import { describe, expect, it } from "vitest";
import {
  aplicarFiltros,
  buscarApontamentos,
  computeKpis,
  distribuicaoPor,
  opcoesCascata,
  ordenarApontamentos,
  distribuicaoPorTurno,
  eficienciaDiaria,
  parseFiltros,
  producaoDiariaPorPrensa,
  produtividadePorPrensa,
  type RegistroProducao,
} from "./extrusao";

const row = (p: Partial<RegistroProducao>): RegistroProducao => ({
  id: 1, data_producao: "2026-02-28", prensa_id: "P1", turno: "1", produto: null, op: "X",
  ferramenta: null, ferramenta_base: null, fusao: null, data_apontamento: null, liga: null, tipo_perfil: null, tempo_min: null, peso_bruto_kg: null,
  peso_liquido_kg: null, peso_liquido_nominal_kg: null, prod_prensa_kgh: null, prod_serra_kgh: null,
  real_perc: null, ...p,
});

describe("computeKpis", () => {
  const rows = [
    row({ peso_bruto_kg: 1000, peso_liquido_kg: 900, prod_serra_kgh: 1200 }),
    row({ peso_bruto_kg: 500, peso_liquido_kg: 400, prod_serra_kgh: 800 }),
    row({ peso_bruto_kg: 500, peso_liquido_kg: 500, prod_serra_kgh: null }),
  ];

  it("soma peso bruto total", () => {
    expect(computeKpis(rows).pesoBrutoTotal).toBe(2000);
  });

  it("soma peso líquido total", () => {
    expect(computeKpis(rows).pesoLiquidoTotal).toBe(1800);
  });

  it("média da produtividade da serra ignora registros vazios", () => {
    expect(computeKpis(rows).mediaProdutividadeSerra).toBe(1000);
  });

  it("eficiência da serra = líquido / bruto × 100", () => {
    expect(computeKpis(rows).eficienciaSerra).toBe(90);
  });

  it("sem dados não gera eficiência nem média", () => {
    const k = computeKpis([]);
    expect(k.eficienciaSerra).toBeNull();
    expect(k.mediaProdutividadeSerra).toBeNull();
  });
});

describe("parseFiltros", () => {
  it("aceita prensa P1/P2 e turno 1-3, descarta o resto", () => {
    expect(parseFiltros({ prensa: "P2", turno: 3, inicio: "2026-01-05" })).toEqual({
      prensa: "P2", turno: "3", inicio: "2026-01-05",
    });
    expect(parseFiltros({ prensa: "P9", turno: "4", fim: "05/01/2026" })).toEqual({});
  });
});

describe("producaoDiariaPorPrensa", () => {
  const rows = [
    row({ data_producao: "2026-01-06", prensa_id: "P1", peso_liquido_kg: 100, peso_bruto_kg: 120 }),
    row({ data_producao: "2026-01-05", prensa_id: "P2", peso_liquido_kg: 50, peso_bruto_kg: 60 }),
    row({ data_producao: "2026-01-05", prensa_id: "P1", peso_liquido_kg: 30, peso_bruto_kg: 40 }),
    row({ data_producao: "2026-01-05", prensa_id: "P1", peso_liquido_kg: 20, peso_bruto_kg: 25 }),
  ];

  it("agrupa por dia e prensa, em ordem de data", () => {
    expect(producaoDiariaPorPrensa(rows)).toEqual([
      { data: "2026-01-05", P1: 50, P2: 50, total: 100 },
      { data: "2026-01-06", P1: 100, P2: 0, total: 100 },
    ]);
  });

  it("usa peso bruto quando pedido", () => {
    expect(producaoDiariaPorPrensa(rows, "bruto")[0]).toEqual({ data: "2026-01-05", P1: 65, P2: 60, total: 125 });
  });
});

describe("distribuicaoPor", () => {
  it("tipo de perfil: Tubular vs Sólido por peso líquido", () => {
    const d = distribuicaoPor(
      [
        row({ tipo_perfil: "TUBULAR", peso_liquido_kg: 300 }),
        row({ tipo_perfil: "SOLIDO", peso_liquido_kg: 100 }),
      ],
      "tipo_perfil",
    );
    expect(d.map((x) => [x.nome, x.peso, x.percentual])).toEqual([
      ["Tubular", 300, 75],
      ["Sólido", 100, 25],
    ]);
  });

  it("ligas além do top N viram 'Outras'", () => {
    const d = distribuicaoPor(
      [
        row({ liga: "6063", peso_liquido_kg: 500 }),
        row({ liga: "6005A", peso_liquido_kg: 200 }),
        row({ liga: "6351", peso_liquido_kg: 100 }),
        row({ liga: "6061", peso_liquido_kg: 50 }),
      ],
      "liga",
      2,
    );
    expect(d.map((x) => [x.nome, x.peso])).toEqual([
      ["6063", 500],
      ["6005A", 200],
      ["Outras", 150],
    ]);
  });
});

describe("distribuicaoPorTurno", () => {
  it("participação de cada turno no peso líquido", () => {
    const d = distribuicaoPorTurno([
      row({ turno: "1", peso_liquido_kg: 200 }),
      row({ turno: "2", peso_liquido_kg: 100 }),
      row({ turno: "2", peso_liquido_kg: 100 }),
      row({ turno: "3", peso_liquido_kg: 100 }),
    ]);
    expect(d.map((x) => [x.turno, x.peso, x.percentual])).toEqual([
      ["1", 200, 40],
      ["2", 200, 40],
      ["3", 100, 20],
    ]);
  });
});

describe("produtividadePorPrensa", () => {
  it("média de prod_prensa_kgh por prensa, ignorando vazios", () => {
    expect(
      produtividadePorPrensa([
        row({ prensa_id: "P1", prod_prensa_kgh: 1000 }),
        row({ prensa_id: "P1", prod_prensa_kgh: 1200 }),
        row({ prensa_id: "P1", prod_prensa_kgh: null }),
        row({ prensa_id: "P2", prod_prensa_kgh: 900 }),
      ]),
    ).toEqual([
      { prensa: "P1", media: 1100, registros: 2 },
      { prensa: "P2", media: 900, registros: 1 },
    ]);
  });
});

describe("eficienciaDiaria", () => {
  it("eficiência por dia = Σ líquido / Σ bruto × 100", () => {
    const d = eficienciaDiaria([
      row({ data_producao: "2026-01-06", peso_bruto_kg: 100, peso_liquido_kg: 80 }),
      row({ data_producao: "2026-01-05", peso_bruto_kg: 300, peso_liquido_kg: 270 }),
      row({ data_producao: "2026-01-05", peso_bruto_kg: 100, peso_liquido_kg: 90 }),
    ]);
    expect(d.map((x) => [x.data, x.eficiencia])).toEqual([
      ["2026-01-05", 90],
      ["2026-01-06", 80],
    ]);
  });

  it("dia sem peso bruto fica sem eficiência", () => {
    expect(eficienciaDiaria([row({ peso_bruto_kg: 0, peso_liquido_kg: 0 })])[0]?.eficiencia).toBeNull();
  });
});

describe("filtros globais em memória", () => {
  const rows = [
    row({ id: 1, prensa_id: "P1", turno: "1", liga: "6063", ferramenta_base: "ES-100" }),
    row({ id: 2, prensa_id: "P2", turno: "2", liga: "6063", ferramenta_base: "ES-200" }),
    row({ id: 3, prensa_id: "P2", turno: "3", liga: "6005A", ferramenta_base: "ES-300" }),
  ];

  it("liga 6063 mantém só os registros dessa liga", () => {
    expect(aplicarFiltros(rows, { liga: "6063" }).map((r) => r.id)).toEqual([1, 2]);
  });

  it("filtros combinados (liga + prensa) se somam", () => {
    expect(aplicarFiltros(rows, { liga: "6063", prensa: "P2" }).map((r) => r.id)).toEqual([2]);
  });

  it("ao escolher liga 6063, ferramenta base e prensa mostram só o que existe nela", () => {
    const o = opcoesCascata(rows, { liga: "6063" });
    expect(o.ferramentaBase).toEqual(["ES-100", "ES-200"]);
    expect(o.prensa).toEqual(["P1", "P2"]);
  });

  it("a própria lista de ligas não se restringe pela liga escolhida", () => {
    expect(opcoesCascata(rows, { liga: "6063" }).liga).toEqual(["6005A", "6063"]);
  });

  it("ao escolher prensa P1, a lista de ligas se ajusta", () => {
    expect(opcoesCascata(rows, { prensa: "P1" }).liga).toEqual(["6063"]);
  });
});

describe("tabela de apontamentos", () => {
  const rows = [
    row({ id: 1, produto: "Perfil Ação", ferramenta: "ES100/1", fusao: "113718", data_producao: "2026-02-10", peso_liquido_kg: 50 }),
    row({ id: 2, produto: "Tubo", ferramenta: "ES200/2", fusao: "113719", data_producao: "2026-01-05", peso_liquido_kg: null }),
    row({ id: 3, produto: "Barra", ferramenta: "ES300/1", fusao: null, data_producao: "2026-03-01", peso_liquido_kg: 900 }),
  ];

  it("busca rápida ignora maiúsculas e acentos", () => {
    expect(buscarApontamentos(rows, "acao").map((r) => r.id)).toEqual([1]);
  });

  it("busca rápida encontra pela data no formato dd/mm/aaaa", () => {
    expect(buscarApontamentos(rows, "05/01/2026").map((r) => r.id)).toEqual([2]);
  });

  it("ordena por peso líquido decrescente com vazios no fim", () => {
    expect(ordenarApontamentos(rows, "peso_liquido_kg", "desc").map((r) => r.id)).toEqual([3, 1, 2]);
  });

  it("ordena por data crescente", () => {
    expect(ordenarApontamentos(rows, "data", "asc").map((r) => r.id)).toEqual([2, 1, 3]);
  });
});
