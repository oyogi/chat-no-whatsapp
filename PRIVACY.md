# Política de privacidade / Privacy policy

Vigência / Effective date: **2026-12-07**. Aplica-se ao / Applies to **ChatNoWhatsapp 1.0.0**.

## Português

### O que a extensão faz

ChatNoWhatsapp modifica localmente a apresentação de `chatgpt.com`. Para isso, acessa o DOM da página, identifica mensagens e controles e usa títulos e categorias já presentes na navegação para os filtros laterais. Os atalhos acionam funções existentes no site. Enquanto o tema está ativo, a aba identifica ChatGPT e ChatNoWhatsapp com um ícone original; a barra lateral identifica ChatGPT. O conteúdo continua no navegador e não é enviado pela extensão a servidores, ao desenvolvedor ou a terceiros.

### Preferências locais

A extensão guarda suas preferências no `browser.storage.local`. As quatro preferências em uso são ativação, esquema de cores, nome escolhido para o assistente e exibição dos controles nativos. Não usa armazenamento sincronizado. Não mantém um arquivo de conversas nem grava termos do filtro, identificadores de conversas, horários, histórico de navegação, cookies, tokens ou senhas no armazenamento persistente.

### Imagens, horários e controles

As 16 fotos decorativas foram geradas para o projeto e estão incluídas em um PNG local. Pessoas retratadas são fictícias; a extensão não importa fotos de contatos nem consulta serviços externos para obter avatares. A atribuição de avatares evita repetições entre as conversas e mantém a imagem correspondente no cabeçalho. As associações usam somente informações da página em memória, sem gravar identificadores ou histórico.

Os horários vêm somente de metadados originais do ChatGPT. A extensão lê dados presentes no DOM, na hidratação e nos elementos das mensagens. Quando o horário não está nesses dados, consulta o histórico da conversa aberta em `chatgpt.com/backend-api/conversations/{id}` (ou o endpoint legado `conversation/{id}`), usando uma requisição GET autenticada para o próprio ChatGPT. Se necessário, obtém temporariamente um token de sessão em `chatgpt.com/api/auth/session` para essa consulta; o token nunca é armazenado, registrado ou enviado a outro domínio. A leitura é limitada e guarda em memória apenas identificadores, autores e horários, descartados ao navegar para outra conversa. Também pode ler o horário original do menu nativo associado à mensagem, mantendo-o somente em memória. Horários sem confirmação continuam ocultos; não são inventados nem persistidos. A API é interna e pode mudar ou estar indisponível.

O indicador “digitando…” acompanha os sinais nativos de processamento, sem animação. Agendamentos recebem uma marca no avatar. A bolinha de mensagens novas usa o estado e a quantidade expostos pelo site; se a quantidade for desconhecida, mostra apenas um ponto. Na ausência desse estado nativo, pode contar conclusões de processamento observadas enquanto a conversa não estava sendo lida. Essa contagem é mantida somente em memória, desaparece quando a última mensagem fica visível e é descartada ao desativar ou recarregar a página. Carregar o histórico, renomear uma conversa ou alterar sua data não cria uma nova contagem. As marcas duplas dos previews e balões são decorativas, sem afirmar entrega ou leitura por outra pessoa.

O seletor de emojis insere símbolos no editor existente. O clipe e os atalhos condicionais de voz/vídeo acionam controles nativos disponíveis do ChatGPT. Os menus de atalhos podem reproduzir a geometria dos ícones já presentes na página; seus popups e diálogos continuam nativos. A extensão não envia mensagens, anexos, áudio ou vídeo por um serviço próprio.

### Rede e terceiros

ChatNoWhatsapp não possui backend, telemetria, publicidade, rastreamento, SDKs de análise nem código remoto. Não realiza requisições para APIs de ChatGPT ou WhatsApp. Avatares, fundo e favicon estão incluídos no pacote e são carregados localmente, sem requisições a serviços de imagens ou ao WhatsApp durante o uso. Não compartilha dados e não vende informações.

O próprio site ChatGPT continua enviando e recebendo dados para funcionar. O processamento das mensagens pelo serviço é regido pelas políticas da OpenAI, não por esta política. Alterar a aparência não torna o serviço WhatsApp nem acrescenta criptografia de ponta a ponta.

### Controle

