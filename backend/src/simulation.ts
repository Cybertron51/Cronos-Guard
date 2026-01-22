import { ethers } from 'ethers';

// Fallback provider if .env missing (mocking for hackathon speed if needed, but best to use real)
// For Cronos Testnet: https://evm-t3.cronos.org
const RPC_URL = process.env.RPC_URL || "https://evm-t3.cronos.org";

export interface SimulationResult {
    success: boolean;
    gasUsed?: string;
    error?: string;
    isSafe: boolean;
}

export class SimulationEngine {
    private provider: ethers.JsonRpcProvider;

    constructor() {
        this.provider = new ethers.JsonRpcProvider(RPC_URL);
    }

    /**
     * Simulates an approve(0) transaction to see if it succeeds.
     * @param tokenAddress The ERC20 token address
     * @param spenderAddress The spender to revoke
     * @param ownerAddress The user's wallet address
     */
    async simulateRevoke(tokenAddress: string, spenderAddress: string, ownerAddress: string): Promise<SimulationResult> {
        try {
            const iface = new ethers.Interface([
                "function approve(address spender, uint256 amount) external returns (bool)"
            ]);

            const data = iface.encodeFunctionData("approve", [spenderAddress, 0]);

            // We use 'call' to simulate execution without mining
            // If it reverts, call throws
            const txObj = {
                to: tokenAddress,
                from: ownerAddress,
                data: data
            };

            // Double check with estimateGas for revert reasons
            try {
                const gasEstimate = await this.provider.estimateGas(txObj);
                return {
                    success: true,
                    gasUsed: gasEstimate.toString(),
                    isSafe: true
                };
            } catch (estimateError: any) {
                // If estimateGas fails, the tx will likely revert
                console.error("Simulation failed:", estimateError);
                return {
                    success: false,
                    error: estimateError.reason || "Transaction expected to revert",
                    isSafe: false
                };
            }

        } catch (error: any) {
            console.error("Simulation internal error:", error);
            return {
                success: false,
                error: error.message,
                isSafe: false
            };
        }
    }
}
