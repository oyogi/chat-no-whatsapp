# Validação da versão 0.5.0

Data: **2026-12-06**, America/Sao_Paulo. Ambiente: Linux, Node.js 24.22.3, Python 3.12.

## Resultados executados

Os gates locais abaixo foram executados sobre a versão 0.5.0. A aceitação manual em uma sessão real e a execução remota do CI permanecem separadas desses resultados.

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| `npm run check`: unidade e contratos | 30 testes aprovados | Preferências, gravações concorrentes, manifesto, pacote, metadados originais e identidades decorativas. |
| `npm run check`: Mozilla web-ext 10.9.0 | 0 erros, 0 avisos, 0 notices | Manifesto e arquivos distribuídos. |
| Integração em Chromium: conteúdo e metadados | 39 cenários aprovados: 38 de conteúdo e 1 de metadados | Fixtures dos layouts clássico, Work inicial e Work atual, mais hidratação e atualização de horários; APIs de extensão simuladas. |
| Popup em Chromium | 5 cenários aprovados nesta versão | Carregamento, gravações concorrentes, propagação e recuperação de falhas com APIs simuladas. |
| XPI em Firefox 161.0.1 | 22 verificações aprovadas | Pacote intacto, perfil descartável, APIs reais de extensão e respostas sintéticas via WebDriver BiDi. |
| Auditoria dos metadados originais | 14/14 conversas nos dois snapshots; 0 horários de mensagem encontrados | Leitura dos dados locais fornecidos, sem executar scripts da aplicação nem fazer requisições. |
| Replay do HTML atual fornecido | 17 fotos locais, 14 horários laterais originais, 0 horários de mensagem exibidos e 2 superfícies de atividade opacas; 0 px de overflow e 0 erros JavaScript | HTML real e 23 arquivos CSS locais, com dados de hidratação preservados como conteúdo inerte. |
| Conteúdo do pacote | 23 arquivos, comparados byte a byte com as fontes atuais | Manifesto na raiz, recursos locais e documentos de distribuição; hash igual ao do XPI validado no Firefox. |

A rodada integrada de Chromium aprovou **44 casos em 18,4 s**: 38 de conteúdo, 1 de metadados e 5 de popup. A matriz configurada no CI contém esses 44 casos em Chromium e Firefox: **88 casos previstos**. A execução remota deve ser conferida no commit publicado; essa configuração não constitui um resultado aprovado. O projeto Firefox do Playwright **não foi executado localmente**. O Firefox foi coberto pelo harness nativo separado; nenhuma dessas etapas comprova aceitação em uma conta real.

## Metadados originais e horários ausentes

A versão 0.5.0 remove o horário de primeira exibição. Um horário só aparece quando existe metadado original identificável no DOM ou nos dados de hidratação já presentes na página. O indexador interpreta dados estruturados e os argumentos literais do fluxo de hidratação; não avalia JavaScript, não consulta endpoints e não persiste um histórico de horários.

A auditoria independente dos dois arquivos fornecidos encontrou **14 identidades de conversas visíveis e 14 horários originais correspondentes em cada snapshot**. No snapshot de conversa havia quatro balões montados e oito identidades nativas candidatas de mensagem, mas **nenhum horário original de mensagem correspondente**. O teste registrou zero scripts executados e zero requisições. Cem consultas repetidas aos dados inalterados não sinalizaram alterações falsas.

O horário lateral representa a atualização original da conversa, ou sua criação quando não há atualização disponível. Ele não é reutilizado como horário de envio das mensagens. Datas citadas em texto, Markdown ou código também não se tornam metadados de envio. Sem um horário de mensagem verificável, o elemento de horário fica oculto; o assistente não reserva espaço para metadados inexistentes. Os sinais decorativos do balão de usuário permanecem sem afirmar entrega ou leitura reais.

As datas ISO das fixtures são sintéticas e identificadas como tal. Elas verificam precedência, mapeamento por identidade e comportamento diante de dados ausentes, malformados ou ambíguos; não comprovam disponibilidade desses dados em todas as páginas do ChatGPT.

## Replay visual do HTML real

O replay aplicou apenas o código da extensão ao HTML fornecido, usando os 23 arquivos CSS locais. Os scripts executáveis da aplicação foram removidos. Os trechos de hidratação necessários à leitura dos horários foram mantidos com um tipo de script inerte, para que fossem lidos como texto sem execução. As requisições da página foram restritas aos arquivos locais autorizados.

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

