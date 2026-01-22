
const axios = require('axios');

async function testSubscription() {
    const API_URL = 'http://localhost:3001';
    const address = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"; // Vitalik
    const auths = Array(7).fill({ mock: true, note: "This is a mock x402 auth" });

    console.log("1. Sending Subscription Request...");
    try {
        const subRes = await axios.post(`${API_URL}/subscribe`, {
            address,
            auths,
            planId: 'test_plan'
        });
        console.log("Subscription Response:", subRes.data);
    } catch (e) {
        console.error("Subscription Failed:", e.message);
        return;
    }

    console.log("2. Waiting 2 seconds...");
    await new Promise(r => setTimeout(r, 2000));

    console.log("3. Triggering Daily Job...");
    try {
        const jobRes = await axios.get(`${API_URL}/trigger-job`);
        console.log("Job Response:", jobRes.data);
    } catch (e) {
        console.error("Job Trigger Failed:", e.message);
    }
}

testSubscription();
