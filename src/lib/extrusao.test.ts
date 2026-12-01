import { describe, expect, it } from "vitest";
import {
  aplicarFiltros,
  buscarApontamentos,
  computeKpis,
  distribuicaoPor,
  opcoesCascata,
  ordenarApontamentos,
  distribuicaoPorTurno,
  eficienciaPorPeriodo,
  tempoTrabalhoPorPeriodo,
  agruparPorFerramentaBase,
  ordenarFerramentasBase,
  parseFiltros,
  producaoPorPeriodo,
  formatDataHora,
  formatMesAno,
  granularidadeDe,
  resumoPor,
  produtividadePorPrensa,
  alternarValor,
  type RegistroProducao,
  ehAnoFechado,
  mediaMensalPorPrensa,
  mesesHistorico,
  topFerramentasBase,
  intervaloHistorico,
} from "./extrusao";

const row = (p: Partial<RegistroProducao>): RegistroProducao => ({
  id: 1, data_producao: "2026-02-28", prensa_id: "P1", turno: "1", produto: null, op: "X",
  ferramenta: null, ferramenta_base: null, fusao: null, data_apontamento: null, liga: null, tipo_perfil: null, unidade_negocio: null, tempo_min: null, peso_bruto_kg: null,
  peso_liquido_kg: null, peso_liquido_nominal_kg: null, prod_prensa_kgh: null, prod_serra_kgh: null,
  real_perc: null, ...p,
});

