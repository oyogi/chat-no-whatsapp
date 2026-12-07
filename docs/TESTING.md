# Testes e aceitação

Este documento descreve os procedimentos e a matriz de aceitação da versão **0.4.0**. Os resultados executados em **2026-12-06**, America/Sao_Paulo, estão em [VERIFICATION.md](VERIFICATION.md): **20 testes de unidade/contrato**, validador Mozilla com **0 erros, 0 avisos e 0 notices**, **35 cenários de conteúdo em Chromium** e **19 verificações do XPI intacto em Firefox 161.0.1**. A suíte separada de 5 cenários do popup não foi reexecutada localmente nesta versão; o popup foi exercitado com APIs reais pelo harness do XPI. Os casos manuais abaixo continuam sem execução e não devem ser marcados como aprovados por inferência a partir desses resultados.

Registre data, versão/commit, sistema, versão do Firefox e resultado de cada caso antes de uma release. Use uma conta e conversas destinadas a teste, sem dados pessoais.

## Camadas de validação

| Camada | Comando ou procedimento | O que demonstra |
| --- | --- | --- |
| Testes locais | `npm test` | Contratos implementados, preferências e verificações estáticas. |
| Validador Mozilla | `npm run lint` | Problemas detectáveis pelo `web-ext` no pacote. |
| Conteúdo com fixtures | `npx playwright test tests/content.spec.cjs --project=chromium` | Preservação do DOM, layouts clássico e Work, avatares, horários, emoji, atividade, controles nativos e restauração; APIs de extensão simuladas. |
| Popup com APIs simuladas | `npx playwright test tests/popup.spec.cjs --project=chromium` | Carregamento, gravação e recuperação de falhas da interface de preferências. |
| XPI em Firefox real | `python3 tests/firefox-smoke.py` | Instalação temporária do pacote intacto, APIs reais de extensão, armazenamento e fixtures. |
| Replay de snapshot fornecido | HTML e CSS locais, sem executar scripts da aplicação | Compatibilidade visual com a estrutura capturada; não comprova integração com uma sessão ativa. |
| Build | `npm run build` | Geração do pacote; inspecionar conteúdo e consistência. |
| Sessão real | Matriz abaixo | Integração com a versão atual do ChatGPT e recursos disponíveis na conta. |
| XPI assinado | Instalar, reiniciar e atualizar em perfil de teste | Permissões e comportamento da distribuição instalada normalmente. |

As referências do ChatGPT fornecidas incluem a página inicial Work e uma conversa Work atual com mensagens, barra lateral, compositor, cartão de pergunta e painel de resultados. As referências do WhatsApp incluem uma conversa aberta. As fixtures versionadas são independentes, com conteúdo e identificadores fictícios; os dumps privados e os estilos da aplicação usados no replay não integram o repositório.

`npm run test:browser` executa todos os projetos configurados quando seus navegadores estão disponíveis. A matriz atual contém **35 cenários de conteúdo e 5 de popup em cada um dos dois navegadores**, Chromium e Firefox: **80 casos previstos no CI**. Confira o resultado remoto no commit da release; a configuração da matriz não constitui aprovação.

Na validação local da versão 0.4.0, o Playwright executou somente a suíte de conteúdo no projeto Chromium, com 35 aprovações em 15,5 s. O comando usou `CHATVEIL_CHROMIUM_PATH=/tmp/chromium` e `--output=test-results/content-v040-verified`. O projeto Firefox do Playwright não foi executado; o Firefox foi coberto pelo harness nativo separado. Nem uma captura de fixture nem testes em Chromium substituem a aceitação em Firefox com sessão real. Instalações temporárias também não reproduzem integralmente o pedido de permissões de uma instalação assinada.

## Regressões do Work atual e replay

`tests/fixtures/work-thread.html` mantém as restrições que provocaram as falhas anteriores: wrappers laterais com largura inline de 340 px, deslocamento nativo da área de mensagens, rodapé absoluto e turnos virtualizados de altura fixa que contêm ambos os papéis. Os balões visíveis são distintos dos títulos `h4` destinados a leitores de tela. Uma das respostas não possui `data-response-body`, evitando depender de uma estrutura interna única.

Os cenários verificam quatro balões, títulos acessíveis preservados, crescimento do texto sem substituição dos nós, ausência de sobreposição entre turnos montados e preservação dos espaçadores de histórico. Também cobrem o título real de projetos, a expansão dos wrappers laterais, o rodapé alinhado em 1366 px e 390 px, o cartão ativo de pergunta e a manutenção do rascunho e do envio nativo.

