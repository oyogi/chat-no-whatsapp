# Validação da versão 0.6.0

Data: **2026-12-06**, America/Sao_Paulo. Ambiente: Linux, Node.js 24.22.3, Python 3.12.

## Resultados executados

Os gates locais abaixo identificam o que já foi executado sobre a versão 0.6.0 e o que permanece pendente. A aceitação manual em uma sessão real e a execução remota do CI permanecem separadas desses resultados.

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| `npm run check`: unidade e contratos | 34 testes aprovados | Preferências, gravações concorrentes, manifesto, pacote, metadados originais, acesso limitado a props/Fiber e identidades decorativas. |
| `npm run check`: Mozilla web-ext 10.9.0 | 0 erros, 0 avisos, 0 notices | Manifesto e arquivos distribuídos. |
| Integração em Chromium: conteúdo e metadados | 43 cenários aprovados: 42 de conteúdo e 1 de metadados | Fixtures dos layouts clássico, Work inicial e Work atual, metadados, estados nativos, geometria e restauração; APIs de extensão simuladas. |
| Popup em Chromium | 5 cenários aprovados nesta versão | Carregamento, gravações concorrentes, propagação e recuperação de falhas com APIs simuladas. |
| XPI final em Firefox 161.0.1 | 24 verificações aprovadas | Pacote intacto, perfil descartável, APIs reais de extensão e respostas sintéticas via WebDriver BiDi. |
| Replay do HTML fornecido — versão 0.6 | 0 px de overflow nas larguras de 1477, 1366 e 390 px; wordmark e SVG selecionado medidos | HTML e CSS locais, sem execução da aplicação; medidas atuais detalhadas abaixo. |
| Auditoria dos metadados originais — referência anterior | 14/14 conversas nos dois snapshots; 0 horários de mensagem no HTML salvo | Auditoria registrada na 0.5, sem executar scripts da aplicação nem fazer requisições; não é uma nova medição da 0.6. |
| Replay do HTML fornecido — referência anterior | 17 fotos locais, 14 horários laterais originais, 0 horários de mensagem exibidos e 2 superfícies de atividade opacas | Registro visual da 0.5 com 23 arquivos CSS locais, detalhado abaixo como referência histórica. |
| Conteúdo do pacote final | 23 arquivos; todos iguais aos respectivos arquivos-fonte, byte a byte | ZIP e XPI idênticos, com manifesto na raiz, recursos locais e documentos de distribuição. |

A rodada integrada de Chromium aprovou **48 casos em 20,1 s**: 42 de conteúdo, 1 de metadados e 5 de popup. A matriz configurada no CI contém esses 48 casos em Chromium e Firefox: **96 casos previstos**. A execução remota da 0.6.0 ainda não foi conferida no commit publicado; essa configuração não constitui um resultado aprovado. O projeto Firefox do Playwright **não foi executado localmente**. O harness nativo separado valida o XPI instalado; nenhuma dessas etapas comprova aceitação em uma conta real.

## Metadados originais e horários ausentes

Desde a versão 0.5.0 não há horário de primeira exibição. Um horário só aparece quando existe metadado original identificável no DOM ou nos dados de hidratação já presentes na página. O indexador interpreta dados estruturados e os argumentos literais do fluxo de hidratação; não avalia JavaScript, não consulta endpoints e não persiste um histórico de horários.

Na 0.6, um fallback limitado também consulta metadados de props/Fiber acessíveis a partir do próprio nó da mensagem, incluindo o wrapper de página do Firefox quando disponível. Exige ID exato, evita getters e estados globais e não usa o horário da conversa como se fosse o da mensagem. Uma nova tentativa limitada após atualizações nativas de texto permite encontrar metadados anexados depois; ela é cancelada ao desativar ou mudar de rota. Os testes usam objetos sintéticos e não executam o React de produção.

A auditoria de referência dos dois arquivos fornecidos, registrada na 0.5, encontrou **14 identidades de conversas visíveis e 14 horários originais correspondentes em cada snapshot**. No HTML salvo da conversa havia quatro balões montados e oito identidades nativas candidatas de mensagem, mas **nenhum horário original de mensagem correspondente**. Esse arquivo não conserva as propriedades React que existem somente na memória da página ativa. O teste registrou zero scripts executados e zero requisições. Cem consultas repetidas aos dados inalterados não sinalizaram alterações falsas.

