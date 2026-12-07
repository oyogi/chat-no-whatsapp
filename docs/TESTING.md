# Testes e aceitação

Este documento é uma matriz de execução, **não um relatório de testes concluídos**. Registre data, versão/commit, sistema, versão do Firefox e resultado de cada caso antes de uma release. Use uma conta e conversas destinadas a teste, sem dados pessoais.

## Camadas de validação

| Camada | Comando ou procedimento | O que demonstra |
| --- | --- | --- |
| Testes locais | `npm test` | Contratos implementados, preferências e verificações estáticas. |
| Validador Mozilla | `npm run lint` | Problemas detectáveis pelo `web-ext` no pacote. |
| Navegadores com fixtures | `npm run test:browser` | Comportamento coberto por páginas sintéticas em Chromium e Firefox. |
| XPI em Firefox real | `python3 tests/firefox-smoke.py` | Instalação temporária do pacote intacto, APIs reais de extensão, armazenamento e fixtures. |
| Build | `npm run build` | Geração do pacote; inspecionar conteúdo e consistência. |
| Sessão real | Matriz abaixo | Integração com a versão atual do ChatGPT e recursos disponíveis na conta. |
| XPI assinado | Instalar, reiniciar e atualizar em perfil de teste | Permissões e comportamento da distribuição instalada normalmente. |

A referência do ChatGPT fornecida representa a página inicial Work. As referências do WhatsApp incluem uma conversa aberta; o tema de conversas do ChatGPT é exercitado com fixtures independentes. As fixtures usam estrutura e texto sintéticos, não exportações privadas. Nem uma captura de fixture nem testes em Chromium substituem a aceitação em Firefox com sessão real. Instalações temporárias também não reproduzem integralmente o pedido de permissões de uma instalação assinada.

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

O teste verifica o popup com APIs reais, gravação e propagação de preferências, tema e filtro, disfarce da aba, restauração do DOM e preservação do editor. As navegações para `https://chatgpt.com/` recebem HTML sintético via interceptação BiDi; requisições HTTP(S) inesperadas nesses contextos são bloqueadas. Nenhuma conta é acessada, e isso **não testa o ChatGPT de produção**. O relatório JSON inclui hash do XPI, versão efetiva do navegador, verificações, URLs interceptadas e largura real da janela estreita; capturas e logs ficam no mesmo diretório. Serviços internos do próprio Firefox ficam fora do escopo de requisições da página observado pelo BiDi.

## Matriz manual

Use **Aprovado**, **Falhou** ou **Não testado**, com uma observação curta. Quando um recurso não existir na conta, registre **Não disponível**; não conte como aprovado.

| Caso | Procedimento | Critério de aceitação | Resultado |
| --- | --- | --- | --- |
| Escopo | Abrir ChatGPT e um domínio não relacionado. | Só ChatGPT recebe o tema. Login e páginas não reconhecidas continuam utilizáveis. | Não testado |
| Instalação | Carregar a extensão, abrir o popup e recarregar ChatGPT. | Tema ativo, aparência escura, densidade confortável, disfarce da aba desligado. | Não testado |
| Página inicial | Abrir uma conversa nova e alternar o tema. | Composer e navegação ficam visíveis e operáveis, sem sobreposição bloqueante. | Não testado |
| Envio | Enviar texto fictício com Enter e com o botão. Usar Shift + Enter. | Um envio por ação; quebra de linha preservada; nenhum texto perdido. | Não testado |
| Streaming | Pedir uma resposta longa, interromper e tentar novamente. | Atualizações aparecem, rolagem permanece utilizável, parar/retomar usa os controles nativos. | Não testado |
| Conteúdo rico | Pedir lista, tabela, bloco de código e fórmula. Testar seleção e cópia. | Conteúdo legível e contido; controles de cópia funcionam. | Não testado |
| Anexos | Anexar um arquivo fictício, se disponível, e removê-lo antes de enviar. | Seletor, miniatura e remoção continuam acessíveis. | Não testado |
| Ferramentas | Abrir seletor de modelo, menu de anexos e demais ferramentas disponíveis. | Menus nativos acessíveis com controles nativos ativados; nenhuma ação encoberta. | Não testado |
| Histórico | Trocar de conversa, criar outra, usar voltar/avançar e recarregar. | Conteúdo correto; sem cópia duplicada de barras, nomes ou mensagens. | Não testado |
| Filtro lateral | Filtrar um título, alternar Tudo/Conversas/Projetos/Tarefas, buscar sem resultado e limpar. | Filtra apenas itens carregados; categorias disponíveis correspondem aos itens reais; limpeza restaura a lista. | Não testado |
| Cores | Trocar claro/escuro/sistema, incluindo mudança do sistema. | Texto, formulários, código e menus legíveis em cada modo. | Não testado |
| Preferências | Mudar nome/densidade e recarregar; abrir outra aba. | Valores válidos persistem; alterações refletem nas abas abertas. | Não testado |
| Nome seguro | Inserir como nome texto contendo `<`, `>`, `&` e aspas. | Exibido como texto, sem HTML executável ou quebra da interface. | Não testado |
| Disfarce da aba | Ativar, navegar entre conversas e desativar. | Título neutro e ícone próprio só quando habilitado; estado nativo atual é restaurado. | Não testado |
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
