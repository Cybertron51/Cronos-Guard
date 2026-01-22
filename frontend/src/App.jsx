import { useState, useEffect } from 'react';
import { ethers, BrowserProvider } from 'ethers';
import { createAuth } from './utils/x402';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:3001';

const IERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function symbol() view returns (string)"
];

const PRESETS = {
  SECURE: {
    minContractAgeDays: 7,
    flagUnverified: true,
    flagUnlimited: true,
    label: "Standard Protection (Recommended)",
    desc: "Balanced security. Flags unverified contracts, unlimited approvals, and contracts deployed in the last 7 days."
  },
  STRICT: {
    minContractAgeDays: 30,
    flagUnverified: true,
    flagUnlimited: true,
    label: "Strict Protection",
    desc: "Maximum security. Flags any contract deployed within the last 30 days."
  },
  CUSTOM: {
    minContractAgeDays: 0,
    flagUnverified: false,
    flagUnlimited: false,
    label: "Custom",
    desc: "Manually configure your security rules."
  }
};

function App() {
  const [address, setAddress] = useState(null);
  const [scanResult, setScanResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedIssues, setSelectedIssues] = useState(new Set());
  const [processing, setProcessing] = useState(false);

  // New State for Modules
  const [activeTab, setActiveTab] = useState('dashboard');

  // Initialize from LocalStorage
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem('cwha_settings');
    return saved ? JSON.parse(saved) : PRESETS.SECURE;
  });

  const [currentProfile, setCurrentProfile] = useState(() => {
    return localStorage.getItem('cwha_profile') || 'SECURE';
  });

  useEffect(() => {
    // Check if already connected
    checkConnection();
  }, []);

  const switchToCronos = async () => {
    if (!window.ethereum) return false;
    const chainId = await window.ethereum.request({ method: 'eth_chainId' });
    if (chainId === '0x152') return true;

    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x152' }],
      });
      return true;
    } catch (switchError) {
      if (switchError.code === 4902) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: '0x152',
                chainName: 'Cronos Testnet',
                rpcUrls: ['https://evm-t3.cronos.org'],
                nativeCurrency: {
                  name: 'Cronos Test Coin',
                  symbol: 'TCRO',
                  decimals: 18,
                },
                blockExplorerUrls: ['https://explorer.cronos.org/testnet'],
              },
            ],
          });
          return true;
        } catch (addError) {
          console.error(addError);
          return false;
        }
      }
      console.error(switchError);
      return false;
    }
  };

  const checkConnection = async () => {
    if (window.ethereum) {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const accounts = await provider.listAccounts();
      if (accounts.length > 0) {
        const correctNetwork = await switchToCronos();
        if (correctNetwork) {
          setAddress(accounts[0].address);
          scanWallet(accounts[0].address, settings); // Use initialized settings
        }
      }
    }
  };

  const connectWallet = async () => {
    if (!window.ethereum) {
      alert("Please install MetaMask!");
      return;
    }
    try {
      const correctNetwork = await switchToCronos();
      if (!correctNetwork) {
        alert("Please switch to Cronos Testnet to continue.");
        return;
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const addr = await signer.getAddress();
      setAddress(addr);
      scanWallet(addr, settings);
    } catch (err) {
      console.error(err);
      alert("Failed to connect or switch network.");
    }
  };

  const scanWallet = async (addr, currentSettings = settings) => {
    setLoading(true);
    try {
      // Build query params
      const params = new URLSearchParams({
        minContractAgeDays: currentSettings.minContractAgeDays,
        flagUnverified: currentSettings.flagUnverified,
        flagUnlimited: currentSettings.flagUnlimited
      });

      const res = await axios.get(`${API_URL}/scan/${addr}?${params.toString()}`);
      setScanResult(res.data);
    } catch (err) {
      console.error("Scan failed", err);
    } finally {
      setLoading(false);
    }
  };

  // Subscription State
  const [subscribing, setSubscribing] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState(null); // 'active', 'inactive'

  // Initialize Subscription Status on Address Change
  useEffect(() => {
    if (address) {
      const savedStatus = localStorage.getItem(`cwha_subscription_${address}`);
      if (savedStatus === 'active') {
        setSubscriptionStatus('active');
        setActiveTab('dashboard');
      } else {
        setSubscriptionStatus('inactive');
        setActiveTab('subscription');
      }
    }
  }, [address]);

  // Subscription Handler
  const handleSubscribe = async (days = 7) => {
    if (!address) return alert("Connect wallet first");
    setSubscribing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      const auths = [];
      const now = Math.floor(Date.now() / 1000);
      const ONE_DAY = 86400;

      // Generate 1 Auth per day
      for (let i = 0; i < days; i++) {
        // Unique nonce: Random bytes32
        const nonce = ethers.hexlify(ethers.randomBytes(32));

        // Fee: 1 USDC per day (1,000,000 units)
        const amount = 1000000;

        // Valid for 24h window around the target day
        const validAfter = now + (i * ONE_DAY);
        const validBefore = validAfter + (2 * ONE_DAY); // Generous window

        console.log(`Signing auth for Day ${i + 1}...`);
        // Payment to "The Agent" (You would use your own Treasury address here)
        // For hackathon, we can use a burn address or your deployer address
        const agentTreasury = "0x000000000000000000000000000000000000dEaD";

        const auth = await createAuth(signer, address, agentTreasury, amount, validAfter, validBefore, nonce);
        auths.push(auth);
      }

      // Send to Backend
      await axios.post(`${API_URL}/subscribe`, {
        address,
        auths,
        planId: `${days}_days_premium`
      });

      alert(`Successfully subscribed for ${days} days!`);
      setSubscriptionStatus('active');
      localStorage.setItem(`cwha_subscription_${address}`, 'active');
      setActiveTab('dashboard');

    } catch (err) {
      console.error("Subscription failed", err);
      alert("Failed to subscribe: " + err.message);
    } finally {
      setSubscribing(false);
    }
  };

  // Simulation State
  const [simulations, setSimulations] = useState({});

  const runSimulation = async (issue, index) => {
    setSimulations(prev => ({ ...prev, [index]: { loading: true } }));
    try {
      const res = await axios.post(`${API_URL}/simulate`, {
        token: issue.token,
        spender: issue.spender,
        owner: address
      });
      setSimulations(prev => ({ ...prev, [index]: { loading: false, result: res.data } }));
    } catch (err) {
      console.error("Simulation error", err);
      setSimulations(prev => ({ ...prev, [index]: { loading: false, error: "Failed to simulate" } }));
    }
  };

  // Guardian Mode Removed

  const toggleIssue = (index) => {
    const newSelected = new Set(selectedIssues);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
      runSimulation(scanResult.issues[index], index);
    }
    setSelectedIssues(newSelected);
  };

  const fixIssues = async () => {
    if (!scanResult || selectedIssues.size === 0) return;
    setProcessing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      // Loop through selected issues and revoke each
      // Note: In a real batch implementation, we'd use a Multicall or Revoker contract
      // For this demo, we loop txs (User has to sign each, but it's simpler to debug)
      const indices = Array.from(selectedIssues);

      for (const idx of indices) {
        const issue = scanResult.issues[idx];
        const tokenAddress = issue.token; // Address
        const spenderAddress = issue.spender;

        try {
          const tokenContract = new ethers.Contract(tokenAddress, IERC20_ABI, signer);
          console.log(`Revoking for ${tokenAddress} -> ${spenderAddress}...`);

          // REVOKE = Approve 0
          const tx = await tokenContract.approve(spenderAddress, 0);
          console.log("Revoke Tx sent:", tx.hash);
          await tx.wait();
          console.log("Revoke Confirmed!");
        } catch (txErr) {
          console.error("Failed to revoke specific issue:", issue, txErr);
          alert(`Failed to revoke ${issue.tokenSymbol}: ${txErr.message}`);
          throw txErr; // Stop loop if one fails
        }
      }

      alert("✅ All selected approvals revoked successfully!");

      // Refresh the scan to confirm they are gone
      scanWallet(address);
      setSelectedIssues(new Set());

    } catch (err) {
      console.error("Revocation process failed", err);
    } finally {
      setProcessing(false);
    }
  };

  const simulateRisk = async () => {
    if (!address) return;
    setProcessing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      // Token: devUSDC.e (Cronos Testnet)
      const tokenAddress = "0xc01efAaF7C5C61bEbFAeb358E1161b537b8bC0e0";
      // Spender: Our "Malicious" Target (matches scanner.ts whitelist)
      const spenderAddress = "0xd62991EA148F378B1d4D3e899940aF9895845757";

      const tokenContract = new ethers.Contract(tokenAddress, IERC20_ABI, signer);

      console.log("Simulating: Sending unlimited approval transaction...");
      const tx = await tokenContract.approve(spenderAddress, ethers.MaxUint256);
      console.log("Tx sent:", tx.hash);

      await tx.wait();
      console.log("Tx confirmed!");
      alert("⚠️ DANGER SIMULATED: Unlimited approval created on-chain!");

      scanWallet(address);
    } catch (err) {
      console.error("Simulation failed", err);
      alert("Simulation failed: " + err.message);
    } finally {
      setProcessing(false);
    }
  };

  const simulatePhishing = async () => {
    if (!address) return;
    setProcessing(true);
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();

      const tokenAddress = "0xc01efAaF7C5C61bEbFAeb358E1161b537b8bC0e0";
      // Real Phishing Proxy
      const spenderAddress = "0x8F4d729b35D4C2Eaca6A57E0c3e8De8645357F97";

      const tokenContract = new ethers.Contract(tokenAddress, IERC20_ABI, signer);

      console.log("Simulating: Sending phishing approval...");
      const tx = await tokenContract.approve(spenderAddress, 50000n);
      await tx.wait();
      alert("⚠️ PHISHING SIMULATED: Approved 50k tokens into Phishing Contract!");
      scanWallet(address);

    } catch (err) {
      console.error("Simulation failed", err);
      alert("Simulation failed: " + err.message);
    } finally {
      setProcessing(false);
    }
  };

  // Settings Handlers
  const handlePresetSelect = (key) => {
    setCurrentProfile(key);
    localStorage.setItem('cwha_profile', key);
    if (key !== 'CUSTOM') {
      const newSettings = { ...PRESETS[key] };
      setSettings(newSettings);
      localStorage.setItem('cwha_settings', JSON.stringify(newSettings));
    }
  };

  const handleSettingChange = (field, value) => {
    const newSettings = { ...settings, [field]: value };
    setSettings(newSettings);
    setCurrentProfile('CUSTOM');
    localStorage.setItem('cwha_profile', 'CUSTOM');
    localStorage.setItem('cwha_settings', JSON.stringify(newSettings));
  };

  const saveAndRescan = () => {
    setActiveTab('dashboard');
    if (address) {
      scanWallet(address, settings);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <div className="logo">
            <h2>🛡️ Cronos Guard</h2>

          </div>


        </div>

        <div className="wallet-controls" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          {address && activeTab === 'dashboard' && (
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="btn" onClick={simulateRisk} disabled={processing} style={{ backgroundColor: '#333' }}>
                ⚠️ Simulate Malicious
              </button>
              <button className="btn" onClick={simulatePhishing} disabled={processing} style={{ backgroundColor: '#581c1c' }}>
                🎣 Simulate Phishing
              </button>
            </div>
          )}
          {!address ? (
            <button className="btn" onClick={connectWallet}>Connect Wallet</button>
          ) : (
            <button className="btn" disabled style={{ backgroundColor: '#238636', opacity: 1, cursor: 'default' }}>
              {address.slice(0, 6)}...{address.slice(-4)}
            </button>
          )}
        </div>
      </header>

      {/* Navigation Tabs - GATED */}
      {address && (
        <div className="tabs">
          {subscriptionStatus === 'active' && (
            <>
              <button
                className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveTab('dashboard')}
              >
                Dashboard
              </button>
              <button
                className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                Risk Settings
              </button>
            </>
          )}
          <button
            className={`tab-btn ${activeTab === 'subscription' ? 'active' : ''}`}
            onClick={() => setActiveTab('subscription')}
          >
            Subscription (x402)
          </button>
        </div>
      )}

      <main>
        {!address && (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <h1>Secure Your Cronos Wallet</h1>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
              Scan for dangerous approvals and revoke them in one click.
            </p>
            <button className="btn" onClick={connectWallet} style={{ fontSize: '1.2rem' }}>
              Get Started
            </button>
          </div>
        )}

        {address && activeTab === 'dashboard' && (
          <div className="dashboard-view">
            {loading && (
              <div className="card" style={{ textAlign: 'center' }}>
                <p>Scanning wallet...</p>
              </div>
            )}

            {!loading && scanResult && (
              <div className="dashboard">
                <div className="content">
                  <div className="card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>Detected Issues ({scanResult.issues.length})</h3>
                      <span className="profile-badge">Profile: {currentProfile}</span>
                    </div>

                    {scanResult.issues.length === 0 ? (
                      <p style={{ color: 'var(--accent)' }}>No issues found! You are safe.</p>
                    ) : (
                      <div className="issue-list">
                        {scanResult.issues.map((issue, index) => (
                          <div key={index} className="issue-item">
                            <input
                              type="checkbox"
                              checked={selectedIssues.has(index)}
                              onChange={() => toggleIssue(index)}
                            />
                            <div className="issue-details">
                              <span className="issue-token">Token: {issue.tokenSymbol || issue.token}</span>
                              <span className="issue-spender">Spender: {issue.spender}</span>

                              {issue.factors && issue.factors.length > 0 && (
                                <div style={{ marginTop: '0.5rem', color: '#ff7b72', fontSize: '0.85rem' }}>
                                  ⚠️ {issue.factors[0]}
                                  {issue.factors.length > 1 && ` + ${issue.factors.length - 1} more`}
                                </div>
                              )}

                              {selectedIssues.has(index) && simulations[index] && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
                                  {simulations[index].loading ? (
                                    <span style={{ color: '#aaa' }}>🔄 Simulating...</span>
                                  ) : simulations[index].result?.success ? (
                                    <span style={{ color: '#4ade80' }}>
                                      ✅ Simulation Passed (Gas: {simulations[index].result.gasUsed})
                                    </span>
                                  ) : (
                                    <span style={{ color: '#ff7b72' }}>
                                      🛑 Simulation Failed: {simulations[index].error || simulations[index].result?.error}
                                    </span>
                                  )}
                                </div>
                              )}

                              <div style={{ marginTop: '0.25rem' }}>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginRight: '0.5rem' }}>
                                  Amount: {issue.amount}
                                </span>
                                <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                                  Age: {issue.age}
                                </span>
                              </div>
                            </div>
                            <div className={`risk-badge risk-${issue.riskLevel}`}>
                              {issue.riskLevel} Risk
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {scanResult.issues.length > 0 && (
                      <div className="actions">
                        <button
                          className="btn btn-danger"
                          onClick={fixIssues}
                          disabled={selectedIssues.size === 0 || processing}
                        >
                          {processing ? 'Revoking...' : `Revoke Selected (${selectedIssues.size})`}
                        </button>
                      </div>
                    )}
                  </div>

                  {scanResult.staticAnalysis && !scanResult.staticAnalysis.slitherAvailable && (
                    <div className="card">
                      <h3>Slither Analysis</h3>
                      <p style={{ color: 'var(--text-secondary)' }}>
                        Slither is not available on the backend, so static analysis findings are not shown.
                      </p>
                    </div>
                  )}

                  {scanResult.staticAnalysis?.slitherAvailable && (
                    <div className="card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <h3>Advanced Static Analysis</h3>
                        <span className="profile-badge">All approvals</span>
                      </div>

                      {scanResult.approvals && scanResult.approvals.length > 0 ? (
                        <div className="issue-list">
                          {scanResult.approvals.map((approval, index) => {
                            const slitherFindings = approval.slitherIssues || [];
                            const mythrilFindings = approval.mythrilIssues || [];
                            const allFindings = [...slitherFindings, ...mythrilFindings];

                            return (
                              <div key={`${approval.spender}-${index}`} className="issue-item">
                                <div className="issue-details">
                                  <span className="issue-token">Token: {approval.tokenSymbol || approval.token}</span>
                                  <span className="issue-spender">Spender: {approval.spender}</span>
                                  {allFindings.length === 0 ? (
                                    <div style={{ marginTop: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                      No Slither or Mythril findings.
                                    </div>
                                  ) : (
                                    <div style={{ marginTop: '0.5rem', color: '#ff7b72', fontSize: '0.85rem' }}>
                                      {slitherFindings.map((finding, findingIndex) => (
                                        <div key={`slither-${findingIndex}`}>
                                          [Slither] {finding.impact}: {finding.detector}
                                        </div>
                                      ))}
                                      {mythrilFindings.map((finding, findingIndex) => (
                                        <div key={`myth-${findingIndex}`}>
                                          [Mythril] {finding.impact}: {finding.detector}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div
                                  className={`risk-badge ${allFindings.length > 0 ? 'risk-HIGH' : ''}`}
                                  style={
                                    allFindings.length > 0
                                      ? undefined
                                      : { backgroundColor: 'rgba(56, 139, 253, 0.2)', color: '#58a6ff' }
                                  }
                                >
                                  {allFindings.length} Finding{allFindings.length === 1 ? '' : 's'}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p style={{ color: 'var(--text-secondary)' }}>No approvals available for Analysis.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {address && activeTab === 'settings' && (
          <div className="settings-view">
            <div className="settings-container">
              {['SECURE', 'STRICT', 'CUSTOM'].map(key => (
                <div
                  key={key}
                  className={`setting-card ${currentProfile === key ? 'active' : ''}`}
                  onClick={() => handlePresetSelect(key)}
                >
                  <div className="setting-header">
                    <div className="radio-circle"></div>
                    <div className="setting-info">
                      <h4>{PRESETS[key].label}</h4>
                      <p>{PRESETS[key].desc}</p>
                    </div>
                  </div>

                  {key === 'CUSTOM' && currentProfile === 'CUSTOM' && (
                    <div className="setting-content" onClick={(e) => e.stopPropagation()}>
                      <div className="form-group">
                        <label>
                          <input
                            type="checkbox"
                            checked={settings.flagUnverified}
                            onChange={(e) => handleSettingChange('flagUnverified', e.target.checked)}
                          />
                          Flag Unverified Contracts
                        </label>
                        <p className="help-text">Mark any spender code not verified on Explorer as risky.</p>
                      </div>

                      <div className="form-group">
                        <label>
                          <input
                            type="checkbox"
                            checked={settings.flagUnlimited}
                            onChange={(e) => handleSettingChange('flagUnlimited', e.target.checked)}
                          />
                          Flag Unlimited Approvals
                        </label>
                        <p className="help-text">Mark unlimited (uint256 max) allowances as risky.</p>
                      </div>

                      <div className="form-group">
                        <label style={{ marginBottom: '0.5rem', display: 'block' }}>
                          Minimum Contract Age (Days):
                          <input
                            type="number"
                            value={settings.minContractAgeDays}
                            onChange={(e) => handleSettingChange('minContractAgeDays', parseInt(e.target.value))}
                            style={{ padding: '0.5rem', marginLeft: '1rem', width: '80px', borderRadius: '4px', border: '1px solid #444', background: '#222', color: '#fff' }}
                          />
                        </label>
                        <p className="help-text" style={{ marginLeft: 0 }}>Approvals to contracts newer than this will be flagged as High Risk.</p>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="actions">
              <button className="btn" onClick={saveAndRescan}>Save & Rescan</button>
            </div>
          </div>
        )}

        {address && activeTab === 'subscription' && (
          <div className="card">
            <h2>🛡️ Subscription Security Agent</h2>
            <p className="description" style={{ color: '#ccc', marginBottom: '1.5rem' }}>
              Automate your security. The Agent scans your wallet daily and only charges you if it delivers a report.
              Powered by <b>Cronos x402 Facilitator</b> (Gasless Payments).
            </p>

            <div className="subscription-plans">
              <div style={{ padding: '2rem', border: '1px solid #333', borderRadius: '8px', marginBottom: '1rem', background: 'rgba(255,255,255,0.05)' }}>
                <h3>7 Day Access Pass</h3>
                <p style={{ color: '#aaa', marginBottom: '1.5rem', fontSize: '1.2rem' }}>1 USDC / Day</p>
                <ul style={{ textAlign: 'left', marginBottom: '2rem', color: '#ccc', listStyle: 'none', padding: 0 }}>
                  <li style={{ marginBottom: '0.5rem' }}>✅ Daily Deep Scans (Slither + Mythril)</li>
                  <li style={{ marginBottom: '0.5rem' }}>✅ Email Alerts (Simulated)</li>
                  <li style={{ marginBottom: '0.5rem' }}>✅ Gasless Daily Payments (x402)</li>
                </ul>
                <button
                  onClick={() => handleSubscribe(7)}
                  disabled={subscribing || subscriptionStatus === 'active'}
                  className="btn"
                  style={{ width: '100%', padding: '1rem', fontSize: '1.1rem', backgroundColor: subscriptionStatus === 'active' ? '#4ade80' : 'var(--primary)', color: subscriptionStatus === 'active' ? '#000' : '#fff' }}
                >
                  {subscribing ? "Signing 7 Auths..." : subscriptionStatus === 'active' ? "Subscription Active" : "Subscribe (7 USDC)"}
                </button>
              </div>
            </div>
          </div>

        )
        }
      </main >
    </div >
  );
}

export default App;
