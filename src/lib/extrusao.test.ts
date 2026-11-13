import { describe, expect, it } from "vitest";
import { computeKpis, distribuicaoPor, parseFiltros, producaoDiariaPorPrensa, type RegistroProducao } from "./extrusao";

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
