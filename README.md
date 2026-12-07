# ChatNoWhatsapp

Extensão para Firefox que dá ao **chatgpt.com** a aparência do WhatsApp Web, mantendo as conversas, o editor e as ações do ChatGPT.

[English](docs/README.en.md) · [Repositório](https://github.com/oyogi/chat-no-whatsapp)

**0.6.0 · Firefox Desktop 140+ · pacote ainda não assinado**

![Prévia com uma conversa fictícia](docs/screenshots/demo-dark.png)

A prévia usa uma página de teste. [Tema claro](docs/screenshots/demo-light.png) · [Validação](docs/VERIFICATION.md).

## Instalar para testar

1. Baixe e extraia as fontes ou use o ZIP da extensão.
2. Abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e selecione `extension/manifest.json` ou o ZIP.
4. Abra ou recarregue [chatgpt.com](https://chatgpt.com/) e use o botão da extensão para ajustar a aparência.

A instalação temporária termina ao reiniciar o Firefox. Para instalação permanente, o pacote precisa da assinatura da Mozilla; veja [Publicação](docs/AMO.md).

**Vindo da 0.4 ou anterior?** Desative ou remova a versão antiga antes de instalar a versão atual. Desde a 0.5, o identificador é `chat-no-whatsapp@oyogi`; não há migração automática das preferências da identidade anterior. A 0.6 mantém o mesmo ID da 0.5.

## Recursos

- Barra lateral com busca, filtros, imagens locais e avatares de grupo para projetos.
- Balões de mensagem, horários originais disponíveis e indicador “digitando…” durante processamento nativo.
- Editor compacto, emojis e anexos; atalhos nativos com seus ícones e menus, além de voz/vídeo quando disponíveis.
- Temas escuro, claro e do sistema; interface em português e inglês.
- Título e favicon de aba do WhatsApp enquanto o tema está ativo.
- Nome do assistente e controles nativos configuráveis. **Alt + Shift + W** ativa ou desativa o tema.

A busca filtra apenas os itens já carregados. O serviço e a URL continuam sendo ChatGPT. Mudanças no site podem exigir atualizações da extensão.

## Desenvolvimento

Na pasta do projeto:

```bash
npm ci
npm run check
npm run build
```

O build gera `dist/chat-no-whatsapp-0.6.0.zip` e `.xpi`, ambos não assinados. Ambiente, comandos, Conventional Commits e testes: [CONTRIBUTING.md](CONTRIBUTING.md).

## Privacidade e licença

Preferências locais, imagens incluídas no pacote e nenhuma telemetria ou transmissão de conversas pela extensão. O acesso é limitado a `chatgpt.com` e à permissão `storage`. [Política de privacidade](PRIVACY.md).

Código próprio sob [MIT](LICENSE). Fundo, favicon e outros recursos de terceiros seguem os [avisos de origem e licença](THIRD_PARTY_NOTICES.md). O projeto é independente, sem afiliação com OpenAI, WhatsApp ou Meta.

[Preparação para a AMO](docs/AMO.md) · [Testes manuais](docs/TESTING.md) · [Segurança](SECURITY.md)
