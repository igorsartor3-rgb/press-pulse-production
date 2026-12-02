import { useState } from "react";
import { urlImagemPerfil } from "@/lib/perfil-imagem";
import { cn } from "@/lib/utils";

interface Props {
  ferramentaBase: string | null | undefined;
  className?: string;
}

/** A failed profile download removes the whole thumbnail, leaving no blank slot or broken-image icon. */
export function PerfilImagem({ ferramentaBase, className }: Props) {
  const url = urlImagemPerfil(ferramentaBase);
  const [urlComErro, setUrlComErro] = useState<string | null>(null);

  if (!url || urlComErro === url) return null;

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-profile-image",
        className,
      )}
    >
      <img
        src={url}
        alt=""
        crossOrigin="anonymous"
        loading="lazy"
        className="size-full object-contain"
        onError={() => setUrlComErro(url)}
      />
    </span>
  );
}
