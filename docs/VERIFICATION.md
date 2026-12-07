# Validação da versão 0.7.0

Data: **2026-12-07**, America/Sao_Paulo. Ambiente local: Linux, Node.js 24.22.3 e Python 3.12.

## Resultados e escopo

A tabela registra as verificações executadas e o alcance de cada camada. Testes com fixtures, replay de HTML e o XPI instalado em perfil descartável não comprovam integração com uma conta real do ChatGPT.

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| Unidade e contratos: `npm run check` | 38 testes aprovados | Preferências, concorrência, manifesto, pacote, metadados originais e identidades decorativas. |
| Mozilla web-ext | 0 erros, 0 avisos e 0 notices | Validação estática do manifesto e arquivos distribuídos. |
| Chromium integrado | 64/65 na rodada; caso restante corrigido e aprovado isoladamente, 1/1 | 59 de conteúdo, 1 de metadados e 5 de popup; APIs de extensão simuladas. |
| XPI intacto em Firefox 161.0.1 | 30/30 verificações aprovadas | Perfil descartável, APIs reais de extensão e respostas sintéticas via WebDriver BiDi. |
| GitHub Actions | Consultar a execução e o SHA no [workflow](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml) do commit publicado | Matriz configurada com 130 cenários em Chromium/Firefox, além de unidade, lint e build. Este registro local não declara seu resultado remoto. |
| Replay de diagnóstico 0.7 | 0 overflow e 0 erros JavaScript em 1477, 1366 e 390 px | HTML/CSS locais, scripts da aplicação inertes; medidas abaixo. |
| Pacote final | 23 arquivos, iguais às fontes byte a byte; ZIP/XPI idênticos | Manifesto na raiz, recursos locais e documentos de distribuição. |
| Sessão real / instalação assinada | Não testadas | Recursos autenticados, virtualização de produção, permissões e persistência após reinício. |

A rodada Chromium teve um assert antigo que comparava todo o texto do link lateral, agora também contendo a prévia. O assert foi limitado ao título nativo, mantendo as verificações de filtragem por `characterData` e `textContent`; sua reexecução passou. Isso não é apresentado como uma nova rodada única de 65/65.

O projeto Firefox do Playwright não foi executado localmente. O harness nativo instala o pacote de distribuição sem mudar o manifesto, o ID ou as permissões; ele é uma camada diferente dos testes Playwright. Os resultados remotos devem ser associados ao SHA final do commit publicado.

## Correção da perda intermitente do tema

Sete regressões de lifecycle foram executadas contra a versão 0.6 imutável e falharam nos pontos esperados: editor que se torna reconhecível só por atributo, intervalo sem editor durante remontagem, troca de body e remoção de controles ou marcadores do tema. As mesmas sete passaram após a correção. Um oitavo caso confirmou a rota Work `/local/`, a restauração na autenticação e a reativação ao voltar. Esses resultados focados documentam a causa e a correção; o gate integrado final permanece identificado separadamente na tabela.

A observação agora acompanha a superfície do documento e atributos de prontidão. Uma conversa já reconhecida pode manter o tema durante uma lacuna de remontagem; os elementos próprios removidos são reconstruídos sem substituir o editor nativo. Os cenários verificam rascunho, identidade do nó, handler de envio, foco, ausência de duplicação e estabilidade depois da recuperação. A desativação explícita e as rotas de autenticação têm prioridade sobre esse reparo.

A troca somente do editor dentro do mesmo formulário também possui regressão: o seletor de emoji deve passar a usar o novo nó, manter cursor/desfazer e deixar o rascunho do editor antigo inalterado.

## Estados e ações da conversa

A lista usa texto estático semibold “digitando…” a partir de processamento nativo, com o cabeçalho seguindo a conversa selecionada. O agendamento original aparece como relógio sobre o avatar. Contagens explícitas de não lidas, marcadores sem número e zeros nativos são tratados separadamente; o zero original elimina qualquer fallback local.

Quando não há contagem nativa, uma conclusão de processamento observada enquanto a conversa não está sendo vista pode acrescentar atividade em memória. A regressão cobre duas conclusões, leitura da resposta recente, cancelamento de remontagem transitória do spinner e ausência de atividade artificial em carga inicial, renomeação ou mudança de data. Navegar para outra conversa cancela uma conclusão inferida do botão global Parar, mesmo se já estava no debounce; a conclusão de um indicador nativo da própria linha continua válida. Apenas as quatro preferências continuam no armazenamento. Os checks da prévia são decorativos e não afirmam entrega ou leitura por outra pessoa.

