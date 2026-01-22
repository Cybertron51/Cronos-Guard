import express from 'express';
import cors from 'cors';
import { scanWallet } from './scanner';
import { subscriptionManager } from './subscriptionManager';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// Start the scheduler (mock cron)
setInterval(() => {
    subscriptionManager.processDailyJob();
}, 30000); // Check every 30s

app.get('/trigger-job', (req, res) => {
    console.log('Manually triggering daily job...');
    subscriptionManager.processDailyJob();
    res.json({ success: true, message: "Daily job triggered!" });
});

app.get('/scan/:address', async (req, res) => {
    const { address } = req.params;
    const { minContractAgeDays, flagUnverified, flagUnlimited } = req.query;

    console.log(`Scanning address: ${address} with settings:`, req.query);

    const settings = {
        minContractAgeDays: minContractAgeDays ? parseInt(minContractAgeDays as string) : 7,
        flagUnverified: flagUnverified === 'true',
        flagUnlimited: flagUnlimited === 'true'
    };

    try {
        const result = await scanWallet(address, settings);
        res.json(result);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

import { SimulationEngine } from './simulation';
const simulator = new SimulationEngine();

app.post('/subscribe', (req, res) => {
    const { address, auths, planId } = req.body;
    if (!address || !auths) {
        res.status(400).send("Missing address or auths");
        return;
    }
    subscriptionManager.addSubscription(address, auths, planId || 'basic');
    res.json({ success: true, message: "Subscription activated!" });
});

app.post('/simulate', async (req, res) => {
    const { token, spender, owner } = req.body;
    console.log(`Simulating revoke for ${token} on behalf of ${owner}`);

    if (!token || !spender || !owner) {
        res.status(400).json({ error: "Missing parameters" });
        return;
    }

    const result = await simulator.simulateRevoke(token, spender, owner);
    res.json(result);
});

app.listen(PORT, () => {
    console.log(`Scanner API running on http://localhost:${PORT}`);
});
