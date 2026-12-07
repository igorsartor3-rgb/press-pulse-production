import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDec1, totalConsolidado, type LinhaConsolidada } from "@/lib/extrusao";
import { cn } from "@/lib/utils";

const nfT = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const t = (kg: number) => nfT.format(kg / 1000);
const h = (min: number) => nfT.format(min / 60);
const d = (v: number | null) => (v == null ? "—" : formatDec1(v));

/** Consolidated lines (sequence or month) with a weighted total line. */
export function TabelaConsolidada({
  linhas,
  rotulo,
  formatarChave = (k) => k,
  comBruto = false,
}: {
  linhas: LinhaConsolidada[];
  rotulo: string;
  formatarChave?: (chave: string) => string;
  comBruto?: boolean;
}) {
  const total = totalConsolidado(linhas);
  const cols = ["Apontamentos", "Tempo (h)", ...(comBruto ? ["Peso bruto (t)"] : []), "Peso líquido (t)", "Eficiência (%)", "Produtividade (kg/h)"];
  const celulas = (l: LinhaConsolidada) => [
    l.apontamentos.toLocaleString("pt-BR"),
    h(l.tempoMin),
    ...(comBruto ? [t(l.pesoBruto)] : []),
    t(l.pesoLiquido),
    d(l.eficiencia),
    d(l.produtividade),
  ];
  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="h-10 px-5 text-xs uppercase tracking-wide">{rotulo}</TableHead>
          {cols.map((c) => (
            <TableHead key={c} className="h-10 px-5 text-right text-xs uppercase tracking-wide">{c}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {linhas.length === 0 ? (
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={cols.length + 1} className="h-24 text-center text-sm text-muted-foreground">
              Nenhum apontamento para os filtros atuais.
            </TableCell>
          </TableRow>
        ) : (
          linhas.map((l) => (
            <TableRow key={l.chave}>
              <TableCell className="px-5 py-2 font-mono text-xs text-foreground">{formatarChave(l.chave)}</TableCell>
              {celulas(l).map((v, i) => (
                <TableCell key={i} className={cn("px-5 py-2 text-right font-mono text-xs", i === cols.length - 1 && "text-primary")}>{v}</TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
      {linhas.length > 0 && (
        <TableFooter>
          <TableRow>
            <TableCell className="px-5 py-2 text-xs font-semibold">Total / média</TableCell>
            {celulas(total).map((v, i) => (
              <TableCell key={i} className="px-5 py-2 text-right font-mono text-xs font-semibold">{v}</TableCell>
            ))}
          </TableRow>
        </TableFooter>
      )}
    </Table>
  );
}
