# Análise: Mercanfrios (01/12/2026)

Base: `PROJETO-MERCANFRIOS-COMPLETO.md`, `CATALOGO-CLUBE-DESCONTOS-18052026.md`, `PROMPT-MELHORIAS-SISTEMA-INTELIGENTE.md` e o bot `bot-pedidos-whatsapp/` que já está neste repositório.

> **Não estão aqui:** `mercanfrios-v3-robusto.html`, `Sistema_Pedidos_Mercanfrios.xlsx`, `QUICK-START-AGENTE-WHATSAPP.md`, `agent.py`, `CLAUDE.md`, `MEMORY-AGENTE-WHATSAPP.md`. O que escrevi sobre eles vem só da descrição nos documentos. Antes de mexer no app, preciso desses arquivos.

## 1. Estado atual

| Peça | Situação | Observação |
|---|---|---|
| Planilha de pedidos (6 abas) | Pronta | Não vi o arquivo. Os dados dela podem alimentar o banco inicial. |
| App web V3 (HTML puro) | Funciona, exceto o chat de IA | Os dados ficam no próprio navegador ou no arquivo. Não há banco compartilhado entre Jami, pai e irmão. |
| Comparador de preços | Funciona no app | Depende de colar o texto manualmente. |
| Chat de IA (Groq) | **Quebrado** | Usa modelo antigo e chave exposta (ver riscos 1 e 2). |
| Bot de pedidos (`bot-pedidos-whatsapp/`, Node) | Pronto, não testado com WhatsApp real | Registra os pedidos que **Jami envia**. Não lê preços que **chegam** dos fornecedores. Grava em Excel, não em banco. |
| Agente WhatsApp (FastAPI + Evolution) | Só no papel | O `QUICK-START` tem erros conhecidos (seção 3). |

## 2. Riscos, do mais urgente ao menos urgente

1. **Chave da Groq exposta**: ela está nos HTML e no `QUICK-START`. Qualquer pessoa com esses arquivos pode usar a conta. **Revogar hoje** no console da Groq e gerar outra, guardada só em `.env`.
2. **Modelo descontinuado**: o `mixtral-8x7b-32768` saiu da Groq e nunca leu imagem. Provavelmente é a causa do erro no chat da V3. Os modelos de visão listados hoje na Groq são `qwen/qwen3.8-27b`, `qwen/qwen3.6-27b` e Llama 4 Scout/Maverick. Confirmar na lista ao vivo antes de fixar um.
3. **WhatsApp não oficial**: tanto a Evolution API (baseada no Baileys) quanto o `whatsapp-web.js` do bot atual usam o WhatsApp de forma não oficial. Existe risco de bloqueio do número. A API oficial (Cloud API) é segura, mas exige **um número só para ela** e não lê as conversas do celular da Jami. Os fornecedores teriam que mandar para esse número, ou a Jami encaminharia. Ver decisão D1 no `PLANO.md`.
4. **Imagens e PDFs erram mais que texto**: abreviações como "ABS HIG Intimus Prot NOT SC C/ABA", "tipos", "L4P3" e preço "/un" em embalagem com várias unidades confundem qualquer modelo. Sem uma **fila de revisão**, preço errado vai parar no histórico e contamina as recomendações.
5. **Dois códigos para o mesmo problema**: o bot em Node e o backend planejado em Python vão divergir. Precisa escolher um só.
6. **Dados que não são medições**: economia de R$ 830/mês, ROI e notas 9,5/10 dos fornecedores são estimativas. Não entram em relatório.
7. **Um computador só**: se o banco fica num PC da loja sem backup, um HD queimado apaga o histórico.
8. **Faltam os números de WhatsApp dos 12 fornecedores**: sem eles, a identificação automática não funciona. O código de exemplo usa `5587999999999`.

## 3. Erros conhecidos do código anterior

| # | Problema | Correção |
|---|---|---|
| 1 | `client.messages.create` (Anthropic) usado com o cliente da Groq | Camada `ia/` com dois provedores: Groq (`chat.completions.create`) e Claude (`messages`). Escolha pelo `.env`. |
| 2 | `io` usado sem `import` no `agent.py` | Código novo com testes; nada copiado sem rodar. |
| 3 | Chave no código | `.env` + `.gitignore`; o sistema não inicia sem a chave. |
| 4 | `identify_vendor` com números de exemplo | Tabela `fornecedores.whatsapp`, preenchida pela Jami; número desconhecido entra como "desconhecido" e não é processado. |
| 5 | Métricas inventadas | Relatórios mostram só dados do banco. |

## 4. O que o catálogo de 18/05 ensina para o modelo de dados

- **Preço unitário ≠ preço da embalagem**: "Huggies Max Prot Hiper G 66un, R$ 75,17" é preço do pacote; "/un" no catálogo é por unidade vendida. São dois campos, mais `qtd_embalagem`.
- **Condição comercial é parte do preço**: o Colgate só vale para "faixas 4 e 5 + 14 famílias + combos". Vai no campo `condicao`, e esse preço não entra na comparação com preço sem condição.
- **Promoção tem validade**: `promocao = true` + `validade`. Se a validade não vier escrita, fica "a confirmar".
- **Variantes** ("tipos", "C/ABA", "NOT", "SV") vão em `variante`. Os nomes são normalizados por uma tabela de **apelidos** (`aliases`).
- **O distribuidor não aparece nas imagens**: fica "a confirmar". Nada é cadastrado como verdade sem a Jami confirmar.
- **Fora do escopo da Jami**: Pinho Sol, Ajax, Ola, Fini e Pirakids são do pai e do irmão. O sistema precisa de categoria por responsável desde o começo, mesmo que as permissões fiquem para depois.

## 5. Conclusão

Dá para fazer. A ordem certa é: **segurança → banco único → extração com revisão → bot → inteligência**. O ponto que mais muda o projeto é **como o WhatsApp é conectado** (D1 no plano), e essa decisão é da Jami.
