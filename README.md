# Ammora Swap Dashboard

A lightweight Web3 dashboard built with React, Vite, Viem and the Ammora Protocol SDK.

The dashboard connects to the **GIWA Sepolia testnet** and provides token information, wallet balances and swap functionality.

## Features

- Connect wallet using a browser wallet such as Rabby
- View wallet token balances
- Swap native ETH to tAMM
- Get swap quotes before submitting transactions
- Wrap native ETH into WETH
- Interact with Ammora Protocol contracts
- View transaction status and confirmation feedback

## Network

| Setting | Value |
|---|---|
| Network | GIWA Sepolia |
| Chain ID | `91342` |
| RPC | `https://sepolia-rpc.giwa.io` |
| Explorer | `https://sepolia-explorer.giwa.io` |

**Important:** This dashboard is currently configured for testnet use. Use test tokens only. It is not intended for mainnet transactions.

## Tech Stack

- React
- Vite
- Viem
- Ammora Protocol SDK

## Getting Started

### Requirements

- Node.js
- npm
- Rabby Wallet or another compatible EVM wallet

### Installation

```bash
git clone https://github.com/eypyvz/ammora-swap-dashboard.git
cd ammora-swap-dashboard
npm install
```

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

The production files are generated in the `dist` directory.

## Project Status

Version: **1.0.0**

The initial version includes working native ETH to tAMM swap functionality tested on GIWA Sepolia.

Further improvements and features will be added in future releases.

## Disclaimer

This project is provided for testing and development purposes. Always verify network settings and transaction details before confirming a transaction in your wallet.