# Política de privacidade / Privacy policy

Vigência / Effective date: **2026-12-06**. Aplica-se ao / Applies to **ChatNoWhatsapp 0.3.0**.

## Português

### O que a extensão faz

ChatNoWhatsapp modifica localmente a apresentação de `chatgpt.com`. Para isso, acessa o DOM da página, identifica mensagens e controles e usa títulos e categorias já presentes na navegação para os filtros laterais. Os atalhos acionam funções existentes no site. Enquanto o tema está ativo, a aba recebe automaticamente o título WhatsApp e seu favicon, e a barra lateral usa esse nome. O conteúdo continua no navegador e não é enviado pela extensão a servidores, ao desenvolvedor ou a terceiros.

### Preferências locais

A extensão guarda suas preferências no `browser.storage.local`. As quatro preferências em uso são ativação, esquema de cores, nome escolhido para o assistente e exibição dos controles nativos. Não usa armazenamento sincronizado. Não mantém um arquivo de conversas nem armazena termos do filtro, histórico de navegação, cookies, tokens ou senhas.

### Rede e terceiros

ChatNoWhatsapp não possui backend, telemetria, publicidade, rastreamento, SDKs de análise nem código remoto. Não realiza requisições para APIs de ChatGPT ou WhatsApp. O fundo e o favicon estão incluídos no pacote e são carregados localmente, sem requisições ao WhatsApp durante o uso. Não compartilha dados e não vende informações.

O próprio site ChatGPT continua enviando e recebendo dados para funcionar. O processamento das mensagens pelo serviço é regido pelas políticas da OpenAI, não por esta política. Alterar a aparência não torna o serviço WhatsApp nem acrescenta criptografia de ponta a ponta.

### Controle

Você pode desativar o tema pelo popup ou pelo atalho e remover a extensão em `about:addons`. O título e o favicon fazem parte do tema e são restaurados ao desativá-lo; não há preferência separada para eles. A extensão declara `required: ["none"]` nas permissões de coleta da Mozilla porque não transmite dados para fora do navegador.

### Mudanças e contato

Mudanças materiais nesta política acompanharão uma versão identificada da extensão. Se houver mudança no tratamento de dados, as declarações e permissões serão atualizadas antes da distribuição. Para dúvidas, utilize o canal de suporte informado na listagem da extensão, quando publicada. Enquanto o repositório for privado, o contato é pelo canal privado já utilizado com o mantenedor [oyogi](https://github.com/oyogi); não publique mensagens pessoais ou credenciais em relatos.

## English

### What the extension does

ChatNoWhatsapp changes the presentation of `chatgpt.com` locally. It accesses the page DOM, identifies messages and controls, and uses titles and categories already present in the navigation for sidebar filtering. Shortcuts invoke existing site functions. While the theme is active, the tab automatically receives the WhatsApp title and favicon, and the sidebar uses that name. This content stays in the browser and is not sent by the extension to servers, the developer or third parties.

### Local preferences

The extension stores preferences in `browser.storage.local`. Its four active preferences are activation, color scheme, the chosen assistant name and native-control visibility. It does not use synchronized storage. It does not keep a conversation archive or store filter queries, browsing history, cookies, tokens or passwords.

### Network and third parties

ChatNoWhatsapp has no backend, telemetry, advertising, tracking, analytics SDKs or remote code. It does not make ChatGPT or WhatsApp API requests. Wallpaper and favicon are bundled and loaded locally without contacting WhatsApp during use. It does not share data or sell information.

The ChatGPT website still sends and receives data as part of its normal operation. OpenAI's policies govern that service's processing of messages. Changing the appearance does not turn the service into WhatsApp or add end-to-end encryption.

### Your controls

You can disable the theme through the popup or shortcut and remove the extension in `about:addons`. The title and favicon are part of the theme and are restored when it is disabled; they have no separate preference. The extension declares `required: ["none"]` in Mozilla's data collection permissions because it does not transmit data outside the browser.

### Changes and contact

Material changes to this policy will accompany an identified extension release. Any change in data handling will be reflected in its disclosures and permissions before distribution. Use the support channel shown in the extension listing once published. While the repository is private, contact maintainer [oyogi](https://github.com/oyogi) through your existing private channel; do not publish personal messages or credentials in reports.
