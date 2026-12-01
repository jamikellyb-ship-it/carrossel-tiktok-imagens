// Bot que lê os pedidos que VOCÊ manda aos vendedores e monta a lista do dia.
import "dotenv/config";
import fs from "node:fs";
import qrcode from "qrcode-terminal";
import pkg from "whatsapp-web.js";
import { extrairPedido } from "./extrair.js";
import { registrar, itensDoDia, resumo, removerUltimoPedido, buscar, textoBusca, ARQUIVO, hoje } from "./planilha.js";

const { Client, LocalAuth, MessageMedia } = pkg;

// vendedores.json: { "5511999999999": { "empresa": "Distribuidora X", "vendedor": "Carlos" } }
const vendedores = fs.existsSync("vendedores.json")
  ? JSON.parse(fs.readFileSync("vendedores.json", "utf8"))
  : {};
const SO_CADASTRADOS = process.env.SO_VENDEDORES_CADASTRADOS === "true";

const client = new Client({
  authStrategy: new LocalAuth(), // guarda a sessão: só precisa ler o QR uma vez
  puppeteer: {
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  },
});

client.on("qr", (qr) => {
  console.log("Abra o WhatsApp no celular > Aparelhos conectados > Conectar aparelho, e leia o QR:");
  qrcode.generate(qr, { small: true });
});
client.on("ready", () => console.log("✅ Bot conectado. Lendo seus pedidos..."));
client.on("disconnected", (r) => console.log("⚠️ Desconectado:", r));

const meuId = () => client.info?.wid?._serialized;

client.on("message_create", async (msg) => {
  try {
    if (!msg.fromMe || msg.type !== "chat" || !msg.body?.trim()) return;

    // ---- Comandos na conversa "Você" (mensagem para si mesmo) ----
    if (msg.to === meuId()) return await comando(msg);

    if (msg.to.endsWith("@g.us") || msg.to.endsWith("@broadcast")) return; // ignora grupos/status
    const telefone = msg.to.split("@")[0];
    const cadastro = vendedores[telefone];
    if (SO_CADASTRADOS && !cadastro) return;

    const chat = await msg.getChat();
    const contato = await chat.getContact();
    const anteriores = (await chat.fetchMessages({ limit: 11 }))
      .filter((m) => m.id._serialized !== msg.id._serialized && m.body)
      .slice(-10)
      .map((m) => `${m.fromMe ? "Eu" : "Vendedor"}: ${m.body}`);

    const pedido = await extrairPedido({
      novaMensagem: msg.body,
      historico: anteriores,
      nomeContato: contato.name || contato.pushname || chat.name,
      cadastro,
    });
    if (!pedido?.eh_pedido || !pedido.itens.length) return;

    await registrar(pedido, { telefone, mensagem: msg.body, data: new Date(msg.timestamp * 1000) });
    console.log(`🛒 ${pedido.empresa || "?"} / ${pedido.vendedor}: ${pedido.itens.length} item(ns)`);

    if (process.env.AVISAR_NO_WHATSAPP !== "false") {
      const itens = pedido.itens.map((i) => `• ${i.quantidade} ${i.unidade} ${i.produto} ${i.marca}`.replace(/ +/g, " ").trim());
      await client.sendMessage(meuId(), `✅ Registrado — ${pedido.empresa || pedido.vendedor}\n${itens.join("\n")}`);
    }
  } catch (e) {
    console.error("Erro ao processar mensagem:", e);
  }
});

async function comando(msg) {
  const texto = msg.body.trim().toLowerCase();
  if (/^(✅|📋|🔎|↩️)/u.test(texto)) return; // respostas do próprio bot
  if (texto === "!pedidos" || texto.startsWith("!pedidos ")) {
    const dia = texto.split(" ")[1] || hoje(); // !pedidos 2026-11-29
    return msg.reply(resumo(await itensDoDia(dia), dia));
  }
  if (texto.startsWith("!buscar ") || texto.startsWith("?")) {
    const consulta = msg.body.trim().replace(/^!buscar\s+|^\?\s*/i, ""); // !buscar rollon nivea, aerosol nivea
    return msg.reply(textoBusca(await buscar(consulta)));
  }
  if (texto === "!planilha") {
    if (!fs.existsSync(ARQUIVO)) return msg.reply("Ainda não há planilha.");
    return client.sendMessage(meuId(), MessageMedia.fromFilePath(ARQUIVO), { sendMediaAsDocument: true });
  }
  if (texto === "!desfazer") {
    const n = await removerUltimoPedido();
    return msg.reply(n ? `↩️ Removi o último pedido (${n} item(ns)).` : "Nada para desfazer hoje.");
  }
  if (texto === "!ajuda") {
    return msg.reply("Comandos:\n!pedidos — lista de hoje\n!pedidos AAAA-MM-DD — outro dia\n!planilha — recebe o Excel\n!desfazer — apaga o último pedido registrado\n!buscar produto — em qual vendedor pedi (ex.: !buscar rollon nivea, aerosol nivea)");
  }
}

client.initialize();