Na versão 0.4.0, a fixture também representa o ramo de atividade que antecede a resposta final. O teste monta o progresso antes de existir resposta, acrescenta entradas e verifica fundo opaco, crescimento sem sobreposição, ação nativa e coexistência com a resposta final. O pai nativo com `display: contents` é preservado; a superfície é aplicada ao contêiner que efetivamente possui uma caixa. Após desativar, a fixture verifica diretamente o listener da ação, sem atribuir a esse procedimento uma validação do virtualizador real.

Os testes de horários usam metadados ISO sintéticos para verificar precedência sobre o fallback, ignoram datas citadas em Markdown/código e conferem rótulos de origem. O fallback registra a primeira exibição em memória durante a vida do documento; não persiste histórico. Os avatares decorativos vêm do atlas incluído no pacote e mantêm a correspondência entre a linha selecionada e o cabeçalho. Há cenários de emoji com cursor, seleção, eventos de entrada, desfazer, textarea e envio; de proxy do controle de voz; e de substituição/restauração dos ícones Enviar e Parar após remontagem nativa.

O replay de diagnóstico da versão 0.4.0 carregou o HTML fornecido e **23 arquivos CSS locais**, com scripts e outros conteúdos ativos removidos e requisições da página restritas aos arquivos locais autorizados. O código da extensão foi aplicado ao DOM inerte. A revisão confirmou **17 fotos locais, 16 horários laterais, 4 horários de mensagem e 2 superfícies de atividade opacas**, com **0 px de overflow horizontal e 0 erros JavaScript**. A tipografia medida no parágrafo nativo foi **14,2 px / 19 px**, os avatares mediram 48 px na lista e 40 px no cabeçalho, e o compositor manteve 54 px de altura. O horário inline examinado não cobriu o texto.

Não foram encontrados horários nativos nos snapshots fornecidos; os horários desse replay são identificados como primeira exibição. As datas sintéticas dos testes não comprovam a disponibilidade de metadados de envio em toda página real. O registro local é `test-results/current-refinement-snapshot/metrics.json`; capturas privadas desse diagnóstico não são versionadas nem usadas como imagens públicas da extensão.

O replay não executa o React, a busca de histórico nem os callbacks de medição da virtualização. O snapshot mantém a extensão virtualizada antiga em seus estilos inline; depois da mudança tipográfica, rolar até `scrollHeight` pode terminar em espaço vazio. A revisão visual rolou até a última mensagem montada e considerou o rodapé, preservando os offsets e a implementação. A fixture simula alterações de DOM controladas e mantém o espaçador anterior aos turnos montados; não simula todo o ciclo de montagem e desmontagem do histórico de produção. Históricos longos, mudanças de layout da aplicação e recursos dependentes da conta exigem os casos manuais abaixo.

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

O teste verifica o popup com APIs reais, gravação e propagação das quatro preferências (`enabled`, `colorScheme`, `contactName`, `nativeControls`), tema, filtro, restauração do DOM e preservação do editor. Inclui o Work inicial e o Work atual com quatro balões, barra lateral expandida e compositor alinhado. A versão 0.4.0 acrescenta a decodificação do atlas instalado, fotos/horários com origem identificada, emoji com cursor e desfazer, e atividade Work com fundo opaco e ação nativa.

A execução registrada em `test-results/firefox-v040/report.json` aprovou **19 verificações** sobre o XPI de **3289258 bytes**, com **22 entradas** e SHA256 `37420192a000014f1c2bd869a20f203ea2528411cf48ffdeddb2b3bdd2fcaedd`. O campo `manifest_modified` do relatório é `false`. O atlas decodificou em 1254 × 1254 px; o cenário sintético distinguiu 1 horário nativo e 3 observados nas 4 mensagens. A janela estreita efetiva do Firefox mediu 500 × 758 px.

A aba recebe automaticamente o título **WhatsApp** e o favicon local enquanto o tema está ativo em uma página reconhecida. O teste atualiza o título e o ícone nativos durante a navegação e verifica a restauração dos valores mais recentes ao desativar. Não há configuração separada de título ou favicon.

