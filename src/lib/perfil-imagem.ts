export const PERFIS_BASE_URL_PADRAO = "http://192.168.0.17/imgper/";

const baseUrlConfigurada = () => {
  const configurada = import.meta.env["VITE_PERFIS_BASE_URL"]?.trim();
  return configurada || PERFIS_BASE_URL_PADRAO;
};

/**
 * ES-4163 is the special four-digit ES format stored as ES4163.png.
 * Other bases keep their hyphen, including N-3345 and the shorter ES-582/ES-768 formats.
 */
export function nomeArquivoPerfil(ferramentaBase: string | null | undefined): string | null {
  const base = ferramentaBase?.trim();
  if (!base) return null;
  return `${base.replace(/^ES-(\d{4})$/, "ES$1")}.png`;
}

export function urlImagemPerfil(
  ferramentaBase: string | null | undefined,
  baseUrl: string = baseUrlConfigurada(),
): string | null {
  const arquivo = nomeArquivoPerfil(ferramentaBase);
  const base = baseUrl.trim().replace(/\/+$/, "");
  if (!arquivo || !base) return null;
  return `${base}/${encodeURIComponent(arquivo)}`;
}

export type ImagensPerfis = Readonly<Record<string, HTMLImageElement>>;

function carregarImagem(url: string, timeoutMs: number): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const imagem = new Image();
    let concluida = false;
    const concluir = (resultado: HTMLImageElement | null) => {
      if (concluida) return;
      concluida = true;
      clearTimeout(timeout);
      imagem.onload = null;
      imagem.onerror = null;
      resolve(resultado);
    };
    const timeout = window.setTimeout(() => concluir(null), timeoutMs);
    imagem.crossOrigin = "anonymous";
    imagem.onload = () => concluir(imagem);
    imagem.onerror = () => concluir(null);
    imagem.src = url;
  });
}

/** Waits for every image to load or fail; failed downloads are simply omitted from the result. */
export async function carregarImagensPerfis(
  ferramentasBase: Iterable<string>,
  timeoutMs = 5_000,
): Promise<ImagensPerfis> {
  const bases = [...new Set([...ferramentasBase].map((base) => base.trim()).filter(Boolean))];
  const carregadas = await Promise.all(
    bases.map(async (base) => {
      const url = urlImagemPerfil(base);
      if (!url) return null;
      const imagem = await carregarImagem(url, timeoutMs);
      return imagem ? ([base, imagem] as const) : null;
    }),
  );
  return Object.fromEntries(carregadas.filter((item) => item !== null));
}