Você pode desativar o tema pelo popup ou pelo atalho e remover a extensão em `about:addons`. O título e o favicon fazem parte do tema e são restaurados ao desativá-lo; não há preferência separada para eles. A extensão declara `required: ["none"]` nas permissões de coleta da Mozilla porque não transmite dados para fora do navegador.

### Mudanças e contato

Mudanças materiais nesta política acompanharão uma versão identificada da extensão. Se houver mudança no tratamento de dados, as declarações e permissões serão atualizadas antes da distribuição. Para dúvidas, consulte o [repositório do projeto](https://github.com/oyogi/chat-no-whatsapp) e o canal de suporte informado na listagem da extensão, quando publicada. Não publique mensagens pessoais ou credenciais em relatos; questões de segurança devem seguir a [política de segurança](https://github.com/oyogi/chat-no-whatsapp/blob/main/SECURITY.md).

## English

### What the extension does

ChatNoWhatsapp changes the presentation of `chatgpt.com` locally. It accesses the page DOM, identifies messages and controls, and uses titles and categories already present in the navigation for sidebar filtering. Shortcuts invoke existing site functions. While the theme is active, the tab identifies ChatGPT and ChatNoWhatsapp with an original icon; the sidebar identifies ChatGPT. This content stays in the browser and is not sent by the extension to servers, the developer or third parties.

### Local preferences

The extension stores preferences in `browser.storage.local`. Its four active preferences are activation, color scheme, the chosen assistant name and native-control visibility. It does not use synchronized storage. It does not keep a conversation archive or write filter queries, conversation identifiers, times, browsing history, cookies, tokens or passwords to persistent storage.

### Pictures, times and controls

The 16 decorative photos were generated for the project and are bundled in a local PNG. Depicted people are fictional; the extension does not import contact photos or query external avatar services. Avatar assignment avoids repetition across conversations and keeps the matching picture in the header. These associations use page information in memory only, without persisting identifiers or history.

Times only come from original ChatGPT metadata. The extension reads available DOM, hydration and message-element data. When the timestamp is absent, it makes a bounded authenticated GET request to the open conversation's history on `chatgpt.com/backend-api/conversations/{id}` (or the legacy `conversation/{id}` endpoint). If required, it obtains a session token temporarily from `chatgpt.com/api/auth/session`; that token is never stored, logged or sent outside ChatGPT. Only message IDs, authors and original times are retained in page memory, and history data is discarded on conversation changes. The native message menu is another source of original clock labels, held only in page memory. Missing or unverified times remain hidden; nothing is fabricated or persisted. This internal endpoint can change or become unavailable.

The “typing…” indicator follows native processing signals without animation. Scheduled conversations receive an avatar badge. New-message badges use the state and count exposed by the site; an unknown count appears as a dot. When no native unread state exists, the extension may count processing completions it observed while the conversation was not being read. This count stays in memory, clears when the latest message becomes visible, and is discarded when the theme is disabled or the page reloads. Loading history, renaming a conversation or changing its date does not create a new count. Double-check marks in previews and bubbles are decorative and do not assert delivery or reading by another person.

The emoji picker inserts symbols into the existing editor. The clip and conditional voice/video shortcuts invoke available native ChatGPT controls. Shortcut menus may reproduce the geometry of icons already present on the page; their popups and dialogs remain native. The extension does not send messages, attachments, audio or video through a service of its own.

### Network and third parties

ChatNoWhatsapp has no backend, telemetry, advertising, tracking, analytics SDKs or remote code. The extension makes no network requests. Avatars, wallpaper and favicon are bundled and loaded locally without contacting image services or WhatsApp during use. It does not share data or sell information.

The ChatGPT website still sends and receives data as part of its normal operation. OpenAI's policies govern that service's processing of messages. Changing the appearance does not turn the service into WhatsApp or add end-to-end encryption.

### Your controls

You can disable the theme through the popup or shortcut and remove the extension in `about:addons`. The title and favicon are part of the theme and are restored when it is disabled; they have no separate preference. The extension declares `required: ["none"]` in Mozilla's data collection permissions because it does not transmit data outside the browser.

### Changes and contact

Material changes to this policy will accompany an identified extension release. Any change in data handling will be reflected in its disclosures and permissions before distribution. For questions, consult the [project repository](https://github.com/oyogi/chat-no-whatsapp) and the support channel shown in the extension listing once published. Do not publish personal messages or credentials in reports; follow the [security policy](https://github.com/oyogi/chat-no-whatsapp/blob/main/SECURITY.md) for security concerns.
