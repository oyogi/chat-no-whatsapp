# Validação da versão 0.3.0

Data: **2026-12-06**, America/Sao_Paulo. Ambiente: Linux, Node.js 24.22.3, Python 3.12.

## Resultados executados

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| `npm run check`: unidade e contratos | 20 testes aprovados | Normalização das quatro preferências, permissões, empacotamento, serialização de gravações, isolamento e recuperação de falhas. |
| `npm run check`: Mozilla web-ext 10.9.0 | 0 erros, 0 avisos, 0 notices | Manifesto e arquivos distribuídos. |
| Integração de conteúdo em Chromium | 27 cenários aprovados | Páginas sintéticas dos layouts clássico, Work inicial e Work atual; APIs de extensão simuladas. |
| Integração do popup em Chromium | 5 cenários aprovados | Execução separada da suíte de conteúdo; carregamento, persistência e tratamento de falhas. |
| XPI em Firefox 161.0.1 | 15 verificações aprovadas | Pacote original instalado temporariamente, APIs reais de extensão, perfil descartável e respostas sintéticas via WebDriver BiDi. |
| Replay do HTML atual fornecido | 4 mensagens decoradas e 0 px de overflow horizontal da página | HTML real com 23 arquivos CSS locais, carregado de forma inerte, sem JavaScript da aplicação nem sessão autenticada. |
| Conteúdo do pacote | 21 arquivos | Manifesto na raiz, código legível, recursos locais, licença, privacidade e atribuições; sem fixtures, dumps privados, perfis ou dependências de desenvolvimento. |

Os **27 cenários de conteúdo e os 5 do popup foram aprovados em execuções separadas**. O Firefox usou Geckodriver 0.37.1 e Selenium 4.54.0; o manifesto do XPI **não foi modificado para teste**. A janela estreita real nesse Firefox mediu 500 × 758 px. Os casos de 390 px e 768 px foram executados no Chromium.

Registros locais desta validação, não versionados: `test-results/firefox-v030/report.json`, `test-results/current-snapshot/metrics.json` e capturas em `test-results/content-v030-final/`.

## Regressões corrigidas e exercitadas

A referência atual do ChatGPT contém uma conversa Work aberta. Seus balões de usuário usam `data-user-message-bubble`, e as respostas usam `data-chatgpt-assistant-response`; os atributos `data-conversation-role` aparecem em títulos destinados a leitores de tela. A fixture independente `tests/fixtures/work-thread.html` reproduz essa distinção, os dois papéis dentro de cada turno virtualizado, os wrappers laterais de 340 px e o deslocamento nativo da conversa e do rodapé.

Os testes verificam quatro balões, preservação dos títulos acessíveis, expansão dos wrappers da barra lateral, busca pelo título real de projetos, alinhamento do rodapé e ausência de sobreposição entre os turnos montados durante atualização de texto. Os espaçadores de histórico virtualizado são preservados. O cartão ativo de pergunta mantém seu editor e botão, sem substituir o compositor principal nem perder seu rascunho.

No Firefox nativo, a fixture Work atual apresentou barra lateral de 496 px, wrapper interno de 495 px e compositor de 920 px dentro de uma área principal de 944 px. No replay do HTML fornecido, foram reconhecidas duas mensagens de usuário e duas de assistente; os wrappers e o rodapé ocuparam a largura disponível, sem overflow horizontal da página.

Também foram exercitados os layouts clássico e Work inicial, envio pelos handlers originais, crescimento do editor, menus e foco por teclado, busca com acentos e renomeação nativa, categorias, navegação entre páginas e exclusão de editores em diálogos. A desativação restaura todos os atributos originais observados nas fixtures, preservando os nós e o rascunho.

Enquanto o tema está ativo em uma página reconhecida, a aba usa sempre **WhatsApp** e o favicon local `assets/whatsapp-tab.webp`. Os testes verificam mudanças nativas de título e ícone durante navegação SPA, restauração dos valores nativos mais recentes ao desativar e remoção do ícone temporário quando a página não tinha favicon. O endereço continua sendo `chatgpt.com`.

## Pacote verificado

- Arquivo: `chat-no-whatsapp-0.3.0.xpi` (não assinado).
- Tamanho: **108297 bytes**.
- ID estável da extensão: `chatveil@oyogi`, preservado para atualizar versões anteriores.
- SHA256: `fc1d8be19ba13a7f0e44e9888ca21b8bfdf36058bb53f36f779b25e4c0c996c5`.
- Repositório privado: [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp).

As 15 verificações do harness nativo incluem instalação, popup, APIs reais, persistência e propagação de preferências, nome tratado como texto, filtro lateral, aparência automática da aba, restauração de título/ícone/editor/rascunho, envio único, atualização de mensagens, Work inicial, Work atual, categorias e menu, navegação estreita e exclusão de rotas de autenticação.

## Como reproduzir

```bash
npm ci
npm run check
npx playwright install chromium
npx playwright test tests/content.spec.cjs --project=chromium
npx playwright test tests/popup.spec.cjs --project=chromium
npm run build
```

A execução documentada usou Chromium instalado separadamente, selecionado com `CHATVEIL_CHROMIUM_PATH`. O download padrão dos navegadores Playwright não estava disponível neste ambiente. O projeto Firefox do Playwright **não foi executado**; o XPI foi validado pelo harness nativo descrito em [TESTING.md](TESTING.md), com Firefox e Geckodriver obtidos nas distribuições oficiais.

## Limites e pendências para publicação

O replay usa a estrutura e o CSS reais fornecidos, mas não executa a aplicação. Ele confirma o layout daquele snapshot; não testa callbacks do React, medições futuras da virtualização, mensagens buscadas do servidor ou recursos de uma conta ativa. As fixtures exercitam atualizações de DOM e preservação de nós de forma controlada. Nenhuma dessas etapas equivale a uma sessão real do ChatGPT.

A aceitação em uma sessão destinada a testes permanece pendente, especialmente para histórico longo com carregamento e desmontagem de turnos, anexos, áudio, seletores de modelo, ferramentas e outros estados não presentes nas referências. As capturas das fixtures usam conteúdo inventado. Dumps e imagens privados usados no diagnóstico ficam fora do repositório e do pacote.

A assinatura da Mozilla, a instalação permanente, a aceitação da AMO e a definição dos canais públicos de suporte e privacidade ainda não foram realizadas. A existência do repositório privado não substitui esses requisitos de distribuição.
