# Validação da versão 0.4.0

Data: **2026-12-06**, America/Sao_Paulo. Ambiente: Linux, Node.js 24.22.3, Python 3.12.

## Resultados executados

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| `npm run check`: unidade e contratos | 20 testes aprovados | Normalização das quatro preferências, permissões, empacotamento, serialização de gravações, isolamento e recuperação de falhas. |
| `npm run check`: Mozilla web-ext 10.9.0 | 0 erros, 0 avisos, 0 notices | Manifesto e arquivos distribuídos. |
| Integração de conteúdo em Chromium | 35 cenários aprovados em 15,5 s | Páginas sintéticas dos layouts clássico, Work inicial e Work atual; APIs de extensão simuladas. |
| Suíte separada do popup em Chromium | Não reexecutada localmente na versão 0.4.0 | Os arquivos do popup não mudaram; os 5 cenários aprovados na versão 0.3.0 são um registro anterior, não uma nova execução. |
| XPI em Firefox 161.0.1 | 19 verificações aprovadas | Pacote original instalado temporariamente, APIs reais de extensão, perfil descartável e respostas sintéticas via WebDriver BiDi. O popup foi exercitado neste harness. |
| Replay do HTML atual fornecido | 17 fotos, 16 horários laterais, 4 horários de mensagem, 2 superfícies de atividade opacas; 0 px de overflow e 0 erros JavaScript | HTML real com 23 arquivos CSS locais, carregado de forma inerte, sem JavaScript da aplicação nem sessão autenticada. |
| Conteúdo do pacote | 22 arquivos | Manifesto na raiz, código legível, recursos locais, licença, privacidade e atribuições; sem fixtures, dumps privados, perfis ou dependências de desenvolvimento. |

A matriz configurada no CI contém **35 cenários de conteúdo e 5 de popup por navegador**, em Chromium e Firefox: **80 casos previstos**. Essa configuração não constitui um resultado aprovado; a execução remota deve ser conferida no commit publicado. O projeto Firefox do Playwright não foi executado localmente nesta validação.

O harness nativo usou Firefox 161.0.1, Geckodriver 0.37.1 e Selenium 4.54.0. O manifesto do XPI **não foi modificado para teste**. A janela estreita real nesse Firefox mediu 500 × 758 px.

Registros locais desta validação, não versionados: `test-results/firefox-v040/report.json`, `test-results/content-v040-verified/`, `test-results/current-refinement-snapshot/metrics.json` e capturas sintéticas em `test-results/refinement-preview/`. A captura do snapshot real contém material privado e permanece fora dos entregáveis públicos.

## Regressões corrigidas e exercitadas

A referência atual do ChatGPT contém uma conversa Work aberta. Seus balões de usuário usam `data-user-message-bubble`, e as respostas usam `data-chatgpt-assistant-response`; os atributos `data-conversation-role` aparecem em títulos destinados a leitores de tela. A fixture independente `tests/fixtures/work-thread.html` reproduz essa distinção, os dois papéis dentro de cada turno virtualizado, os wrappers laterais de 340 px e o deslocamento nativo da conversa e do rodapé.

Os 35 cenários aprovados verificam quatro balões, títulos acessíveis, wrappers da barra lateral, título real de projetos, alinhamento do rodapé e ausência de sobreposição entre os turnos montados durante atualização de texto. Os espaçadores de histórico virtualizado são preservados. O cartão ativo de pergunta mantém seu editor e botão, sem substituir o compositor principal nem perder seu rascunho.

Na versão 0.4.0, as verificações incluem o atlas decorativo local, consistência entre a imagem da conversa selecionada e o cabeçalho, metadados sem duplicação, precedência de horários nativos sobre os horários observados e distinção entre metadados e datas citadas no texto. O horário observado corresponde à primeira exibição naquele documento, fica apenas em memória e tem tooltip/rótulo que identifica essa origem. Recarregar a página pode estabelecer um novo horário observado; nenhum histórico de horários é persistido.

O seletor de emojis usa o editor nativo e foi exercitado com posição do cursor, seleção, eventos de entrada, desfazer, textarea e envio. O fluxo de atividade Work recebe uma superfície opaca própria antes da resposta final; sua ação nativa e a separação dos balões de usuário e assistente são preservadas. A suíte cobre o crescimento do fluxo, a chegada da resposta final e a restauração. Após desativar, a fixture verifica o listener da ação diretamente, pois não executa as medições do virtualizador de produção.

Os cenários também verificam que o telefone do cabeçalho delega ao controle de voz nativo disponível, que o botão Enviar preserva seu handler e que Parar mantém sua função e ícone. A remontagem de um SVG nativo não produz ícones duplicados.

No Firefox nativo, a fixture Work atual apresentou barra lateral de 496 px, wrapper interno de 495 px e compositor de 920 px dentro de uma área principal de 944 px. O atlas instalado foi decodificado como imagem de 1254 × 1254 px. O cenário de horários distinguiu 1 horário nativo e 3 observados em 4 mensagens.