Menus por mensagem mantêm a associação entre o corpo e seus controles originais, inclusive quando usuário e assistente compartilham um turno virtualizado. Os testes verificam callbacks separados, ação desabilitada, item posterior ao primeiro, retorno de foco e um popup nativo dentro da actionbar. Um problema de foco que removia o menu antes do clique foi reproduzido com zero chamadas ao handler e corrigido. Controles sem rótulo permanecem acessíveis na barra nativa. Se o React substitui um botão enquanto o menu está aberto, a opção resolve novamente o controle atual; o handler desconectado não é acionado.

O [CI inicial da 0.7](https://github.com/oyogi/chat-no-whatsapp/actions/runs/47749639416), no SHA `5fbfc3930c4aa28f7f432fa865bc9f34d44a30cae137f572d54dd2c781caf1ca`, aprovou 129/130 casos; os 65 Firefox passaram. O único erro revelou um scroll nativo atrasado pelo foco que fechava o menu recém-aberto no Chromium. A reprodução local capturou o evento chegando depois da abertura sem mudança da posição do trigger. A correção compara a âncora com o retângulo de abertura. A regressão determinística passou: foco e ativação na mesma tarefa preservam o menu; scroll real que desloca a âncora o fecha. Essa execução inicial não é apresentada como aprovação do commit corrigido; o resultado atual deve ser conferido no workflow.

A superfície do popup é medida junto com seus filhos: fundo, padding, dimensões e opacidade devem permanecer originais. A geometria temática verifica envio sem recorte, tinta SVG contida no viewBox, controles de 40 px junto à base no compositor multilinha, destaques verdes fora de popups, divisão lateral única e o botão nativo de ir à última mensagem com handler e visibilidade preservados. A seta de menu pode encobrir o horário no hover sem deslocá-lo: o teste espera o fim da transição e confirma fundo opaco igual ao balão, camada superior, retângulos/texto inalterados e horário visível ao fechar.

## Metadados originais e calendário

Não há substituição de horário desconhecido pela hora atual ou pela primeira exibição. Datas de conversas podem vir de atributos semânticos ou de dados de hidratação já incorporados à página. O indexador lê dados e argumentos literais inertemente: não avalia scripts, não consulta endpoints e não grava histórico.

O fallback de mensagem consulta estruturas locais de props/Fiber acessíveis a partir do próprio elemento, incluindo o wrapper de página do Firefox quando disponível. Ele exige correspondência de identidade, tem limites de leitura e evita getters e estados globais. Uma tentativa posterior limitada pode encontrar metadados anexados depois de uma atualização nativa de texto; é cancelada ao desativar ou mudar de rota.

A data lateral representa a atualização original da conversa, ou sua criação quando não há atualização disponível. Seu rótulo segue o calendário local: horário de hoje, ontem, dia recente da semana ou data completa. A fixture usa um relógio controlado e America/Sao_Paulo para verificar a virada de dia sem alterar o ISO original. Horários de mensagens continuam horários de envio; a data da conversa e datas citadas em texto, Markdown ou código não viram metadados de mensagem.

A auditoria dos arquivos fornecidos, registrada na 0.5, encontrou **14/14 identidades e horários originais de conversas em cada snapshot**, mas nenhum horário original correspondente às quatro mensagens montadas do HTML salvo. Esse arquivo não conserva props React existentes só na memória da aplicação ativa. A auditoria não executou scripts nem fez requisições. Os testes sintéticos demonstram o tratamento de metadados disponíveis; não garantem que toda página ou conta os forneça.

## Replay visual de diagnóstico 0.7

Os replays usaram os HTML/CSS fornecidos com scripts da aplicação inertes e executaram somente a extensão. As janelas de **1477 px escura**, **1366 px clara** e **390 px escura** registraram zero overflow horizontal e zero erros JavaScript. A barra lateral fica recolhida na janela estreita.

| Elemento | Medição observada |
| --- | --- |
| Header em 1477 px | Início em x507,09375; pesquisa em x1365 e menu em x1421. |
| Estado da lista | 14 controles de pin ocultos; 16 prévias; nenhum grupo de pontos animados. |
| Agendamento | Clock de 24 × 24 px, SVG de 20 × 20 px; 14 rótulos laterais de data couberam. |
| Mensagens | Três grupos de ações recolhidos e três chevrons de 28 × 26 px. |
| Menu por mensagem | Portal fixo de 220 × 134 px preservado nas três larguras. |
| Envio | Controle de 40 px, folga de 6 px e rodapé sem recorte por overflow. |
| Ir à última mensagem | Controle de 40 px; afastamento de 32 px da área principal no desktop e 28 px na janela estreita, incluindo o dock de 12 px. |
| Popups nativos | Superfícies e filhos preservados nas sondas desktop, compositor e ações. No rail estreito, a geometria de um controle originalmente não renderizado não é comparável; cores/filhos foram avaliados separadamente. |

O CSS desses replays tinha SHA256 `848e8754a6daa684c688c65603c8564c4e6a9c64dd03a241bdff4a2f1bec6f9c`. A correção final do scroll foi sondada separadamente com CSS `af40086c76bd47db3950152abdccbd1f2db20d13dbc15c5608773aaecdc8812c`: SVG centralizado nos dois eixos, wrapper e estado de loading preservados, e outerHTML original idêntico após desativar, sem marcadores ou elementos próprios restantes. A máscara final também recebeu sonda em claro e escuro após a transição: o gradiente cobre a pequena fresta do canto arredondado, sem mudar texto ou retângulos. O CSS final tem SHA256 `d0e067c9bd507769ac4b90e88906de15ff70e9bb0f3a755f46626bb2fa44a225`. Esses hashes identificam os diagnósticos; o teste do pacote intacto é registrado separadamente. Replays não executam transições React, carregamento de histórico, ferramentas ou medições futuras do virtualizador.

As medidas históricas da 0.5 e da 0.6 não são reapresentadas como gates desta versão. Permanecem como referência para wordmark, rail, compositor e disponibilidade de horários. Capturas privadas não integram as prévias públicas. As cinco imagens finais em `docs/screenshots/` usam fixtures fictícias: `demo-dark.png`, `demo-light.png`, `home-dark.png`, `composer-multiline-dark.png` e `message-menu-dark.png`.

## Pacote e reprodução

- Arquivo: `chat-no-whatsapp-0.7.0.xpi`, não assinado.
- Tamanho: **3.332.878 bytes**, com **23 arquivos**; o ZIP tem os mesmos bytes.
- SHA256: `8bcb91b8809d2b6c09f2daa8984352e2e621522faa8be07a99ad5d8cbf1ae647`.
- Identificador Gecko: **`chat-no-whatsapp@oyogi`**, estável.
- Repositório público: [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp), com licença de código MIT e exclusões documentadas dos ativos de terceiros.

O relatório `test-results/firefox-v070-final/report.json` registra **30/30 aprovações**, Firefox **161.0.1** e **`manifest_modified: false`**. As APIs de popup/armazenamento são reais, e as respostas de página são fixtures interceptadas por BiDi. A janela estreita efetiva mediu **500 × 758 pixels CSS**, separadamente do replay de 390 px. Todos os 23 arquivos do pacote foram comparados com as fontes e são idênticos byte a byte.

Os registros locais de diagnóstico não são versionados:

| Registro | Local |
| --- | --- |
| Baseline 0.6: sete falhas de lifecycle | `browser-runtime/audit-lifecycle-v06/test-results/lifecycle-baseline/`, fora do repositório. |
| Lifecycle corrigido: sete casos e rota Work | `test-results/lifecycle-v070-first/` e `lifecycle-v070-routes/`. |
| Estados laterais e calendário | `test-results/sidebar-v070-first/` e `unread-v070-final/`. |
| Menu por mensagem: reprodução e correção | `test-results/message-menu-v070-diagnosis/` e `message-menu-v070-fix/`. |
| Ação nativa substituída e navegação durante Stop | `test-results/native-remount-v070-final/`. |
| Scroll final isolado | `test-results/v7-scroll-final/restoration.json`. |
| Geometria e editor | `test-results/interactions-v070-first/`; o caso de menu dessa rodada foi corrigido e reexecutado separadamente. |
| Replay 0.7 | `test-results/v7-css-actual/`, `v7-css-actual-1366/` e `v7-css-actual-390/`. |
| Rodada Chromium e correção do assert do título | `test-results/chromium-v070-final/` e `title-filter-v070-final/`. |
| Scroll tardio de foco e deslocamento real: 1/1 | `test-results/message-scroll-v070-final/`. |
| Máscara opaca e callbacks do menu: 1/1 | `test-results/message-mask-v070-final/`. |
| XPI final intacto: 30/30 | `test-results/firefox-v070-final/report.json`. |
| Referências privadas | `analysis/chatgpt-current/` e `analysis/whatsapp-reference-v5/`, fora do repositório. |

```bash
npm ci
npm run check
npx playwright install chromium firefox
npm run test:browser
npm run build
python3 tests/firefox-smoke.py --firefox /caminho/firefox --geckodriver /caminho/geckodriver
```

O procedimento do harness está em [TESTING.md](TESTING.md). Os comandos listados são instruções de reprodução; um comando sem resultado registrado não significa execução ou aprovação.

## Pendências de aceitação e distribuição

A matriz de sessão real continua pendente, especialmente para histórico longo, remontagens do aplicativo de produção, atividade até a resposta final, menus nativos, anexos, áudio e demais recursos dependentes da conta. O harness Firefox recebe respostas sintéticas e não acessa uma conta autenticada.

Assinatura Mozilla, instalação permanente e publicação na AMO não foram realizadas. As pendências de direitos de ativos, marca e preparação da listagem estão em [AMO.md](AMO.md). Os gates técnicos não substituem essa revisão.
