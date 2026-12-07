# Firefox Add-ons — preparação para submissão

**ChatNoWhatsapp 1.0.1** é um pacote de teste não assinado. Não foi submetido ou aprovado.

## Pendência obrigatória

A versão usa o papel de parede e 19 vetores de interface do WhatsApp, conforme solicitado. O favicon e o wordmark oficiais foram removidos. Os direitos de redistribuição desses recursos e o uso da marca no nome precisam ser verificados antes de distribuir ou assinar publicamente. Consulte THIRD_PARTY_NOTICES.md e a seção 5(c) do acordo da Mozilla. Não declare que os ativos de terceiros são MIT.

## Manifesto e privacidade

- Firefox Desktop 140+, Manifest V3, ID chat-no-whatsapp@oyogi.
- Content script limitado a https://chatgpt.com/*; permissão storage apenas para preferências.
- Nenhuma requisição de rede da extensão, acesso a cookies/tokens de sessão ou API de histórico.
- Horários originais dos dados locais ou do menu nativo da mensagem. Valores indisponíveis ficam ocultos.
- data_collection_permissions.required: ["none"].
- Código sem minificação, ativos locais, nenhuma integração com WhatsApp.

## Notas para a revisão (English)

Independent appearance customization for chatgpt.com, not an official client or affiliate of OpenAI, Meta or WhatsApp. The website remains ChatGPT. The extension does not send requests, access credentials, transmit user data, or alter message submission. Settings remain in local extension storage. The tab explicitly identifies ChatGPT; the sidebar displays WhatsApp as a visual reference, not an official service. Original timestamps are read from locally available page metadata, the native message-menu properties or its displayed clock. Opening a menu may be required when its label is lazy-mounted. No guessed timestamps are displayed.

For testing, open a ChatGPT conversation in Firefox 140 or later. Toggle the theme, switch conversations, open a native message menu, test a long draft and a wide table, and disable the theme to restore the native interface. If a test account is needed, supply a dedicated, authorized account through the private reviewer channel, never a personal login in the source package. Confirm third-party asset rights before submission.

## Envio, após resolver os direitos e testar em sessão real

1. Execute npm ci, npm run check, npm run test:browser e npm run build.
2. Acesse https://addons.mozilla.org/developers/ e selecione Submit a New Add-on.
3. Envie o ZIP/XPI de dist, escolha a modalidade de distribuição e preencha a listagem, política de privacidade e notas para revisão.
4. Acompanhe a revisão da Mozilla; nenhum teste garante aprovação.

Referências oficiais:
- https://extensionworkshop.com/documentation/publish/add-on-policies/
- https://extensionworkshop.com/documentation/publish/firefox-add-on-distribution-agreement/
- https://extensionworkshop.com/documentation/publish/submitting-an-add-on/
