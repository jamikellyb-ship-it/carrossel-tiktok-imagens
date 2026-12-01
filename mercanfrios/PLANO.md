# Plano: Sistema inteligente Mercanfrios

Nada abaixo será implementado sem a aprovação da Jami. As decisões D1 a D5 vêm primeiro.

## Decisões necessárias

| # | Pergunta | Opções | Minha recomendação |
|---|---|---|---|
| D1 | Como conectar o WhatsApp? | **(a)** Evolution API no número da Jami: lê tudo, não é oficial, risco de bloqueio. **(b)** Evolution API num **segundo chip** só para o sistema: fornecedores mandam ou Jami encaminha para ele; o risco de bloqueio fica no chip extra. **(c)** API oficial (Cloud API) num segundo número: zero risco de bloqueio, mas exige cadastro na Meta e cobra por conversa iniciada pela empresa. | **(b)**. Protege o número principal e não depende de aprovação da Meta. Dá para migrar para (c) depois sem refazer o resto. |
| D2 | Qual IA usar por padrão? | Groq: grátis, mais fraca em texto bagunçado e imagem. Claude: pago (centavos por catálogo), mais preciso. | Configurável. Rodar os testes com as duas e escolher pelos números de acerto, não por opinião. |
| D3 | Onde o sistema roda? | PC da loja (grátis, desliga junto) ou servidor alugado (VPS, liga 24h, custo mensal baixo). | VPS. O webhook da Evolution precisa estar sempre no ar. |
| D4 | O que fazer com o bot de pedidos em Node? | Manter separado ou juntar ao backend novo. | Juntar: refazer em Python e aposentar o Node. Um código só. |
| D5 | Como nasce um pedido? | Automático, a partir da mensagem que a Jami manda ao fornecedor (como o bot atual), ou rascunho criado pelo sistema e aprovado com "ok". | Os dois: captura automática **e** rascunho aprovado (sugestão 1). |

## Fases

### Fase 0: Segurança e fundação (curta)
- Revogar a chave Groq; `.env.example`; `.gitignore`.
- Estrutura `backend/` (FastAPI + SQLite + SQLAlchemy), `ia/` com provedor Groq/Claude.
- Tabelas: `fornecedores`, `produtos`, `aliases`, `precos` (unitário, embalagem, qtd_embalagem, condição, promoção, validade, origem), `revisao`, `pedidos`, `itens_pedido`, `mensagens_log`.
- Carga inicial: 12 fornecedores e os preços de referência da seção 5. O que faltar fica "a confirmar".

**Aceite:** o projeto sobe com `uvicorn`; nenhuma chave em arquivo versionado; o banco tem os 12 fornecedores.

### Fase 1: MVP (bot + extração + pedidos básicos)
1. **Webhook Evolution**: recebe texto, imagem e PDF. Identifica o fornecedor pelo número; número desconhecido é registrado e ignorado.
2. **Extração**: JSON validado com Pydantic. Campo obrigatório faltando → revisão. Preço fora da faixa plausível da categoria → revisão. Apelidos normalizam nomes ("rollon dove" = "Rollon Dove 50ml").
3. **Fila de revisão no WhatsApp da Jami**: "Li 37 itens do Daniel. 3 precisam de revisão: …". Ela responde `ok` ou corrige.
4. **Comandos** (só para a Jami): `preço dove`, `melhor preço shampoo palmolive`, `pedidos da semana`, `resumo`, `buscar rollon nivea`.
5. **Pedidos**: status (rascunho → enviado → confirmado → recebido/cancelado), listagem por fornecedor e semana com totais, exportação XLSX.
6. **Logs**: cada mensagem, o JSON extraído e a decisão (salvo, revisão, rejeitado).
7. **Testes**: catálogo de 18/05 (54 itens) + as 10 mensagens que a Jami vai mandar.

