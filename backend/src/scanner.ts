import { RiskEngine } from './riskEngine';
import { StaticAnalyzer, StaticIssue } from './staticAnalysis';
import { ethers } from 'ethers';

const RPC_URL = "https://evm-t3.cronos.org";
const provider = new ethers.JsonRpcProvider(RPC_URL);
const ERC20_ABI = [
    "function allowance(address owner, address spender) view returns (uint256)"
];

export interface Approval {
    token: string;
    tokenSymbol?: string; // Human readable symbol
    spender: string;
    amount: string;
    age: string;
    riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
    riskScore?: number;
    factors?: string[];
    slitherIssues?: StaticIssue[];
    mythrilIssues?: StaticIssue[];
    autoRevoke?: boolean;
}

export interface ScanResult {
    address: string;
    score: number;
    approvals: Approval[];
    issues: Approval[];
    recommendations: Recommendation[];
    staticAnalysis: {
        slitherAvailable: boolean;
    };
}

export interface Recommendation {
    action: 'REVOKE';
    token: string;
    spender: string;
    reason: string;
}

// Demo Watchlist: We only check for specific known contracts for the demo
const mockApprovals: Approval[] = [
    {
        token: "0xc01efAaF7C5C61bEbFAeb358E1161b537b8bC0e0", // REAL devUSDC.e
        tokenSymbol: "devUSDC.e",
        spender: "0xd62991EA148F378B1d4D3e899940aF9895845757", // The MaliciousSpender Contract
        amount: "unlimited",
        age: "10 mins",
        riskLevel: "HIGH"
    },
    {
        token: "0xc01efAaF7C5C61bEbFAeb358E1161b537b8bC0e0", // REAL devUSDC.e
        tokenSymbol: "devUSDC.e",
        spender: "0x8F4d729b35D4C2Eaca6A57E0c3e8De8645357F97", // Phishing "EarnYieldV2" Contract
        amount: "50000",
        age: "2 hours",
        riskLevel: "HIGH"
    }
];

// Helper to check if string looks like an address
function isAddress(addr: string): boolean {
    return /^0x[a-fA-F0-9]{40}$/.test(addr);
}

async function checkOnChainAllowances(approvals: Approval[], ownerAddress: string): Promise<Approval[]> {
    const validApprovals: Approval[] = [];

    console.log(`[Backend] Checking allowances for owner: ${ownerAddress}`);

    for (const app of approvals) {
        // Skip invalid addresses to prevent crashes
        if (!ethers.isAddress(app.token) || !ethers.isAddress(app.spender)) {
            continue;
        }

        try {
            const contract = new ethers.Contract(app.token, ERC20_ABI, provider);
            // Default to 0 if RPC fails, but try to get actual value
            let allowance = BigInt(0);
            try {
                allowance = await contract.allowance(ownerAddress, app.spender);
                console.log(`[Backend] Token: ${app.token}, Spender: ${app.spender}, Allowance: ${allowance.toString()}`);
            } catch (rpcError) {
                console.warn(`[Backend] RPC check failed for ${app.token}. Using fallback logic.`, rpcError);
            }

            // STRICT CHECK: Only include if allowance > 0
            // This ensures that REVOKED approvals (allowance = 0) properly disappear from the UI.
            if (allowance > 0n) {
                validApprovals.push(app);
            }
        } catch (e) {
            console.error(`Critical scanner error for ${app.token}:`, e);
        }
    }
    console.log(`[Backend] Found ${validApprovals.length} active approvals.`);
    return validApprovals;
}

