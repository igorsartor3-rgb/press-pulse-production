/**
 * Builds the "Resumo de Produção" PDF from data (not screenshots), so text stays crisp
 * and the file is small. Loaded on demand from the export dialog (browser only).
 */
import { jsPDF } from "jspdf";
import autoTable, { type CellHookData } from "jspdf-autotable";
import { carregarImagensPerfis, type ImagensPerfis } from "@/lib/perfil-imagem";
import {
  agruparPorFerramentaBase,
  agruparPorSequencia,
  formatMesAno,
  historicoMensal,
  totalConsolidado,
  type LinhaConsolidada,
  computeKpis,
  ordenarFerramentasBase,
  formatDateBR,
  formatDec1,
  formatKg,
  granularidadeDe,
  mediaMensalPorPrensa,
  serieVolumeProdutividade,
  topFerramentasBase,
  ordenarApontamentos,
  producaoComProdutividade,
  resumoPor,
  rotuloPeriodo,
  type Filtros,
  type LinhaResumo,
  type MetricaPeso,
  type RegistroProducao,
} from "@/lib/extrusao";

export type BlocoRelatorio = "kpis" | "grafico" | "resumo" | "historico" | "tabela";

export interface DadosRelatorio {
  rows: RegistroProducao[];
  filtros: Filtros;
  periodo: { inicio: string | null; fim: string | null };
  ultimaAtualizacao: string | null; // already formatted
  geradoEm: string; // already formatted
  metrica: MetricaPeso;
  blocos: BlocoRelatorio[];
  /** Rows (same non-date filters) covering `mesesHist`, for the top-10 history columns. */
  historico?: RegistroProducao[];
  /** Month keys for history columns; empty when a full calendar year is selected. */
  mesesHist?: string[];
}

type RGB = [number, number, number];
const COR = {
  grafite: [31, 36, 44] as RGB,
  texto: [33, 41, 51] as RGB,
  suave: [108, 117, 130] as RGB,
  linha: [221, 225, 231] as RGB,
  fundo: [246, 247, 249] as RGB,
  ambar: [232, 150, 40] as RGB,
  aco: [72, 160, 190] as RGB,
};

const M = 14; // page margin (mm)
const TOPO = 22; // Safe content area on continuation pages (mm).

const dec = (v: number | null) => (v == null ? "-" : formatDec1(v));
export const pesoEmToneladas = (kg: number) => kg / 1000;

