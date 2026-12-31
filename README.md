# Racha Conta

Aplicação web offline em português para dividir despesas de viagens, churrascos e encontros sem planilhas e com o menor número possível de transferências PIX.

## Como funciona no dia a dia

1. Crie um evento (ex.: Viagem de Carnaval ou Churrasco de sábado).
2. Cadastre os participantes e, se quiser, a chave PIX de cada um.
3. Lance os gastos escolhendo:
   - Pagador único ou dividido entre várias pessoas.
   - Rateio igual entre selecionados, por cotas/pesos (quem não bebeu pode ficar com peso 0) ou por valor exato.
4. Copie o resumo pronto para colar no grupo do WhatsApp, já com as chaves PIX de quem vai receber.

## Como o cálculo mínimo de PIX funciona

Todos os valores são convertidos para centavos inteiros antes de qualquer conta, evitando erros de arredondamento de ponto flutuante. Na divisão igual ou por cotas, os centavos de resto são distribuídos pelo método do maior resto para que a soma bata exatamente com o total do gasto.

Depois de calcular o saldo líquido de cada pessoa (total pago menos total devido), o algoritmo casa o maior credor com o maior devedor repetidamente até zerar todos os saldos. Assim o grupo faz menos transferências.

## Backup local

Todos os eventos ficam salvos no `localStorage` do navegador. Você pode exportar um arquivo JSON de backup e importá-lo depois em outro aparelho. Na importação, o aplicativo válida o esquema dos dados e limita o arquivo a 512 KB.

## Publicação na Vercel e GitHub Pages

O projeto inclui `vercel.json` com headers de segurança prontos (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` e `Cross-Origin-Resource-Policy`).

- Vercel via CLI: `vercel --prod` na raiz do projeto.
- Vercel via GitHub: importe o repositório diretamente no painel da Vercel (site estático sem etapa de build).
- GitHub Pages: publique a branch principal com o diretório raiz (`/`).

## Verificação

```bash
python3 tests/verify.py
```

## Licença

MIT (c) 2026 Carlos.
