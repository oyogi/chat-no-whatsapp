# ChatNoWhatsapp

Uma extensão para Firefox que dá ao **chatgpt.com** uma aparência inspirada no WhatsApp Web: tema escuro neutro, barra lateral ampla, balões de mensagem e campo de composição compacto. A navegação usa as conversas e ações reais do ChatGPT.

[English documentation](docs/README.en.md) · [Privacidade](PRIVACY.md) · [Publicação na AMO](docs/AMO.md)

**Versão 0.2.0.** O pacote gerado pelo projeto não tem assinatura da Mozilla. A compatibilidade com uma sessão real do ChatGPT deve ser conferida antes de publicar. Não há garantia de aprovação pela AMO.

## Prévia

![Demonstração do tema escuro com uma conversa fictícia](docs/screenshots/demo-dark.png)

Captura da extensão aplicada a uma página de teste com conteúdo fictício. Veja também o [tema claro](docs/screenshots/demo-light.png) e os [resultados da validação](docs/VERIFICATION.md). A captura demonstra o visual; não é uma sessão autenticada do ChatGPT.

## Funcionalidades

- Tema escuro por padrão, com alternativas clara e seguindo o sistema.
- Barra lateral ampla, coluna de atalhos funcionais e filtros pelas categorias reais disponíveis.
- Fundo com desenhos originais, balões de mensagem e composer compacto.
- Interface em português e inglês.
- Nome do assistente e densidade visual configuráveis.
- Busca local nas conversas, projetos e tarefas já carregados pelo ChatGPT.
- Disfarce opcional da aba: título **Conversas** / **Conversations** e ícone próprio.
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

Em uma instalação nova, o tema começa ativado e escuro, usa densidade confortável e mantém o disfarce da aba desativado. O nome inicial é **Assistente** ou **Assistant**, conforme o idioma. Os controles nativos adicionais ficam ocultos por padrão e podem ser exibidos nas preferências. Atualizações preservam as escolhas já salvas.

O atalho **Alt + Shift + W** alterna a preferência global de ativação, refletida nas abas do ChatGPT abertas. Caso conflite com outro programa, ajuste-o em `about:addons` → engrenagem → **Gerenciar atalhos de extensões**.

A busca lateral filtra conversas, projetos e tarefas que o site já carregou. Os botões de categoria correspondem aos tipos de item presentes na navegação; os atalhos usam ações reais disponíveis na página. A extensão não consulta o histórico completo no servidor. Para usar uma função do ChatGPT que não se adapte bem ao tema, exiba os controles nativos ou desative o tema pelo popup.

## Privacidade e permissões

| Acesso | Finalidade |
| --- | --- |
| Conteúdo de `https://chatgpt.com/*` | Aplicar o tema, identificar os controles existentes e filtrar a navegação visível. |
| `storage` | Salvar preferências localmente no Firefox. |

A extensão não tem servidor, telemetria, publicidade nem código carregado de terceiros. Não exporta mensagens, cookies, credenciais ou histórico. O ChatGPT continua funcionando com a conta e a conexão normais do site, sujeitas às políticas dele. O disfarce muda a aparência; a URL e o serviço utilizado continuam sendo ChatGPT. Leia [PRIVACY.md](PRIVACY.md).

## Desenvolvimento

Ambiente recomendado: Node.js 22+, npm e Python 3.10+. O código distribuído é JavaScript e CSS legíveis, sem dependências de execução nem etapa de minificação.

Extraia o ZIP de fontes e execute estes comandos na pasta do projeto:

```bash
npm ci
npm run check
npm run build
```

O repositório privado previsto é `oyogi/chat-no-whatsapp`; sua criação ainda está pendente. O desenvolvimento e o build funcionam a partir das fontes locais.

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

O build gera `dist/chat-no-whatsapp-0.2.0.zip` e `dist/chat-no-whatsapp-0.2.0.xpi`. Ambos contêm a mesma extensão, ainda sem assinatura. `npm run package:source` gera `dist/chat-no-whatsapp-source-0.2.0.zip`, com as fontes rastreadas no Git; esse arquivo não deve ser instalado como extensão.

## Compatibilidade e testes

O ChatGPT muda seu DOM sem oferecer um contrato público para temas. Este projeto usa seletores semânticos e preserva os elementos nativos, mas mudanças no site ainda podem exigir manutenção.

A referência do ChatGPT fornecida representa a página inicial Work. A aparência foi refinada com uma referência do WhatsApp em conversa aberta; isso não cobre todos os estados de uma sessão do ChatGPT. Os testes automatizados usam **fixtures sintéticas**, sem conversas, tokens ou HTML privado. Eles não demonstram compatibilidade completa com uma sessão autenticada de produção. Antes de cada versão, execute a [matriz de testes manuais](docs/TESTING.md), incluindo respostas em streaming, anexos e menus.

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

Código sob a [licença MIT](LICENSE), copyright 2026 Yogi. As marcas de terceiros continuam pertencendo a seus titulares. ChatNoWhatsapp é um projeto independente, sem afiliação, patrocínio ou aprovação de OpenAI, WhatsApp ou Meta. Os HTMLs de referência e os ativos das plataformas não são distribuídos no projeto.
