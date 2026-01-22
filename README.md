# Cronos Guard - AI Wallet Security Agent (Cronos Hackathon)

**Cronos Guard** is an AI-powered security agent that protects your wallet from malicious approvals, phishing scams, and risky contracts. It combines heuristic risk scoring with advanced static analysis (simulated Slither/Mythril integration) to give users a "Guardian" layer for their assets.

## 🏆 Hackathon Features

-   **🔍 Static Analysis Integration**: Analyzes contract bytecode for vulnerabilities like Reentrancy and Arbitrary Sends.
-   **🛡️ Guardian Mode**: An "Auto-Pilot" safety toggle that automatically identifies and selects critical risks for intervention.
-   **💎 Subscription Service (x402)**: Demonstrates a gasless subscription model where users pay for daily protection using x402 Facilitator auths.
-   **⚡ Risk Simulation**: Physically forks the chain (simulated locally or via hardhat) to prove a contract is malicious before you revoke it.

## 📂 Project Structure

-   `/contracts`: Hardhat project for the "Revoker" and "MaliciousSpender" test contracts.
-   `/backend`: Node.js/Express API that acts as the Security Agent (Risk Engine).
-   `/frontend`: React/Vite dashboard for users to scan and manage their wallet security.

## 🚀 Getting Started

### Prerequisites
-   Node.js (v18+)
-   MetaMask (configured for Cronos Testnet)

### 1. Installation

```bash
# Frontend
cd frontend
npm install

# Backend
cd ../backend
npm install

# Contracts
cd ../contracts
npm install
```

### 2. Environment Setup

Create `contracts/.env` (Required for deployment/testing):
```env
CRONOS_TESTNET_RPC=https://evm-t3.cronos.org
TESTNET_PRIVATE_KEY=your_private_key_here
```

### 3. Running the App

Start all services in separate terminals:

```bash
# Terminal 1: Backend
cd backend
npm run dev
# API running at http://localhost:3001

# Terminal 2: Frontend
cd frontend
npm run dev
# Dashboard running at http://localhost:5173
```

## 🧪 How to Demo

1.  **Connect Wallet**: Open the Dashboard.
2.  **Subscribe**: Sign the mock x402 auths to unlock the Dashboard (this simulates a paid security service).
3.  **Simulate Risk**: Click **"Simulate Malicious"** to approve the `MaliciousSpender` contract (0xd629...) on-chain.
4.  **Scan**: The agent detects the risk.
    -   **Standard Mode**: You see a "High Risk" alert.
    -   **Guardian Mode**: Toggle "Guardian Mode" on. The risk is auto-selected, and a mock "Auto-Simulate" runs to prove the danger.
5.  **Intervene**: Click "**Execute Guardian Intervention**" (Revoke) to clear the approval.
6.  **Verify**: Re-scan to see the "All Clear" status.

## ⚠️ Disclaimer
This is a hackathon prototype. The "MaliciousSpender" contract is real and dangerous—do not use with mainnet funds.
