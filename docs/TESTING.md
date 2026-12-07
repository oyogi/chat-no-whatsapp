# Testes e aceitação

Este documento descreve os procedimentos e a matriz de aceitação da versão **0.7.2**. Os resultados efetivamente executados ficam em [VERIFICATION.md](VERIFICATION.md).

Os resultados pertencem à versão e ao ambiente registrados no relatório de validação. Os casos manuais abaixo continuam sem execução e não devem ser marcados como aprovados por inferência a partir de fixtures ou replay.

O ID Gecko continua sendo **`chat-no-whatsapp@oyogi`**. Não altere manifesto, ID ou permissões do pacote para fazer um teste passar.

Registre data, versão/commit, sistema, versão do Firefox e resultado de cada caso antes de uma release. Use uma conta e conversas destinadas a teste, sem dados pessoais.

## Camadas de validação

| Camada | Comando ou procedimento | O que demonstra |
| --- | --- | --- |
| Testes locais | `npm test` | Contratos, preferências, metadados originais, identidade de avatares e verificações estáticas. |
| Validador Mozilla | `npm run lint` | Problemas detectáveis pelo `web-ext` no pacote. |
| Conteúdo com fixtures | `npx playwright test tests/content.spec.cjs --project=chromium` | Preservação do DOM, layouts clássico e Work, avatares, horários, emoji, atividade, controles nativos e restauração; APIs de extensão simuladas. |
| Popup com APIs simuladas | `npx playwright test tests/popup.spec.cjs --project=chromium` | Carregamento, gravação e recuperação de falhas da interface de preferências. |
| XPI em Firefox real | `python3 tests/firefox-smoke.py` | Instalação temporária do pacote intacto, APIs reais de extensão, armazenamento e fixtures. |
| Replay de snapshot fornecido | HTML e CSS locais; dados de hidratação lidos como texto inerte | Compatibilidade visual e metadados presentes naquela captura; sem execução do JavaScript da aplicação ou comprovação de uma sessão ativa. |
| Build | `npm run build` | Geração do pacote; inspecionar conteúdo e consistência. |
| Sessão real | Matriz abaixo | Integração com a versão atual do ChatGPT e recursos disponíveis na conta. |
| XPI assinado | Instalar, reiniciar e atualizar em perfil de teste | Permissões e comportamento da distribuição instalada normalmente. |

As referências do ChatGPT fornecidas incluem a página inicial Work e uma conversa Work atual com mensagens, barra lateral, compositor, cartão de pergunta e painel de resultados. As referências do WhatsApp incluem uma conversa aberta. As fixtures versionadas são independentes, com conteúdo e identificadores fictícios; os dumps privados e os estilos da aplicação usados no replay não integram o repositório.

`npm run test:browser` executa todos os projetos configurados quando os navegadores estão disponíveis. A matriz atual contém **64 cenários de conteúdo, 1 de metadados e 5 de popup por navegador**, em Chromium e Firefox: **140 casos configurados**. A existência dessa configuração não constitui aprovação; confira a execução e o SHA no [workflow do repositório](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml).

O Chromium local pode ser selecionado com `CHATVEIL_CHROMIUM_PATH`. O projeto Firefox do Playwright e o harness que instala o XPI são camadas distintas. Nenhuma delas substitui a aceitação em Firefox com sessão real. Instalações temporárias também não reproduzem integralmente o pedido de permissões de uma instalação assinada.

## Regressões do Work atual e replay

`tests/fixtures/work-thread.html` mantém as restrições que provocaram as falhas anteriores: wrappers laterais com largura inline de 340 px, deslocamento nativo da área de mensagens, rodapé absoluto e turnos virtualizados de altura fixa que contêm ambos os papéis. Os balões visíveis são distintos dos títulos `h4` destinados a leitores de tela. Uma das respostas não possui `data-response-body`, evitando depender de uma estrutura interna única.

Os cenários verificam quatro balões, títulos acessíveis preservados, crescimento do texto sem substituição dos nós, ausência de sobreposição entre turnos montados e preservação dos espaçadores de histórico. Também cobrem o título real de projetos, a expansão dos wrappers laterais, o rodapé alinhado em 1366 px e 390 px, o cartão ativo de pergunta e a manutenção do rascunho e do envio nativo.

