# Validação da versão 0.2.0

Data: **2026-12-06**, America/Sao_Paulo. Ambiente: Linux, Node.js 24.22.3, Python 3.12.

## Resultados executados

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| Testes de unidade e contrato | 19 aprovados | Normalização, permissões, empacotamento, serialização de preferências, isolamento e recuperação de falhas. |
| Integração em Chromium 158 | 25 cenários aprovados em uma execução final | 20 cenários de DOM e 5 do popup; páginas sintéticas, APIs de extensão simuladas. |
| XPI em Firefox 161.0.1 | 14 verificações aprovadas | Pacote original instalado temporariamente; APIs reais, perfil descartável, respostas sintéticas via WebDriver BiDi. |
| Mozilla web-ext 10.9.0 | 0 erros, 0 avisos, 0 notices | Manifesto e arquivos distribuídos. |
| Reprodutibilidade | Aprovada | Dois builds consecutivos produziram bytes idênticos; ZIP e XPI também são idênticos. |
| Conteúdo do pacote | 19 arquivos | Manifesto na raiz, código legível, ícones, fundo original, licença e privacidade; sem fixtures, dumps privados, perfis ou dependências de desenvolvimento. |

O Firefox usou Geckodriver 0.37.1 e Selenium 4.54.0. O manifesto do XPI **não foi modificado para teste**. O perfil era descartável; o teste não acessou conta pessoal. O viewport estreito real nesse Firefox foi 500 × 758 px; os cenários de 390 px e 768 px foram executados no Chromium.

## Nova apresentação

A captura escura em 1920 × 966 px foi revisada visualmente: a coluna lateral mede 660 px, incluindo a coluna de navegação de 84 px. O campo de mensagem fica a 16 px das bordas lateral e inferior da conversa. Na página inicial Work em 1366 × 900 px, o campo mantém altura de 56 px e a mesma margem inferior.

Os testes cobrem o editor nativo em uma linha com seus botões, crescimento e rolagem de texto multilinha, filtros por categorias existentes, renomeação nativa de títulos com uma busca ativa, navegação do menu por teclado e preservação de editores em diálogos. A desativação restaura os atributos originais, os nós e o rascunho nos cenários cobertos.

As capturas em `screenshots/` usam conversas inventadas e o código distribuído da extensão. Não são evidência de integração com uma conta de produção.

## Pacote verificado

- Arquivo: `chat-no-whatsapp-0.2.0.xpi` (não assinado).
- Tamanho: 36887 bytes.
- ID estável da extensão: `chatveil@oyogi`, preservado para atualizar a versão 0.1.0 sem perder preferências.
- SHA256: `b39ffb18e96120359e6b994bafb0bfc447ad2cb5cdea494b55e2483f9d377352`.

O teste nativo cobre instalação, popup, armazenamento, propagação entre abas, nome tratado como texto, filtro com acentos, título/ícone opcionais, restauração do editor e rascunho, envio nativo único, mensagens adicionadas e atualizadas, página inicial Work com compositor na base, categorias, menu, navegação estreita e exclusão de rotas de autenticação.

## Como reproduzir

```bash
npm ci
npm run check
npx playwright install chromium firefox
npm run test:browser
npm run build
```

A execução documentada usou um Chromium 158 instalado separadamente, selecionado com `CHATVEIL_CHROMIUM_PATH`. O download padrão dos navegadores Playwright não estava disponível neste ambiente. A suíte Playwright **não foi executada no projeto Firefox**; o Firefox foi validado pelo harness nativo separado descrito em [TESTING.md](TESTING.md), instalado a partir das distribuições oficiais de Firefox e Geckodriver.

## Pendências para publicação

A compatibilidade ainda deve ser conferida em uma **sessão real do ChatGPT**, principalmente anexos, áudio, modelos disponíveis e estados não presentes no HTML do ChatGPT fornecido, que representa a página inicial Work. A referência do WhatsApp inclui uma conversa aberta e foi usada para orientar a aparência.

A assinatura da Mozilla, a instalação permanente e a aceitação da AMO não foram realizadas. A criação do repositório privado previsto e a definição dos canais públicos de suporte e privacidade também continuam pendentes.
