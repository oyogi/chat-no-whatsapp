# Validação da versão 0.1.0

Data: **2026-12-06**. Ambiente: Linux, Node.js 24.22.3, Python 3.12.

## Resultados executados

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| Testes de unidade e contrato | 19 aprovados | Normalização, permissões, empacotamento, serialização de preferências, isolamento e recuperação de falhas. |
| Integração em Chromium 158 | 19 cenários aprovados | 14 cenários de DOM e 5 do popup; páginas sintéticas, APIs de extensão simuladas. |
| XPI em Firefox 161.0.1 | 13 verificações aprovadas | Pacote original instalado temporariamente; APIs reais, perfil descartável, respostas sintéticas via WebDriver BiDi. |
| Mozilla web-ext 10.9.0 | 0 erros, 0 avisos, 0 notices | Manifesto e arquivos distribuídos. |
| Reprodutibilidade | Aprovada | Dois builds consecutivos produziram bytes idênticos; ZIP e XPI também são idênticos. |
| Conteúdo do pacote | 18 arquivos | Manifesto na raiz, código legível, ícones, licença e privacidade; sem testes, dumps privados, perfis ou dependências de desenvolvimento. |

No último ciclo de Chromium, 18 cenários passaram na execução conjunta. Após a troca intencional do rótulo do editor para “Message”, um seletor de teste ainda procurava o rótulo antigo. O seletor foi atualizado e o cenário de navegação foi executado novamente com sucesso. Não restaram cenários reprovados conhecidos.

O Firefox usou Geckodriver 0.37.1 e Selenium 4.54.0. O manifesto do XPI **não foi modificado para teste**. O perfil era descartável; o teste não acessou conta pessoal. Foram observadas somente as rotas sintéticas esperadas no controle HTTP(S). O viewport estreito real nesse Firefox foi 500 × 758 px; os cenários de 390 px e 768 px foram executados no Chromium.

## Pacote verificado

- Arquivo: `chatveil-0.1.0.xpi` (não assinado).
- Tamanho: 29899 bytes.
- ID da extensão: `chatveil@oyogi`.
- SHA256: `9793c91a8d8d997ec621926f8b027fb6b403f7ab491a11246776ffb02b2462f8`.

O teste nativo cobre instalação, popup, armazenamento, propagação entre abas, nome tratado como texto, filtro com acentos, título/ícone opcionais, restauração do editor e rascunho, envio nativo único, mensagens adicionadas e atualizadas, página inicial Work, navegação estreita e exclusão de rotas de autenticação.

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

A compatibilidade ainda deve ser conferida em uma **sessão real do ChatGPT**, principalmente anexos, áudio, modelos disponíveis e estados não presentes nos HTMLs fornecidos. Eles representam páginas iniciais, sem conversa aberta. A assinatura da Mozilla, a instalação permanente e a aceitação da AMO não foram realizadas. Defina também os canais públicos de suporte e privacidade antes de enviar a listagem.

As capturas em `screenshots/` demonstram o tema em uma conversa inventada de uma fixture. Não são evidência de integração com uma conta de produção.
