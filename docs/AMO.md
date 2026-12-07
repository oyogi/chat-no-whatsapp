# Publicação no Firefox Add-ons

Este documento prepara uma possível submissão do **ChatNoWhatsapp 0.7.2**. A versão atual é de desenvolvimento, com código público no GitHub: a publicação na AMO depende de resolver os direitos sobre ativos e marca, além dos testes de aceitação. Não houve submissão, assinatura ou aprovação da Mozilla, e os testes com fixtures não comprovam uso em uma conta real do ChatGPT.

## Antes de distribuir publicamente

Esta versão incorpora o favicon, o fundo e os vetores de interface indicados nas referências do WhatsApp Web, carregados de arquivos locais. Esses ativos estão excluídos da licença MIT do código; consulte [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md). A existência de URLs públicas não estabelece licença de redistribuição.

O atlas de 16 avatares é uma imagem original gerada por IA para este projeto, com pessoas fictícias, animais, paisagens e objetos. Não foi extraído de contatos privados nem de uma coleção de fotos de terceiros. Isso não altera as pendências de direitos relativas ao fundo, favicon e marca WhatsApp.

As [diretrizes da Meta](https://www.meta.com/brand/resources/whatsapp/whatsapp-brand/) restringem o uso e a combinação da marca WhatsApp em nomes de produtos e outros materiais. O nome ChatNoWhatsapp, o título/favicon da aba, o cabeçalho e o fundo precisam de avaliação antes de uma listagem pública. É necessário documentar autorização aplicável ou adequar nome e recursos gráficos. Este guia não declara esses direitos resolvidos. A distribuição não listada também está sujeita às [políticas de complementos da Mozilla](https://extensionworkshop.com/documentation/publish/add-on-policies/).

## Escopo da versão

- Firefox **Desktop 140+**, Manifest V3.
- Acesso de content script limitado a `https://chatgpt.com/*`.
- Permissão de API: `storage`, para preferências locais.
- `browser_specific_settings.gecko.data_collection_permissions.required` definido como `["none"]`.
- Código e ativos incluídos no pacote, sem minificação, backend ou bibliotecas de execução.
- Produto identificado como ChatNoWhatsapp no popup; nenhuma afiliação com OpenAI, WhatsApp ou Meta.
- Cabeçalho lateral e título da aba WhatsApp; favicon e fundo do WhatsApp incluídos localmente, com direitos de redistribuição ainda a resolver.
- Tema escuro como padrão de novas instalações.
- Quatro preferências: ativação, esquema de cores, nome do assistente e exibição de controles nativos.
- Barra lateral e filtros ligados aos itens reais do site; adaptação à estrutura da conversa Work fornecida e preservação dos controles nativos.
- Avatares decorativos locais atribuídos para evitar repetições, com imagem correspondente na lista e no cabeçalho da conversa.
- Horários originais já presentes nos dados nativos da página, consultados apenas em memória; horários ausentes ficam ocultos.
- Seletor de 24 emojis no editor nativo, anexo nativo pelo clipe e atalhos de voz/vídeo somente para ações existentes.
- Tratamento da área de atividades do Work em streaming, preservando seus controles de progresso.
- Indicador “digitando…” estático baseado em processamento nativo, relógio de agendamento sobre o avatar e avatares de projeto com duas camadas.
- Não lidas a partir de sinais nativos ou conclusões de processamento observadas na sessão enquanto a conversa não está sendo vista; não há histórico persistente.
- Menus por mensagem acionam os controles nativos correspondentes; a recuperação de remontagens preserva editor e rascunho.
- Ícones dos atalhos derivados dos controles nativos, com menus, popups e diálogos do site preservados.

O mínimo 140 permite usar o mecanismo integrado de declaração de coleta. Novas submissões à AMO precisam declarar também a ausência de coleta. Consulte as fontes oficiais ao preparar uma nova versão; requisitos da loja podem mudar.

### Identidade

Mantenha o identificador Gecko `chat-no-whatsapp@oyogi` nas submissões desta extensão. O ícone atual da extensão é um SVG original (`extension/assets/combined-icon.svg`), com balão verde e símbolo geométrico de seis fitas. A imagem master do ícone anterior permanece apenas como histórico em `docs/artwork/`.

## Rascunho de listagem

Revisar estes textos depois de resolver nome e ativos. Eles descrevem a versão atual de desenvolvimento e não são uma listagem publicada.

### Português

**Nome:** ChatNoWhatsapp

**Resumo:** Um visual de mensageiro para o ChatGPT, com tema escuro, conversas na lateral e controles locais.

**Descrição:**

ChatNoWhatsapp muda a apresentação de chatgpt.com para um layout baseado na referência do WhatsApp Web. A conversa continua acontecendo no ChatGPT, com sua conta e os recursos nativos do serviço.

O visual usa tons escuros, uma barra lateral de conversas com atalhos funcionais, o fundo da referência do WhatsApp e um campo de mensagem compacto. A lista, os filtros de categoria e os atalhos correspondem ao conteúdo e às ações disponíveis no ChatGPT.

As conversas recebem avatares decorativos locais, com a mesma imagem na lista e no cabeçalho e atribuição que evita repetições. As fotos do atlas são personagens fictícios, animais, paisagens e objetos gerados para o projeto. Os horários usam somente metadados originais já disponíveis no ChatGPT; datas de conversas podem vir dos dados incorporados à página. Horários sem informação original ficam ocultos.

Projetos usam uma composição de foto e símbolo de grupo. O texto estático “digitando…” acompanha o processamento nativo; agendamentos recebem um relógio no avatar. Os menus de atalhos e de cada mensagem acionam os controles correspondentes do ChatGPT, preservando seus popups e diálogos. As datas da lista usam o calendário local sem alterar o horário original.

As marcações de não lidas seguem indicadores nativos ou conclusões de processamento observadas nesta sessão quando a conversa não está sendo vista. Contagens explícitas do site têm prioridade. Carregar ou renomear uma conversa, atualizar sua data ou remontar brevemente um indicador não cria uma nova atividade.

O seletor de 24 emojis preserva o editor, o cursor e a função de desfazer. O clipe aciona o anexo nativo, e os atalhos de voz/vídeo aparecem apenas quando a página oferece as ações correspondentes.

Novas instalações começam no tema escuro. Você também pode escolher cores claras ou do sistema, ajustar o nome exibido para o assistente e filtrar as conversas já carregadas na lateral. Enquanto o tema está ativo, a barra lateral e o título da aba exibem WhatsApp, com o favicon correspondente. Essa mudança é automática, sem configuração separada de título, disfarce ou densidade.

Você pode restaurar a aparência e a identificação originais da aba pelo popup ou por Alt + Shift + W. Também pode exibir os controles nativos do ChatGPT quando precisar deles.

A extensão salva apenas preferências locais. Não tem servidor, publicidade, telemetria ou transmissão de conversas. Avatares, fundo e favicon usam recursos locais, sem conexão com serviços de imagens ou WhatsApp durante o uso. A associação das imagens, a consulta dos horários nativos e a atividade observada ficam somente na memória da página, sem um histórico persistente. O acesso a chatgpt.com é necessário para aplicar o tema; a permissão de armazenamento serve para guardar suas escolhas. O próprio ChatGPT continua processando mensagens conforme suas políticas normais.

Requer Firefox Desktop 140 ou posterior. A busca lateral se limita às conversas que o site já carregou. Mudanças na interface do ChatGPT podem exigir atualizações da extensão. O disfarce é visual: a URL continua sendo chatgpt.com e não há integração com WhatsApp nem criptografia de ponta a ponta acrescentada pela extensão.

ChatNoWhatsapp é independente e não tem afiliação, patrocínio ou aprovação de OpenAI, WhatsApp ou Meta.

### English

**Name:** ChatNoWhatsapp

**Summary:** A messenger look for ChatGPT, with a dark theme, conversation sidebar and local controls.

**Description:**

ChatNoWhatsapp changes the presentation of chatgpt.com to a conversation layout based on the supplied WhatsApp Web reference. Your conversation still takes place on ChatGPT, using your account and the service's native features.

The design uses dark colors, a conversation sidebar with functional shortcuts, wallpaper from the WhatsApp reference and a compact composer. The list, category filters and shortcuts reflect content and actions available in ChatGPT.

Conversations receive local decorative avatars, with matching list/header images and assignment that avoids repetition. The photo atlas contains fictional people, pets, landscapes and objects generated for this project. Times only use original metadata already available in ChatGPT; conversation dates may come from data embedded in the page. Missing original times stay hidden.

Projects use an overlapping photo/group symbol. Static “typing…” text follows native processing; scheduled tasks receive a clock on their avatar. Shortcut and per-message menus invoke the matching ChatGPT controls while preserving native popups and dialogs. Sidebar dates follow the local calendar without changing original timestamps.

Unread markers follow native indicators or processing completion observed in this page session while the conversation is unseen. Explicit native counts take precedence. Loading or renaming a conversation, updating its date or briefly remounting a spinner does not create new activity.

The 24-symbol emoji picker preserves the native editor, caret and undo behavior. The clip invokes native attachment controls, and voice/video shortcuts appear only when matching actions are available on the page.

New installations start with the dark theme. You can also choose light or system colors, change the assistant's display name and filter conversations already loaded in the sidebar. While the theme is enabled, the sidebar and tab title display WhatsApp, with the corresponding favicon. This happens automatically, with no separate title, disguise or density setting.

Restore the original appearance and tab identity through the popup or Alt + Shift + W. You can also show native ChatGPT controls whenever you need them.

The extension only saves local preferences. It has no server, advertising, telemetry or conversation transmission. Avatars, wallpaper and favicon use local resources without contacting image services or WhatsApp during use. Image assignments, native timestamp lookups and locally observed activity stay in page memory without a persistent history. Access to chatgpt.com is needed to apply the theme; storage permission saves your choices. ChatGPT itself continues processing messages under its normal policies.

Requires Firefox Desktop 140 or later. Sidebar filtering is limited to conversations already loaded by the site. ChatGPT interface changes may require extension updates. The disguise is visual: the URL remains chatgpt.com, there is no WhatsApp integration, and the extension does not add end-to-end encryption.

ChatNoWhatsapp is independent and is not affiliated with, sponsored by or endorsed by OpenAI, WhatsApp or Meta.

### Campos a completar no Developer Hub

- **Licença:** MIT para o código próprio, com exclusões de ativos de terceiros documentadas. Não declarar que todo o pacote é MIT nem usar uma declaração de licença para substituir a autorização dos titulares.
- **Privacidade:** usar o conteúdo de [PRIVACY.md](../PRIVACY.md). Se informar uma URL, ela deve ser pública e acessível sem autenticação.
- **Suporte:** configurar um canal público de suporte e um canal privado para vulnerabilidades. Não usar uma página de issues privada como único suporte para o público.
- **Capturas:** usar apenas conteúdo fictício; mostrar tema claro/escuro e controles reais. Não apresentar imagens como testes de produção se vierem de fixtures.
- **Categorias e público:** selecionar no formulário atual conforme as opções disponíveis. Não anunciar compatibilidade Android.

## Notas para o revisor / Reviewer notes

The extension is a local presentation layer for ChatGPT. It has no service integration with WhatsApp. It uses the existing page DOM and native composer. To recover otherwise missing message timestamps, it may make bounded read-only same-origin GET requests to ChatGPT's own internal conversation-history endpoint. If required, a session token is read temporarily from ChatGPT's session endpoint and used only for this same-origin history request; it is not logged, persisted, or transmitted elsewhere. No network interception, message transmission to third parties, or external service is added.

Version 0.7.2 retains the adapters for the supplied ChatGPT Work conversation structure, including `data-user-message-bubble` and `data-chatgpt-assistant-response` containers. It also recognizes the activity container immediately following `data-chatgpt-agent-turn-start`, keeping native progress actions intact. Its Gecko identity remains `chat-no-whatsapp@oyogi`. Navigation and filters act on real site elements; the extension does not add conversations or fabricate original metadata. Sidebar dimensions follow the supplied reference in CSS pixels; screenshots must account for browser zoom and display scaling.

The bundled `assets/chat-avatars.png` is an original generated 4×4 atlas of eight fictional adults, two pets and six nature/object pictures. Avatar assignment avoids repeating available pictures across conversations, keeps associations in memory and matches the selected conversation's header. These pictures do not identify the owners of ChatGPT conversations or import personal contacts. The extension's own toolbar/popup icon is also original and is separate from the themed page's WhatsApp favicon.

Displayed times only use original native values. A local decoder can read inert React Router hydration data already embedded in the page to obtain conversation creation/update times, as well as semantic DOM timestamps. A bounded fallback can inspect React props/Fiber metadata accessible from the message's own DOM node, including Firefox's page wrapper where available, and requires an exact message-ID match. It does not invoke getters, inspect global stores, or execute page data. When local timestamps are absent, bounded same-origin GET history requests are made, restricted to the selected conversation and up to ten pages. A bounded retry after native text updates can find metadata attached slightly later; it is cancelled when the theme is disabled or the route changes. Original per-message times are not present in every page state; missing times stay hidden. Conversation keys and dates remain in memory and are never persisted or transmitted. No first-display or current-clock replacement is generated.

Static semibold typing text follows native processing/running statuses or active native generation/stop signals. The selected row's state is reflected in the header. A decorative avatar clock represents an existing native scheduled-task signal; the original status is restored on disable. Unread badges use original native counts or markers. When native counts are absent, a completed processing state observed while the conversation is unseen can add session-only unread activity, after a short debounce that ignores transient spinner remounts. Viewing the latest response clears that local count, and an explicit native zero takes precedence. No activity is inferred from initial loading, renamed titles or updated dates. Decorative preview checks are not delivery or read receipts.

Project avatars have two overlapping decorative layers while retaining the native row and click handler. Shortcut and per-message menus copy only allowed SVG geometry from existing controls, with semantic fallbacks where needed; native menus, popups and dialogs keep their original behavior and styling. User and assistant message controls are associated separately, even inside a shared virtual turn. Unlabelled controls remain in their original action bar. Theme recovery observes native remounts and readiness attributes without replacing the editor or patching history/network APIs; explicit disable and authentication routes override recovery.

The 24-symbol emoji picker inserts into the existing native editor while preserving its caret and undo behavior. The clip delegates to the native attachment control. Phone/video shortcuts only appear when matching native page actions exist, and activate those controls; the extension adds no telephony or WhatsApp integration.

The extension popup is named ChatNoWhatsapp. While enabled, the theme automatically applies the WhatsApp sidebar heading, tab title and WhatsApp favicon. Disabling it restores the native presentation and tab identity. There is no separate tab-disguise, custom-title or density preference.

WhatsApp wallpaper and favicon from public URLs referenced in the supplied materials are bundled locally, together with the 20 documented interface vectors, including the wordmark and group symbol. They are third-party assets excluded from the project's MIT license. This draft does not establish redistribution permission or brand approval. Resolve those assets and naming before submission; update these notes to describe the actual submitted package.

All shipped JavaScript and CSS are readable files under `extension/`. Content scripts load in this order: `shared.js`, `icons.js`, `metadata.js`, `content.js`. There is no transpilation, minification, remote code or runtime dependency. Packaging copies the extension files into an archive with `manifest.json` at its root. `scripts/package.py` is the deterministic packaging entry point; run `python3 scripts/package.py` from the repository root, or `npm run build`. Python 3.10+ is the recommended packaging environment. The development toolchain uses Node.js 22+ and npm; `npm ci` installs the pinned development dependencies.

`storage` holds the four appearance preferences only. Avatar associations, timestamps and locally observed unread activity do not create a persistent page or conversation history. All graphics load locally from the package. The content script is restricted to `https://chatgpt.com/*`. `required: ["none"]` declares no extension collection or transmission to the developer or third parties; the history read stays entirely within the user's existing ChatGPT session. ChatGPT's own page continues its normal network activity.

Suggested functional checks:

1. Install the extension and open or reload chatgpt.com. Confirm that unrelated domains are unchanged.
2. Using a reviewer-controlled test account where needed, start a conversation containing only invented text. Check sending, streaming, scrolling, code blocks and the native composer.
3. Change the color scheme, assistant name and native-control visibility in the popup. Check that settings persist across reloads. The fourth preference is theme activation.
4. Confirm that the enabled theme automatically applies the WhatsApp title/favicon and sidebar heading. There is no separate tab-disguise option.
5. Toggle the theme with the popup and Alt + Shift + W. Check multiple ChatGPT tabs and restoration of the original page, title and favicon.
6. Use the sidebar search, category filters and navigation shortcuts. They should act on available site content and actions; no server history search is performed by the extension.
7. Show native controls and inspect menus. Check a narrow window and keyboard navigation.
8. Confirm that conversations receive distinct decorative avatars and that the selected conversation's image matches its sidebar image. Inspect a timestamp sourced from native metadata and a message without an original time; the latter must have no generated timestamp. Confirm that no conversation/date history is written to storage.
9. Insert an emoji at a selected caret position, undo it, and verify ordinary typing and sending. Test the native attachment control. Voice/video shortcuts must only be present where matching native controls exist.
10. During Work activity streaming, inspect the background and bubble layout while using the existing progress controls. Verify that growing activity content remains usable.
11. Start and stop native processing; confirm that row/header typing indicators follow the selected conversation and disappear when activity ends. Check static semibold typing text, scheduled clocks on avatars and separation between dates, unread badges and hover actions.
12. Open project-section options and per-message chevrons. Confirm that user and assistant actions remain separate, later menu items receive their clicks, and native popup surfaces, focus and handlers remain usable.
13. Verify unread state from native counts and an observed background completion. An explicit native zero must clear the local fallback; initial loading, renaming and a brief processing-indicator remount must not create unread activity.
14. Navigate between recognized conversations, including Work `/local/` routes, and replace/remount the editor. Confirm that the theme recovers, drafts remain in the original editor, and emoji insertion targets the current editor. Explicit disable and authentication pages must remain native.
15. Check project navigation, its two-layer avatar, native icon geometry, the scroll-to-latest control and full restoration after disabling the theme.

Authenticated functionality may require a ChatGPT account. If Mozilla requests test credentials, arrange a dedicated, permitted test account through the private reviewer channel. Do not upload personal account credentials, authentication exports or user HTML snapshots to the source repository or package.

The supplied ChatGPT HTML covers the Work home page, an open conversation and activity markup. A WhatsApp reference guides the visual design. Private reference HTML is excluded from source control and packages. Automated browser tests use synthetic fixtures; local snapshot replays also do not establish live authenticated-session or production React integration compatibility. Attach the actual release test results and disclose any remaining limitation in reviewer notes; do not present this template as a completed test report.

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
| `dist/chat-no-whatsapp-0.7.2.zip` | Pacote instalável para testes; submissão após resolver os requisitos deste guia. |
| `dist/chat-no-whatsapp-0.7.2.xpi` | Mesmo pacote com a extensão de arquivo do Firefox; ainda não assinado. |
| `dist/chat-no-whatsapp-source-0.7.2.zip` | Fontes rastreadas no Git, testes, lockfile e instruções para revisão ou desenvolvimento; não instalar. |

O ZIP de instalação deve conter `manifest.json` diretamente na raiz, sem uma pasta extra envolvendo a extensão. Não inclua `.git`, `node_modules`, caches, relatórios pessoais, fixtures, HTMLs fornecidos pelo usuário ou segredos no pacote instalado.

## Checklist da versão

Marque somente itens verificados na versão que será enviada.

- [ ] Versão consistente no manifesto, package metadata, changelog e nomes dos arquivos.
- [ ] Identificador `chat-no-whatsapp@oyogi` consistente e mantido nesta versão.
- [ ] `npm run check` e testes de navegador executados; resultados registrados.
- [ ] [Matriz manual](TESTING.md) concluída em Firefox com sessão real de teste, incluindo streaming e recursos autenticados disponíveis.
- [ ] Desativação/restauração, recarga, navegação, remontagem de editor/body e atalho verificados.
- [ ] Atalhos e filtros correspondem a ações e categorias reais; menus e dropdowns nativos continuam acessíveis.
- [ ] Avatares são decorativos e carregados localmente; imagem da conversa e cabeçalho correspondem.
- [ ] Horários correspondem a metadados nativos; valores ausentes ficam ocultos e a consulta não persiste histórico.
- [ ] Emojis, cursor, desfazer, anexos e atalhos condicionais de voz/vídeo verificados no editor nativo.
- [ ] Atividades do Work em streaming preservam progresso e ações nativas.
- [ ] Processamento, agendamentos e não lidas seguem os sinais documentados, sem criar atividade em carga inicial ou remontagem transitória; datas e ações não se sobrepõem.
- [ ] Menus de cada mensagem preservam a associação usuário/assistente e os handlers, popups e foco nativos.
- [ ] Metadados de mensagens exigem ID exato, sem getters ou busca global; ausência de horário original continua sem substituto inventado.
- [ ] Pacote inspecionado: sem conteúdo privado, código remoto ou permissões extras.
- [ ] Política de privacidade correspondente ao comportamento efetivo e declaração `none` correta.
- [ ] Direitos de redistribuição de favicon, fundo e vetores de interface resolvidos e documentados, ou ativos substituídos por alternativas autorizadas.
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

O código-fonte está disponível no repositório público. Quando solicitado, forneça também a versão correspondente diretamente à Mozilla. Para uma publicação pública, distribua somente o pacote assinado ou a página oficial da AMO; o ZIP local é para desenvolvimento/submissão.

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
