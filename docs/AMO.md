# Publicação no Firefox Add-ons

Este documento prepara uma possível submissão do **ChatNoWhatsapp 0.3.0**. A versão atual é de desenvolvimento privado: a distribuição pública depende de resolver os direitos sobre ativos e marca, além dos testes de aceitação. Não houve submissão, assinatura ou aprovação da Mozilla, e os testes com fixtures não comprovam uso em uma conta real do ChatGPT.

## Antes de distribuir publicamente

Esta versão incorpora o favicon e o fundo indicados nas referências do WhatsApp Web, carregados de arquivos locais. Esses ativos estão excluídos da licença MIT do código; consulte [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). A existência de URLs públicas não estabelece licença de redistribuição.

As [diretrizes da Meta](https://www.meta.com/brand/resources/whatsapp/whatsapp-brand/) restringem o uso e a combinação da marca WhatsApp em nomes de produtos e outros materiais. O nome ChatNoWhatsapp, o título/favicon da aba, o cabeçalho e o fundo precisam de avaliação antes de uma listagem pública. É necessário documentar autorização aplicável ou adequar nome e recursos gráficos. Este guia não declara esses direitos resolvidos. A distribuição não listada também está sujeita às [políticas de complementos da Mozilla](https://extensionworkshop.com/documentation/publish/add-on-policies/).

## Escopo da versão

- Firefox **Desktop 140+**, Manifest V3.
- Acesso de content script limitado a `https://chatgpt.com/*`.
- Permissão de API: `storage`, para preferências locais.
- `browser_specific_settings.gecko.data_collection_permissions.required` definido como `["none"]`.
- Código e ativos incluídos no pacote, sem minificação, backend ou bibliotecas de execução.
- Produto identificado como ChatNoWhatsapp no popup; nenhuma afiliação com OpenAI, WhatsApp ou Meta.
- Cabeçalho lateral e título da aba WhatsApp; favicon e fundo do WhatsApp incluídos localmente, com direitos de redistribuição ainda a resolver.
- Tema escuro como padrão de novas instalações; preferências compatíveis existentes preservadas.
- Quatro preferências: ativação, esquema de cores, nome do assistente e exibição de controles nativos.
- Barra lateral e filtros ligados aos itens reais do site; adaptação à estrutura da conversa Work fornecida e preservação dos controles nativos.

O mínimo 140 permite usar o mecanismo integrado de declaração de coleta. Novas submissões à AMO precisam declarar também a ausência de coleta. Consulte as fontes oficiais ao preparar uma nova versão; requisitos da loja podem mudar.

## Rascunho de listagem

Revisar estes textos depois de resolver nome e ativos. Eles descrevem a versão privada atual e não são uma listagem publicada.

### Português

**Nome:** ChatNoWhatsapp

**Resumo:** Um visual de mensageiro para o ChatGPT, com tema escuro, conversas na lateral e controles locais.

**Descrição:**

ChatNoWhatsapp muda a apresentação de chatgpt.com para um layout baseado na referência do WhatsApp Web. A conversa continua acontecendo no ChatGPT, com sua conta e os recursos nativos do serviço.

O visual usa tons escuros, uma barra lateral de conversas com atalhos funcionais, o fundo da referência do WhatsApp e um campo de mensagem compacto. A lista, os filtros de categoria e os atalhos correspondem ao conteúdo e às ações disponíveis no ChatGPT.

Novas instalações começam no tema escuro. Você também pode escolher cores claras ou do sistema, ajustar o nome exibido para o assistente e filtrar as conversas já carregadas na lateral. Enquanto o tema está ativo, a barra lateral e o título da aba exibem WhatsApp, com o favicon correspondente. Essa mudança é automática, sem configuração separada de título, disfarce ou densidade. Atualizações preservam as preferências compatíveis salvas.

Você pode restaurar a aparência e a identificação originais da aba pelo popup ou por Alt + Shift + W. Também pode exibir os controles nativos do ChatGPT quando precisar deles.

A extensão salva apenas preferências locais. Não tem servidor, publicidade, telemetria ou transmissão de conversas. O fundo e o favicon são carregados do pacote, sem conexão com WhatsApp durante o uso. O acesso a chatgpt.com é necessário para aplicar o tema; a permissão de armazenamento serve para guardar suas escolhas. O próprio ChatGPT continua processando mensagens conforme suas políticas normais.

Requer Firefox Desktop 140 ou posterior. A busca lateral se limita às conversas que o site já carregou. Mudanças na interface do ChatGPT podem exigir atualizações da extensão. O disfarce é visual: a URL continua sendo chatgpt.com e não há integração com WhatsApp nem criptografia de ponta a ponta acrescentada pela extensão.

ChatNoWhatsapp é independente e não tem afiliação, patrocínio ou aprovação de OpenAI, WhatsApp ou Meta.

### English

**Name:** ChatNoWhatsapp

**Summary:** A messenger look for ChatGPT, with a dark theme, conversation sidebar and local controls.

**Description:**

ChatNoWhatsapp changes the presentation of chatgpt.com to a conversation layout based on the supplied WhatsApp Web reference. Your conversation still takes place on ChatGPT, using your account and the service's native features.

The design uses dark colors, a conversation sidebar with functional shortcuts, wallpaper from the WhatsApp reference and a compact composer. The list, category filters and shortcuts reflect content and actions available in ChatGPT.

New installations start with the dark theme. You can also choose light or system colors, change the assistant's display name and filter conversations already loaded in the sidebar. While the theme is enabled, the sidebar and tab title display WhatsApp, with the corresponding favicon. This happens automatically, with no separate title, disguise or density setting. Updates retain compatible saved preferences.

Restore the original appearance and tab identity through the popup or Alt + Shift + W. You can also show native ChatGPT controls whenever you need them.

The extension only saves local preferences. It has no server, advertising, telemetry or conversation transmission. Wallpaper and favicon load from the package without contacting WhatsApp during use. Access to chatgpt.com is needed to apply the theme; storage permission saves your choices. ChatGPT itself continues processing messages under its normal policies.

Requires Firefox Desktop 140 or later. Sidebar filtering is limited to conversations already loaded by the site. ChatGPT interface changes may require extension updates. The disguise is visual: the URL remains chatgpt.com, there is no WhatsApp integration, and the extension does not add end-to-end encryption.

ChatNoWhatsapp is independent and is not affiliated with, sponsored by or endorsed by OpenAI, WhatsApp or Meta.

### Campos a completar no Developer Hub

- **Licença:** MIT para o código próprio, com exclusões de ativos de terceiros documentadas. Não declarar que todo o pacote é MIT nem usar uma declaração de licença para substituir a autorização dos titulares.
- **Privacidade:** usar o conteúdo de [PRIVACY.md](../PRIVACY.md). Se informar uma URL, ela deve ser pública e acessível sem acesso ao repositório privado.
- **Suporte:** configurar um canal público de suporte e um canal privado para vulnerabilidades. Não usar uma página de issues privada como único suporte para o público.
- **Capturas:** usar apenas conteúdo fictício; mostrar tema claro/escuro e controles reais. Não apresentar imagens como testes de produção se vierem de fixtures.
- **Categorias e público:** selecionar no formulário atual conforme as opções disponíveis. Não anunciar compatibilidade Android.

## Notas para o revisor / Reviewer notes

The extension is a local presentation layer for ChatGPT. It has no service integration with WhatsApp. It uses the existing page DOM and native composer rather than intercepting network requests or calling an undocumented API. It never supplies login credentials or extracts authentication tokens.

Version 0.3.0 adapts the theme to the supplied ChatGPT Work conversation structure, including `data-user-message-bubble` and `data-chatgpt-assistant-response` containers. It keeps the existing extension identity and storage for upgrades. The navigation rail and filters operate on actual site elements; no contacts, timestamps, call controls or unread activity are fabricated. Sidebar dimensions follow the supplied reference in CSS pixels; screenshots must account for browser zoom and display scaling.

The extension popup is named ChatNoWhatsapp. While enabled, the theme automatically applies the WhatsApp sidebar heading, tab title and WhatsApp favicon. Disabling it restores the native presentation and tab identity. There is no separate tab-disguise, custom-title or density preference.

WhatsApp wallpaper and favicon from public URLs referenced in the supplied materials are bundled locally. They are third-party assets excluded from the project's MIT license. This draft does not establish redistribution permission or brand approval. Resolve those assets and naming before submission; update these notes to describe the actual submitted package.

All shipped JavaScript and CSS are readable files under `extension/`. There is no transpilation, minification, remote code or runtime dependency. Packaging copies the extension files into an archive with `manifest.json` at its root. `scripts/package.py` is the deterministic packaging entry point; run `python3 scripts/package.py` from the repository root, or `npm run build`. Python 3.10+ is the recommended packaging environment. The development toolchain uses Node.js 22+ and npm; `npm ci` installs the pinned development dependencies.

`storage` holds appearance preferences only. The content script is restricted to `https://chatgpt.com/*`. `required: ["none"]` declares that the extension does not transmit user data. ChatGPT's own page continues its normal network activity.

Suggested functional checks:

1. Install the extension and open or reload chatgpt.com. Confirm that unrelated domains are unchanged.
2. Using a reviewer-controlled test account where needed, start a conversation containing only invented text. Check sending, streaming, scrolling, code blocks and the native composer.
3. Change the color scheme, assistant name and native-control visibility in the popup. Check that settings persist across reloads. The fourth preference is theme activation.
4. Confirm that the enabled theme automatically applies the WhatsApp title/favicon and sidebar heading. There is no separate tab-disguise option.
5. Toggle the theme with the popup and Alt + Shift + W. Check multiple ChatGPT tabs and restoration of the original page, title and favicon.
6. Use the sidebar search, category filters and navigation shortcuts. They should act on available site content and actions; no server history search is performed by the extension.
7. Show native controls and inspect menus. Check a narrow window and keyboard navigation.

Authenticated functionality may require a ChatGPT account. If Mozilla requests test credentials, arrange a dedicated, permitted test account through the private reviewer channel. Do not upload personal account credentials, authentication exports or user HTML snapshots to the source repository or package.

The supplied ChatGPT HTML covers the Work home page and an open conversation. A WhatsApp reference guides the visual design. Private reference HTML is excluded from source control and packages. Automated browser tests use synthetic fixtures and do not substitute for a live authenticated-session check. Attach the actual release test results and disclose any remaining limitation in reviewer notes; do not present this template as a completed test report.

## Preparar os arquivos

```bash
npm ci
npm run check
npx playwright install chromium firefox
npm run test:browser
npm run build
npm run package:source
```

O build produz:

| Arquivo | Uso |
| --- | --- |
| `dist/chat-no-whatsapp-0.3.0.zip` | Pacote instalável para testes; submissão após resolver os requisitos deste guia. |
| `dist/chat-no-whatsapp-0.3.0.xpi` | Mesmo pacote com a extensão de arquivo do Firefox; ainda não assinado. |
| `dist/chat-no-whatsapp-source-0.3.0.zip` | Fontes rastreadas no Git, testes, lockfile e instruções para revisão ou desenvolvimento; não instalar. |

O ZIP de instalação deve conter `manifest.json` diretamente na raiz, sem uma pasta extra envolvendo a extensão. Não inclua `.git`, `node_modules`, caches, relatórios pessoais, fixtures, HTMLs fornecidos pelo usuário ou segredos no pacote instalado.

## Checklist da versão

Marque somente itens verificados na versão que será enviada.

- [ ] Versão consistente no manifesto, package metadata, changelog e nomes dos arquivos.
- [ ] Identificador Gecko estável; nunca trocá-lo em uma atualização do mesmo complemento.
- [ ] `npm run check` e testes de navegador executados; resultados registrados.
- [ ] [Matriz manual](TESTING.md) concluída em Firefox com sessão real de teste, incluindo streaming e recursos autenticados disponíveis.
- [ ] Desativação/restauração, recarga, navegação e atalho verificados.
- [ ] Atalhos e filtros correspondem a ações e categorias reais; menus e dropdowns nativos continuam acessíveis.
- [ ] Pacote inspecionado: sem conteúdo privado, código remoto ou permissões extras.
- [ ] Política de privacidade correspondente ao comportamento efetivo e declaração `none` correta.
- [ ] Direitos de redistribuição de favicon e fundo resolvidos e documentados, ou ativos substituídos por alternativas autorizadas.
- [ ] Nome do produto, título/favicon da aba, cabeçalho e listagem revisados conforme as diretrizes de marca, sem sugerir afiliação.
- [ ] Licença e avisos de terceiros correspondem ao pacote efetivamente enviado; capturas usam conteúdo fictício.
- [ ] Descrição e limitações PT/EN revisadas; suporte público e relato privado de segurança definidos.
- [ ] Instruções para o revisor atualizadas com resultados reais e eventual acesso de teste.
- [ ] Pacote de fontes pronto se houver transformações, ou se solicitado pela revisão.
- [ ] Decisão tomada entre distribuição pública e assinatura não listada.

## Assinar e distribuir

1. Conclua a revisão de direitos, marca e testes acima; depois entre no [Developer Hub da Mozilla](https://addons.mozilla.org/developers/) com a conta que será proprietária da extensão.
2. Inicie a submissão de um complemento e escolha **listagem pública na AMO** ou **distribuição própria / não listada**. Ambas passam por assinatura e estão sujeitas às políticas.
3. Envie o ZIP ou XPI de distribuição. Examine o relatório automático e resolva os problemas aplicáveis.
4. Preencha descrição, licença, privacidade, notas de teste e demais campos exigidos. Envie as fontes se necessário.
5. Aguarde o resultado. Um upload ou lint bem-sucedido não equivale a aprovação.
6. Baixe o **XPI assinado** fornecido pela Mozilla e confira instalação e reinício em um perfil de teste normal.

O comando `web-ext sign` também existe, mas não faz parte dos scripts automáticos deste projeto. Uma submissão inicial precisa ter o canal e os metadados definidos conscientemente; credenciais da AMO devem ficar fora do repositório. Este projeto não publica ao executar testes, build ou CI.

Manter o repositório privado não impede submeter a extensão. Quando solicitado, o código-fonte deve ser fornecido diretamente à Mozilla. Para uma publicação pública, distribua somente o pacote assinado ou a página oficial da AMO; o ZIP local é para desenvolvimento/submissão.

## Referências oficiais

Consultadas em **2026-12-06**:

- [Políticas de complementos: funcionalidades declaradas, permissões e código remoto](https://extensionworkshop.com/documentation/publish/add-on-policies/)
- [Manifesto: browser_specific_settings e declaração de coleta](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings)
- [Consentimento integrado do Firefox](https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/)
- [Content scripts e escopo de injeção](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/content_scripts)
- [CSP de extensões](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/content_security_policy)
- [Empacotamento](https://extensionworkshop.com/documentation/publish/package-your-extension/)
- [Código-fonte para revisão](https://extensionworkshop.com/documentation/publish/source-code-submission/)
- [Submissão de complemento](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)
- [Assinatura e distribuição](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/)
- [Instalação temporária](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/)
- [Diretrizes oficiais da marca WhatsApp](https://www.meta.com/brand/resources/whatsapp/whatsapp-brand/)

Estas referências orientam a preparação técnica e a revisão de marca; elas não concedem automaticamente direitos sobre os ativos incluídos nem garantem aprovação da loja.
