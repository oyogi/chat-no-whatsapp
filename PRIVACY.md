# Política de privacidade / Privacy policy

Vigência / Effective date: **2026-12-07**. Aplica-se ao / Applies to **ChatNoWhatsapp 1.0.1**.

## Português

### O que a extensão faz

ChatNoWhatsapp modifica localmente a apresentação de `chatgpt.com`. Para isso, acessa o DOM da página, identifica mensagens e controles e usa títulos e categorias já presentes na navegação para os filtros laterais. Os atalhos acionam funções existentes no site. Enquanto o tema está ativo, a aba usa o título ChatGPT e um ícone original; o cabeçalho lateral exibe WhatsApp como referência visual. O conteúdo continua no navegador e não é enviado pela extensão a servidores, ao desenvolvedor ou a terceiros.

### Preferências locais

A extensão guarda suas preferências no `browser.storage.local`. As quatro preferências em uso são ativação, esquema de cores, nome escolhido para o assistente e exibição dos controles nativos. Não usa armazenamento sincronizado. Não mantém um arquivo de conversas nem grava termos do filtro, identificadores de conversas, horários, histórico de navegação, cookies, tokens ou senhas no armazenamento persistente.

### Imagens, horários e controles

As 16 fotos decorativas foram geradas para o projeto e estão incluídas em um PNG local. Pessoas retratadas são fictícias; a extensão não importa fotos de contatos nem consulta serviços externos para obter avatares. A atribuição de avatares evita repetições entre as conversas e mantém a imagem correspondente no cabeçalho. As associações usam somente informações da página em memória, sem gravar identificadores ou histórico.

Os horários vêm somente de metadados nativos já fornecidos pelo ChatGPT. A extensão pode ler elementos semânticos e dados inertes de hidratação presentes na própria página para localizar datas de criação ou atualização de conversas. Também pode consultar metadados associados ao elemento de uma mensagem, exigindo correspondência exata de seu identificador, com leitura limitada e sem executar getters ou procurar estados globais. Ela não executa esses dados. Não consulta endpoints de histórico ou sessão, não lê tokens de autenticação e não realiza requisições de rede. Também pode aproveitar o horário que o próprio menu nativo da mensagem apresenta. Um horário de mensagem só aparece quando o dado original está disponível. Quando falta informação, o horário fica oculto. A consulta e a associação com os itens visíveis acontecem apenas em memória; nenhum horário é inventado ou persistido.

O indicador “digitando…” acompanha os sinais nativos de processamento, sem animação. Agendamentos recebem uma marca no avatar. A bolinha de mensagens novas usa o estado e a quantidade expostos pelo site; se a quantidade for desconhecida, mostra apenas um ponto. Na ausência desse estado nativo, pode contar conclusões de processamento observadas enquanto a conversa não estava sendo lida. Essa contagem é mantida somente em memória, desaparece quando a última mensagem fica visível e é descartada ao desativar ou recarregar a página. Carregar o histórico, renomear uma conversa ou alterar sua data não cria uma nova contagem. As marcas duplas dos previews e balões são decorativas, sem afirmar entrega ou leitura por outra pessoa.

O seletor de emojis insere símbolos no editor existente. O clipe e os atalhos condicionais de voz/vídeo acionam controles nativos disponíveis do ChatGPT. Os menus de atalhos podem reproduzir a geometria dos ícones já presentes na página; seus popups e diálogos continuam nativos. A extensão não envia mensagens, anexos, áudio ou vídeo por um serviço próprio.

### Rede e terceiros

ChatNoWhatsapp não possui backend, telemetria, publicidade, rastreamento, SDKs de análise nem código remoto. A extensão não realiza requisições de rede. Avatares, fundo e favicon estão incluídos no pacote e são carregados localmente, sem requisições a serviços de imagens ou ao WhatsApp durante o uso. Não compartilha dados e não vende informações.

O próprio site ChatGPT continua enviando e recebendo dados para funcionar. O processamento das mensagens pelo serviço é regido pelas políticas da OpenAI, não por esta política. Alterar a aparência não torna o serviço WhatsApp nem acrescenta criptografia de ponta a ponta.

### Controle