A fixture representa o ramo de atividade que antecede a resposta final. O teste monta o progresso antes de existir resposta, acrescenta entradas e verifica fundo opaco, crescimento sem sobreposição, ação nativa e coexistência com a resposta final. O pai nativo com `display: contents` é preservado; a superfície é aplicada ao contêiner que possui uma caixa. Após desativar, a fixture verifica diretamente o listener da ação, sem atribuir a esse procedimento uma validação do virtualizador real.

### Horários originais

Listas de IDs compartilhadas exigem correspondência de autor e identidade inequívoca. A suíte cobre usuário e assistente com horários distintos, correções sem autor, dois candidatos do mesmo papel e prioridade dos props locais. Uma fonte ambígua deve continuar sem horário.

Desde a versão 0.5.0 não existe fallback baseado na primeira exibição. Os testes usam metadados ISO sintéticos, estruturas JSON e frames de hidratação para verificar correspondência por identidade, atualização de registros, exclusão de datas citadas em texto e tratamento de valores ausentes ou inválidos. Há também leitura limitada de props/Fiber acessíveis no elemento da mensagem, com correspondência exata de ID, sem getters nem varredura de estados globais. Horários de atualização da conversa não podem ser usados como horários de envio de mensagens. O parser aceita apenas dados permitidos e não executa scripts de hidratação. Se os horários não estiverem no DOM, a extensão pode consultar o histórico da conversa aberta via GET autenticado no próprio ChatGPT; não grava histórico.

A auditoria de referência dos arquivos reais, registrada na 0.5, confirmou **14/14 horários originais de conversas em cada um dos dois snapshots**, com zero scripts executados e zero requisições. No HTML salvo da conversa, havia quatro balões e oito identidades nativas candidatas de mensagem, mas nenhum horário original de mensagem correspondente. O arquivo HTML não conserva as propriedades React mantidas em memória numa sessão ativa. A sidebar pode, portanto, apresentar horário enquanto os balões do replay permanecem sem hora. As fixtures com horários conhecidos demonstram o tratamento dessa entrada; não garantem que toda conta ou página real a forneça.

### Imagens, ícones e ações

Tarefas de mesmo título devem ter fotos distintas quando seus IDs nativos diferem. Renomear preserva a foto; reciclar o ID ou o link atualiza a associação. Os menus abertos acompanham mudanças de rótulo e disponibilidade sem recriar o item em foco. Os testes cobrem rótulos externos, menus inteiramente desabilitados, retorno de foco após copiar e cliques em emojis fora da primeira posição.

O atlas contém 16 imagens decorativas locais. Conversas adicionais recebem identidades gráficas procedurais distintas, evitando reutilizar uma foto entre os itens carregados. A imagem da conversa selecionada deve corresponder à do cabeçalho, inclusive após reordenar a lista. A associação fica em memória; essas imagens não identificam contatos reais.

Os 20 vetores documentados, incluindo wordmark e símbolo de grupo, usam os paths das referências fornecidas e um renderer local sem `innerHTML`. A suíte inclui seleção/cursor, eventos de entrada, desfazer, textarea e envio no seletor de emoji; proxy de voz; ditado em estado ocioso; e substituição/restauração de Enviar e Parar após remontagem de SVGs.

A versão 0.5.0 separa o menu do aplicativo do menu da conversa. As ações delegam aos controles nativos presentes; âncoras temporárias fornecem geometria aos menus de controles ocultos, sem clonar ou mover esses controles. A busca no cabeçalho procura mensagens carregadas e mantém o filtro lateral independente. O cenário de geometria mede ícones transparentes, alinhamento à base no compositor multilinha e centralização do rail.

### Regressões da versão 0.7

As regressões de lifecycle cobrem editor que se torna utilizável apenas por mudança de atributo, ausência transitória de editor/mensagens durante navegação, substituição do body e remoção do cabeçalho, filtro, backdrop ou marcadores do tema. O tema deve se recuperar uma única vez, manter os nós e rascunhos nativos e continuar observando atualizações. Desativação explícita e rotas de autenticação têm prioridade; a rota Work `/local/` permanece reconhecida.

O texto “digitando…” deve ser estático e semibold, sem três pontos animados. Status nativos controlam a linha e o cabeçalho selecionado. Um relógio de agendamento de 24 px sobre o avatar representa o sinal original e não cobre horário, prévia ou menu de hover. Remover e reinserir o mesmo nó de progresso antes de desativar também verifica a restauração dos atributos de nós reciclados.

