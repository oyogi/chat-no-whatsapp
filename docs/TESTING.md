# Testes

Com Node.js 22+, Python 3.10+ e Firefox 140+:

```bash
npm ci
npm run check
npx playwright install chromium firefox
npm run test:browser
npm run build
```

A suíte usa fixtures sintéticas e não envia dados de contas reais. Verifique a identidade do tema durante remontagens, ações nativas, data original em metadados/menu, ausência de rede e a contenção de tabelas nos balões em telas estreitas. Teste também o pacote temporário em uma sessão real antes de solicitar revisão.

A versão 1.0.0 não realiza consultas de histórico ou de sessão. Não incluir HTML de contas reais, tokens ou conversas particulares no repositório.

Os detalhes da validação estão em VERIFICATION.md.

