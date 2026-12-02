import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PerfilImagem } from "./PerfilImagem";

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

  it("não reserva espaço quando não há ferramenta base", () => {
    const { container } = render(<PerfilImagem ferramentaBase={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
