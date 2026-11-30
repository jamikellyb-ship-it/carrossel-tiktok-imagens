// Testa a leitura de pedidos sem conectar ao WhatsApp: npm run teste
import "dotenv/config";
import { extrairPedido } from "./extrair.js";

const exemplos = [
  { novaMensagem: "Bom dia Carlos, tudo bem?", historico: [] },
  { novaMensagem: "me manda 5 cx de leite integral italac e 10 fardos de coca 2L", historico: ["Vendedor: Bom dia! Hoje tem promoção de Italac"] },
  { novaMensagem: "e mais 3 do mesmo", historico: ["Eu: quero 2 cx de sabão em pó Omo 1,6kg", "Vendedor: anotado"] },
];
for (const ex of exemplos) {
  const r = await extrairPedido({ ...ex, nomeContato: "Carlos Distrib. Sul", cadastro: {} });
  console.log(`\n> ${ex.novaMensagem}\n`, JSON.stringify(r, null, 2));
}
