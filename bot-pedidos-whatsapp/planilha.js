// Grava os pedidos em pedidos.xlsx — uma aba por dia.
import ExcelJS from "exceljs";
import fs from "node:fs";

export const ARQUIVO = process.env.PLANILHA || "pedidos.xlsx";

const COLUNAS = [
  { header: "Hora", key: "hora", width: 8 },
  { header: "Empresa", key: "empresa", width: 24 },
  { header: "Vendedor", key: "vendedor", width: 20 },
  { header: "Produto", key: "produto", width: 32 },
  { header: "Marca", key: "marca", width: 16 },
  { header: "Quantidade", key: "quantidade", width: 11 },
  { header: "Unidade", key: "unidade", width: 9 },
  { header: "Telefone", key: "telefone", width: 16 },
  { header: "Mensagem original", key: "mensagem", width: 50 },
];

export function hoje(d = new Date()) {
  return d.toLocaleDateString("sv-SE", { timeZone: process.env.FUSO || "America/Sao_Paulo" }); // AAAA-MM-DD
}

let fila = Promise.resolve(); // evita duas gravações ao mesmo tempo

async function abrir() {
  const wb = new ExcelJS.Workbook();
  if (fs.existsSync(ARQUIVO)) await wb.xlsx.readFile(ARQUIVO);
  return wb;
}

function abaDoDia(wb, dia) {
  let aba = wb.getWorksheet(dia);
  if (!aba) {
    aba = wb.addWorksheet(dia);
    aba.columns = COLUNAS;
    aba.getRow(1).font = { bold: true };
    aba.views = [{ state: "frozen", ySplit: 1 }];
  } else {
    aba.columns = COLUNAS; // restaura as chaves das colunas ao reabrir
  }
  return aba;
}

export function registrar(pedido, { telefone, mensagem, data = new Date() }) {
  fila = fila.then(async () => {
    const wb = await abrir();
    const aba = abaDoDia(wb, hoje(data));
    const hora = data.toLocaleTimeString("pt-BR", {
      timeZone: process.env.FUSO || "America/Sao_Paulo", hour: "2-digit", minute: "2-digit",
    });
    for (const item of pedido.itens) {
      aba.addRow({ hora, empresa: pedido.empresa, vendedor: pedido.vendedor, ...item, telefone, mensagem });
    }
    await wb.xlsx.writeFile(ARQUIVO);
  });
  return fila;
}

export async function itensDoDia(dia = hoje()) {
  await fila;
  const wb = await abrir();
  const aba = wb.getWorksheet(dia);
  if (!aba) return [];
  aba.columns = COLUNAS;
  const linhas = [];
  aba.eachRow((row, n) => {
    if (n === 1) return;
    const l = {};
    for (const c of COLUNAS) l[c.key] = row.getCell(c.key).value ?? "";
    linhas.push(l);
  });
  return linhas;
}

export async function removerUltimoPedido(dia = hoje()) {
  await fila;
  const wb = await abrir();
  const aba = wb.getWorksheet(dia);
  if (!aba || aba.rowCount < 2) return 0;
  // remove todas as linhas da última mensagem registrada
  const ultima = aba.getRow(aba.rowCount).getCell(9).value;
  let removidas = 0;
  while (aba.rowCount > 1 && aba.getRow(aba.rowCount).getCell(9).value === ultima) {
    aba.spliceRows(aba.rowCount, 1);
    removidas++;
  }
  await wb.xlsx.writeFile(ARQUIVO);
  return removidas;
}

export function resumo(linhas, dia = hoje()) {
  if (!linhas.length) return `📋 Nenhum pedido registrado em ${dia}.`;
  const porEmpresa = new Map();
  for (const l of linhas) {
    const chave = `${l.empresa || "Sem empresa"} — ${l.vendedor || "?"}`;
    if (!porEmpresa.has(chave)) porEmpresa.set(chave, []);
    porEmpresa.get(chave).push(l);
  }
  let txt = `📋 *Pedidos de ${dia.split("-").reverse().join("/")}*\n`;
  for (const [chave, itens] of porEmpresa) {
    txt += `\n*${chave}*\n`;
    for (const i of itens) {
      txt += `• ${i.quantidade} ${i.unidade} ${i.produto}${i.marca ? ` (${i.marca})` : ""}\n`.replace(/ +/g, " ");
    }
  }
  return txt.trim();
}

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Procura em todos os dias. Termos separados por vírgula ou "e" viram buscas separadas;
// dentro de cada termo, todas as palavras precisam aparecer (ignora acento, maiúscula e hífen).
export async function buscar(consulta) {
  await fila;
  const wb = await abrir();
  const termos = semAcento(consulta).split(/,|\se\s/).map((t) => t.replace(/-/g, "").trim()).filter(Boolean);
  const resultados = [];
  for (const termo of termos) {
    const palavras = termo.split(/\s+/);
    const achados = [];
    wb.eachSheet((aba) => {
      aba.columns = COLUNAS;
      aba.eachRow((row, n) => {
        if (n === 1) return;
        const l = {};
        for (const c of COLUNAS) l[c.key] = row.getCell(c.key).value ?? "";
        const texto = semAcento(`${l.produto} ${l.marca}`).replace(/-/g, "");
        if (palavras.every((p) => texto.includes(p))) achados.push({ dia: aba.name, ...l });
      });
    });
    resultados.push({ termo, achados: achados.sort((a, b) => (a.dia + a.hora < b.dia + b.hora ? 1 : -1)) });
  }
  return resultados;
}

export function textoBusca(resultados) {
  return resultados.map(({ termo, achados }) => {
    if (!achados.length) return `🔎 *${termo}*: não encontrei nenhum pedido.`;
    const linhas = achados.slice(0, 5).map((a) =>
      `• ${a.dia.split("-").reverse().join("/")} ${a.hora}: *${a.vendedor || "?"}* (${a.empresa || "sem empresa"}): ${a.quantidade} ${a.unidade} ${a.produto} ${a.marca}`.replace(/ +/g, " "));
    return `🔎 *${termo}*\n${linhas.join("\n")}${achados.length > 5 ? `\n…e mais ${achados.length - 5}` : ""}`;
  }).join("\n\n");
}