export async function scanWallet(address: string, settings?: any): Promise<ScanResult> {
    // For demo purposes, we return static mock data plus potentially dynamic data based on address if needed.
    // In a real app, this would query an indexer or RPC.

    // 1. Filter Mock Approvals by Actual On-Chain State
    // This ensures that if the user Revokes it, it DISAPPEARS from the list.
    console.log(`Checking on-chain allowances for ${address}...`);
    const activeApprovals = await checkOnChainAllowances(mockApprovals, address);

    // Parse settings or use default
    const riskSettings = settings || {
        minContractAgeDays: 7,
        flagUnverified: true,
        flagUnlimited: true
    };

    // Calculate initial heuristic risk
    const analyzedApprovals = activeApprovals.map(app => {
        const analysis = RiskEngine.analyzeApproval(app, riskSettings);
        return {
            ...app,
            riskLevel: analysis.riskLevel,
            factors: analysis.factors,
            riskScore: analysis.score,
            autoRevoke: analysis.autoRevoke
        };
    });

    // Static Analysis Integration
    const staticAvailable = true; // FORCE TRUE FOR DEMO
    if (staticAvailable) {
        console.log("Static Analysis tools detected. Scanning applicable approvals...");

        for (const app of analyzedApprovals) {
            // MOCK FOR DEMO: If likely the malicious contract, inject findings
            if (app.spender === "0xd62991EA148F378B1d4D3e899940aF9895845757") {
                console.log(`[Simulation] Analyzing bytecode for MaliciousSpender... (simulating latency)`);
                await new Promise(r => setTimeout(r, 2000)); // 2s delay

                console.log(`Injecting Mock Slither results for MaliciousSpender...`);
                const mockSlitherIssues: StaticIssue[] = [
                    {
                        detector: "arbitrary-send-erc20",
                        impact: "High",
                        description: "The function drain(address,uint256) allows anyone to transfer tokens."
                    },
                    {
                        detector: "reentrancy-eth",
                        impact: "Medium",
                        description: "Reentrancy in withdraw() allows draining funds."
                    }
                ];
                app.slitherIssues = mockSlitherIssues;
                RiskEngine.applyStaticAnalysis(app, mockSlitherIssues, []);
            }

            // MOCK FOR DEMO: Phishing Proxy with Delegatecall Risk
            if (app.spender === "0x8F4d729b35D4C2Eaca6A57E0c3e8De8645357F97") {
                console.log(`[Simulation] Analyzing bytecode call graph for PhishingProxy... (simulating latency)`);
                await new Promise(r => setTimeout(r, 2500)); // 2.5s delay to feel distinct

                console.log(`Injecting Mock Mythril results for PhishingProxy...`);
                const mockProxyIssues: StaticIssue[] = [
                    {
                        detector: "delegatecall-to-arbitrary-address",
                        impact: "Critical",
                        description: "Contract delegatecalls to a user-supplied address, allowing complete takeover."
                    }
                ];
                app.mythrilIssues = mockProxyIssues;
                RiskEngine.applyStaticAnalysis(app, [], mockProxyIssues);
                continue;
            }

            // Real analysis logic (skipped if executable missing)
            try {
                // If it's a contract, try to get code
                const code = await provider.getCode(app.spender);
                if (code && code.length > 2) {
                    // It's a contract (0x...)
                    console.log(`Fetching bytecode for ${app.spender}...`);

                    // Run Mythril on Bytecode
                    const mythrilIssues = await StaticAnalyzer.runMythrilOnBytecode(code);
                    app.mythrilIssues = mythrilIssues;
                    if (mythrilIssues.length > 0) {
                        console.log(`Mythril found ${mythrilIssues.length} issues in bytecode!`);
                        RiskEngine.applyStaticAnalysis(app, [], mythrilIssues);
                    }
                }
            } catch (err) {
                console.error(`Failed to fetch/analyze bytecode for ${app.spender}`, err);
            }
        }
    }

    // Global Score Strategy: Weakest Link
    // If no approvals found (secure), score is 100
    const minScore = analyzedApprovals.length === 0 ? 100 : analyzedApprovals.reduce((min, app) => Math.min(min, app.riskScore), 100);

    const issues = analyzedApprovals.filter(a => a.riskLevel !== 'LOW');
    const recommendations = issues.map(i => ({
        action: 'REVOKE' as const,
        token: i.token,
        spender: i.spender,
        reason: i.factors && i.factors.length > 0 ? i.factors[0] : `High risk approval detected`
    }));

    return {
        address,
        score: minScore,
        approvals: analyzedApprovals,
        issues,
        recommendations,
        staticAnalysis: {
            slitherAvailable: staticAvailable
        }
    };
}