export async function gerarRelatorioPdf(d: DadosRelatorio): Promise<Blob> {
  // Wait for every thumbnail to load or fail; failed profiles are omitted without reserving space.
  const imagensPerfis: ImagensPerfis = d.blocos.includes("resumo")
    ? await carregarImagensPerfis(basesTop10Relatorio(d))
    : {};
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const larg = W - M * 2;
  let y = 0;

  const garantirEspaco = (alto: number) => {
    if (y + alto > H - 16) {
      doc.addPage();
      y = TOPO;
    }
  };

  const linhasSubtitulo = (t: string): string[] => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    return doc.splitTextToSize(t, larg);
  };

  const subtitulo = (t: string) => {
    const linhas = linhasSubtitulo(t);
    doc.setTextColor(...COR.suave);
    doc.text(linhas, M, y + 3, { lineHeightFactor: 1.4 });
    y += linhas.length * 4.2 + 3;
  };

  const tituloSecao = (t: string, espacoConteudo = 20) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    const linhas: string[] = doc.splitTextToSize(t, larg - 3.5);
    garantirEspaco(linhas.length * 5 + 4 + espacoConteudo);
    doc.setFillColor(...COR.ambar);
    doc.rect(M, y, 1.2, 5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...COR.texto);
    doc.text(linhas, M + 3.5, y + 4, { lineHeightFactor: 1.3 });
    y += linhas.length * 5 + 4;
  };

  // ---------- Cabeçalho ESAF ----------
  doc.setFillColor(...COR.grafite);
  doc.rect(0, 0, W, 30, "F");
  doc.setFillColor(...COR.ambar);
  doc.rect(0, 30, W, 1.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...COR.ambar);
  doc.text("ESAF", M, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text("Dashboard ESAF - Extrusão", M + 22, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(200, 205, 212);
  doc.text("Resumo de Produção · Extrusão de Alumínio", M, 22);
  doc.text(`Gerado em ${d.geradoEm}`, W - M, 14, { align: "right" });
  if (d.ultimaAtualizacao) doc.text(`Última atualização dos dados: ${d.ultimaAtualizacao}`, W - M, 22, { align: "right" });
  y = 38;

  // ---------- Filtros aplicados ----------
  const f = d.filtros;
  const periodo =
    d.periodo.inicio && d.periodo.fim
      ? `${formatDateBR(d.periodo.inicio)} a ${formatDateBR(d.periodo.fim)}`
      : "Todo o período";
  const filtrosTxt: [string, string][] = [
    ["Período", periodo],
    ["Prensa", f.prensa ?? "Todas"],
    ["Turno", f.turno ? `Turno ${f.turno}` : "Todos"],
    ["Liga", f.liga ?? "Todas"],
    ["Ferramenta base", f.ferramentaBase ?? "Todas"],
    ["Tipo de perfil", f.tipoPerfil === "SOLIDO" ? "Sólida" : f.tipoPerfil === "TUBULAR" ? "Tubular" : "Todas"],
    ["Unidade de negócio", f.unidadeNegocio ?? "Todas"],
    ["Apontamentos", d.rows.length.toLocaleString("pt-BR")],
  ];
  doc.setFillColor(...COR.fundo);
  doc.setDrawColor(...COR.linha);
  const alturaFiltros = Math.ceil(filtrosTxt.length / 3) * 7 + 4;
  doc.roundedRect(M, y, larg, alturaFiltros, 2, 2, "FD");
  const colW = larg / 3;
  filtrosTxt.forEach(([k, v], i) => {
    const cx = M + 4 + (i % 3) * colW;
    const cy = y + 6.5 + Math.floor(i / 3) * 7;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...COR.suave);
    doc.text(`${k.toUpperCase()}:`, cx, cy);
    const kw = doc.getTextWidth(`${k.toUpperCase()}:`) + 1.8;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(...COR.texto);
    doc.text(doc.splitTextToSize(v, colW - kw - 6)[0] ?? v, cx + kw, cy);
  });
  y += alturaFiltros + 8;

  const blocos = new Set(d.blocos);

  // ---------- KPIs ----------
  if (blocos.has("kpis")) {
    const k = computeKpis(d.rows);
    tituloSecao("KPIs principais");
    const cards: [string, string, string][] = [
      ["Peso bruto total", formatKg(k.pesoBrutoTotal), "kg"],
      ["Peso líquido total", formatKg(k.pesoLiquidoTotal), "kg"],
      ["Produtividade média", dec(k.produtividadeMedia), "kg/h"],
      ["Eficiência média serra", dec(k.eficienciaSerra), "%"],
    ];
    const gap = 4;
    const cw = (larg - gap * 3) / 4;
    cards.forEach(([label, valor, un], i) => {
      const x = M + i * (cw + gap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...COR.linha);
      doc.roundedRect(x, y, cw, 22, 2, 2, "FD");
      doc.setFillColor(...(i === 3 ? COR.ambar : COR.linha));
      doc.rect(x, y + 21, cw, 1, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(...COR.suave);
      doc.text(label.toUpperCase(), x + 3.5, y + 6);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(...COR.texto);
      doc.text(valor, x + 3.5, y + 15.5);
      const vw = doc.getTextWidth(valor);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...COR.suave);
      doc.text(un, x + 3.5 + vw + 1.5, y + 15.5);
    });
    y += 32;
  }

  // ---------- Gráfico de produção ----------
  if (blocos.has("grafico")) {
    const g = granularidadeDe(d.filtros);
    const pontos = producaoComProdutividade(d.rows, d.metrica, g);
    const alto = 62;
    tituloSecao(
      `Produção ${g === "mes" ? "mensal" : "diária"} por prensa · peso ${d.metrica === "liquido" ? "líquido" : "bruto"} (t)`,
      alto + 22,
    );
    desenharGrafico(doc, pontos, g, M, y, larg, alto, mediaMensalPorPrensa(d.rows, d.metrica));
    y += alto + (g === "mes" ? 22 : 12);
    if (g === "mes") {
      const opcoesMensais = {
        margin: { top: TOPO, left: M, right: M, bottom: 16 },
        head: [["Mês", "P1 · volume (t)", "P1 · prod. (kg/h)", "P2 · volume (t)", "P2 · prod. (kg/h)"]],
        body: pontos.map((p) => [formatMesAno(p.chave), toneladas(p.P1), dec(p.produtividadeP1), toneladas(p.P2), dec(p.produtividadeP2)]),
        ...estiloTabela(8, { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } }),
      };
      const medicao = new jsPDF({ unit: "mm", format: "a4" });
      autoTable(medicao, { ...opcoesMensais, startY: TOPO });
      const altura = ultimaY(medicao) - TOPO;
      tituloSecao("Volume e produtividade mensal por prensa", medicao.getNumberOfPages() === 1 ? altura + 3 : 24);
      autoTable(doc, { ...opcoesMensais, startY: y });
      y = ultimaY(doc) + 10;
    }
  }

  // ---------- Resumo por prensa / liga ----------
  if (blocos.has("resumo")) {
    const g = granularidadeDe(d.filtros);
    const meses = d.mesesHist ?? [];
    const prensas = (["P1", "P2"] as const).filter((p) => d.rows.some((r) => r.prensa_id === p));
    for (const p of prensas) {
      const rowsP = d.rows.filter((r) => r.prensa_id === p);
      tituloSecao(`Prensa ${p.slice(1)} (${p})`);
      const tot = resumoPor(rowsP, "prensa_id");
      tabelaResumo(doc, tot.map((l) => ({ ...l, nome: `Total ${p}` })), "Prensa", y);
      y = ultimaY(doc) + 4;
      garantirEspaco(30);
      subtitulo(`Resultados por liga · ${p}`);
      const ligas = resumoPor(rowsP, "liga");
      tabelaResumo(doc, ligas, "Liga", y);
      y = ultimaY(doc) + 8;

      for (const liga of ligas.filter((l) => l.pesoLiquido > 0).slice(0, 6)) {
        const rowsL = rowsP.filter((r) => (r.liga?.trim() || "Não informado") === liga.nome);
        const alto = 52;
        const descricao = `Volume líquido (barras, t) e produtividade (linha, kg/h) por ${g === "mes" ? "mês" : "dia"}`;
        const alturaDescricao = linhasSubtitulo(descricao).length * 4.2 + 3;
        tituloSecao(`${p} · Liga ${liga.nome}`, alturaDescricao + alto + 10);
        subtitulo(descricao);
        desenharCombinado(doc, serieVolumeProdutividade(rowsL, g), g, M, y, larg, alto, p === "P1" ? COR.ambar : COR.aco);
        y += alto + 10;

        const histL = (d.historico ?? []).filter(
          (r) => r.prensa_id === p && (r.liga?.trim() || "Não informado") === liga.nome,
        );
        const top = topFerramentasBase(rowsL, 10, histL, meses);
        const tituloTop = `Top 10 ferramentas base · ${p} · Liga ${liga.nome}${meses.length ? " · histórico de peso líquido (t)" : ""}`;
        const extras = meses.map((m) => formatMesAnoCurto(m));
        const cs: Record<number, { halign: "right" | "left" | "center" }> = {
          0: { halign: "right" },
          2: { halign: "center" },
          3: { halign: "right" },
          4: { halign: "right" },
        };
        extras.forEach((_, i) => (cs[5 + i] = { halign: "right" }));
        const estiloBaseTop = estiloTabela(7.5, cs);
        const opcoesTop = {
          margin: { top: TOPO, left: M, right: M, bottom: 16 },
          pageBreak: "avoid" as const,
          head: [["#", "Ferramenta base", "Unidade", "Peso líq. (t)", "Produtividade (kg/h)", ...extras]],
          body: top.map((t, i) => [
            String(i + 1),
            t.ferramentaBase,
            t.unidade,
            toneladas(t.pesoLiquido),
            dec(t.produtividade),
            ...meses.map((m) => {
              const peso = t.porMes[m];
              return peso == null ? "-" : toneladas(peso);
            }),
          ]),
          ...estiloBaseTop,
          didParseCell: (data: CellHookData) => {
            estiloBaseTop.didParseCell(data);
            if (data.section !== "body" || data.column.index !== 1) return;
            const base = top[data.row.index]?.ferramentaBase;
            if (!base || !imagensPerfis[base]) return;
            data.cell.styles.minCellHeight = 10;
            data.cell.styles.cellPadding = { top: 1.6, right: 1.6, bottom: 1.6, left: 11 };
          },
          didDrawCell: (data: CellHookData) => {
            if (data.section !== "body" || data.column.index !== 1) return;
            const base = top[data.row.index]?.ferramentaBase;
            const imagem = base ? imagensPerfis[base] : undefined;
            if (!imagem) return;
            desenharMiniaturaPerfil(
              data.doc as unknown as jsPDF,
              imagem,
              data.cell.x + 1.2,
              data.cell.y + (data.cell.height - 8) / 2,
            );
          },
        };
        // Measure wrapped headers and cells using the same table engine, not a fixed estimate.
        const medicao = new jsPDF({ unit: "mm", format: "a4" });
        autoTable(medicao, { ...opcoesTop, startY: TOPO });
        const alturaTabela = ultimaY(medicao) - TOPO;
        const alturaTitulo = linhasSubtitulo(tituloTop).length * 4.2 + 3;
        garantirEspaco(alturaTitulo + alturaTabela + 2);
        subtitulo(tituloTop);
        autoTable(doc, { ...opcoesTop, startY: y });
        y = ultimaY(doc) + 10;
      }
    }
  }

  // Keeps a short table on one page: moves to a new page first when it would not fit.
  const consolidada = (titulo: string, linhas: LinhaConsolidada[], rotulo: string, fmt: (k: string) => string, comBruto: boolean) => {
    const alto = (linhas.length + 2) * 6.2;
    tituloSecao(titulo, alto < H - TOPO - 30 ? alto : 30);
    const cel = (l: LinhaConsolidada) => [
      l.apontamentos.toLocaleString("pt-BR"),
      horas(l.tempoMin),
      ...(comBruto ? [toneladas(l.pesoBruto)] : []),
      toneladas(l.pesoLiquido),
      dec(l.eficiencia),
      dec(l.produtividade),
    ];
    const head = [rotulo, "Apontamentos", "Tempo (h)", ...(comBruto ? ["Peso bruto (t)"] : []), "Peso líq. (t)", "Eficiência (%)", "Produtividade (kg/h)"];
    const direita = Object.fromEntries(head.slice(1).map((_, i) => [i + 1, { halign: "right" as const }]));
    autoTable(doc, {
      startY: y,
      margin: { top: TOPO, left: M, right: M, bottom: 16 },
      head: [head],
      body: linhas.map((l) => [fmt(l.chave), ...cel(l)]),
      foot: linhas.length ? [["Total / média", ...cel(totalConsolidado(linhas))]] : [],
      showFoot: "lastPage",
      footStyles: { fillColor: COR.linha, textColor: COR.texto, fontStyle: "bold" },
      ...estiloTabela(8, direita),
    });
    y = ultimaY(doc) + 8;
  };

  // ---------- Histórico mês a mês ----------
  if (blocos.has("historico")) {
    consolidada("Histórico mês a mês", historicoMensal(d.rows), "Mês", formatMesAno, true);
  }

  // ---------- Tabela de apontamentos ----------
  if (blocos.has("tabela") && !d.filtros.ferramentaBase) {
    // Overview: one line per ferramenta base, sequences summed (same as the dashboard table).
    const linhas = ordenarFerramentasBase(agruparPorFerramentaBase(d.rows), "pesoLiquido", "desc");
    tituloSecao(`Apontamentos por ferramenta base (${linhas.length.toLocaleString("pt-BR")})`);
    autoTable(doc, {
      startY: y,
      margin: { top: TOPO, left: M, right: M, bottom: 16 },
      head: [["Ferramenta base", "Corridas", "Peso bruto (t)", "Peso líq. (t)", "Tempo total (min)", "Produtividade (kg/h)"]],
      body: linhas.map((l) => [
        l.ferramentaBase,
        l.corridas.toLocaleString("pt-BR"),
        toneladas(l.pesoBruto),
        toneladas(l.pesoLiquido),
        formatKg(l.tempoMin),
        dec(l.produtividade),
      ]),
      ...estiloTabela(8, { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } }),
    });
    y = ultimaY(doc) + 8;
  } else if (blocos.has("tabela")) {
    consolidada(`Consolidado por ferramenta / sequência · ${d.filtros.ferramentaBase}`, agruparPorSequencia(d.rows), "Ferramenta / sequência", (k) => k, false);
    tituloSecao(`Apontamentos da ferramenta base ${d.filtros.ferramentaBase} (${d.rows.length.toLocaleString("pt-BR")})`);
    const ordenados = ordenarApontamentos(d.rows, "data", "desc");
    autoTable(doc, {
      startY: y,
      margin: { top: TOPO, left: M, right: M, bottom: 16 },
      head: [["Produto", "Ferramenta", "OP", "Data", "Fusão", "Tempo (min)", "Peso líq. (t)", "Prod. Serra (kg/h)"]],
      body: ordenados.map((r) => [
        r.produto ?? "-",
        r.ferramenta ?? "-",
        r.op?.trim() || "-",
        r.data_producao ? formatDateBR(r.data_producao) : (r.data_apontamento ?? "-"),
        r.fusao ?? "-",
        r.tempo_min == null ? "-" : formatKg(Number(r.tempo_min)),
        r.peso_liquido_kg == null ? "-" : toneladas(Number(r.peso_liquido_kg)),
        r.prod_serra_kgh == null ? "-" : formatDec1(Number(r.prod_serra_kgh)),
      ]),
      ...estiloTabela(7, {
        0: { cellWidth: 58, overflow: "ellipsize" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right" },
      }),
    });
    y = ultimaY(doc) + 8;
  }

  // ---------- Rodapé ----------
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COR.linha);
    doc.line(M, H - 11, W - M, H - 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...COR.suave);
    doc.text("ESAF · Extrusão · Resumo de Produção", M, H - 6.5);
    doc.text(`Página ${p} de ${total}`, W - M, H - 6.5, { align: "right" });
  }

  return doc.output("blob");
}