As navegações para `https://chatgpt.com/` recebem HTML sintético via interceptação BiDi; requisições HTTP(S) inesperadas nesses contextos são bloqueadas. Nenhuma conta é acessada, e isso **não testa o ChatGPT de produção**. O relatório JSON inclui hash do XPI, versão efetiva do navegador, verificações, URLs interceptadas e largura real da janela estreita; capturas e logs ficam no mesmo diretório. Serviços internos do próprio Firefox ficam fora do escopo de requisições da página observado pelo BiDi.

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
| Imagens das conversas | Alternar entre conversas, voltar à anterior e renomear uma delas. | Atlas local aparece sem imagens quebradas; a imagem do cabeçalho corresponde à conversa selecionada e permanece consistente. São imagens decorativas, sem associação a contatos reais. | Não testado |
| Horário observado | Abrir uma conversa sem metadados de horário, conferir o tooltip/rótulo, navegar e recarregar. | O rótulo identifica a primeira exibição; o valor permanece em memória durante a sessão do documento e pode mudar ao recarregar; nenhum histórico de horários é persistido. | Não testado |
| Horário nativo | Quando a página fornecer metadados semânticos, comparar o horário e seu rótulo de origem; incluir uma data citada no texto. | Metadado nativo prevalece sobre o fallback; datas da resposta/código não se tornam horário de envio. Registrar Não disponível se a página não fornecer metadados. | Não testado |
| Emoji e editor | Colocar o cursor no meio de um rascunho, selecionar parte do texto, inserir emoji, desfazer e enviar; repetir com teclado e Escape. | Inserção ocorre na seleção nativa; desfazer e eventos de entrada funcionam; Escape devolve o foco; abrir o seletor não envia a mensagem. | Não testado |
| Anexos | Anexar um arquivo fictício, se disponível, e removê-lo antes de enviar. | Seletor, miniatura e remoção continuam acessíveis. | Não testado |
| Ferramentas | Abrir seletor de modelo, menu de anexos e demais ferramentas disponíveis. | Menus nativos acessíveis com controles nativos ativados; nenhuma ação encoberta. | Não testado |
| Voz no cabeçalho | Se houver controle nativo de conversa por voz, usar o telefone do cabeçalho e sair pelo fluxo nativo; conferir também ditado e controles nativos. | O telefone delega à função existente, aparece somente quando ela está disponível e não substitui o ditado; a desativação restaura os controles originais. | Não testado |
| Histórico | Trocar de conversa, criar outra, usar voltar/avançar e recarregar. | Conteúdo correto; sem cópia duplicada de barras, nomes ou mensagens. | Não testado |
| Filtro lateral | Filtrar um título, alternar Tudo/Conversas/Projetos/Tarefas, buscar sem resultado e limpar. | Filtra apenas itens carregados; categorias disponíveis correspondem aos itens reais; limpeza restaura a lista. | Não testado |
| Cores | Trocar claro/escuro/sistema, incluindo mudança do sistema. | Texto, formulários, código e menus legíveis em cada modo. | Não testado |
| Preferências | Mudar nome, aparência e visibilidade dos controles nativos; recarregar e abrir outra aba. | Valores válidos persistem; alterações refletem nas abas abertas. | Não testado |
| Nome seguro | Inserir como nome texto contendo `<`, `>`, `&` e aspas. | Exibido como texto, sem HTML executável ou quebra da interface. | Não testado |
| Aparência da aba | Ativar o tema, navegar entre conversas e desativar o tema. Repetir após mudança nativa do favicon. | Título WhatsApp e favicon local enquanto ativo; título e ícone nativos mais recentes restaurados ao desativar; endereço permanece chatgpt.com. | Não testado |
| Desativação | Desativar durante uma resposta, com atividade em andamento e enquanto existe texto no editor. | Aparência nativa restaurada; imagens, horários e controles acrescentados são removidos; SVGs e ações nativos são preservados, sem perder conteúdo ou interromper o site. | Não testado |
| Atalho | Usar Alt + Shift + W com várias abas abertas. | Uma alternância por ação; preferência global refletida nas abas do ChatGPT. | Não testado |
| Janelas estreitas | Testar 1440, 1024 e 390 pixels de largura e zoom de 200%. | Composer acessível, sem rolagem horizontal da página; navegação utilizável. | Não testado |
| Teclado | Navegar por Tab/Shift + Tab e ativar controles com teclado. | Ordem de foco compreensível, foco visível e ausência de armadilhas. | Não testado |
| Acessibilidade | Conferir rótulos com leitor de tela, contraste e movimento reduzido. | Controles identificáveis; conteúdo não depende apenas de cor ou animação. | Não testado |
| Estado desconhecido | Abrir recurso não coberto, como uma visualização especial disponível na conta. | Tema pode ser desativado; funções nativas não ficam irrecuperáveis. | Não testado |
| Privacidade | Inspecionar console/rede da extensão e armazenamento após usar avatares, horários e emoji. | Nenhum envio da extensão; imagens vêm do pacote e armazenamento contém apenas preferências, sem histórico de mensagens ou horários. Separar a rede do site da extensão. | Não testado |
| Reinício temporário | Reiniciar Firefox após instalação via about:debugging. | Extensão temporária é removida conforme o comportamento do Firefox. | Não testado |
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