**Aceite:**
- Catálogo 18/05: ≥ 95% dos itens com produto, preço e quantidade da embalagem corretos; Colgate com `condicao` preenchida; nenhum item com distribuidor inventado.
- 10 mensagens reais: tudo certo ou na revisão, nada errado salvo direto.
- Número desconhecido: nada processado.
- Zero mensagens enviadas a fornecedor (verificado por teste).

### Fase 2: Inteligência
- Histórico por produto (quem, quando, quanto, subiu ou caiu) e gráfico no app.
- Melhor preço + economia sobre o segundo colocado em cada item de pedido.
- Alertas: aumento > X% (padrão 5%), promoção vencendo em 3 dias.
- "Pedido ótimo": divide a lista entre fornecedores pelo menor custo total, respeitando o pedido mínimo/frete quando cadastrado.
- Resumo semanal automático no WhatsApp: top 5 preços, maiores aumentos, pedidos em aberto.
- App V3 passa a ler e gravar pela API do backend, em vez de dados locais.

**Aceite:** com dados reais de 2 semanas, os alertas batem com a conferência manual; o pedido ótimo nunca custa mais que o melhor fornecedor único.

### Fase 3: Automação e multiusuário
- Texto do pedido pronto para copiar e enviar ao fornecedor depois do "ok" (o sistema nunca envia sozinho).
- Permissões por categoria (Jami, pai, irmão).
- Leitura de nota fiscal para conferir o preço cobrado contra o combinado.
- Backup automático.

## Sugestões avaliadas

| # | Sugestão | Quando | Custo | Risco | Comentário |
|---|---|---|---|---|---|
| 1 | Confirmação de pedido por WhatsApp (rascunho → "ok" → texto para copiar) | **Agora (Fase 1)** | Baixo | Baixo | Resolve D5 e mantém a regra de nunca enviar sem aprovação. |
| 2 | Estoque mínimo com alerta | Depois (Fase 2) | Médio | Médio | Só funciona se alguém atualizar o estoque. Sem integração com o caixa, vira mais uma tarefa manual. Começar só pelos 20 itens que mais giram. |
| 3 | Histórico de promoções ("Clube de Descontos" recorrente) | Fase 2 | Baixo | Baixo | Sai quase de graça depois que `promocao` e `validade` existem. Mostra se a "promoção" é mesmo mais barata que o preço normal. |
| 4 | Nota fiscal/boleto × preço combinado | Fase 3 | Médio | Médio | Muito útil (pega cobrança errada). O XML da NF-e é bem mais confiável que foto do DANFE; preferir XML. |
| 5 | Painel de fornecedores (pontualidade, aumentos, faltas) | Fase 2 parcial | Médio | Baixo | Aumentos saem do histórico automaticamente. Pontualidade e faltas exigem registrar o recebimento, o que depende do status "recebido". |
| 6 | Backup automático + exportação semanal no Google Drive | **Agora (Fase 1, versão simples)** | Baixo | Baixo | Copiar o SQLite por dia é trivial e evita perder tudo. A integração com o Drive vem depois. |
| 7 | Permissões por pessoa | Fase 3 | Médio | Baixo | Criar o campo `responsavel` por categoria já na Fase 0; o controle de acesso vem depois. |
| 8 | Modo offline | Não recomendo agora | Alto | Alto | Sincronização com conflito é o tipo de coisa que dá mais bug que valor. O WhatsApp já é o "modo celular". Reavaliar se a internet da loja cair com frequência. |

## O que preciso da Jami para começar
1. Respostas às decisões D1–D5.
2. Os arquivos: `mercanfrios-v3-robusto.html`, `Sistema_Pedidos_Mercanfrios.xlsx`, `QUICK-START-AGENTE-WHATSAPP.md`, `agent.py`.
3. Números de WhatsApp dos 12 fornecedores.
4. As 10 mensagens de exemplo.
5. Confirmação de que a chave Groq antiga foi revogada.