Contagens e marcadores nativos de não lidas têm prioridade. Na ausência deles, somente o término de processamento efetivamente observado enquanto a conversa não está sendo vista pode gerar atividade local da sessão. Os testes exercitam o debounce de remontagens breves, o zero nativo limpando a contagem, a leitura da resposta mais recente, a falta de atividade artificial em carga inicial/renomeação/data e a ausência de histórico no armazenamento. Sinais globais de Parar não podem criar não lidas da conversa antiga ao navegar, inclusive quando a conclusão já entrou no debounce; uma conclusão do indicador nativo da própria linha continua válida. Os checks da prévia são decorativos e somem quando incompatíveis com o estado conhecido.

As datas laterais seguem os dias do calendário local, incluindo a virada de dia: horário de hoje, ontem, dia recente da semana e data completa. O ISO original permanece inalterado e o horário de uma mensagem não é convertido em rótulo relativo. Dados ausentes continuam ocultos.

Os menus por mensagem associam corretamente controles de usuário e assistente no mesmo turno. A suíte verifica foco, itens posteriores ao primeiro, ações desabilitadas, controles sem rótulo, troca do botão nativo enquanto o menu está aberto e popup nativo dentro da actionbar. Seu fundo, padding, dimensões, opacidade e handlers permanecem intactos. Foco e ativação na mesma tarefa exercitam um evento nativo de scroll pendente: o menu permanece aberto se a âncora não mudou, e fecha quando uma rolagem real a desloca. Em mensagem curta, a máscara da seta precisa permanecer opaca depois da transição, sem mudar o texto ou deslocar o horário; sobreposição geométrica intencional não é tratada como falha. O mesmo vale para popups diretamente dentro do compositor. Substituir o editor dentro do mesmo formulário precisa recriar o vínculo do seletor de emojis sem alterar o editor antigo, perder desfazer ou enviar sozinho.

A geometria inclui tinta SVG do envio dentro do viewBox, ausência de recorte pelos ancestrais, botão de 40 px no compositor multilinha, realces verdes fora de popups, divisão lateral única e o botão nativo de ir à última mensagem no canto. Também permanecem os casos de wordmark 104 × 28 px, busca, filtros com peso 600, centralização do SVG selecionado e avatar de projeto em duas camadas.

### Replay de diagnóstico da versão 0.7

Os replays da rodada usam HTML/CSS fornecidos, com scripts da aplicação inertes, nas larguras de **1477 px** (escuro), **1366 px** (claro) e **390 px** (escuro, barra lateral recolhida). Registraram zero overflow, erros JavaScript, realces roxos no conteúdo temático e pontos animados. O relógio mediu 24 px com SVG de 20 px; três actionbars foram representadas por menus e os popups nativos mantiveram suas superfícies. Essas medições são diagnósticas e não afirmam equivalência byte a byte ao pacote final.

Os registros privados ficam em `test-results/v7-css-actual/`, `test-results/v7-css-actual-1366/` e `test-results/v7-css-actual-390/`. Capturas públicas devem usar somente dados fictícios. Medidas, resultados finais e escopo estão em [VERIFICATION.md](VERIFICATION.md). O replay 0.6 é histórico e precedeu os gates finais daquela versão; não é reutilizado como teste da 0.7.

### Medições do replay de referência 0.5.0

O diagnóstico de referência da 0.5.0 carregou o HTML fornecido e **23 arquivos CSS locais**. As medidas desta subseção são históricas, não um novo resultado da 0.7. Os scripts executáveis foram removidos; enqueues de hidratação necessários aos horários permaneceram como texto em scripts de tipo inerte. Requisições ficaram restritas aos arquivos locais autorizados, e apenas o código da extensão foi executado sobre o DOM capturado.

Em **1477 × 743 pixels CSS**, com captura a 1,3×, foram observadas **17 fotos locais, 14 horários originais laterais, zero horários de mensagem exibidos e duas superfícies de atividade opacas**. O rail mediu 64 px, com oito controles de 40 px perfeitamente centrados e SVGs de 24 px. As linhas mediram 72 px, margem lateral de 10 px e raio de 12 px; os avatares mediram 48 px na lista e 40 px no cabeçalho.

