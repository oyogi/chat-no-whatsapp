# ChatNoWhatsapp

Uma extensão para Firefox que aplica ao **chatgpt.com** o visual da referência do WhatsApp Web: tema escuro, barra lateral de conversas, balões de mensagem e campo de composição compacto. A navegação e o envio continuam usando as conversas e ações reais do ChatGPT.

[English documentation](docs/README.en.md) · [Privacidade](PRIVACY.md) · [Publicação na AMO](docs/AMO.md)

**Versão 0.4.0.** Código no repositório privado [oyogi/chat-no-whatsapp](https://github.com/oyogi/chat-no-whatsapp). Os pacotes locais não têm assinatura da Mozilla. A publicação pública ainda depende de testes em uma sessão real e da revisão dos direitos sobre nome e ativos de terceiros.

## Prévia

![Demonstração do tema escuro com uma conversa fictícia](docs/screenshots/demo-dark.png)

Captura da extensão aplicada a uma página de teste com conteúdo fictício. Veja também o [tema claro](docs/screenshots/demo-light.png) e os [resultados da validação](docs/VERIFICATION.md). A captura demonstra o visual; não é uma sessão autenticada do ChatGPT.

## Funcionalidades

- Tema escuro por padrão, com alternativas clara e seguindo o sistema.
- Barra lateral responsiva, com proporções da referência, atalhos funcionais e filtros pelas categorias reais disponíveis.
- Fundo e favicon do WhatsApp incluídos localmente, conforme as referências fornecidas.
- Cabeçalho lateral **WhatsApp**, balões de mensagem e campo de composição compacto.
- 16 imagens decorativas originais geradas para o projeto, com a mesma imagem na conversa da lista e no cabeçalho.
- Horários nas conversas e mensagens, com indicação da origem do horário.
- Seletor de 24 emojis, ícone de clipe para o anexo nativo e atalhos condicionais de voz/vídeo.
- Interface em português e inglês.
- Nome do assistente configurável.
- Busca local nas conversas, projetos e tarefas já carregados pelo ChatGPT.
- Título da aba **WhatsApp** e favicon correspondentes, aplicados automaticamente enquanto o tema está ativo.
- Ativação ou restauração da aparência original pelo popup ou por **Alt + Shift + W**.
- Opção para exibir os controles nativos do ChatGPT.

O editor, as mensagens, os menus e os mecanismos de envio continuam sendo os do ChatGPT. A extensão altera a apresentação do DOM existente e mantém os controles e dropdowns nativos operáveis. Não usa a API do WhatsApp nem uma API não documentada do ChatGPT.

## Instalar para testar

Requer **Firefox Desktop 140 ou posterior**. Android não faz parte da compatibilidade declarada.

1. Baixe e extraia o código deste repositório, ou gere o pacote conforme a seção de desenvolvimento.
2. No Firefox, abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária** e selecione `extension/manifest.json`. Também é possível selecionar o ZIP de distribuição.
4. Abra ou recarregue uma aba de [chatgpt.com](https://chatgpt.com/).
5. Use o botão da extensão na barra do Firefox para ajustar a aparência.

A instalação temporária termina quando o Firefox é reiniciado. Um arquivo `.xpi` gerado localmente continua **não assinado**; instalar permanentemente no Firefox Release exige assinatura da Mozilla. Veja [Publicação na AMO](docs/AMO.md).

## Usar

O popup mantém a identidade **ChatNoWhatsapp** e oferece quatro preferências:

| Preferência | Padrão em uma instalação nova |
| --- | --- |
| Ativação do tema | Ativado. |
| Esquema de cores | Escuro; também permite claro e sistema. |
| Nome do assistente | **Assistente** ou **Assistant**, conforme o idioma. |
| Controles nativos adicionais | Ocultos; podem ser exibidos. |

O título e o favicon da aba acompanham automaticamente a ativação do tema. Não há ajuste separado de disfarce, título personalizado ou densidade. Desativar o tema restaura a apresentação original e a identificação da aba. Atualizações mantêm as preferências compatíveis já salvas.

O atalho **Alt + Shift + W** alterna a preferência global de ativação, refletida nas abas do ChatGPT abertas. Caso conflite com outro programa, ajuste-o em `about:addons` → engrenagem → **Gerenciar atalhos de extensões**.

A busca lateral filtra conversas, projetos e tarefas que o site já carregou. Os botões de categoria correspondem aos tipos de item presentes na navegação; os atalhos usam ações reais disponíveis na página. A extensão não consulta o histórico completo no servidor. Para usar uma função do ChatGPT que não se adapte bem ao tema, exiba os controles nativos ou desative o tema pelo popup.

### Imagens, horários e composição

As imagens são decorativas: o pacote contém um atlas original com oito pessoas fictícias, dois animais e seis paisagens/objetos, gerado por IA para o projeto. A imagem atribuída a cada conversa é estável e acompanha o cabeçalho ao abri-la. A extensão não importa fotos de contatos nem baixa imagens durante o uso.

Quando o ChatGPT fornece um horário em elementos ou atributos semânticos, a extensão usa esse dado. Sem essa informação, exibe o horário local em que o item apareceu pela primeira vez na sessão, mantendo-o fixo. O texto de ajuda e a descrição acessível indicam a origem: um horário observado na sessão não representa necessariamente o envio ou a última atualização real da conversa. Esses dados ficam apenas na memória da página.

O seletor de emojis insere o símbolo no editor nativo, preservando o cursor e a possibilidade de desfazer. O clipe aciona o controle de anexos do próprio ChatGPT. Atalhos de voz ou vídeo aparecem somente quando existe uma ação nativa correspondente na página; não acrescentam chamadas do WhatsApp.

## Privacidade e permissões

| Acesso | Finalidade |
| --- | --- |
| Conteúdo de `https://chatgpt.com/*` | Aplicar o tema, identificar os controles existentes e filtrar a navegação visível. |
| `storage` | Salvar preferências localmente no Firefox. |

A extensão não tem servidor, telemetria, publicidade nem código remoto. Os ativos gráficos são carregados do próprio pacote, sem consulta ao WhatsApp durante o uso. Não exporta mensagens, cookies, credenciais ou histórico, nem grava identificadores de conversas ou horários no armazenamento persistente. O ChatGPT continua funcionando com a conta e a conexão normais do site, sujeitas às políticas dele. O disfarce muda a aparência; a URL e o serviço utilizado continuam sendo ChatGPT. Leia [PRIVACY.md](PRIVACY.md).

## Desenvolvimento

Ambiente recomendado: Node.js 22+, npm e Python 3.10+. O código distribuído é JavaScript e CSS legíveis, sem dependências de execução nem etapa de minificação.

Com acesso ao repositório privado, clone as fontes e execute:

```bash
git clone https://github.com/oyogi/chat-no-whatsapp.git
cd chat-no-whatsapp
npm ci
npm run check
npm run build
```

Também é possível extrair o ZIP de fontes e executar os comandos npm na pasta extraída.

| Comando | Função |
| --- | --- |
| `npm test` | Testes locais de contrato, configuração e segurança estática. |
| `npm run lint` | Validação do pacote com `web-ext`. |
| `npm run check` | Executa os testes locais e a validação. |
| `npm run test:browser` | Testes com fixtures sintéticas em Chromium e Firefox, via Playwright. |
| `npm run build` | Empacotamento determinístico com Python. |
| `npm run package:source` | ZIP das fontes rastreadas no Git para revisão. |
| `npm start` | Abre o Firefox com a extensão temporária, via `web-ext run`. |

Para os testes de navegador, instale os executáveis uma vez:

```bash
npx playwright install chromium firefox
npm run test:browser
```

O build gera `dist/chat-no-whatsapp-0.4.0.zip` e `dist/chat-no-whatsapp-0.4.0.xpi`. Ambos contêm a mesma extensão, ainda sem assinatura. `npm run package:source` gera `dist/chat-no-whatsapp-source-0.4.0.zip`, com as fontes rastreadas no Git; esse arquivo não deve ser instalado como extensão.

## Compatibilidade e testes

O ChatGPT muda seu DOM sem oferecer um contrato público para temas. Este projeto usa seletores semânticos e preserva os elementos nativos, mas mudanças no site ainda podem exigir manutenção.

As referências fornecidas incluem a página inicial e uma conversa aberta do ChatGPT Work, além da interface do WhatsApp Web. O tema adapta os balões e respostas à estrutura dessa conversa e remove a limitação de 340 px dos contêineres laterais nativos. A versão 0.4.0 refina fontes, caudas e horários dos balões e reconhece a área de atividades do Work durante o streaming, preservando seus controles de progresso. As medidas do tema usam pixels CSS; zoom do navegador, escala do sistema e tamanho da janela precisam ser considerados ao comparar capturas.

Os testes automatizados usam **fixtures sintéticas**, sem conversas, tokens ou HTML privado. Testes com fixtures e replays locais de snapshots não demonstram compatibilidade completa com uma sessão autenticada nem com a integração React em produção. Antes de cada versão, execute a [matriz de testes manuais](docs/TESTING.md), incluindo respostas em streaming, atividades do Work, emojis, anexos e menus. Os resultados efetivamente obtidos ficam em [VERIFICATION.md](docs/VERIFICATION.md).

Se algo deixar de funcionar, desative o tema e recarregue a página. Ao relatar um problema, informe a versão do Firefox, a versão da extensão e passos reproduzíveis; oculte conteúdo pessoal das capturas.

## Organização

```text
extension/   Arquivos instalados no navegador
scripts/     Validação e empacotamento
tests/       Testes e fixtures sintéticas
docs/        Publicação, testes e documentação em inglês
```

Veja [CONTRIBUTING.md](CONTRIBUTING.md) para o fluxo de alterações e os Conventional Commits, e [SECURITY.md](SECURITY.md) para relatar vulnerabilidades.

## Licença e marcas

O código próprio usa a [licença MIT](LICENSE), copyright 2026 Yogi. O fundo e o favicon provenientes do WhatsApp são ativos de terceiros, excluídos dessa licença; suas origens e condições conhecidas estão em [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Os HTMLs privados de referência não são distribuídos.

ChatNoWhatsapp é um projeto independente, sem afiliação, patrocínio ou aprovação de OpenAI, WhatsApp ou Meta. A inclusão de um ativo obtido por URL pública não comprova autorização para redistribuí-lo. Antes de distribuir publicamente ou submeter à AMO, é necessário resolver o uso dos ativos e da marca conforme as [diretrizes oficiais](https://www.meta.com/brand/resources/whatsapp/whatsapp-brand/) e a [preparação de publicação](docs/AMO.md).