Os 18 ícones do catálogo são SVGs locais construídos com elementos e atributos permitidos. As formas foram extraídas das referências fornecidas; nenhum script do WhatsApp, foto pessoal ou texto de conversa foi incluído no catálogo. A proveniência e a situação dos ativos estão em [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## Regressões cobertas pelas fixtures

A fixture independente `tests/fixtures/work-thread.html` mantém os wrappers laterais de 340 px, o deslocamento nativo da conversa e do rodapé, o compositor absoluto e os dois papéis dentro de cada turno virtualizado. Os balões visíveis usam `data-user-message-bubble` e `data-chatgpt-assistant-response`; os títulos `h4` destinados a leitores de tela continuam separados dos corpos das mensagens.

Os cenários exercitam crescimento de texto sem substituição dos nós, espaçadores de histórico preservados, ausência de sobreposição entre turnos montados, cartão ativo de pergunta, rascunho e envio nativo. O ramo de atividade Work tem uma superfície própria antes da resposta final e mantém ações nativas. Após desativar, a fixture verifica diretamente o listener da atividade, pois não executa as medições do virtualizador de produção.

A versão 0.5.0 diferencia o menu do aplicativo, na sidebar, do menu da conversa, no cabeçalho. As ações continuam delegando aos controles originais. Um controle oculto pode receber temporariamente uma âncora mensurável para abrir seu menu nativo em uma posição utilizável, sem ser clonado ou movido. A busca do cabeçalho percorre mensagens carregadas da conversa; o filtro lateral continua atuando nos títulos carregados da lista.

As regressões também abrangem avatares sem reutilização entre as conversas carregadas, horários originais e ausentes, emoji com seleção/cursor/desfazer, proxy de voz quando disponível, ditado e restauração de Enviar/Parar após remontagem de SVGs. A geometria do rail e do compositor multilinha possui cenário específico. Os resultados de aprovação pertencem aos gates executados e registrados na tabela inicial, não à mera existência desses casos.

Enquanto o tema está ativo em uma página reconhecida, a aba usa **WhatsApp** e o favicon local. A restauração deve recuperar o título e o ícone nativos mais recentes, inclusive após navegação SPA; o endereço continua sendo `chatgpt.com`.

## Pacote e mudança de identidade

- Arquivo: `chat-no-whatsapp-0.5.0.xpi`, não assinado.
- Tamanho: **3318509 bytes**.
- Conteúdo: **23 arquivos**.
- SHA256: `5e9378b0b1d21612895c7c9bca6d7b0266353128643855fee5208ae0ba701043`.
- Identificador Gecko da versão 0.5.0: **`chat-no-whatsapp@oyogi`**.
- Repositório público: [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp).

O relatório nativo registra `manifest_modified: false`; o manifesto do XPI não foi alterado para teste. As 23 entradas foram comparadas byte a byte com as fontes atuais, e o hash do relatório Firefox corresponde ao pacote acima. As 22 verificações incluem instalação, popup, APIs reais, preferências, restauração, envio, Work inicial/atual, atividade, avatares, horários originais/ausentes, emoji, geometria, menus nativos e busca na conversa.

O identificador anterior, `chatveil@oyogi`, pertence a outra identidade de complemento. A 0.5.0 não atualiza aquela instalação no lugar e não migra automaticamente suas preferências. Desative ou remova a instalação antiga antes de testar a nova, evitando dois temas simultâneos. As próximas versões desta identidade devem manter o novo ID.

## Registros locais e reprodução

Os registros de diagnóstico abaixo não são versionados. Capturas do HTML real contêm material privado e não são imagens públicas da extensão.

| Registro | Local de diagnóstico |
| --- | --- |
| HTML e CSS reais do ChatGPT | `analysis/chatgpt-current/`, fora do repositório. |
| Nova referência de HTML e CSS do WhatsApp | `analysis/whatsapp-reference-v5/`, fora do repositório. |
| Auditoria de correspondência de horários | `analysis/original-metadata-audit.json`, fora do repositório; somente contagens e métricas. |
| Replay principal | `test-results/v5-css-actual/geometry.json` e `metrics.json`. |
| Replay de 390 px | `test-results/v5-css-actual-390/geometry.json` e `metrics.json`. |
| Rodada final Chromium: 44 casos | `test-results/chromium-v050-verified/`. |
| XPI em Firefox: 22 verificações | `test-results/firefox-v050-public/report.json`. |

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