O horário lateral representa a atualização original da conversa, ou sua criação quando não há atualização disponível. Ele não é reutilizado como horário de envio das mensagens. Datas citadas em texto, Markdown ou código também não se tornam metadados de envio. Sem um horário de mensagem verificável, o elemento de horário fica oculto; o assistente não reserva espaço para metadados inexistentes. Os sinais decorativos do balão de usuário permanecem sem afirmar entrega ou leitura reais.

As datas ISO das fixtures são sintéticas e identificadas como tal. Elas verificam precedência, mapeamento por identidade e comportamento diante de dados ausentes, malformados ou ambíguos; não comprovam disponibilidade desses dados em todas as páginas do ChatGPT.

## Replay visual da versão 0.6.0

O replay atual usou o HTML e os CSS fornecidos, mantendo dados de hidratação como texto inerte e executando somente a extensão. Foram medidas as janelas de **1477 × 743 px** no tema escuro, **1366 × 768 px** no claro e **390 × 844 px** no escuro, todas sem overflow horizontal. A barra lateral fica recolhida na janela estreita.

| Elemento | Medida atual em pixels CSS |
| --- | --- |
| Wordmark | 104 × 28 px. |
| SVG selecionado no rail | 24 × 24 px, dentro do botão de 40 × 40 px; erro de centralização de 0 px em ambos os eixos. |
| Busca | 40 px de altura; fundo branco a 10% no escuro e preto a 5% no claro. |
| Filtros | Peso 600, fonte de 14 px / 20 px e tracking de 0,16 px. |
| Projeto | Área de 49 px, foto de 31 px e badge de 37 px deslocado 14 px. |
| Estado nativo | “digitando…” na linha e no cabeçalho selecionado; spinner original oculto. Relógio de 20 px, com 9 px entre ele e o horário original. |
| Compositor | 52 px de altura nas três larguras. |

O replay preserva os sinais presentes na captura; não comprova transições da aplicação ativa. As transições, hover, reciclagem de nós e restauração foram exercitadas separadamente pelas fixtures e pelo harness.

As prévias públicas da conversa usam dados fictícios, viewport de **1440 × 725 pixels CSS** e captura a **4/3×**. Os arquivos [escuro](screenshots/demo-dark.png), [claro](screenshots/demo-light.png), [compositor multilinha](screenshots/composer-multiline-dark.png) e [página inicial](screenshots/home-dark.png) estão em `docs/screenshots/`; nenhuma captura privada integra essas imagens.

## Replay visual de referência da versão 0.5.0

As medidas desta seção pertencem ao replay da 0.5.0 e não são reapresentadas como um gate novo da 0.6. O replay aplicou apenas o código da extensão ao HTML fornecido, usando os 23 arquivos CSS locais. Os scripts executáveis da aplicação foram removidos. Os trechos de hidratação necessários à leitura dos horários foram mantidos com um tipo de script inerte, para que fossem lidos como texto sem execução. As requisições da página foram restritas aos arquivos locais autorizados.

A medição principal usou **1477 × 743 pixels CSS**, com fator de captura 1,3, para comparar a referência de aproximadamente 1920 pixels físicos. As medidas abaixo são em pixels CSS; zoom e escala da captura não devem ser confundidos com dimensões de layout.

| Elemento | Medição do replay |
| --- | --- |
| Rail lateral | 64 px; oito controles com erro de centralização horizontal de 0 px. |
| Controles e ícones | Botões de 40 × 40 px e SVGs de 24 × 24 px; primeiro controle em x12/y10. |
| Linhas da lista | Altura de 72 px, margem lateral de 10 px e raio de 12 px. |
| Linha selecionada | Branco a 10% sobre `#161717`, aproximadamente `#2d2e2e`. |
| Avatares | 48 × 48 px na lista e 40 × 40 px no cabeçalho; 17 imagens decorativas locais. |
| Compositor de uma linha | 52 px de altura, raio de 26 px e afastamento de 12 px da área principal. |
| Compositor com quatro parágrafos | 100,1875 px de altura; editor com 88,1875 px, fonte de 15 px e entrelinha de 22,05 px. |
| Alinhamento multilinha | Editor e grupos de controles terminam em y725; os controles permanecem junto à base. |
| Mensagens e atividade | Fonte de 14,2 px / 19 px e duas superfícies de atividade com fundo opaco `#242626`. |
| Página | 0 px de overflow horizontal e 0 erros JavaScript. |