Os cenários dos layouts clássico e Work inicial continuam cobrindo envio pelos handlers originais, crescimento do editor, menus e foco por teclado, busca com acentos e renomeação nativa, categorias, navegação entre páginas e exclusão de editores em diálogos. A restauração compara os atributos originais observados nas fixtures e verifica a preservação dos nós e do rascunho.

Enquanto o tema está ativo em uma página reconhecida, a aba usa sempre **WhatsApp** e o favicon local `assets/whatsapp-tab.webp`. Os testes verificam mudanças nativas de título e ícone durante navegação SPA, restauração dos valores nativos mais recentes ao desativar e remoção do ícone temporário quando a página não tinha favicon. O endereço continua sendo `chatgpt.com`.

## Replay visual do HTML real

O replay reconheceu duas mensagens de usuário e duas de assistente. Foram observadas **17 fotos locais** — 16 na lista e uma no cabeçalho —, **16 horários laterais**, **4 horários de mensagem** e **2 contêineres de atividade com fundo opaco `#242626`**. Os avatares mediram 48 × 48 px na lista e 40 × 40 px no cabeçalho; o compositor manteve 54 px de altura. Os wrappers laterais e o rodapé ocuparam a largura disponível.

Não foram encontrados horários nativos nos snapshots fornecidos: os horários exibidos nesse replay têm origem identificada como primeira exibição. As datas ISO usadas para verificar precedência de metadados nas fixtures são explicitamente sintéticas.

A tipografia foi conferida nos elementos nativos internos: **14,2 px / 19 px** no contêiner, parágrafo e span textual. O horário inline examinado apresentou **0 px² de interseção com o texto**. O seletor de emojis fechado tinha `display: none`. A medição da página registrou **0 px de overflow horizontal e 0 erros JavaScript**. A inspeção sintética em 390 × 844 px também manteve o compositor e o seletor de emojis dentro da área disponível.

O snapshot conserva a extensão antiga do virtualizador em estilos inline. Como os scripts da aplicação ficam inertes, ele não recalcula essa extensão após mudanças tipográficas. A revisão visual rolou até a última mensagem montada, considerando o rodapé; não zerou o espaçador de histórico nem alterou a extensão virtualizada na implementação. Esses resultados descrevem o snapshot fornecido, e não uma sessão React em execução.

## Pacote verificado

- Arquivo: `chat-no-whatsapp-0.4.0.xpi` (não assinado).
- Tamanho: **3289258 bytes**.
- ID estável da extensão: `chatveil@oyogi`, preservado para atualizar versões anteriores.
- SHA256: `37420192a000014f1c2bd869a20f203ea2528411cf48ffdeddb2b3bdd2fcaedd`.
- Repositório privado: [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp).

As 19 verificações do harness nativo incluem instalação, popup, APIs reais, persistência e propagação de preferências, nome tratado como texto, filtro lateral, aparência automática da aba, restauração de título/ícone/editor/rascunho, envio único, atualização de mensagens, Work inicial, Work atual, categorias e menu, navegação estreita e exclusão de rotas de autenticação. A versão 0.4.0 acrescenta a decodificação do atlas, fotos/horários com origem identificada, inserção de emoji com cursor/desfazer e atividade Work com fundo opaco e ação nativa.

## Como reproduzir

```bash
npm ci
npm run check
npx playwright install chromium
npx playwright test tests/content.spec.cjs --project=chromium
npx playwright test tests/popup.spec.cjs --project=chromium
npm run build
```

A execução local usa Chromium instalado separadamente, selecionado com `CHATVEIL_CHROMIUM_PATH`. O download padrão dos navegadores Playwright não estava disponível neste ambiente. O comando do popup acima é uma instrução de reprodução; sua suíte separada não foi reexecutada localmente para esta versão. O projeto Firefox do Playwright **não foi executado**; o XPI foi validado pelo harness nativo descrito em [TESTING.md](TESTING.md), com Firefox e Geckodriver obtidos nas distribuições oficiais.

## Limites e pendências para publicação

O replay usa a estrutura e o CSS reais fornecidos, mas não executa a aplicação. Ele confirma o layout daquele snapshot; não testa callbacks do React, medições futuras da virtualização, mensagens buscadas do servidor ou recursos de uma conta ativa. As fixtures exercitam atualizações de DOM e preservação de nós de forma controlada. Nenhuma dessas etapas equivale a uma sessão real do ChatGPT.

A aceitação em uma sessão destinada a testes permanece pendente, especialmente para histórico longo com carregamento e desmontagem de turnos, sequência completa da atividade até a resposta final, anexos, áudio, proxy de voz do cabeçalho, seletores de modelo, ferramentas e outros estados não presentes nas referências. As capturas das fixtures usam conteúdo inventado e imagens decorativas locais. Dumps e imagens privados usados no diagnóstico ficam fora do repositório e do pacote.

A assinatura da Mozilla, a instalação permanente, a aceitação da AMO e a definição dos canais públicos de suporte e privacidade ainda não foram realizadas. A existência do repositório privado não substitui esses requisitos de distribuição.
