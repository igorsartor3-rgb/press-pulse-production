/**
 * Builds the "Resumo de Produção" PDF from data (not screenshots), so text stays crisp
 * and the file is small. Loaded on demand from the export dialog (browser only).
 */
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  agruparPorFerramentaBase,
  computeKpis,
  ordenarFerramentasBase,
  formatDateBR,
  formatDec1,
  formatKg,
  granularidadeDe,
  ordenarApontamentos,
  producaoPorPeriodo,
  resumoPor,
  rotuloPeriodo,
  type Filtros,
  type LinhaResumo,
  type MetricaPeso,
  type RegistroProducao,
} from "@/lib/extrusao";

export type BlocoRelatorio = "kpis" | "grafico" | "resumo" | "tabela";

export interface DadosRelatorio {
  rows: RegistroProducao[];
  filtros: Filtros;
  periodo: { inicio: string | null; fim: string | null };
  ultimaAtualizacao: string | null; // already formatted
  geradoEm: string; // already formatted
  metrica: MetricaPeso;
  blocos: BlocoRelatorio[];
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

const dec = (v: number | null) => (v == null ? "-" : formatDec1(v));

export function gerarRelatorioPdf(d: DadosRelatorio): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const larg = W - M * 2;
  let y = 0;

  const garantirEspaco = (alto: number) => {
    if (y + alto > H - 16) {
      doc.addPage();
      y = M;
    }
  };

