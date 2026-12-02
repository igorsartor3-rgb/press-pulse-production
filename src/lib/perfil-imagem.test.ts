import { describe, expect, it } from "vitest";
import { nomeArquivoPerfil, urlImagemPerfil } from "./perfil-imagem";

const BASE = "http://192.168.0.17/imgper/";

describe("nome e URL da imagem do perfil", () => {
  it("remove o hífen somente do formato ES com quatro dígitos", () => {
    expect(nomeArquivoPerfil("ES-4163")).toBe("ES4163.png");
    expect(urlImagemPerfil("ES-4163", BASE)).toBe("http://192.168.0.17/imgper/ES4163.png");
  });

  it("mantém o hífen nas ferramentas ES com três dígitos", () => {
    expect(urlImagemPerfil("ES-582", BASE)).toBe("http://192.168.0.17/imgper/ES-582.png");
    expect(urlImagemPerfil("ES-768", BASE)).toBe("http://192.168.0.17/imgper/ES-768.png");
  });

  it("mantém o hífen em N-3345, apesar dos quatro dígitos", () => {
    expect(urlImagemPerfil("N-3345", BASE)).toBe("http://192.168.0.17/imgper/N-3345.png");
  });

  it("normaliza espaços e a barra final da pasta sem alterar o código", () => {
    expect(urlImagemPerfil("  ES-4163  ", "http://192.168.0.17/imgper")).toBe(
      "http://192.168.0.17/imgper/ES4163.png",
    );
  });

  it("não cria URL sem ferramenta base ou sem pasta configurada", () => {
    expect(urlImagemPerfil("", BASE)).toBeNull();
    expect(urlImagemPerfil(null, BASE)).toBeNull();
    expect(urlImagemPerfil("ES-582", "  ")).toBeNull();
  });
});
