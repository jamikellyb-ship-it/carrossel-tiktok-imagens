# Bot de pedidos no WhatsApp

Toda vez que você manda um pedido para um vendedor no WhatsApp, o bot lê a mensagem, entende o que foi pedido e coloca na **planilha do dia** (`pedidos.xlsx`, uma aba por dia):

| Hora | Empresa | Vendedor | Produto | Marca | Quantidade | Unidade | Telefone | Mensagem original |
|---|---|---|---|---|---|---|---|---|

Você continua usando o WhatsApp normalmente. O bot nunca escreve para o vendedor: ele só escreve na sua conversa **"Você"** (a de mensagem para si mesmo).

## Como funciona
1. O bot entra no seu WhatsApp como "aparelho conectado" (igual ao WhatsApp Web).
2. A cada mensagem que **você envia** numa conversa individual, o Claude lê a mensagem junto com as últimas 10 da conversa e decide se ela é um pedido.
3. Se for, ele separa produto, marca, quantidade e unidade e grava na planilha. Empresa e vendedor vêm do `vendedores.json`; se o número não estiver lá, ele usa o nome do contato salvo no celular.

## Instalação (no seu computador ou num servidor que fique ligado)
Precisa do [Node.js 18 ou mais novo](https://nodejs.org).

```bash
cd bot-pedidos-whatsapp
npm install
cp .env.example .env                       # coloque sua ANTHROPIC_API_KEY
cp vendedores.example.json vendedores.json # cadastre seus vendedores (opcional, mas recomendado)
npm start
```
Na primeira vez aparece um QR code. No celular: **WhatsApp > Aparelhos conectados > Conectar aparelho**. Depois disso a sessão fica salva.

Para testar a leitura dos pedidos sem conectar ao WhatsApp: `npm run teste`.

## Cadastro dos vendedores (`vendedores.json`)
Número com DDI e DDD, só dígitos:
```json
{
  "5511999998888": { "empresa": "Distribuidora Sul", "vendedor": "Carlos" }
}
```
Com `SO_VENDEDORES_CADASTRADOS=true` no `.env`, o bot só olha as conversas desses números. Assim ele não lê suas conversas pessoais e você gasta menos com a API.

## Comandos (mande na sua conversa "Você")
- `!pedidos`: lista dos pedidos de hoje, agrupada por empresa
- `!pedidos 2026-11-29`: lista de outro dia
- `!planilha`: o bot te manda o arquivo Excel
- `!desfazer`: apaga o último pedido registrado (se ele entendeu errado)
- `!buscar rollon nivea, aerosol nivea`: mostra em qual vendedor e em que dia você pediu cada produto (também funciona com `?` no lugar de `!buscar`)
- `!ajuda`: mostra os comandos

## Bom saber
- **O bot só funciona enquanto estiver rodando.** Se o computador desligar, os pedidos feitos nesse tempo não entram. Para funcionar 24h, rode num servidor (uma VPS barata) com `pm2 start index.js --name pedidos`.
- Ele usa a biblioteca **whatsapp-web.js**, que não é oficial. O WhatsApp não aprova esse tipo de automação. Como o bot só lê suas mensagens e escreve só para você mesmo, o risco é baixo, mas existe. A API oficial (WhatsApp Business) não serve para isso, porque não consegue ler as conversas que você faz com terceiros.
- Mensagens editadas, áudios e fotos de lista não são lidos, só texto.
- Custo: cada mensagem enviada numa conversa monitorada gera uma chamada pequena ao Claude, que custa frações de centavo. Se o Claude se recusar a ler alguma mensagem por regra de segurança, o bot tenta sozinho com outro modelo (`fallbacks: "default"`).
