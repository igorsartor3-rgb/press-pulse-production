import { describe, expect, it } from "vitest";
import { computeKpis, parseFiltros, type RegistroProducao } from "./extrusao";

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