function basesTop10Relatorio(d: DadosRelatorio): Set<string> {
  const bases = new Set<string>();
  const meses = d.mesesHist ?? [];
  const prensas = (["P1", "P2"] as const).filter((p) => d.rows.some((r) => r.prensa_id === p));
  for (const p of prensas) {
    const rowsP = d.rows.filter((r) => r.prensa_id === p);
    const ligas = resumoPor(rowsP, "liga");
    for (const liga of ligas.filter((l) => l.pesoLiquido > 0).slice(0, 6)) {
      const rowsL = rowsP.filter((r) => (r.liga?.trim() || "Não informado") === liga.nome);
      const histL = (d.historico ?? []).filter(
        (r) => r.prensa_id === p && (r.liga?.trim() || "Não informado") === liga.nome,
      );
      for (const linha of topFerramentasBase(rowsL, 10, histL, meses)) bases.add(linha.ferramentaBase);
    }
  }
  return bases;
}

const ultimaY = (doc: jsPDF) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

/** White, lightly bordered square with the same object-contain behavior as the dashboard thumbnail. */
function desenharMiniaturaPerfil(doc: jsPDF, imagem: HTMLImageElement, x: number, y: number) {
  const tamanho = 8;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COR.linha);
  doc.roundedRect(x, y, tamanho, tamanho, 0.6, 0.6, "FD");
  const larguraNatural = imagem.naturalWidth || imagem.width;
  const alturaNatural = imagem.naturalHeight || imagem.height;
  if (larguraNatural <= 0 || alturaNatural <= 0) return;
  const escala = Math.min((tamanho - 0.8) / larguraNatural, (tamanho - 0.8) / alturaNatural);
  const largura = larguraNatural * escala;
  const altura = alturaNatural * escala;
  doc.addImage(imagem, "PNG", x + (tamanho - largura) / 2, y + (tamanho - altura) / 2, largura, altura);
}