Você pode desativar o tema pelo popup ou pelo atalho e remover a extensão em `about:addons`. O título e o favicon fazem parte do tema e são restaurados ao desativá-lo; não há preferência separada para eles. A extensão declara `required: ["none"]` nas permissões de coleta da Mozilla porque não transmite dados para fora do navegador.

### Mudanças e contato

Mudanças materiais nesta política acompanharão uma versão identificada da extensão. Se houver mudança no tratamento de dados, as declarações e permissões serão atualizadas antes da distribuição. Para dúvidas, consulte o [repositório do projeto](https://github.com/oyogi/chat-no-whatsapp) e o canal de suporte informado na listagem da extensão, quando publicada. Não publique mensagens pessoais ou credenciais em relatos; questões de segurança devem seguir a [política de segurança](https://github.com/oyogi/chat-no-whatsapp/blob/main/SECURITY.md).

## English

### What the extension does

ChatNoWhatsapp changes the presentation of `chatgpt.com` locally. It accesses the page DOM, identifies messages and controls, and uses titles and categories already present in the navigation for sidebar filtering. Shortcuts invoke existing site functions. While the theme is active, the tab uses the title ChatGPT and an original icon; the sidebar heading displays WhatsApp as a visual reference. This content stays in the browser and is not sent by the extension to servers, the developer or third parties.

### Local preferences

The extension stores preferences in `browser.storage.local`. Its four active preferences are activation, color scheme, the chosen assistant name and native-control visibility. It does not use synchronized storage. It does not keep a conversation archive or write filter queries, conversation identifiers, times, browsing history, cookies, tokens or passwords to persistent storage.

### Pictures, times and controls

The 16 decorative photos were generated for the project and are bundled in a local PNG. Depicted people are fictional; the extension does not import contact photos or query external avatar services. Avatar assignment avoids repetition across conversations and keeps the matching picture in the header. These associations use page information in memory only, without persisting identifiers or history.

Times only come from native metadata already provided by ChatGPT. The extension may read semantic elements and inert hydration data embedded in the page to locate conversation creation or update dates. It may also consult metadata attached to a message element, requiring an exact identifier match through bounded reads without invoking getters or searching global stores. It does not execute that data. It does not query history or session endpoints, read authentication tokens, or make network requests. The original clock label in the native message menu may also be used. A message time only appears when its original value is available. Missing times stay hidden. Lookup and association with visible items happen in memory only; no times are invented or persisted.

The “typing…” indicator follows native processing signals without animation. Scheduled conversations receive an avatar badge. New-message badges use the state and count exposed by the site; an unknown count appears as a dot. When no native unread state exists, the extension may count processing completions it observed while the conversation was not being read. This count stays in memory, clears when the latest message becomes visible, and is discarded when the theme is disabled or the page reloads. Loading history, renaming a conversation or changing its date does not create a new count. Double-check marks in previews and bubbles are decorative and do not assert delivery or reading by another person.

The emoji picker inserts symbols into the existing editor. The clip and conditional voice/video shortcuts invoke available native ChatGPT controls. Shortcut menus may reproduce the geometry of icons already present on the page; their popups and dialogs remain native. The extension does not send messages, attachments, audio or video through a service of its own.

### Network and third parties

ChatNoWhatsapp has no backend, telemetry, advertising, tracking, analytics SDKs or remote code. The extension makes no network requests. Avatars, wallpaper and favicon are bundled and loaded locally without contacting image services or WhatsApp during use. It does not share data or sell information.

The ChatGPT website still sends and receives data as part of its normal operation. OpenAI's policies govern that service's processing of messages. Changing the appearance does not turn the service into WhatsApp or add end-to-end encryption.

### Your controls

You can disable the theme through the popup or shortcut and remove the extension in `about:addons`. The title and favicon are part of the theme and are restored when it is disabled; they have no separate preference. The extension declares `required: ["none"]` in Mozilla's data collection permissions because it does not transmit data outside the browser.

### Changes and contact

Material changes to this policy will accompany an identified extension release. Any change in data handling will be reflected in its disclosures and permissions before distribution. For questions, consult the [project repository](https://github.com/oyogi/chat-no-whatsapp) and the support channel shown in the extension listing once published. Do not publish personal messages or credentials in reports; follow the [security policy](https://github.com/oyogi/chat-no-whatsapp/blob/main/SECURITY.md) for security concerns.
