# ChatNoWhatsapp

Extensão para Firefox que dá ao **chatgpt.com** a aparência do WhatsApp Web, mantendo as conversas, o editor e as ações do ChatGPT.

[English](docs/README.en.md)

![Prévia com uma conversa fictícia](docs/screenshots/demo-dark.png)

## Instalação

Requer **Firefox Desktop 140 ou superior**.

1. No GitHub, escolha **Code → Download ZIP** e extraia o arquivo.
2. Abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e selecione `extension/manifest.json` na pasta extraída.
4. Abra ou recarregue `chatgpt.com`.

A instalação termina ao reiniciar o Firefox. O pacote ainda não tem assinatura da Mozilla.

## Uso

Use o ChatGPT normalmente. O tema inclui busca e filtros na lateral, fotos, balões, emojis e indicador de “digitando…”. Os horários aparecem quando os dados originais estão disponíveis; a busca filtra os itens já carregados.

No botão da extensão, escolha o tema escuro, claro ou do sistema e ajuste o nome do assistente. **Alt + Shift + W** ativa ou desativa o visual. A interface está disponível em português e inglês.

## Desenvolvimento

Com Node.js 22+ e Python 3.10+, execute na pasta do projeto:

```bash
npm ci
npm run check
npm run build
```

O build gera os pacotes `.zip` e `.xpi` em `dist/`.

## Privacidade e licença

Processamento e preferências locais, sem telemetria ou envio de conversas pela extensão.

Código próprio sob [MIT](LICENSE); recursos de terceiros seguem os [avisos de licença](THIRD_PARTY_NOTICES.md). Projeto independente, sem afiliação com OpenAI, WhatsApp ou Meta.