O compositor de uma linha mediu **52 px**. Com quatro parágrafos, mediu **100,1875 px**, com editor de **88,1875 px** e fonte **15 px / 22,05 px**; controles e editor terminaram na mesma base. A tipografia das mensagens permaneceu em **14,2 px / 19 px**. O replay registrou **0 px de overflow horizontal e 0 erros JavaScript**. Em **390 px**, os controles e o editor mantiveram separação de 4 px, sem a sobreposição causada pela margem negativa nativa do input-cell, e zero overflow.

Registros privados: `test-results/v5-css-actual/` e `test-results/v5-css-actual-390/`; cada diretório contém `geometry.json`, `metrics.json` e capturas. As fontes de diagnóstico ficam fora do repositório em `analysis/chatgpt-current/` e `analysis/whatsapp-reference-v5/`. A auditoria de horários está em `analysis/original-metadata-audit.json` e expõe apenas contagens e métricas, sem identidades ou conteúdo das conversas. Não publique as capturas do HTML real.

O replay não executa React, busca de histórico ou callbacks de medição da virtualização. O snapshot mantém a extensão virtualizada antiga em estilos inline; depois da mudança tipográfica, rolar até `scrollHeight` pode terminar em espaço vazio. A revisão rolou até a última mensagem montada, considerando o rodapé, e preservou offsets e implementação. A fixture mantém o espaçador anterior aos turnos e simula alterações controladas; não reproduz todo o ciclo de montagem/desmontagem do histórico de produção. Históricos longos e recursos dependentes da conta exigem os casos manuais abaixo.

## Smoke test do pacote em Firefox real