A caixa nativa do editor continha uma altura fixa de linha única. O tema permite que o `contenteditable` e seu wrapper semântico cresçam com o conteúdo, mantendo os nós, a seleção e os listeners. A geometria foi observada com quatro parágrafos inseridos no DOM inerte; isso não executa nem valida o ciclo React da aplicação.

Na largura de **390 px**, o replay também registrou zero overflow. A margem lateral nativa de −8 px no input-cell foi neutralizada: o grupo inicial termina em x98, o editor ocupa x102–280 e o grupo final começa em x284, mantendo 4 px de separação em cada lado. O fundo dos grupos de controles permanece transparente. O compositor cresce com as linhas e mantém os ícones alinhados à base.

A referência anterior usou 18 ícones; a 0.6 contém **20 vetores documentados**, incluindo o wordmark e o símbolo de grupo. São SVGs locais construídos com elementos e atributos permitidos. As formas foram extraídas das referências fornecidas; nenhum script do WhatsApp, foto pessoal ou texto de conversa foi incluído no catálogo. A proveniência e a situação dos ativos estão em [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## Regressões cobertas pelas fixtures

A fixture independente `tests/fixtures/work-thread.html` mantém os wrappers laterais de 340 px, o deslocamento nativo da conversa e do rodapé, o compositor absoluto e os dois papéis dentro de cada turno virtualizado. Os balões visíveis usam `data-user-message-bubble` e `data-chatgpt-assistant-response`; os títulos `h4` destinados a leitores de tela continuam separados dos corpos das mensagens.

Os cenários exercitam crescimento de texto sem substituição dos nós, espaçadores de histórico preservados, ausência de sobreposição entre turnos montados, cartão ativo de pergunta, rascunho e envio nativo. O ramo de atividade Work tem uma superfície própria antes da resposta final e mantém ações nativas. Após desativar, a fixture verifica diretamente o listener da atividade, pois não executa as medições do virtualizador de produção.

Os menus do aplicativo e da conversa continuam distintos. Na 0.6, os atalhos reproduzem apenas a geometria SVG permitida do controle nativo; quando ela não existe, usam fallback semântico ou nenhum ícone, sem transformar tudo em um balão. As opções da seção de projetos foram incluídas. As ações continuam delegando aos controles originais, com popups e diálogos nativos. Um controle oculto pode receber temporariamente uma âncora mensurável para abrir seu menu em uma posição utilizável, sem ser clonado ou movido. A busca do cabeçalho percorre mensagens carregadas da conversa; o filtro lateral continua atuando nos títulos carregados da lista.

Os novos cenários medem o wordmark de 104 × 28 px, a superfície da busca, peso 600 dos filtros e a centralização do SVG visível dentro do botão selecionado. Projetos exibem foto e símbolo de grupo em duas camadas sobrepostas e mantêm o mesmo handler de navegação. Um popup nativo preserva seu fundo e listener originais.

Um status nativo `Processando` liga e desliga o indicador de três pontos; o cabeçalho acompanha somente a conversa selecionada. O relógio de agendamento fica abaixo do horário original e separado do menu no hover. A regressão remove e reinsere o mesmo spinner antes de desativar, confirmando a restauração de seus atributos. A limpeza agora restaura atributos e remove nós próprios antes de descartar o tracking de subárvores desconectadas.

As regressões também abrangem avatares sem reutilização entre as conversas carregadas, horários originais e ausentes, emoji com seleção/cursor/desfazer, proxy de voz quando disponível, ditado e restauração de Enviar/Parar após remontagem de SVGs. A geometria do rail e do compositor multilinha possui cenário específico. Os resultados de aprovação pertencem aos gates executados e registrados na tabela inicial, não à mera existência desses casos.

Enquanto o tema está ativo em uma página reconhecida, a aba usa **WhatsApp** e o favicon local. A restauração deve recuperar o título e o ícone nativos mais recentes, inclusive após navegação SPA; o endereço continua sendo `chatgpt.com`.

## Pacote e identidade estável

- Arquivo: `chat-no-whatsapp-0.6.0.xpi`, não assinado.
- Tamanho: **3.325.379 bytes**, com **23 arquivos**; o ZIP tem os mesmos bytes do XPI.
- SHA256: `b85991f342aa21061def2aa8dccff4603ff3381acf858eb2b951c3fc0c346dd4`.
- Identificador Gecko: **`chat-no-whatsapp@oyogi`**, igual ao da versão 0.5.0.
- Repositório público: [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp).

O relatório nativo registra **`manifest_modified: false`** e **24/24 verificações aprovadas** em Firefox 161.0.1. Inclui acesso a metadados pelo content script isolado, props/Fiber, typing, wordmark e avatar de projeto, além dos cenários anteriores. O manifesto, o ID e as permissões do XPI permaneceram intactos. A janela estreita efetivamente medida foi de **500 × 758 pixels CSS**; esse resultado é distinto do replay de 390 px.

O identificador anterior, `chatveil@oyogi`, pertence à identidade usada até a 0.4. A 0.6 mantém o ID e o formato de preferências da 0.5; não migra automaticamente dados da identidade antiga. Desative ou remova aquela instalação antiga antes de testar, evitando dois temas simultâneos.

## Registros locais e reprodução

Os registros de diagnóstico abaixo não são versionados. Capturas do HTML real contêm material privado e não são imagens públicas da extensão.

| Registro | Local de diagnóstico |
| --- | --- |
| HTML e CSS reais do ChatGPT | `analysis/chatgpt-current/`, fora do repositório. |
| Nova referência de HTML e CSS do WhatsApp | `analysis/whatsapp-reference-v5/`, fora do repositório. |
| Auditoria de correspondência de horários | `analysis/original-metadata-audit.json`, fora do repositório; somente contagens e métricas. |
| Replay 0.6: escuro, claro e estreito | `test-results/v6-css-actual/`, `v6-css-actual-1366/` e `v6-css-actual-390/`; cada um contém `geometry.json` e `metrics.json`. |
| Replay histórico 0.5: principal | `test-results/v5-css-actual/geometry.json` e `metrics.json`. |
| Replay histórico 0.5: 390 px | `test-results/v5-css-actual-390/geometry.json` e `metrics.json`. |
| Casos focados 0.6 | `test-results/content-v060-focused/`; o caso de restauração foi corrigido e reexecutado no registro seguinte. |
| Rerun de typing e restauração: 4/4 | `test-results/content-v060-restore/`. |
| Rodada final Chromium: 48/48 | `test-results/chromium-v060-final/`. |
| XPI final em Firefox: 24/24 | `test-results/firefox-v060-final/report.json`. |

```bash
npm ci
npm run check
npx playwright install chromium
npx playwright test tests/content.spec.cjs --project=chromium
npx playwright test tests/popup.spec.cjs --project=chromium
npm run build
```

O Chromium local pode ser selecionado com `CHATVEIL_CHROMIUM_PATH`. O procedimento do XPI intacto em Firefox está em [TESTING.md](TESTING.md). Os comandos são instruções de reprodução; um comando listado sem resultado não significa execução ou aprovação.

## Limites e pendências para publicação

O replay confirma o layout do snapshot fornecido. Ele não executa React, callbacks de ferramentas, carregamento de histórico ou medições futuras da virtualização. O snapshot conserva a extensão virtualizada antiga em estilos inline; após mudanças tipográficas, a revisão rolou até a última mensagem montada, considerando o rodapé, sem zerar offsets nem alterar o espaçador de histórico na implementação.

A aceitação em uma sessão destinada a testes permanece pendente, especialmente para histórico longo com montagem e desmontagem de turnos, atividade até a resposta final, seletores de modelo, menus nativos por proxy, busca durante streaming, anexos, áudio, ditado e outros estados dependentes da conta. O Firefox nativo do harness usa respostas sintéticas e não uma conta autenticada. As capturas públicas devem conter apenas dados fictícios.

A assinatura da Mozilla, instalação permanente, aceitação da AMO e definição dos canais públicos de suporte e privacidade ainda não foram realizadas. Os direitos dos ativos de terceiros também precisam ser resolvidos antes de distribuir publicamente a extensão; consulte [AMO.md](AMO.md). A disponibilidade do código-fonte e os gates técnicos não substituem esses requisitos.
