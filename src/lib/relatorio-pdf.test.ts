import { describe, expect, it } from "vitest";
import { pesoEmToneladas } from "./relatorio-pdf";

describe("unidades de peso do relatório", () => {
  it("converte kg em toneladas sem alterar o peso original", () => {
    expect(pesoEmToneladas(1_234_500)).toBe(1234.5);
    expect(pesoEmToneladas(1000)).toBe(1);
    expect(pesoEmToneladas(0)).toBe(0);
    expect(pesoEmToneladas(50)).toBe(0.05);
  });
});