Além do Playwright, há um harness opcional com Selenium para instalar o **XPI sem modificações** em um perfil descartável. Use Python 3.10+, Firefox atual e geckodriver atual (o harness usa WebDriver BiDi e o argumento oficial `--allow-system-access` para testar a página do popup nesse perfil). Obtenha os executáveis nas fontes oficiais: [Firefox](https://www.mozilla.org/firefox/) e [geckodriver](https://github.com/mozilla/geckodriver/releases).

No Linux/macOS, um ambiente virtual mantém as dependências do harness isoladas:

```bash
python3 -m venv /tmp/chat-no-whatsapp-tests
/tmp/chat-no-whatsapp-tests/bin/python -m pip install -r tests/requirements-firefox.txt
npm run build
/tmp/chat-no-whatsapp-tests/bin/python tests/firefox-smoke.py \
  --firefox /caminho/para/firefox \
  --geckodriver /caminho/para/geckodriver
```

Omita os dois argumentos se `firefox` e `geckodriver` estiverem no `PATH`. `--package` aceita outro XPI; por padrão, usa o pacote de `dist/` com a versão do manifesto. `--output` altera o destino dos resultados, cujo padrão é `test-results/firefox-smoke/`.

O harness verifica o popup com APIs reais, gravação e propagação das quatro preferências (`enabled`, `colorScheme`, `contactName`, `nativeControls`), filtro, restauração do DOM e preservação do editor. Inclui Work inicial e atual, quatro balões, barra lateral expandida, cartão de pergunta e compositor alinhado. Também contempla atlas instalado, horários conhecidos/ausentes, emoji com cursor/desfazer e atividade Work com fundo opaco e ação nativa.

O harness da 0.7 aprovou **30/30 verificações** no pacote final, em **Firefox 161.0.1**, com **`manifest_modified: false`**. Inclui metadados originais acessíveis por props/Fiber no content script isolado, processamento estático, estado nativo de não lidas/agendamentos, ações separadas por mensagem, emoji após remontagem do editor e recuperação de body/controles/atributos. Relatório: `test-results/firefox-v070-final/report.json`. ZIP e XPI têm **3.332.878 bytes**, 23 arquivos e SHA256 **`8bcb91b8809d2b6c09f2daa8984352e2e621522faa8be07a99ad5d8cbf1ae647`**; os arquivos correspondem às fontes byte a byte.

A aba recebe automaticamente o título **WhatsApp** e o favicon local enquanto o tema está ativo em uma página reconhecida. O teste atualiza o título e o ícone nativos durante a navegação e verifica a restauração dos valores mais recentes ao desativar. Não há configuração separada de título ou favicon.

As navegações para `https://chatgpt.com/` recebem HTML sintético via interceptação BiDi; requisições HTTP(S) inesperadas nesses contextos são bloqueadas. Nenhuma conta é acessada, e isso **não testa o ChatGPT de produção**. O relatório JSON inclui hash do XPI, versão efetiva do navegador, verificações, URLs interceptadas e largura real da janela estreita; capturas e logs ficam no mesmo diretório. Nesta execução, a janela estreita efetiva mediu **500 × 758 pixels CSS**; o Firefox headless impôs uma largura externa mínima diferente dos 390 px solicitados. Serviços internos do próprio Firefox ficam fora do escopo de requisições da página observado pelo BiDi.

## Matriz manual

Use **Aprovado**, **Falhou** ou **Não testado**, com uma observação curta. Quando um recurso não existir na conta, registre **Não disponível**; não conte como aprovado.

| Caso | Procedimento | Critério de aceitação | Resultado |
| --- | --- | --- | --- |
| Escopo | Abrir ChatGPT e um domínio não relacionado. | Só ChatGPT recebe o tema. Login e páginas não reconhecidas continuam utilizáveis. | Não testado |
| Instalação | Carregar a extensão, abrir o popup e recarregar ChatGPT. | Tema ativo, aparência escura, controles extras ocultos; aba com título WhatsApp e favicon local. | Não testado |
| Página inicial | Abrir uma conversa nova e alternar o tema. | Composer e navegação ficam visíveis e operáveis, sem sobreposição bloqueante. | Não testado |
| Envio e Parar | Enviar texto fictício com Enter e com o botão. Usar Shift + Enter; durante a resposta, usar Parar. | Um envio por ação; quebra de linha preservada; ícone de envio acompanha o estado e Parar mantém a função nativa; nenhum texto perdido. | Não testado |
| Streaming | Pedir uma resposta longa, interromper e tentar novamente. | Atualizações aparecem, rolagem permanece utilizável, parar/retomar usa os controles nativos. | Não testado |
| Atividade antes da resposta | Iniciar uma tarefa Work que exiba progresso ou uso de ferramentas e acompanhar o crescimento antes da resposta final. | A atividade fica sobre fundo opaco; novas entradas permanecem legíveis e as ações nativas funcionam. | Não testado |
| Atividade e resposta final | Aguardar a resposta final, abrir/recolher a atividade e alternar o tema. | Atividade e resposta mantêm contêineres distintos; não há sobreposição nem duplicação de superfícies; controles e texto continuam acessíveis ao desativar. | Não testado |
| Work atual | Abrir uma conversa Work com mensagens de ambos os papéis. Se disponível, responder a uma pergunta ativa e abrir Resultados com os controles nativos. | Balões legíveis, barra lateral sem corte, rodapé alinhado; pergunta, rascunho, envio e painel continuam operáveis. | Não testado |
| Histórico virtualizado | Abrir histórico longo, percorrer mensagens antigas e voltar às recentes; repetir durante streaming. | Montagem e desmontagem de turnos não causam mensagens sobrepostas, saltos bloqueantes nem perda de acesso ao compositor. | Não testado |
| Conteúdo rico e metadados | Pedir lista, tabela, bloco de código e fórmula. Selecionar/copiar texto e usar controles nativos de cópia. | Conteúdo legível e contido; horários não cobrem o texto nem são adicionados à seleção; cópia nativa permanece correta. | Não testado |
| Imagens das conversas | Carregar mais de 16 conversas, alternar, reordenar e renomear uma delas. | Fotos do atlas e identidades procedurais não se repetem entre as conversas carregadas; o cabeçalho corresponde à conversa selecionada. São imagens decorativas, sem associação a contatos reais. | Não testado |
| Projetos | Abrir um projeto pela linha e suas opções pelo menu do aplicativo. | Avatar tem foto e símbolo de grupo sobrepostos; os handlers nativos, popup e seleção continuam funcionando. | Não testado |
| Indicador de processamento | Iniciar e encerrar uma atividade nativa; selecionar outra conversa durante o processamento. | “digitando…” estático, semibold e sem pontos animados corresponde ao estado nativo; o cabeçalho acompanha a seleção. | Não testado |
| Agendamentos | Conferir uma tarefa agendada com horário original, passar o cursor e focar suas ações. | O sinal original gera relógio sobre o avatar, sem cobrir horário, prévia, não lidas ou chevron; nenhum horário é inventado. | Não testado |
| Não lidas | Conferir contagem nativa e conclusão de processamento em conversa não vista; abrir a resposta mais recente. Remontar brevemente o spinner. | Estado nativo tem prioridade; zero nativo limpa fallback; conclusão observada gera somente estado local, leitura limpa, e remontagem/carga inicial/renomeação/data não criam atividade. | Não testado |
| Calendário lateral | Conferir hoje, ontem, dias recentes, datas antigas e uma virada de dia. | Rótulos usam o calendário local e preservam o timestamp original; mensagens continuam com horário de envio original ou sem horário. | Não testado |
| Horário desconhecido | Abrir uma conversa sem metadados de envio verificáveis, navegar, remontar mensagens e recarregar. | Horários desconhecidos permanecem ocultos; a hora atual ou a primeira exibição não é apresentada como horário original; nenhum histórico é persistido. | Não testado |
| Horário original | Quando a página fornecer metadados semânticos, de hidratação ou associados ao elemento da mensagem, comparar horário e origem; incluir uma data citada no texto. | Horário corresponde ao metadado original e ao ID exato; atualização da conversa não vira horário de envio; datas da resposta/código são ignoradas. Registrar Não disponível se faltarem metadados. | Não testado |
| Emoji e editor | Colocar o cursor no meio de um rascunho, selecionar parte do texto, inserir emoji, desfazer e enviar; repetir com teclado e Escape. | Inserção ocorre na seleção nativa; desfazer e eventos de entrada funcionam; Escape devolve o foco; abrir o seletor não envia a mensagem; após remontagem do editor, atua no novo nó e preserva o rascunho anterior. | Não testado |
| Anexos | Anexar um arquivo fictício, se disponível, e removê-lo antes de enviar. | Seletor, miniatura e remoção continuam acessíveis. | Não testado |
| Menus e ferramentas | Abrir o menu do aplicativo e o da conversa por mouse/teclado; acionar modelo, resumo e demais ações disponíveis com controles extras ocultos. | Os menus têm escopos distintos; a ação nativa é acionada uma vez, abre em posição utilizável e restaura foco/âncora ao fechar; controles extras ainda podem ser exibidos. | Não testado |
| Menus por mensagem | Abrir chevrons de usuário e assistente, inclusive no mesmo turno, e acionar itens posteriores ao primeiro. | Cada menu usa a ação nativa correta uma vez; popup mantém superfície, foco e clique; ação sem rótulo permanece na barra nativa. | Não testado |
| Ir à última mensagem | Rolar histórico, usar o controle nativo e testar sua visibilidade em janela estreita. | Botão fica no canto, mantém o handler e a regra nativa de visibilidade, sem cobrir envio ou conteúdo. | Não testado |
| Voz no cabeçalho | Se houver controle nativo de conversa por voz, usar o telefone do cabeçalho e sair pelo fluxo nativo; conferir também ditado e controles nativos. | O telefone delega à função existente, aparece somente quando ela está disponível e não substitui o ditado; a desativação restaura os controles originais. | Não testado |
| Busca na conversa | Buscar palavra com/sem acento, percorrer resultados por botões e Enter/Shift + Enter, fechar com Escape e repetir durante streaming. | Mensagens carregadas são encontradas e destacadas sem alterar seu texto; foco retorna ao controle; filtro lateral permanece independente. | Não testado |
| Histórico | Trocar de conversa, criar outra, usar voltar/avançar e recarregar. | Conteúdo correto; sem cópia duplicada de barras, nomes ou mensagens. | Não testado |
| Recuperação de remontagem | Trocar repetidamente de conversa, incluindo Work local; testar editor com prontidão tardia e reconstrução da superfície nativa. | Tema permanece nas lacunas transitórias e recupera seus controles sem duplicação; rascunho preservado; desativação explícita e autenticação continuam nativas. | Não testado |
| Filtro lateral | Filtrar um título, alternar Tudo/Conversas/Projetos/Tarefas, buscar sem resultado e limpar. | Filtra apenas itens carregados; categorias disponíveis correspondem aos itens reais; limpeza restaura a lista. | Não testado |
| Cores | Trocar claro/escuro/sistema, incluindo mudança do sistema. | Texto, formulários, código e menus legíveis em cada modo. | Não testado |
| Preferências | Mudar nome, aparência e visibilidade dos controles nativos; recarregar e abrir outra aba. | Valores válidos persistem; alterações refletem nas abas abertas. | Não testado |
| Nome seguro | Inserir como nome texto contendo `<`, `>`, `&` e aspas. | Exibido como texto, sem HTML executável ou quebra da interface. | Não testado |
| Aparência da aba | Ativar o tema, navegar entre conversas e desativar o tema. Repetir após mudança nativa do favicon. | Título WhatsApp e favicon local enquanto ativo; título e ícone nativos mais recentes restaurados ao desativar; endereço permanece chatgpt.com. | Não testado |
| Desativação | Desativar durante uma resposta, com atividade em andamento e enquanto existe texto no editor. | Aparência nativa restaurada; imagens, horários e controles acrescentados são removidos; SVGs e ações nativos são preservados, sem perder conteúdo ou interromper o site. | Não testado |
| Atalho | Usar Alt + Shift + W com várias abas abertas. | Uma alternância por ação; preferência global refletida nas abas do ChatGPT. | Não testado |
| Geometria e multilinha | Testar 1440, 1024 e 390 pixels de largura, zoom de 200% e rascunho de quatro linhas. Passar o cursor e focar os menus de linha. | Compositor cresce, controles auxiliares transparentes ficam junto à base, texto não sobrepõe controles, rail permanece centrado e chevrons não cobrem título/horário; sem overflow da página. | Não testado |
| Teclado | Navegar por Tab/Shift + Tab e ativar controles com teclado. | Ordem de foco compreensível, foco visível e ausência de armadilhas. | Não testado |
| Acessibilidade | Conferir rótulos com leitor de tela, contraste e movimento reduzido. | Controles identificáveis; conteúdo não depende apenas de cor ou animação. | Não testado |
| Estado desconhecido | Abrir recurso não coberto, como uma visualização especial disponível na conta. | Tema pode ser desativado; funções nativas não ficam irrecuperáveis. | Não testado |
| Privacidade | Inspecionar console/rede da extensão e armazenamento após usar avatares, horários e emoji. | Nenhum envio da extensão; imagens vêm do pacote e armazenamento contém apenas preferências, sem histórico de mensagens ou horários. Separar a rede do site da extensão. | Não testado |
| Reinício temporário | Reiniciar Firefox após instalação via about:debugging. | Extensão temporária é removida conforme o comportamento do Firefox. | Não testado |
| Atualização | Atualizar uma instalação com o mesmo ID e reabrir o popup. | O ID `chat-no-whatsapp@oyogi` permanece estável e preferências compatíveis são preservadas. | Não testado |
| Instalação assinada | Depois da assinatura, instalar em perfil novo, conferir permissões e reiniciar. | Permissões correspondem à descrição e instalação persiste. | Não testado |

## Registro de resultado

Copie este modelo para o relatório da versão. Não marque um caso como concluído por inferência a partir de outro teste.

```text
Versão / commit:
Data:
Sistema / Firefox:
Tipo de instalação: temporária | assinada
Comandos executados e resultado:
Casos manuais aprovados:
Falhas e como reproduzir:
Casos não testados ou não disponíveis:
Capturas com dados fictícios:
Decisão sobre a release:
```

Não versione dumps de DOM autenticado, perfis do navegador, gravações com conversas privadas ou cabeçalhos de autenticação. Se uma falha depender da estrutura de produção, reduza-a a uma fixture sintética antes de adicioná-la aos testes.

## Regressões da versão 0.7.2

- Trocar repetidamente de chat sem recarregar, inclusive enquanto o editor ou o elemento `main` desaparecem durante a remontagem. O tema deve permanecer ativo e reaparecer sobre os controles recém-criados; rotas de login continuam nativas.
- Comparar o rodapé das mensagens com datas originais recuperadas do histórico da conversa aberta. A leitura é GET no domínio chatgpt.com, sem armazenamento ou transmissão a terceiros. Os dados só são usados com autor e ID correspondentes; datas faltantes/ambíguas ficam ocultas.
- Conferir falha de autenticação, resposta vazia, identidade da conversa trocada e paginação limitada: nenhuma falha pode impedir o envio ou destruir o tema.
- Conferir ícone SVG verde e motivo geométrico de IA no toolbar, popup e manifesto; nenhum acesso remoto para os assets.

Esses testes com fixtures não substituem uma sessão real de produção.
