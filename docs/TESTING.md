# Testes e aceitação

Este documento descreve os procedimentos e a matriz de aceitação da versão **0.3.0**. Os resultados executados em **2026-12-06**, America/Sao_Paulo, estão em [VERIFICATION.md](VERIFICATION.md): 20 testes de unidade/contrato, validador Mozilla sem erros/avisos/notices, 27 cenários de conteúdo em Chromium, 5 do popup em execução separada e 15 verificações do XPI intacto em Firefox 161.0.1. Os casos manuais abaixo continuam sem execução; não devem ser marcados como aprovados por inferência a partir desses resultados.

Registre data, versão/commit, sistema, versão do Firefox e resultado de cada caso antes de uma release. Use uma conta e conversas destinadas a teste, sem dados pessoais.

## Camadas de validação

| Camada | Comando ou procedimento | O que demonstra |
| --- | --- | --- |
| Testes locais | `npm test` | Contratos implementados, preferências e verificações estáticas. |
| Validador Mozilla | `npm run lint` | Problemas detectáveis pelo `web-ext` no pacote. |
| Conteúdo com fixtures | `npx playwright test tests/content.spec.cjs --project=chromium` | Preservação do DOM, layouts clássico e Work, teclado, filtros e restauração; APIs de extensão simuladas. |
| Popup com APIs simuladas | `npx playwright test tests/popup.spec.cjs --project=chromium` | Carregamento, gravação e recuperação de falhas da interface de preferências. |
| XPI em Firefox real | `python3 tests/firefox-smoke.py` | Instalação temporária do pacote intacto, APIs reais de extensão, armazenamento e fixtures. |
| Replay de snapshot fornecido | HTML e CSS locais, sem executar scripts da aplicação | Compatibilidade visual com a estrutura capturada; não comprova integração com uma sessão ativa. |
| Build | `npm run build` | Geração do pacote; inspecionar conteúdo e consistência. |
| Sessão real | Matriz abaixo | Integração com a versão atual do ChatGPT e recursos disponíveis na conta. |
| XPI assinado | Instalar, reiniciar e atualizar em perfil de teste | Permissões e comportamento da distribuição instalada normalmente. |

As referências do ChatGPT fornecidas incluem a página inicial Work e uma conversa Work atual com mensagens, barra lateral, compositor, cartão de pergunta e painel de resultados. As referências do WhatsApp incluem uma conversa aberta. As fixtures versionadas são independentes, com conteúdo e identificadores fictícios; os dumps privados e os estilos da aplicação usados no replay não integram o repositório.

`npm run test:browser` executa todos os projetos configurados quando seus navegadores estão disponíveis. Na validação da versão 0.3.0, somente o projeto Chromium foi executado pelo Playwright; o Firefox foi coberto pelo harness nativo separado. Nem uma captura de fixture nem testes em Chromium substituem a aceitação em Firefox com sessão real. Instalações temporárias também não reproduzem integralmente o pedido de permissões de uma instalação assinada.

## Regressões do Work atual e replay

`tests/fixtures/work-thread.html` mantém as restrições que provocaram as falhas anteriores: wrappers laterais com largura inline de 340 px, deslocamento nativo da área de mensagens, rodapé absoluto e turnos virtualizados de altura fixa que contêm ambos os papéis. Os balões visíveis são distintos dos títulos `h4` destinados a leitores de tela. Uma das respostas não possui `data-response-body`, evitando depender de uma estrutura interna única.

Os cenários verificam quatro balões, títulos acessíveis preservados, crescimento do texto sem substituição dos nós, ausência de sobreposição entre turnos montados e preservação dos espaçadores de histórico. Também cobrem o título real de projetos, a expansão dos wrappers laterais, o rodapé alinhado em 1366 px e 390 px, o cartão ativo de pergunta e a manutenção do rascunho e do envio nativo.

O replay de diagnóstico da versão 0.3.0 carregou o HTML fornecido e **23 arquivos CSS locais**, com scripts e outros conteúdos ativos removidos e requisições da página restritas aos arquivos locais autorizados. O código da extensão foi aplicado ao DOM inerte: quatro mensagens receberam balões, e o overflow horizontal da página medido foi zero. O registro local é `test-results/current-snapshot/metrics.json`; os materiais privados desse diagnóstico não são versionados.

O replay não executa o React, a busca de histórico nem os callbacks de medição da virtualização. A fixture simula alterações de DOM controladas, preservando o espaçador anterior aos turnos montados; não simula todo o ciclo de montagem e desmontagem do histórico de produção. Históricos longos, mudanças de layout da aplicação e recursos dependentes da conta exigem os casos manuais abaixo.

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

O teste verifica o popup com APIs reais, gravação e propagação das quatro preferências (`enabled`, `colorScheme`, `contactName`, `nativeControls`), tema, filtro, restauração do DOM e preservação do editor. Inclui o Work inicial e o Work atual com quatro balões, barra lateral expandida e compositor alinhado.

A aba recebe automaticamente o título **WhatsApp** e o favicon local enquanto o tema está ativo em uma página reconhecida. O teste atualiza o título e o ícone nativos durante a navegação e verifica a restauração dos valores mais recentes ao desativar. Não há configuração separada de título ou favicon.

