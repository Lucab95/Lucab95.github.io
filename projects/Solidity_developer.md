# Solidity Developer Assistant

**Two AI agents for smart-contract work in one chat: one writes Solidity, the other attacks it. Then you deploy from your own wallet.**

This was the team final project of the **Encode DeAI Bootcamp (Q1 2025)**. The repo also contains the weekly bootcamp exercises.

![Developer Assistant, code editor and Security Auditor side by side](docs/app.jpg)

## What it does

| Developer Assistant | Security Auditor |
|---|---|
| Writes and refactors Solidity from natural language | Reviews code for vulnerabilities (reentrancy, access control, overflow and more) |
| Explains best practices and gas optimisations | Produces a severity-ranked report with fixes |

The loop: **write → audit → fix → deploy**. You connect a wallet with RainbowKit and deploy the reviewed contract straight to an Ethereum network from the UI.

## Tech

`Next.js` · `TypeScript` · `OpenAI API` · `RainbowKit` · `wagmi` / `viem` · `Tailwind` · `pnpm`

## Run it

```bash
git clone https://github.com/Lucab95/Solidity_developer.git
cd Solidity_developer/final_project/solidity-dev
npm install -g pnpm
pnpm install
```

Create `.env.local`:

```env
OPENAI_API_KEY=your_openai_api_key
```

Get a WalletConnect Project ID from [WalletConnect Cloud](https://cloud.walletconnect.com/) and put it in `components/wallet-provider.tsx`. Then:

```bash
pnpm dev
```

## Using it

1. **Connect your wallet** with the button in the top right.
2. **Developer tab:** describe a contract or paste code, and get suggestions and improvements.
3. **Auditor tab:** submit the code and get a vulnerability analysis with recommendations.
4. **Deploy:** click *Deploy*, confirm in your wallet and get the contract address.

## Repo layout

```
final_project/solidity-dev/   the dual-assistant app (final project)
week1 … week5/                weekly bootcamp exercises (prompt apps, RAG story-telling app, …)
```

## Credits

Built as a team project at the Encode Club DeAI Bootcamp. Forked from [dansan566/encode_deai](https://github.com/dansan566/encode_deai).