  const tituloSecao = (t: string) => {
    garantirEspaco(14);
    doc.setFillColor(...COR.ambar);
    doc.rect(M, y, 1.2, 5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...COR.texto);
    doc.text(t, M + 3.5, y + 4);
    y += 9;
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
    ["Apontamentos", d.rows.length.toLocaleString("pt-BR")],
  ];
  doc.setFillColor(...COR.fundo);
  doc.setDrawColor(...COR.linha);
  doc.roundedRect(M, y, larg, 18, 2, 2, "FD");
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
  y += 26;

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
    const pontos = producaoPorPeriodo(d.rows, d.metrica, g);
    tituloSecao(
      `Produção ${g === "mes" ? "mensal" : "diária"} por prensa · peso ${d.metrica === "liquido" ? "líquido" : "bruto"} (kg)`,
    );
    const alto = 62;
    garantirEspaco(alto + 12);
    desenharGrafico(doc, pontos, g, M, y, larg, alto);
    y += alto + 12;
  }

  // ---------- Resumo por prensa / liga ----------
  if (blocos.has("resumo")) {
    const prensas = (["P1", "P2"] as const).filter((p) => d.rows.some((r) => r.prensa_id === p));
    for (const p of prensas) {
      const rowsP = d.rows.filter((r) => r.prensa_id === p);
      tituloSecao(`Prensa ${p.slice(1)} (${p})`);
      const tot = resumoPor(rowsP, "prensa_id");
      tabelaResumo(doc, tot.map((l) => ({ ...l, nome: `Total ${p}` })), "Prensa", y);
      y = ultimaY(doc) + 4;
      garantirEspaco(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...COR.suave);
      doc.text(`Resultados por liga · ${p}`, M, y + 3);
      y += 5;
      tabelaResumo(doc, resumoPor(rowsP, "liga"), "Liga", y);
      y = ultimaY(doc) + 10;
    }
  }

  // ---------- Tabela de apontamentos ----------
  if (blocos.has("tabela") && !d.filtros.ferramentaBase) {
    // Overview: one line per ferramenta base, sequences summed (same as the dashboard table).
    const linhas = ordenarFerramentasBase(agruparPorFerramentaBase(d.rows), "pesoLiquido", "desc");
    tituloSecao(`Apontamentos por ferramenta base (${linhas.length.toLocaleString("pt-BR")})`);
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, bottom: 16 },
      head: [["Ferramenta base", "Corridas", "Peso Bruto (kg)", "Peso Líq. (kg)", "Tempo total (min)", "Produtividade (kg/h)"]],
      body: linhas.map((l) => [
        l.ferramentaBase,
        l.corridas.toLocaleString("pt-BR"),
        formatKg(l.pesoBruto),
        formatKg(l.pesoLiquido),
        formatKg(l.tempoMin),
        dec(l.produtividade),
      ]),
      ...estiloTabela(8),
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
    });
    y = ultimaY(doc) + 8;
  } else if (blocos.has("tabela")) {
    tituloSecao(`Apontamentos da ferramenta base ${d.filtros.ferramentaBase} (${d.rows.length.toLocaleString("pt-BR")})`);
    const ordenados = ordenarApontamentos(d.rows, "data", "desc");
    autoTable(doc, {
      startY: y,
      margin: { left: M, right: M, bottom: 16 },
      head: [["Produto", "Ferramenta", "OP", "Data", "Fusão", "Tempo (min)", "Peso Líq. (kg)", "Prod. Serra (kg/h)"]],
      body: ordenados.map((r) => [
        r.produto ?? "-",
        r.ferramenta ?? "-",
        r.op?.trim() || "-",
        r.data_producao ? formatDateBR(r.data_producao) : (r.data_apontamento ?? "-"),
        r.fusao ?? "-",
        r.tempo_min == null ? "-" : formatKg(Number(r.tempo_min)),
        r.peso_liquido_kg == null ? "-" : formatDec1(Number(r.peso_liquido_kg)),
        r.prod_serra_kgh == null ? "-" : formatDec1(Number(r.prod_serra_kgh)),
      ]),
      ...estiloTabela(7),
      columnStyles: {
        0: { cellWidth: 58, overflow: "ellipsize" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right" },
      },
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

const ultimaY = (doc: jsPDF) => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

const estiloTabela = (fontSize: number) => ({
  theme: "plain" as const,
  styles: { font: "helvetica", fontSize, textColor: COR.texto, cellPadding: 1.6, lineColor: COR.linha, lineWidth: 0 },
  headStyles: { fillColor: COR.grafite, textColor: [255, 255, 255] as RGB, fontStyle: "bold" as const },
  alternateRowStyles: { fillColor: COR.fundo },
  bodyStyles: { lineWidth: { bottom: 0.1 } },
});

function tabelaResumo(doc: jsPDF, linhas: LinhaResumo[], rotulo: string, startY: number) {
  autoTable(doc, {
    startY,
    margin: { left: M, right: M, bottom: 16 },
    head: [[rotulo, "Apontamentos", "Peso bruto (kg)", "Peso líquido (kg)", "Part. (%)", "Eficiência (%)", "Produtividade (kg/h)"]],
    body: linhas.map((l) => [
      l.nome,
      l.registros.toLocaleString("pt-BR"),
      formatKg(l.pesoBruto),
      formatKg(l.pesoLiquido),
      formatDec1(l.participacao),
      dec(l.eficiencia),
      dec(l.produtividade),
    ]),
    ...estiloTabela(8),
    columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" }, 6: { halign: "right" } },
  });
}

const compacto = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

function desenharGrafico(
  doc: jsPDF,
  pontos: ReturnType<typeof producaoPorPeriodo>,
  g: ReturnType<typeof granularidadeDe>,
  x0: number,
  y0: number,
  w: number,
  h: number,
) {
  const eixoW = 14;
  const baseH = 8;
  const px = x0 + eixoW;
  const pw = w - eixoW;
  const ph = h - baseH;
  if (pontos.length === 0) {
    doc.setFontSize(9);
    doc.setTextColor(...COR.suave);
    doc.text("Sem apontamentos para os filtros selecionados", x0 + w / 2, y0 + h / 2, { align: "center" });
    return;
  }
  const max = Math.max(1, ...pontos.map((p) => Math.max(p.P1, p.P2)));
  const escala = (v: number) => y0 + ph - (v / max) * ph;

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
    doc.text(compacto.format(v), px - 2, yy + 1, { align: "right" });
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
        doc.rect(cx - bw + j * bw, top, bw * 0.92, y0 + ph - top, "F");
      });
    });
  } else {
    (["P1", "P2"] as const).forEach((s) => {
      if (!pontos.some((p) => p[s] > 0)) return;
      doc.setDrawColor(...(s === "P1" ? COR.ambar : COR.aco));
      doc.setLineWidth(0.5);
      for (let i = 1; i < n; i++) {
        doc.line(px + slot * (i - 0.5), escala(pontos[i - 1]![s]), px + slot * (i + 0.5), escala(pontos[i]![s]));
      }
    });
    doc.setLineWidth(0.1);
  }

  // Eixo X
  doc.setTextColor(...COR.suave);
  doc.setFontSize(6.5);
  pontos.forEach((p, i) => {
    if (i % passoRotulo !== 0) return;
    doc.text(rotuloPeriodo(p.chave, g, true), px + slot * i + slot / 2, y0 + ph + 4.5, { align: "center" });
  });

  // Legenda
  const ly = y0 + h + 3;
  const series = (["P1", "P2"] as const).filter((s) => pontos.some((p) => p[s] > 0));
  series.forEach((s, i) => {
    const total = pontos.reduce((acc, p) => acc + p[s], 0);
    const lx = px + i * 55;
    doc.setFillColor(...(s === "P1" ? COR.ambar : COR.aco));
    doc.rect(lx, ly - 2.2, 3, 3, "F");
    doc.setFontSize(7.5);
    doc.setTextColor(...COR.texto);
    doc.text(`Prensa ${s}: ${formatKg(total)} kg`, lx + 4.5, ly);
  });
}