describe("computeKpis", () => {
  const rows = [
    row({ peso_bruto_kg: 1000, peso_liquido_kg: 900, tempo_min: 30, prod_serra_kgh: 1800 }),
    row({ peso_bruto_kg: 500, peso_liquido_kg: 400, tempo_min: 60, prod_serra_kgh: 400 }),
    row({ peso_bruto_kg: 500, peso_liquido_kg: 500, tempo_min: 30, prod_serra_kgh: 1000 }),
  ];

  it("soma peso bruto total", () => {
    expect(computeKpis(rows).pesoBrutoTotal).toBe(2000);
  });

  it("soma peso líquido total", () => {
    expect(computeKpis(rows).pesoLiquidoTotal).toBe(1800);
  });

  it("produtividade média é ponderada: Σ líquido × 60 ÷ Σ tempo (não a média simples)", () => {
    // 1800 kg × 60 ÷ 120 min = 900 kg/h; a média simples de prod_serra_kgh daria 1066,7.
    expect(computeKpis(rows).produtividadeMedia).toBe(900);
  });

  it("eficiência da serra = líquido / bruto × 100", () => {
    expect(computeKpis(rows).eficienciaSerra).toBe(90);
  });

  it("sem dados não gera eficiência nem média", () => {
    const k = computeKpis([]);
    expect(k.eficienciaSerra).toBeNull();
    expect(k.produtividadeMedia).toBeNull();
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

describe("producaoPorPeriodo", () => {
  const rows = [
    row({ data_producao: "2026-01-06", prensa_id: "P1", peso_liquido_kg: 100, peso_bruto_kg: 120 }),
    row({ data_producao: "2026-01-05", prensa_id: "P2", peso_liquido_kg: 50, peso_bruto_kg: 60 }),
    row({ data_producao: "2026-01-05", prensa_id: "P1", peso_liquido_kg: 30, peso_bruto_kg: 40 }),
    row({ data_producao: "2026-02-03", prensa_id: "P1", peso_liquido_kg: 20, peso_bruto_kg: 25 }),
  ];

  it("por dia: agrupa por dia e prensa, em ordem de data", () => {
    expect(producaoPorPeriodo(rows, "liquido", "dia")).toEqual([
      { chave: "2026-01-05", P1: 30, P2: 50, total: 80 },
      { chave: "2026-01-06", P1: 100, P2: 0, total: 100 },
      { chave: "2026-02-03", P1: 20, P2: 0, total: 20 },
    ]);
  });

  it("por mês: soma todos os dias do mês", () => {
    expect(producaoPorPeriodo(rows, "bruto", "mes")).toEqual([
      { chave: "2026-01", P1: 160, P2: 60, total: 220 },
      { chave: "2026-02", P1: 25, P2: 0, total: 25 },
    ]);
  });

  it("sem filtro de data a visão é mensal; com data inicial ou final vira diária", () => {
    expect(granularidadeDe({})).toBe("mes");
    expect(granularidadeDe({ prensa: "P1" })).toBe("mes");
    expect(granularidadeDe({ inicio: "2026-02-01" })).toBe("dia");
    expect(granularidadeDe({ fim: "2026-02-28" })).toBe("dia");
  });

  it("rótulo do mês no formato Jan/26", () => {
    expect(formatMesAno("2026-01")).toBe("Jan/26");
    expect(formatMesAno("2026-02")).toBe("Fev/26");
  });
});

describe("formatDataHora", () => {
  it("mostra a última atualização no horário de Brasília", () => {
    expect(formatDataHora("2026-11-16T13:32:11.839647+00:00")).toBe("16/11/2026 às 10:32");
  });
});

describe("resumoPor", () => {
  it("resume por prensa com eficiência e produtividade ponderada", () => {
    const r = resumoPor(
      [
        row({ prensa_id: "P1", peso_bruto_kg: 200, peso_liquido_kg: 180, tempo_min: 60 }),
        row({ prensa_id: "P1", peso_bruto_kg: 100, peso_liquido_kg: 90, tempo_min: 30 }),
        row({ prensa_id: "P2", peso_bruto_kg: 100, peso_liquido_kg: 90, tempo_min: 0 }),
      ],
      "prensa_id",
    );
    expect(r.map((x) => [x.nome, x.registros, x.pesoLiquido, x.eficiencia, x.produtividade, x.participacao])).toEqual([
      ["P1", 2, 270, 90, 180, 75],
      ["P2", 1, 90, 90, null, 25],
    ]);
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
  it("ponderada por prensa = Σ líquido × 60 ÷ Σ tempo (igual ao KPI)", () => {
    expect(
      produtividadePorPrensa([
        row({ prensa_id: "P1", peso_liquido_kg: 500, tempo_min: 30 }),
        row({ prensa_id: "P1", peso_liquido_kg: 100, tempo_min: 30 }),
        row({ prensa_id: "P2", peso_liquido_kg: 450, tempo_min: 30 }),
      ]),
    ).toEqual([
      { prensa: "P1", media: 600, registros: 2 },
      { prensa: "P2", media: 900, registros: 1 },
    ]);
  });
  it("clicar no mesmo valor limpa o filtro", () => {
    expect(alternarValor("P1", "P1")).toBeUndefined();
    expect(alternarValor<string>(undefined, "6063")).toBe("6063");
    expect(alternarValor<string>("6063", "6005A")).toBe("6005A");
  });
});

describe("eficienciaPorPeriodo", () => {
  const rows = [
    row({ data_producao: "2026-01-06", peso_bruto_kg: 100, peso_liquido_kg: 80 }),
    row({ data_producao: "2026-01-05", peso_bruto_kg: 300, peso_liquido_kg: 270 }),
    row({ data_producao: "2026-01-05", peso_bruto_kg: 100, peso_liquido_kg: 90 }),
    row({ data_producao: "2026-02-10", peso_bruto_kg: 200, peso_liquido_kg: 150 }),
  ];

  it("eficiência por dia = Σ líquido / Σ bruto × 100", () => {
    expect(eficienciaPorPeriodo(rows, "dia").map((x) => [x.chave, x.eficiencia])).toEqual([
      ["2026-01-05", 90],
      ["2026-01-06", 80],
      ["2026-02-10", 75],
    ]);
  });

  it("visão mensal agrega a eficiência do mês inteiro (não a média dos dias)", () => {
    // Jan: 440 / 500 = 88%
    expect(eficienciaPorPeriodo(rows, "mes").map((x) => [x.chave, x.eficiencia])).toEqual([
      ["2026-01", 88],
      ["2026-02", 75],
    ]);
  });

  it("período sem peso bruto fica sem eficiência", () => {
    expect(eficienciaPorPeriodo([row({ peso_bruto_kg: 0, peso_liquido_kg: 0 })])[0]?.eficiencia).toBeNull();
  });
});

describe("tempoTrabalhoPorPeriodo", () => {
  it("converte tempo_min em horas por prensa, agrupando por mês", () => {
    const d = tempoTrabalhoPorPeriodo(
      [
        row({ data_producao: "2026-01-05", prensa_id: "P1", tempo_min: 90 }),
        row({ data_producao: "2026-01-20", prensa_id: "P1", tempo_min: 30 }),
        row({ data_producao: "2026-01-20", prensa_id: "P2", tempo_min: 180 }),
      ],
      "mes",
    );
    expect(d).toEqual([{ chave: "2026-01", P1: 2, P2: 3, total: 5 }]);
  });
});

describe("agruparPorFerramentaBase", () => {
  const rows = [
    row({ id: 1, ferramenta_base: "ES100", ferramenta: "ES100/1", peso_bruto_kg: 110, peso_liquido_kg: 100, tempo_min: 30 }),
    row({ id: 2, ferramenta_base: "ES100", ferramenta: "ES100/2", peso_bruto_kg: 220, peso_liquido_kg: 200, tempo_min: 30 }),
    row({ id: 3, ferramenta_base: "ES200", ferramenta: "ES200/1", peso_bruto_kg: 60, peso_liquido_kg: 50, tempo_min: 60 }),
  ];

  it("soma as sequências numa linha por ferramenta base com produtividade ponderada", () => {
    const es100 = agruparPorFerramentaBase(rows).find((l) => l.ferramentaBase === "ES100");
    // (100 + 200) × 60 ÷ (30 + 30) = 300 kg/h
    expect(es100).toEqual({ ferramentaBase: "ES100", corridas: 2, pesoBruto: 330, pesoLiquido: 300, tempoMin: 60, produtividade: 300 });
  });

  it("ordena as ferramentas base por peso líquido", () => {
    const linhas = ordenarFerramentasBase(agruparPorFerramentaBase(rows), "pesoLiquido", "desc");
    expect(linhas.map((l) => l.ferramentaBase)).toEqual(["ES100", "ES200"]);
  });

  it("busca rápida encontra pela OP e pela ferramenta base", () => {
    const r = [row({ id: 7, op: "458812", ferramenta_base: "ES900" }), row({ id: 8, op: "100", ferramenta_base: "ES100" })];
    expect(buscarApontamentos(r, "458812").map((x) => x.id)).toEqual([7]);
    expect(buscarApontamentos(r, "es900").map((x) => x.id)).toEqual([7]);
  });
});

describe("distribuicaoPor unidade de negócio", () => {
  it("dá % e kg do peso líquido por unidade", () => {
    const d = distribuicaoPor(
      [row({ unidade_negocio: "INTERNO", peso_liquido_kg: 300 }), row({ unidade_negocio: "EXTERNO", peso_liquido_kg: 100 })],
      "unidade_negocio",
    );
    expect(d.map((x) => [x.nome, x.peso, x.percentual])).toEqual([
      ["Interno", 300, 75],
      ["Externo", 100, 25],
    ]);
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

describe("relatório PDF", () => {
  it("média mensal da prensa = peso líquido ÷ meses do período", () => {
    const rs = [
      row({ id: 1, prensa_id: "P1", data_producao: "2026-01-10", peso_liquido_kg: 300 }),
      row({ id: 2, prensa_id: "P1", data_producao: "2026-02-10", peso_liquido_kg: 100 }),
      row({ id: 3, prensa_id: "P2", data_producao: "2026-02-11", peso_liquido_kg: 50 }),
    ];
    expect(mediaMensalPorPrensa(rs)).toEqual({ meses: 2, P1: 200, P2: 25 });
    expect(mediaMensalPorPrensa(rs.map((r) => ({ ...r, peso_bruto_kg: 1000 })), "bruto")).toEqual({ meses: 2, P1: 1000, P2: 500 });
  });

  it("histórico traz o mês selecionado e os 3 anteriores", () => {
    expect(mesesHistorico("2026-11-15")).toEqual(["2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(mesesHistorico("2026-02-01")).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });

  it("ano inteiro fechado omite o histórico", () => {
    expect(ehAnoFechado("2026-01-01", "2026-12-31")).toBe(true);
    expect(ehAnoFechado("2026-01-05", "2026-11-15")).toBe(false);
    expect(intervaloHistorico({ inicio: "2026-01-01", fim: "2026-12-31" })).toBeNull();
  });

  it("busca os meses completos do mês atual e dos 3 anteriores", () => {
    expect(intervaloHistorico({ inicio: "2026-11-01", fim: "2026-11-15" })).toEqual({
      inicio: "2026-08-01",
      fim: "2026-11-30",
      meses: ["2026-08", "2026-09", "2026-10", "2026-11"],
    });
  });

  it("ferramenta com registros internos e externos é MISTO", () => {
    const rs = [
      row({ id: 1, ferramenta_base: "ES1", unidade_negocio: "INTERNO", peso_liquido_kg: 10, tempo_min: 60 }),
      row({ id: 2, ferramenta_base: "ES1", unidade_negocio: "EXTERNO", peso_liquido_kg: 20, tempo_min: 60 }),
      row({ id: 3, ferramenta_base: "ES2", unidade_negocio: "EXTERNO", peso_liquido_kg: 5, tempo_min: 60 }),
    ];
    const top = topFerramentasBase(rs, 10);
    expect(top.map((t) => [t.ferramentaBase, t.unidade])).toEqual([["ES1", "MISTO"], ["ES2", "EXTERNO"]]);
    expect(top[0]?.produtividade).toBe(15);
  });
});
