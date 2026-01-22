import { Approval } from './scanner';

export interface RiskAnalysis {
    score: number;
    factors: string[];
    riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
    autoRevoke: boolean;
}

export interface RiskSettings {
    minContractAgeDays: number;
    flagUnverified: boolean;
    flagUnlimited: boolean;
}

export const RISK_PRESETS: Record<string, RiskSettings> = {
    SECURE: { minContractAgeDays: 7, flagUnverified: true, flagUnlimited: true }, // Default
    STRICT: { minContractAgeDays: 30, flagUnverified: true, flagUnlimited: true },
    CUSTOM: { minContractAgeDays: 0, flagUnverified: false, flagUnlimited: false } // Placeholder
};

export class RiskEngine {
    // Simulated database of "Known Good" contracts
    private static KNOWN_VERIFIED = new Set([
        "0xAaveProtocolContractAddress",
        "0xUniswapRouter",
        "0xCompoundComptroller"
    ]);

    // Simulated database of "Known Bad" contracts or patterns
    private static KNOWN_MALICIOUS = new Set([
        "0xScamSpender"
    ]);

    static analyzeApproval(approval: Approval, settings: RiskSettings = RISK_PRESETS.SECURE): RiskAnalysis {
        let score = 100;
        const factors: string[] = [];

        // Heuristic 1: Temporal Analysis (Contract Age)
        // Check if age is less than the configured minimum
        const ageDays = this.parseAge(approval.age);
        const isNew = ageDays < settings.minContractAgeDays;

        if (isNew) {
            score -= 40;
            factors.push(`Contract deployed less than ${settings.minContractAgeDays} days ago (High Risk)`);
        }

        // Heuristic 2: Bytecode/Source Verification
        const isVerified = !approval.spender.includes("Unknown") && !approval.spender.includes("Scam");
        if (!isVerified && settings.flagUnverified) {
            score -= 30;
            factors.push("Contract source code not verified on Explorer");
        }

        // Heuristic 3: Exposure Magnitude
        // If amount is unlimited and spender is not "Known Good"
        if (settings.flagUnlimited && approval.amount === "unlimited" && !this.KNOWN_VERIFIED.has(approval.spender)) {
            score -= 20;
            factors.push("Unlimited allowance to trusted/unverified spender");
        }

        // Known Bad Check (Always active regardless of settings)
        if (this.KNOWN_MALICIOUS.has(approval.spender)) {
            score = 0;
            factors.push("CRITICAL: Spender is in known phishing/scam database");
        }

        let riskLevel: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
        if (score < 50) riskLevel = 'HIGH';
        else if (score < 80) riskLevel = 'MEDIUM';

        // Guardian Mode Trigger: Critical Risk (< 40)
        const autoRevoke = score < 40;

        return { score: Math.max(0, score), factors, riskLevel, autoRevoke };
    }

    static applyStaticAnalysis(approval: Approval, slitherIssues: any[], mythrilIssues: any[]): void {
        let score = approval.riskScore || 100;
        let chainedRiskFound = false;

        if (slitherIssues.length > 0) {
            score -= 20;
            // Check for specific chained/proxy risks
            const chainingIssues = slitherIssues.filter(i =>
                i.detector.toLowerCase().includes('delegatecall') ||
                i.detector.toLowerCase().includes('proxy') ||
                i.detector.toLowerCase().includes('external')
            );

            if (chainingIssues.length > 0) {
                chainedRiskFound = true;
                score -= 30; // Heavy penalty for risky proxies
                approval.factors?.push(`⚠️ Nested/Chained Contract Risk: ${chainingIssues[0].detector}`);
            } else {
                approval.factors?.push(`[Slither] ${slitherIssues.length} vulnerabilities detected (e.g., ${slitherIssues[0].detector})`);
            }
        }

        if (mythrilIssues.length > 0) {
            score -= 15;
            approval.factors?.push(`[Mythril] ${mythrilIssues.length} vulnerabilities detected`);
        }

        approval.riskScore = Math.max(0, score);
        if (approval.riskScore < 50) approval.riskLevel = 'HIGH';
        else if (approval.riskScore < 80) approval.riskLevel = 'MEDIUM';

        // Update autoRevoke based on new score
        if (approval.riskScore < 40) {
            approval.autoRevoke = true;
        }
    }

    private static parseAge(ageStr: string): number {
        // Mock parsing "2 days", "60 days", "10 mins"
        const parts = ageStr.split(' ');
        if (parts.length < 2) return 999;
        const val = parseInt(parts[0]);
        if (parts[1].startsWith('hour')) return val / 24;
        if (parts[1].startsWith('min')) return val / (24 * 60);
        return val; // assume days
    }
}
