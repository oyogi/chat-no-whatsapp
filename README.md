<div align="center">

# ChatNoWhatsapp

**Um tema para o Firefox que dá ao ChatGPT a aparência do WhatsApp Web.**

![Firefox 140+](https://img.shields.io/badge/Firefox-140%2B-ff7139?logo=firefoxbrowser&logoColor=white)
[![Verificações](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml)

[Instalação](#instalação) · [Tema claro](docs/screenshots/demo-light.png) · [Tema escuro](docs/screenshots/demo-dark.png) · [Privacidade](PRIVACY.md#português) · [English](docs/README.en.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/demo-dark.png">
  <img src="docs/screenshots/demo-light.png" width="820" alt="Conversa fictícia com balões de mensagem, lista de conversas e editor do ChatGPT.">
</picture>

</div>

A extensão muda o visual de `chatgpt.com` e mantém o editor, os anexos e os
menus do próprio ChatGPT. Ela não se conecta ao WhatsApp. Use
<kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>W</kbd> para alternar entre o tema e o visual original.

## Instalação

1. Baixe o [código-fonte em ZIP](https://github.com/oyogi/chat-no-whatsapp/archive/refs/heads/main.zip) e extraia a pasta.
2. No **Firefox para computador 140 ou superior**, abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária…** e selecione `extension/manifest.json` na pasta extraída.
4. Abra ou recarregue [chatgpt.com](https://chatgpt.com/).

A instalação termina ao reiniciar o Firefox. O pacote ainda não tem assinatura
da Mozilla. Verifique os [direitos sobre os recursos gráficos](THIRD_PARTY_NOTICES.md)
antes de qualquer distribuição pública.

## Uso

- No botão da extensão, escolha o tema claro, escuro ou do sistema e ajuste o nome do assistente.
- Na lateral, pesquise entre as conversas já carregadas. Use <kbd>Esc</kbd> para fechar a busca.
- Abra o [menu de uma mensagem](docs/screenshots/message-menu-dark.png) ou escreva [em várias linhas](docs/screenshots/composer-multiline-dark.png) no editor original.

Os horários vêm dos metadados locais ou do menu da mensagem. Quando o site
não informa a hora, ela fica oculta. A interface acompanha o idioma do Firefox
em português do Brasil e inglês.

## Desenvolvimento

Com Node.js 22+ e Python 3.10+, rode os comandos na raiz do projeto.

```bash
npm ci
npm run check
npm run build
```

O build grava os pacotes `.zip` e `.xpi` em `dist/`.
Os [testes de navegador](docs/TESTING.md) usam conversas fictícias.

## Privacidade e licença

A extensão salva as preferências no Firefox. Ela não faz requisições de rede,
não lê tokens e não envia telemetria. Veja a [política de privacidade](PRIVACY.md#português).

O [código próprio é MIT](LICENSE). Os [recursos de terceiros](THIRD_PARTY_NOTICES.md)
têm condições próprias. Projeto independente, sem vínculo com OpenAI, Meta ou WhatsApp.

[Acessibilidade](ACCESSIBILITY.md) · [Como contribuir](CONTRIBUTING.md) · [Relatar um problema](https://github.com/oyogi/chat-no-whatsapp/issues/new?template=bug.yml) · [Segurança](SECURITY.md) · [Mudanças](CHANGELOG.md)
