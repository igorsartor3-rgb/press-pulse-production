import { describe, expect, it } from "vitest";
import { agruparPorSequencia, historicoMensal, totalConsolidado, type RegistroProducao } from "./extrusao";

const r = (p: Partial<RegistroProducao>): RegistroProducao =>
  ({ id: Math.random(), data_producao: null, ferramenta: null, tempo_min: 0, peso_bruto_kg: 0, peso_liquido_kg: 0, ...p }) as RegistroProducao;

const rows = [
  r({ ferramenta: "ES-582/1", data_producao: "2026-01-10", tempo_min: 60, peso_bruto_kg: 1000, peso_liquido_kg: 900 }),
  r({ ferramenta: "ES-582/1", data_producao: "2026-02-03", tempo_min: 60, peso_bruto_kg: 1000, peso_liquido_kg: 700 }),
  r({ ferramenta: "ES-582/2", data_producao: "2026-02-04", tempo_min: 30, peso_bruto_kg: 500, peso_liquido_kg: 400 }),
];

describe("tabelas consolidadas", () => {
  it("agrupa por sequência com eficiência e produtividade ponderadas", () => {
    const [s1] = agruparPorSequencia(rows);
    expect(s1).toMatchObject({ chave: "ES-582/1", apontamentos: 2, tempoMin: 120, pesoLiquido: 1600 });
    expect(s1!.eficiencia).toBe(80);
    expect(s1!.produtividade).toBe(800);
  });

  it("histórico mês a mês em ordem cronológica e total recalculado das somas", () => {
    const meses = historicoMensal(rows);
    expect(meses.map((m) => m.chave)).toEqual(["2026-01", "2026-02"]);
    expect(meses[1]!.produtividade).toBeCloseTo((1100 * 60) / 90);
    const t = totalConsolidado(meses);
    expect(t.apontamentos).toBe(3);
    expect(t.eficiencia).toBe(80);
    expect(t.produtividade).toBe((2000 * 60) / 150);
  });
});
