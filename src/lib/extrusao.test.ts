import { describe, expect, it } from "vitest";
import {
  computeKpis,
  distribuicaoPor,
  distribuicaoPorTurno,
  eficienciaDiaria,
  parseFiltros,
  producaoDiariaPorPrensa,
  produtividadePorPrensa,
  type RegistroProducao,
} from "./extrusao";

const row = (p: Partial<RegistroProducao>): RegistroProducao => ({
  id: 1, data_producao: "2026-02-28", prensa_id: "P1", turno: "1", produto: null, op: "X",
  ferramenta: null, liga: null, tipo_perfil: null, tempo_min: null, peso_bruto_kg: null,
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