As navegações para `https://chatgpt.com/` recebem HTML sintético via interceptação BiDi; requisições HTTP(S) inesperadas nesses contextos são bloqueadas. Nenhuma conta é acessada, e isso **não testa o ChatGPT de produção**. O relatório JSON inclui hash do XPI, versão efetiva do navegador, verificações, URLs interceptadas e largura real da janela estreita; capturas e logs ficam no mesmo diretório. Serviços internos do próprio Firefox ficam fora do escopo de requisições da página observado pelo BiDi.

## Matriz manual

Use **Aprovado**, **Falhou** ou **Não testado**, com uma observação curta. Quando um recurso não existir na conta, registre **Não disponível**; não conte como aprovado.

| Caso | Procedimento | Critério de aceitação | Resultado |
| --- | --- | --- | --- |
| Escopo | Abrir ChatGPT e um domínio não relacionado. | Só ChatGPT recebe o tema. Login e páginas não reconhecidas continuam utilizáveis. | Não testado |
| Instalação | Carregar a extensão, abrir o popup e recarregar ChatGPT. | Tema ativo, aparência escura, controles extras ocultos; aba com título WhatsApp e favicon local. | Não testado |
| Página inicial | Abrir uma conversa nova e alternar o tema. | Composer e navegação ficam visíveis e operáveis, sem sobreposição bloqueante. | Não testado |
| Envio | Enviar texto fictício com Enter e com o botão. Usar Shift + Enter. | Um envio por ação; quebra de linha preservada; nenhum texto perdido. | Não testado |
| Streaming | Pedir uma resposta longa, interromper e tentar novamente. | Atualizações aparecem, rolagem permanece utilizável, parar/retomar usa os controles nativos. | Não testado |
| Work atual | Abrir uma conversa Work com mensagens de ambos os papéis. Se disponível, responder a uma pergunta ativa e abrir Resultados com os controles nativos. | Balões legíveis, barra lateral sem corte, rodapé alinhado; pergunta, rascunho, envio e painel continuam operáveis. | Não testado |
| Histórico virtualizado | Abrir histórico longo, percorrer mensagens antigas e voltar às recentes; repetir durante streaming. | Montagem e desmontagem de turnos não causam mensagens sobrepostas, saltos bloqueantes nem perda de acesso ao compositor. | Não testado |
| Conteúdo rico | Pedir lista, tabela, bloco de código e fórmula. Testar seleção e cópia. | Conteúdo legível e contido; controles de cópia funcionam. | Não testado |
| Anexos | Anexar um arquivo fictício, se disponível, e removê-lo antes de enviar. | Seletor, miniatura e remoção continuam acessíveis. | Não testado |
| Ferramentas | Abrir seletor de modelo, menu de anexos e demais ferramentas disponíveis. | Menus nativos acessíveis com controles nativos ativados; nenhuma ação encoberta. | Não testado |
| Histórico | Trocar de conversa, criar outra, usar voltar/avançar e recarregar. | Conteúdo correto; sem cópia duplicada de barras, nomes ou mensagens. | Não testado |
| Filtro lateral | Filtrar um título, alternar Tudo/Conversas/Projetos/Tarefas, buscar sem resultado e limpar. | Filtra apenas itens carregados; categorias disponíveis correspondem aos itens reais; limpeza restaura a lista. | Não testado |
| Cores | Trocar claro/escuro/sistema, incluindo mudança do sistema. | Texto, formulários, código e menus legíveis em cada modo. | Não testado |
| Preferências | Mudar nome, aparência e visibilidade dos controles nativos; recarregar e abrir outra aba. | Valores válidos persistem; alterações refletem nas abas abertas. | Não testado |
| Nome seguro | Inserir como nome texto contendo `<`, `>`, `&` e aspas. | Exibido como texto, sem HTML executável ou quebra da interface. | Não testado |
| Aparência da aba | Ativar o tema, navegar entre conversas e desativar o tema. Repetir após mudança nativa do favicon. | Título WhatsApp e favicon local enquanto ativo; título e ícone nativos mais recentes restaurados ao desativar; endereço permanece chatgpt.com. | Não testado |
| Desativação | Desativar durante uma resposta e enquanto existe texto no editor. | Aparência nativa restaurada sem perder conteúdo ou interromper o site. | Não testado |
| Atalho | Usar Alt + Shift + W com várias abas abertas. | Uma alternância por ação; preferência global refletida nas abas do ChatGPT. | Não testado |
| Janelas estreitas | Testar 1440, 1024 e 390 pixels de largura e zoom de 200%. | Composer acessível, sem rolagem horizontal da página; navegação utilizável. | Não testado |
| Teclado | Navegar por Tab/Shift + Tab e ativar controles com teclado. | Ordem de foco compreensível, foco visível e ausência de armadilhas. | Não testado |
| Acessibilidade | Conferir rótulos com leitor de tela, contraste e movimento reduzido. | Controles identificáveis; conteúdo não depende apenas de cor ou animação. | Não testado |
| Estado desconhecido | Abrir recurso não coberto, como uma visualização especial disponível na conta. | Tema pode ser desativado; funções nativas não ficam irrecuperáveis. | Não testado |
| Privacidade | Inspecionar console/rede da extensão e armazenamento. | Nenhum envio da extensão; armazenamento contém apenas preferências. Separar a rede do site da extensão. | Não testado |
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
