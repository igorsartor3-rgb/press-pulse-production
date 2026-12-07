import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  aplicarFiltros,
  formatDataHora,
  intervaloHistorico,
  type Filtros,
  type MetricaPeso,
  type RegistroProducao,
} from "@/lib/extrusao";
import { producaoQueryOptions } from "@/lib/producao-queries";
import type { BlocoRelatorio } from "@/lib/relatorio-pdf";

const BLOCOS: { id: BlocoRelatorio; label: string; desc: string }[] = [
  { id: "kpis", label: "KPIs principais", desc: "Peso bruto, peso líquido, produtividade e eficiência" },
  { id: "grafico", label: "Gráfico de produção", desc: "Produção por prensa no período (mensal ou diária)" },
  { id: "resumo", label: "Resumo por liga/prensa", desc: "Blocos separados por prensa (P1, P2), com detalhe por liga" },
  { id: "historico", label: "Histórico mês a mês", desc: "Apontamentos, tempo, pesos, eficiência e produtividade por mês, com total" },
  {
    id: "tabela",
    label: "Tabela de apontamentos",
    desc: "Agrupada por ferramenta base; com uma ferramenta base filtrada, traz sequências e OPs",
  },
];

interface Props {
  rows: RegistroProducao[];
  filtros: Filtros;
  periodo: { inicio: string | null; fim: string | null };
  ultimaAtualizacao: string | null;
  metrica: MetricaPeso;
}

function baixar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function ExportarPdfDialog({ rows, filtros, periodo, ultimaAtualizacao, metrica }: Props) {
  const queryClient = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [blocos, setBlocos] = useState<Set<BlocoRelatorio>>(() => new Set(BLOCOS.map((b) => b.id)));
  const [gerando, setGerando] = useState(false);
  const [arquivo, setArquivo] = useState<{ blob: Blob; nome: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  // A generated file is only valid for the selection and data it was built from.
  useEffect(() => {
    setArquivo(null);
    setErro(null);
  }, [blocos, rows, filtros, metrica]);

  const alternar = (id: BlocoRelatorio, on: boolean) =>
    setBlocos((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const gerar = async () => {
    setGerando(true);
    setErro(null);
    try {
      // Let the spinner paint before the (synchronous) PDF build.
      await new Promise((r) => setTimeout(r, 30));
      const intervalo = blocos.has("resumo") ? intervaloHistorico(periodo) : null;
      const [{ gerarRelatorioPdf }, historicoBruto] = await Promise.all([
        import("@/lib/relatorio-pdf"),
        intervalo
          ? queryClient.fetchQuery(producaoQueryOptions({ inicio: intervalo.inicio, fim: intervalo.fim }))
          : Promise.resolve(null),
      ]);
      const agora = new Date();
      const blob = await gerarRelatorioPdf({
        rows,
        filtros,
        periodo,
        ultimaAtualizacao,
        geradoEm: formatDataHora(agora.toISOString()),
        metrica,
        blocos: BLOCOS.map((b) => b.id).filter((id) => blocos.has(id)),
        ...(historicoBruto && intervalo
          ? { historico: aplicarFiltros(historicoBruto, filtros), mesesHist: intervalo.meses }
          : {}),
      });
      const dia = formatDataHora(agora.toISOString()).slice(0, 10).split("/").reverse().join("-");
      setArquivo({ blob, nome: `ESAF-Extrusao-Resumo-${dia}.pdf` });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o PDF.");
    } finally {
      setGerando(false);
    }
  };

  // Without a ferramenta base filter the table is grouped (one line per base), so it stays short.
  const linhasTabela = filtros.ferramentaBase ? rows.length : new Set(rows.map((r) => r.ferramenta_base?.trim() || "")).size;
  const grande = blocos.has("tabela") && linhasTabela > 3000;

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-9">
          <FileDown className="size-3.5" />
          Exportar Resumo (PDF)
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md border-border bg-card">
        <DialogHeader>
          <DialogTitle className="font-display">Exportar resumo em PDF</DialogTitle>
          <DialogDescription>
            O relatório usa os filtros aplicados agora ({rows.length.toLocaleString("pt-BR")} apontamentos).
          </DialogDescription>
        </DialogHeader>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Blocos do relatório
          </legend>
          {BLOCOS.map((b) => (
            <Label
              key={b.id}
              htmlFor={`bloco-${b.id}`}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-secondary/40 p-3 font-normal transition-colors hover:bg-secondary"
            >
              <Checkbox
                id={`bloco-${b.id}`}
                checked={blocos.has(b.id)}
                onCheckedChange={(v) => alternar(b.id, v === true)}
                className="mt-0.5"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">{b.label}</span>
                <span className="text-xs text-muted-foreground">{b.desc}</span>
              </span>
            </Label>
          ))}
        </fieldset>

        {grande && (
          <p className="text-xs text-warning">
            A tabela terá {linhasTabela.toLocaleString("pt-BR")} linhas: o PDF pode levar alguns segundos e ter muitas
            páginas. Refine os filtros para um arquivo menor.
          </p>
        )}
        {erro && <p className="text-xs text-destructive">{erro}</p>}

        <DialogFooter className="gap-2 sm:gap-2">
          {arquivo ? (
            <Button onClick={() => baixar(arquivo.blob, arquivo.nome)}>
              <Download className="size-4" />
              Baixar PDF
            </Button>
          ) : (
            <Button onClick={gerar} disabled={gerando || blocos.size === 0}>
              {gerando ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
              {gerando ? "Gerando…" : "Gerar PDF"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