type EstiloColuna = { halign?: "left" | "right" | "center"; cellWidth?: number; overflow?: "ellipsize" };

/** Shared table style. Headers take the same alignment as their column so labels sit over their values. */
const estiloTabela = (fontSize: number, columnStyles: Record<number, EstiloColuna> = {}) => ({
  columnStyles,
  rowPageBreak: "avoid" as const,
  showHead: "everyPage" as const,
  didParseCell: (data: CellHookData) => {
    if (data.section === "head") data.cell.styles.halign = columnStyles[data.column.index]?.halign ?? "left";
  },
  theme: "plain" as const,
  styles: { font: "helvetica", fontSize, textColor: COR.texto, cellPadding: 1.6, lineColor: COR.linha, lineWidth: 0 },
  headStyles: { fillColor: COR.grafite, textColor: [255, 255, 255] as RGB, fontStyle: "bold" as const },
  alternateRowStyles: { fillColor: COR.fundo },
  bodyStyles: { lineWidth: { bottom: 0.1 } },
});

function tabelaResumo(doc: jsPDF, linhas: LinhaResumo[], rotulo: string, startY: number) {
  autoTable(doc, {
    startY,
    margin: { top: TOPO, left: M, right: M, bottom: 16 },
    head: [[rotulo, "Apontamentos", "Peso bruto (t)", "Peso líquido (t)", "Part. (%)", "Eficiência (%)", "Produtividade (kg/h)"]],
    body: linhas.map((l) => [
      l.nome,
      l.registros.toLocaleString("pt-BR"),
      toneladas(l.pesoBruto),
      toneladas(l.pesoLiquido),
      formatDec1(l.participacao),
      dec(l.eficiencia),
      dec(l.produtividade),
    ]),
    ...estiloTabela(8, { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } }),
  });
}

