// Usa o Claude para ler uma mensagem de pedido e devolver os dados estruturados.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";

const client = new Anthropic(); // lê ANTHROPIC_API_KEY do .env

const ItemSchema = z.object({
  produto: z.string().describe("Nome do produto, sem a marca"),
  marca: z.string().describe("Marca do produto; vazio se não informada"),
  quantidade: z.number().describe("Quantidade pedida"),
  unidade: z.string().describe("Unidade: cx, un, fardo, kg, pct... vazio se não informada"),
});

const PedidoSchema = z.object({
  eh_pedido: z.boolean().describe("true só se a NOVA mensagem faz um pedido de compra"),
  empresa: z.string().describe("Empresa/fornecedor do vendedor; vazio se não souber"),
  vendedor: z.string().describe("Nome do vendedor; vazio se não souber"),
  itens: z.array(ItemSchema),
});

const SISTEMA = `Você analisa conversas de WhatsApp entre um comprador e vendedores/representantes comerciais.
Receberá o histórico recente da conversa (só como contexto) e a NOVA mensagem enviada pelo comprador.
Decida se a NOVA mensagem é um pedido de compra (ex.: "me manda 5 cx de leite Italac", "quero 10 fardos de coca 2L").
Saudações, perguntas de preço, negociação ou confirmações não são pedido.
Extraia SOMENTE os itens que estão na NOVA mensagem — nunca repita itens de mensagens anteriores.
Se a marca não estiver explícita, deduza do contexto se der; senão deixe vazio.
Normalize nomes de produtos (primeira letra maiúscula, sem abreviações óbvias), mantendo a especificação (ex.: "Leite integral 1L").`;

/**
 * @param {object} p
 * @param {string} p.novaMensagem
 * @param {string[]} p.historico  linhas "Eu: ..." / "Vendedor: ..."
 * @param {string} p.nomeContato  nome salvo no celular
 * @param {{empresa?: string, vendedor?: string}} [p.cadastro]
 */
export async function extrairPedido({ novaMensagem, historico, nomeContato, cadastro = {} }) {
  const prompt = [
    `Contato no celular: ${nomeContato || "(sem nome)"}`,
    cadastro.empresa ? `Empresa cadastrada: ${cadastro.empresa}` : "",
    cadastro.vendedor ? `Vendedor cadastrado: ${cadastro.vendedor}` : "",
    "",
    "<historico>",
    historico.join("\n") || "(vazio)",
    "</historico>",
    "",
    "<nova_mensagem>",
    novaMensagem,
    "</nova_mensagem>",
  ].join("\n");

  const resp = await client.beta.messages.parse({
    model: process.env.CLAUDE_MODEL || "claude-opus-5-5",
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(PedidoSchema) },
    system: SISTEMA,
    messages: [{ role: "user", content: prompt }],
  });

  if (resp.stop_reason === "refusal" || !resp.parsed_output) return null;
  const pedido = resp.parsed_output;
  // O cadastro manda mais que o palpite do modelo
  if (cadastro.empresa) pedido.empresa = cadastro.empresa;
  if (cadastro.vendedor) pedido.vendedor = cadastro.vendedor;
  if (!pedido.vendedor) pedido.vendedor = nomeContato || "";
  return pedido;
}
