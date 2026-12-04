import { fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PerfilImagem } from "./PerfilImagem";

afterEach(() => vi.restoreAllMocks());

describe("miniatura do perfil", () => {
  it("usa a URL esperada, CORS anônimo e enquadramento sem cortes", () => {
    const { container } = render(<PerfilImagem ferramentaBase="ES-4163" />);
    const imagem = container.querySelector("img");
    expect(imagem).toHaveAttribute("src", "http://192.168.0.17/imgper/ES4163.png");
    expect(imagem).toHaveAttribute("crossorigin", "anonymous");
    expect(imagem).toHaveClass("size-full", "object-contain");
  });

  it("remove a miniatura inteira quando o arquivo não existe", () => {
    const { container } = render(<PerfilImagem ferramentaBase="ES-582" />);
    const imagem = container.querySelector("img");
    expect(imagem).not.toBeNull();
    fireEvent.error(imagem!);
    expect(container).toBeEmptyDOMElement();
  });

  it("remove uma imagem cujo erro já ocorreu antes da hidratação", async () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0);
    const { container } = render(<PerfilImagem ferramentaBase="ES-4163" />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("não reserva espaço quando não há ferramenta base", () => {
    const { container } = render(<PerfilImagem ferramentaBase={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
