# Validação da versão 1.0.1

- Chromium local, com fixture sintética e acesso de rede bloqueado: horário 13:05 obtido das propriedades do menu antes da abertura; horário 14:37 de outra mensagem obtido de um menu nativo montado com atraso, com texto em spans aninhados. Uma terceira mensagem sem dados permaneceu sem horário.
- O menu do cabeçalho abriu pelo evento pointerdown; a alternativa na linha selecionada abriu o popover nativo. Ações originais permaneceram executáveis.
- Título da aba ChatGPT e cabeçalho WhatsApp; sintaxe JavaScript e integridade do ZIP verificadas. Sem chamadas a APIs internas ou acesso a credenciais.
- Os cenários de integração foram adicionados ao CI; a disponibilidade dos metadados em uma sessão autenticada real continua sem confirmação. Não foram executados testes locais no Firefox nesta rodada.

---

# Validação da versão 1.0.0

- Replay local de HTML fornecido, com scripts do site e requisições externas bloqueados: três tabelas DIL que ultrapassavam o balão ficaram dentro da mensagem após aplicar o CSS corrigido.
- Fixture sintética em Chromium: larguras de 1366, 768 e 390 px; a tabela larga permanece dentro do balão e rola horizontalmente em seu viewport.
- Fixture sintética: abrir o menu nativo de uma resposta revela 13:05, que é mostrado sem inventar uma data. Nenhum erro JavaScript observado.
- Verificações locais: sintaxe JavaScript, manifesto, integridade ZIP e ausência de chamadas de rede ou endpoints de sessão no código da extensão. Fundo e 19 vetores de interface preservados byte a byte ou por comparação de paths.
- O pacote permanece sem assinatura. Não houve teste com conta autenticada nem submissão à AMO. Direitos de terceiros ainda não verificados.

A suíte do CI inclui regressões para esses cenários. Os relatórios históricos abaixo correspondem a versões anteriores.

---

# Validação da versão 0.7.4

- Teste local focalizado em Chromium com DOM sintético, sem conexão a uma conta do ChatGPT: menu nativo de mensagem aberto via ArrowDown; horário de texto 13:05 exibido no balão sem data inventada; menu de ações de chat aberto; popover nativo da lateral com fundo opaco.
- Rascunho com 35 linhas: editor rolável (180 px visíveis e 772 px de conteúdo); formulário sem rolagem, wrapper de envio ampliado de 26 para 40 px, botão de envio medindo 40 × 40 px.
- Os testes de regressão do CI foram atualizados para os menus nativos e popup compacto. A ativação inicial aguarda o editor ou mensagens reconhecidas, corrigindo a regressão identificada no CI da versão 0.7.3.
- O HTML real salvo identifica o botão Radix, mas não contém o conteúdo lazy-mounted do menu quando fechado. Horários só aparecem quando o dado original está disponível; a sessão autenticada real não foi validada.

---

# Validação da versão 0.7.3

- Teste local com Chromium e DOM sintético: troca entre superfícies antigas ocultas e novas superfícies, remoção do marcador raiz, remontagem tardia, retorno ao chat anterior, desativação manual e retorno à rota de login.
- O mesmo teste confirmou que as bolinhas roxas nativas ficam ocultas quando há uma bolinha verde, preservando outros indicadores; elementos reciclados recuperam seu estilo original.
- Testes adicionais de integração foram incluídos para Chromium e Firefox no CI. Não houve acesso a uma sessão autenticada real.

---

# Validação da versão 0.7.2

Data: **2026-12-07**. Correções: navegação entre conversas, horários dos balões e ícone combinado.

- No teste local de integração com Chromium, duas conversas trocaram de rota enquanto o `main` foi removido e recolocado; `data-cv-active` permaneceu ativo, o novo cabeçalho foi montado, e os horários originais do histórico foram colocados nos balões corretos.
- O teste local usou respostas fictícias e inspecionou a ausência de erros JavaScript. Testes de regressão foram adicionados ao CI para Chromium e Firefox, incluindo validação por autor/ID.
- O histórico é consultado com GET apenas no domínio do ChatGPT e limitado a dez páginas; a extensão não cria horários artificiais. Quando a API interna exige autenticação, um token obtido na sessão fica apenas em memória.
- Ícone novo em SVG original, referenciado pelo manifesto e popup.
- Limitação: a integração com uma sessão autenticada real do ChatGPT **não foi testada**; a API interna pode mudar. A extensão continua sem assinatura da Mozilla.

O relatório a seguir corresponde à versão anterior e é mantido para histórico.

---

# Validação da versão 0.7.1

Data: **2026-12-07**, America/Sao_Paulo. Ambiente local: Linux, Node.js 24.22.3 e Python 3.12.

## Resultados