const nfT = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nfT0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
/** kg → "469,2 t". */
const toneladas = (kg: number) => `${nfT.format(pesoEmToneladas(kg))} t`;
/** min → "12,5 h". */
const horas = (min: number) => `${nfT.format(min / 60)} h`;
const eixoT = (kg: number) => `${(kg >= 10_000 ? nfT0 : nfT).format(pesoEmToneladas(kg))} t`;
const formatMesAnoCurto = (m: string) => rotuloPeriodo(m, "mes", true);

function desenharGrafico(
  doc: jsPDF,
  pontos: ReturnType<typeof producaoComProdutividade>,
  g: ReturnType<typeof granularidadeDe>,
  x0: number,
  y0: number,
  w: number,
  h: number,
  media: { meses: number; P1: number; P2: number },
) {
  const eixoW = 14;
  const baseH = 8;
  const px = x0 + eixoW;
  const pw = w - eixoW * (g === "mes" ? 2 : 1);
  const ph = h - baseH - 5;
  const plotY = y0 + 5;
  if (pontos.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COR.suave);
    doc.text("Sem apontamentos para os filtros selecionados", x0 + w / 2, y0 + h / 2, { align: "center" });
    return;
  }
  const max = Math.max(1, ...pontos.map((p) => Math.max(p.P1, p.P2)));
  const escala = (v: number) => plotY + ph - (v / max) * ph;
  const maxProd = Math.max(1, ...pontos.flatMap((p) => [p.produtividadeP1 ?? 0, p.produtividadeP2 ?? 0])) * 1.1;
  const escalaProd = (v: number) => plotY + ph - (v / maxProd) * ph;

  // Grade e eixo Y
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setLineWidth(0.1);
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i;
    const yy = escala(v);
    doc.setDrawColor(...COR.linha);
    doc.line(px, yy, px + pw, yy);
    doc.setTextColor(...COR.suave);
    doc.text(eixoT(v), px - 2, yy + 1, { align: "right" });
    if (g === "mes") doc.text(nfT0.format(maxProd * i / 4), px + pw + 2, yy + 1);
  }

  const n = pontos.length;
  const slot = pw / n;
  const passoRotulo = Math.max(1, Math.ceil(n / (g === "mes" ? 24 : 16)));
  const usarBarras = n <= 45;

  if (usarBarras) {
    const bw = Math.min(7, (slot * 0.8) / 2);
    pontos.forEach((p, i) => {
      const cx = px + slot * i + slot / 2;
      (["P1", "P2"] as const).forEach((s, j) => {
        const v = p[s];
        if (v <= 0) return;
        doc.setFillColor(...(s === "P1" ? COR.ambar : COR.aco));
        const top = escala(v);
        doc.rect(cx - bw + j * bw, top, bw * 0.92, plotY + ph - top, "F");
        if (n <= 24) {
          doc.setFontSize(5.5);
          doc.setTextColor(...COR.texto);
          doc.text(toneladas(v), cx - bw + j * bw + (bw * 0.92) / 2, top - 1, { align: "center" });
        }
      });
    });
  } else {
    (["P1", "P2"] as const).forEach((s) => {
      if (!pontos.some((p) => p[s] > 0)) return;
      doc.setDrawColor(...(s === "P1" ? COR.ambar : COR.aco));
      doc.setLineWidth(0.5);
      for (let i = 1; i < n; i++) {
        const anterior = pontos[i - 1];
        const atual = pontos[i];
        if (!anterior || !atual) continue;
        doc.line(px + slot * (i - 0.5), escala(anterior[s]), px + slot * (i + 0.5), escala(atual[s]));
      }
    });
    doc.setLineWidth(0.1);
  }

  if (g === "mes") {
    doc.setFontSize(6.5);
    doc.setTextColor(...COR.suave);
    doc.text("kg/h", px + pw + 2, plotY - 2);
    (["P1", "P2"] as const).forEach((s) => {
      const cor = s === "P1" ? COR.ambar : COR.aco;
      doc.setDrawColor(...cor);
      doc.setFillColor(...cor);
      doc.setLineWidth(0.55);
      doc.setLineDashPattern(s === "P2" ? [1.5, 1] : [], 0);
      let anterior: [number, number] | null = null;
      pontos.forEach((p, i) => {
        const v = p[`produtividade${s}`];
        if (v == null) { anterior = null; return; }
        const pt: [number, number] = [px + slot * (i + 0.5), escalaProd(v)];
        if (anterior) doc.line(anterior[0], anterior[1], pt[0], pt[1]);
        doc.circle(pt[0], pt[1], 0.75, "F");
        if (n <= 24) {
          doc.setFontSize(5.5);
          doc.setTextColor(...cor);
          doc.text(nfT0.format(v), pt[0], pt[1] + (s === "P1" ? -1.6 : 3), { align: "center" });
        }
        anterior = pt;
      });
      doc.setLineDashPattern([], 0);
    });
    doc.setLineWidth(0.1);
  }

  // Eixo X
  doc.setTextColor(...COR.suave);
  doc.setFontSize(6.5);
  pontos.forEach((p, i) => {
    if (i % passoRotulo !== 0) return;
    doc.text(rotuloPeriodo(p.chave, g, true), px + slot * i + slot / 2, plotY + ph + 4.5, { align: "center" });
  });

  // Legenda
  const ly = y0 + h + 3;
  const series = (["P1", "P2"] as const).filter((s) => pontos.some((p) => p[s] > 0));
  series.forEach((s, i) => {
    const total = pontos.reduce((acc, p) => acc + p[s], 0);
    const lx = px + i * 88;
    doc.setFillColor(...(s === "P1" ? COR.ambar : COR.aco));
    doc.rect(lx, ly - 2.2, 3, 3, "F");
    doc.setFontSize(7.5);
    doc.setTextColor(...COR.texto);
    const med = media.meses > 0 ? ` · média ${toneladas(media[s])}/mês` : "";
    doc.text(`${s} · volume (t): ${toneladas(total)}${med}`, lx + 4.5, ly);
    if (g === "mes") {
      doc.setDrawColor(...(s === "P1" ? COR.ambar : COR.aco));
      doc.setLineWidth(0.55);
      doc.setLineDashPattern(s === "P2" ? [1.5, 1] : [], 0);
      doc.line(lx, ly + 5.5, lx + 4, ly + 5.5);
      doc.setLineDashPattern([], 0);
      doc.setLineWidth(0.1);
      doc.text(`${s} · produtividade (kg/h, eixo direito)`, lx + 5, ly + 6.5);
    }
  });
}

