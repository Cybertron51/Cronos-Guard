import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { scanWallet } from './scanner';
import { RiskSettings } from './riskEngine';

const DB_FILE = path.join(__dirname, '../subscriptions.json');

interface Subscription {
    address: string;
    auths: any[]; // Array of signed EIP-712 auths
    nextScan: number; // Timestamp
    planId: string;
}

export class SubscriptionManager {
    private subscriptions: Map<string, Subscription> = new Map();

    constructor() {
        this.load();
    }

    private load() {
        if (fs.existsSync(DB_FILE)) {
            const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
            this.subscriptions = new Map(Object.entries(data));
        }
    }

    private save() {
        const data = Object.fromEntries(this.subscriptions);
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    }

    addSubscription(address: string, auths: any[], planId: string) {
        this.subscriptions.set(address, {
            address,
            auths,
            nextScan: Date.now(), // Due immediately
            planId
        });
        this.save();
        console.log(`Subscription added for ${address}`);
    }

    async processDailyJob() {
        console.log("Running Daily Subscription Job...");
        const now = Date.now();

        for (const [address, sub] of this.subscriptions) {
            if (now >= sub.nextScan && sub.auths.length > 0) {
                console.log(`Processing subscription for ${address}...`);

                // 1. Run the Security Scan
                const riskSettings: RiskSettings = {
                    minContractAgeDays: 30, flagUnverified: true, flagUnlimited: true
                };
                const scanResult = await scanWallet(address, riskSettings);

                // 2. If scan successful (simulated delivery), Charge user
                // Pop one auth
                const authToUse = sub.auths.shift();

                try {
                    // Call x402 Facilitator to Settle
                    const facilitatorUrl = "https://facilitator.cronoslabs.org/v2/x402/settle";
                    // Note: In real life, we construct the body carefully. 
                    // For this hackathon, we assume authToUse contains the full payload needed.

                    // Mocking the call for now unless we have real signatures
                    console.log(`Executing x402 Settlement for ${address}...`);
                    // await axios.post(facilitatorUrl, authToUse);
                    console.log(`Payment Settled! Remaining auths: ${sub.auths.length}`);

                    // 3. Reschedule
                    // sub.nextScan = now + 24 * 60 * 60 * 1000; // +1 Day
                    sub.nextScan = now + 60 * 1000; // +1 Minute for Demo purposes
                    this.save();
                } catch (err) {
                    console.error("Failed to settle payment", err);
                }
            }
        }
    }
}

export const subscriptionManager = new SubscriptionManager();