| Verificação | Resultado | Escopo |
| --- | --- | --- |
| Unidade e contratos: `npm run check` | **42/42 aprovados** | Preferências, concorrência, metadados, identidades e manifesto. |
| Mozilla web-ext | **0 erros, 0 avisos, 0 notices** | Manifesto e arquivos distribuídos. |
| Chromium 158: suíte integrada | **70/70 aprovados** | 64 cenários de conteúdo, 1 de metadados e 5 de popup; APIs de extensão simuladas. |
| XPI intacto em Firefox 153.0 | **31/31 verificações aprovadas** | Perfil descartável, APIs reais e páginas sintéticas interceptadas por WebDriver BiDi. |
| Pacote final | **23 arquivos idênticos às fontes** | ZIP e XPI com os mesmos bytes; manifesto na raiz. |
| GitHub Actions | Resultado associado ao commit no [workflow](https://github.com/oyogi/chat-no-whatsapp/actions/workflows/ci.yml) | Matriz de 140 casos em Chromium e Firefox, além de unidade, lint e build. |
| Sessão autenticada e instalação assinada | **Não testadas** | Dependem da aplicação real, da conta e da distribuição assinada. |

O Firefox disponível localmente não é compatível com o protocolo da versão de Playwright fixada pelo projeto. A suíte Playwright Firefox é executada no CI com seu navegador correspondente. O teste local do XPI usa Selenium e Geckodriver, uma camada separada, sem alterar dependências, manifesto, permissões ou ID para fazê-lo passar.

## Defeitos reproduzidos e corrigidos

- **Emoji perdido:** mudar o foco do primeiro emoji para outro podia remover o painel antes do clique. Os testes agora selecionam também 😀 e ❤️, preservando cursor, desfazer, rascunho e envio nativo. O cenário de editor remontado recebeu a mesma cobertura.
- **Menu desatualizado:** opções abertas mantinham o rótulo ou estado desabilitado antigo. A sincronização acompanha texto, `aria-label`, `aria-labelledby`, `disabled` e `aria-disabled` nos mesmos itens, sem perder o foco. Menus totalmente desabilitados continuam navegáveis quando uma ação volta a ficar disponível.
- **Foco perdido após copiar:** com controles nativos visíveis, a ação podia deixar o foco no documento. Agora ele volta ao chevron quando nenhum popup ou editor nativo tomou o foco.
- **Horário da outra mensagem:** uma resposta com lista compartilhada de IDs podia receber o horário do prompt. O índice preserva o autor e exige uma identidade inequívoca. Props locais têm prioridade sobre metadados ancestrais; dois candidatos compatíveis na mesma fonte permanecem sem horário.
- **Identidade de tarefas:** tarefas de mesmo título e IDs distintos compartilhavam a foto; renomear também podia trocá-la. A identidade usa o ID nativo e acompanha reciclagens de ID ou link.

Foram acrescentados quatro testes unitários e cinco cenários de navegador, além de ampliar os existentes. O harness do Firefox ganhou um caso para papéis e IDs compartilhados. As regressões anteriores de remontagem do tema, streaming, menus nativos, datas, estados laterais, compositor e geometria continuam na suíte integrada.

Uma sonda de descarte montou e removeu 40 turnos: após a limpeza e coleta de lixo, nenhum ficou retido pela extensão. A rotina existente já fazia esse trabalho; não foi alterada. A revisão de preferências, armazenamento e permissões não encontrou outro defeito material reproduzível.

## Limites

Fixtures e o pacote instalado em perfil descartável não comprovam compatibilidade com uma conta real do ChatGPT. Esta rodada não repetiu os replays dos HTMLs privados nem mudou o CSS; as capturas versionadas continuam sendo demonstrações fictícias.

Os horários usam apenas dados originais acessíveis na página. Datas ausentes ou ambíguas ficam ocultas; não recebem a hora atual nem a data de atualização da conversa. O HTML privado analisado em rodadas anteriores não continha horários correspondentes às mensagens montadas. A leitura permanece local, limitada e sem executar scripts, getters ou APIs da aplicação.

No harness Firefox, a janela estreita efetiva foi **500 × 758 pixels CSS**, limite do navegador headless. As fixtures Playwright também cobrem 390 px. Nenhuma dessas medidas representa a interface autenticada de produção.

## Pacote

- Arquivo: `chat-no-whatsapp-0.7.1.xpi`, não assinado; o ZIP é idêntico.
- Tamanho: **3.334.507 bytes**, com **23 arquivos**.
- SHA256: `0083711ed5447f18799093f556b586085a359c97cd135f5f35e8871138452691`.
- ID Gecko: `chat-no-whatsapp@oyogi`.
- Relatório nativo local: `test-results/firefox-v071/report.json`, com `manifest_modified: false`.
- Suíte Chromium local: `test-results/chromium-v071/`.

Esses relatórios locais não são versionados. O CI publica seus resultados e os pacotes como artefatos da execução. Assinatura e publicação na AMO não foram realizadas.

## Reprodução

```bash
npm ci --ignore-scripts
npm run check
npx playwright install chromium firefox
npm run test:browser
npm run build
npm run package:source
python3 tests/firefox-smoke.py --firefox /caminho/firefox --geckodriver /caminho/geckodriver
```

O harness requer as dependências de `tests/requirements-firefox.txt`. Procedimentos e aceitação manual estão em [TESTING.md](TESTING.md).