/** Bars = net weight (t, left axis); line = weighted productivity (kg/h, right axis). */
function desenharCombinado(
  doc: jsPDF,
  pontos: ReturnType<typeof serieVolumeProdutividade>,
  g: ReturnType<typeof granularidadeDe>,
  x0: number,
  y0: number,
  w: number,
  h: number,
  corBarra: RGB,
) {
  const eixoW = 14;
  const px = x0 + eixoW;
  const pw = w - eixoW * 2;
  const ph = h - 13;
  const baseY = y0 + 5 + ph;
  if (pontos.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COR.suave);
    doc.text("Sem apontamentos", x0 + w / 2, y0 + h / 2, { align: "center" });
    return;
  }
  const maxV = Math.max(1, ...pontos.map((p) => p.pesoLiquido));
  const maxP = Math.max(1, ...pontos.map((p) => p.produtividade ?? 0)) * 1.1;
  const yV = (v: number) => baseY - (v / maxV) * ph;
  const yP = (v: number) => baseY - (v / maxP) * ph;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setLineWidth(0.1);
  for (let i = 0; i <= 4; i++) {
    const yy = yV((maxV / 4) * i);
    doc.setDrawColor(...COR.linha);
    doc.line(px, yy, px + pw, yy);
    doc.setTextColor(...COR.suave);
    doc.text(eixoT((maxV / 4) * i), px - 2, yy + 1, { align: "right" });
    doc.setTextColor(...COR.grafite);
    doc.text(nfT0.format((maxP / 4) * i), px + pw + 2, yy + 1);
  }
  const n = pontos.length;
  const slot = pw / n;
  const bw = Math.min(10, slot * 0.6);
  const passo = Math.max(1, Math.ceil(n / (g === "mes" ? 24 : 16)));
  pontos.forEach((p, i) => {
    const cx = px + slot * i + slot / 2;
    const top = yV(p.pesoLiquido);
    doc.setFillColor(...corBarra);
    doc.rect(cx - bw / 2, top, bw, baseY - top, "F");
    if (n <= 24 && p.pesoLiquido > 0) {
      doc.setFontSize(5.5);
      doc.setTextColor(...COR.texto);
      doc.text(toneladas(p.pesoLiquido), cx, top - 1, { align: "center" });
    }
    if (i % passo === 0) {
      doc.setFontSize(6.5);
      doc.setTextColor(...COR.suave);
      doc.text(rotuloPeriodo(p.chave, g, true), cx, baseY + 4.5, { align: "center" });
    }
  });
  doc.setDrawColor(...COR.grafite);
  doc.setFillColor(...COR.grafite);
  doc.setLineWidth(0.45);
  let prev: [number, number] | null = null;
  pontos.forEach((p, i) => {
    if (p.produtividade == null) return;
    const pt: [number, number] = [px + slot * i + slot / 2, yP(p.produtividade)];
    if (prev) doc.line(prev[0], prev[1], pt[0], pt[1]);
    doc.circle(pt[0], pt[1], 0.7, "F");
    if (n <= 24) {
      doc.setFontSize(5.5);
      doc.setTextColor(...COR.grafite);
      doc.text(nfT0.format(p.produtividade), pt[0], pt[1] - 1.6, { align: "center" });
    }
    prev = pt;
  });
  doc.setLineWidth(0.1);
  const ly = y0 + h + 3;
  doc.setFillColor(...corBarra);
  doc.rect(px, ly - 2.2, 3, 3, "F");
  doc.setFontSize(7.5);
  doc.setTextColor(...COR.texto);
  doc.text("Volume líquido (t)", px + 4.5, ly);
  doc.setDrawColor(...COR.grafite);
  doc.setLineWidth(0.45);
  doc.line(px + 40, ly - 0.8, px + 45, ly - 0.8);
  doc.setLineWidth(0.1);
  doc.text("Produtividade (kg/h, eixo direito)", px + 47, ly);
}
