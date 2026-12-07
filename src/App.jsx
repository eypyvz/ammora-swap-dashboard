
import { useState } from "react";
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  defineChain,
  parseEther,
  parseUnits,
  formatEther,
  formatUnits,
} from "viem";

import {
  AmmoraRouteClient,
  giwaSepoliaAutoRouteCatalog,
} from "@ammora-protocol/sdk";

const RPC_URL = "https://sepolia-rpc.giwa.io";
const EXPLORER = "https://sepolia-explorer.giwa.io";

const WETH = "0x4200000000000000000000000000000000000006";
const AIV4C = "0xc23220d34534ae3c8bbe231db911b7e662743b6e";
const TAMM = "0x10b3cc2fc981277ada576891cf649d0aba768b06";

const ALC_POOL = "0x2c4e147617ca14502c438a35a370680494e8bd7b";
const TAMM_POOL = "0x4fc91b90087288520a7bb4aa7ab5441bb4e9c496";
const NATIVE_SWAP_ROUTER = "0x4fc91b90087288520a7bb4aa7ab5441bb4e9c496";
const NATIVE_SWAP_POOL = "0x1ef92a6a9bb4bbed2b385dd5e688f88e7965bcf8";

const TOKENS = {
  tAMM: {
    symbol: "tAMM",
    address: TAMM,
    decimals: 6,
  },
  AIV4C: {
    symbol: "AIV4C",
    address: AIV4C,
    decimals: 9,
  },
};

const giwa = defineChain({
  id: 91342,
  name: "GIWA Sepolia",
  nativeCurrency: {
    name: "Ether",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: {
    default: { http: [RPC_URL] },
  },
  blockExplorers: {
    default: {
      name: "GIWA Explorer",
      url: EXPLORER,
    },
  },
  testnet: true,
});

const publicClient = createPublicClient({
  chain: giwa,
  transport: http(RPC_URL),
});

const erc20Abi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
];

const poolQuoteAbi = [
  {
    type: "function",
    name: "quoteExactIn",
    stateMutability: "view",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
  },
];
const nativeSwapAbi = [
  {
    type: "function",
    name: "swapPoolExactInNative",
    stateMutability: "payable",
    inputs: [
      { name: "pool", type: "address" },
      { name: "minAmountOut", type: "uint256" },
      { name: "recipient", type: "address" },
      { name: "deadline", type: "uint256" },
      { name: "referrer", type: "address" },
    ],
    outputs: [],
  },
];
const wethAbi = [
  ...erc20Abi,
  {
    type: "function",
    name: "deposit",
    stateMutability: "payable",
    inputs: [],
    outputs: [],
  },
];

function getWalletProvider() {
  if (!window.ethereum) return null;

  if (window.ethereum.providers?.length) {
    return (
      window.ethereum.providers.find((provider) => provider.isRabby) ||
      window.ethereum.providers[0]
    );
  }

  return window.ethereum;
}

function App() {
  const [amount, setAmount] = useState("0.000001");
  const [selectedToken, setSelectedToken] = useState("tAMM");

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const [account, setAccount] = useState("");

  const [ethBalance, setEthBalance] = useState("0");
  const [wethBalance, setWethBalance] = useState("0");
  const [tammBalance, setTammBalance] = useState("0");
  const [aiv4cBalance, setAiv4cBalance] = useState("0");

  const [nativeSwapAmount, setNativeSwapAmount] = useState("0.001");
  const [nativeSwapQuote, setNativeSwapQuote] = useState(null);
  const [nativeSwapLoading, setNativeSwapLoading] = useState(false);
  const [nativeSwapError, setNativeSwapError] = useState("");
  const [wrapAmount, setWrapAmount] = useState("0.01");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");

  async function ensureGiwaNetwork(provider) {
    const chainId = await provider.request({
      method: "eth_chainId",
    });

    if (Number(chainId) === 91342) return;

    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x164ce" }],
      });
    } catch (error) {
      if (error.code !== 4902) throw error;

      await provider.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0x164ce",
            chainName: "GIWA Sepolia",
            nativeCurrency: {
              name: "Ether",
              symbol: "ETH",
              decimals: 18,
            },
            rpcUrls: [RPC_URL],
            blockExplorerUrls: [EXPLORER],
          },
        ],
      });
    }
  }

  async function refreshBalances(address) {
    try {
      const eth = await publicClient.getBalance({ address });
      setEthBalance(Number(formatEther(eth)).toFixed(6));
    } catch (error) {
      console.error("ETH balance error:", error);
      setEthBalance("Error");
    }

    try {
      const weth = await publicClient.readContract({
        address: WETH,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address],
      });

      setWethBalance(Number(formatUnits(weth, 18)).toFixed(6));
    } catch (error) {
      console.error("WETH balance error:", error);
      setWethBalance("Error");
    }

    try {
      const tamm = await publicClient.readContract({
        address: TAMM,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address],
      });

      setTammBalance(Number(formatUnits(tamm, 6)).toFixed(6));
    } catch (error) {
      console.error("tAMM balance error:", error);

      const errorMessage =
        error.shortMessage ||
        error.details ||
        error.message ||
        String(error);

      setTammBalance(`ERROR: ${errorMessage}`);
    }

    try {
      const aiv4c = await publicClient.readContract({
        address: AIV4C,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address],
      });

      setAiv4cBalance(Number(formatUnits(aiv4c, 9)).toFixed(6));
    } catch (error) {
      console.error("AIV4C balance error:", error);
      setAiv4cBalance("Error");
    }
  }

  async function connectWallet() {
    try {
      setLoading(true);
      setStatus("Connecting wallet...");

      const provider = getWalletProvider();

      if (!provider) {
        throw new Error("Rabby wallet not found. Please unlock Rabby.");
      }

      const accounts = await provider.request({
        method: "eth_requestAccounts",
      });

      if (!accounts.length) {
        throw new Error("No wallet account was returned.");
      }

      await ensureGiwaNetwork(provider);

      const address = accounts[0].toLowerCase();

      setAccount(address);
      setStatus("Wallet connected. Loading balances...");

      await refreshBalances(address);

      setStatus("Wallet connected successfully.");
    } catch (error) {
      console.error("Wallet connection error:", error);
      setStatus(
        error.shortMessage || error.message || "Wallet connection failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function getQuote() {
    try {
      setQuoteLoading(true);
      setQuoteError("");
      setQuote(null);

      if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
        throw new Error("Enter a valid WETH amount.");
      }

      const token = TOKENS[selectedToken];
      const amountIn = parseUnits(amount, 18);

      if (amountIn <= 0n) {
        throw new Error("Amount is too small.");
      }

      setQuoteError("Reading GIWA network and requesting quote...");

      const blockNumber = await publicClient.getBlockNumber();

      const routeClient = await AmmoraRouteClient.create({
        client: publicClient,
        routeCatalog: giwaSepoliaAutoRouteCatalog,
        verificationBlock: blockNumber,
        aggregationPools: [
          {
            model: "dbc",
            pool: ALC_POOL,
            baseToken: AIV4C,
            quoteToken: WETH,
          },
        ],
        pools: [
          {
            model: "compounding",
            pool: TAMM_POOL,
            baseToken: TAMM,
            quoteToken: WETH,
          },
        ],
      });

      const result = await routeClient.quoteExactIn({
        tokenIn: WETH,
        tokenOut: token.address,
        amountIn,
        slippageBps: 50,
      });

      setQuote(result);
      setQuoteError("");
    } catch (error) {
      console.error("Quote error:", error);
      setQuoteError(
        error.shortMessage ||
          error.message ||
          "Unable to get a quote. Please try again."
      );
    } finally {
      setQuoteLoading(false);
    }
  }

  async function getNativeSwapQuote() {
    try {
      setNativeSwapLoading(true);
      setNativeSwapError("");
      setNativeSwapQuote(null);

      if (
        !nativeSwapAmount ||
        !Number.isFinite(Number(nativeSwapAmount)) ||
        Number(nativeSwapAmount) <= 0
      ) {
        throw new Error("Enter a valid ETH amount.");
      }

      const amountIn = parseEther(nativeSwapAmount);

      const amountOut = await publicClient.readContract({
        address: NATIVE_SWAP_POOL,
        abi: poolQuoteAbi,
        functionName: "quoteExactIn",
        args: [WETH, amountIn],
      });

      if (amountOut <= 0n) {
        throw new Error("The pool returned a zero quote.");
      }

      const minimumAmountOut = (amountOut * 9950n) / 10000n;

      setNativeSwapQuote({
        amountIn,
        amountOut,
        minimumAmountOut,
      });
    } catch (error) {
      console.error("Native swap quote error:", error);
      setNativeSwapError(
        error.shortMessage ||
          error.message ||
          "Unable to get a native ETH quote."
      );
    } finally {
      setNativeSwapLoading(false);
    }
  }
  async function swapNativeEth() {
    try {
      if (!account) {
        throw new Error("Please connect your wallet first.");
      }

      if (!nativeSwapQuote) {
        throw new Error("Please get a quote first.");
      }

      const provider = getWalletProvider();
      if (!provider) {
        throw new Error("Rabby wallet not found.");
      }

      setNativeSwapLoading(true);
      setNativeSwapError("");
      setStatus("Preparing native ETH swap...");

      await ensureGiwaNetwork(provider);

      const amountWei = parseEther(nativeSwapAmount);
      const currentBalance = await publicClient.getBalance({
        address: account,
      });

      if (currentBalance < amountWei + parseEther("0.002")) {
        throw new Error("Insufficient ETH balance for swap and gas.");
      }

      const walletClient = createWalletClient({
        account,
        chain: giwa,
        transport: custom(provider),
      });

      const deadline = BigInt(Math.floor(Date.now() / 1000) + 600);

      const { request } = await publicClient.simulateContract({
        account,
        address: NATIVE_SWAP_ROUTER,
        abi: nativeSwapAbi,
        functionName: "swapPoolExactInNative",
        args: [
          NATIVE_SWAP_POOL,
          nativeSwapQuote.minimumAmountOut,
          account,
          deadline,
          "0x0000000000000000000000000000000000000000",
        ],
        value: amountWei,
      });

      setStatus("Waiting for Rabby wallet confirmation...");

      const hash = await walletClient.writeContract(request);

      setStatus("Transaction submitted. Waiting for confirmation...");

      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      if (receipt.status !== "success") {
        throw new Error("Native ETH swap transaction failed.");
      }

      await refreshBalances(account);
      setNativeSwapQuote(null);
      setStatus("Native ETH to tAMM swap completed successfully.");
    } catch (error) {
      console.error("Native swap error:", error);
      setNativeSwapError(
        error.shortMessage ||
          error.message ||
          "Native ETH swap failed."
      );
      setStatus("Native ETH swap failed.");
    } finally {
      setNativeSwapLoading(false);
    }
  }
  async function wrapEth() {
    try {
      if (!account) {
        throw new Error("Please connect your wallet first.");
      }

      if (!wrapAmount || Number(wrapAmount) <= 0) {
        throw new Error("Enter a valid ETH amount.");
      }

      const provider = getWalletProvider();

      if (!provider) {
        throw new Error("Rabby wallet not found.");
      }

      setLoading(true);
      setStatus("Checking network and balance...");

      await ensureGiwaNetwork(provider);

      const amountWei = parseEther(wrapAmount);

      const currentBalance = await publicClient.getBalance({
        address: account,
      });

      if (currentBalance < amountWei + parseEther("0.002")) {
        throw new Error("Insufficient ETH. Keep at least 0.002 ETH for gas.");
      }

      const walletClient = createWalletClient({
        account,
        chain: giwa,
        transport: custom(provider),
      });

      setStatus("Please confirm the Wrap transaction in Rabby...");

      const hash = await walletClient.writeContract({
        account,
        address: WETH,
        abi: wethAbi,
        functionName: "deposit",
        value: amountWei,
      });

      setStatus("Transaction submitted. Waiting for confirmation...");

      await publicClient.waitForTransactionReceipt({ hash });
      await refreshBalances(account);

      setStatus(`Wrap successful! Transaction: ${hash}`);
    } catch (error) {
      console.error("Wrap error:", error);
      setStatus(
        error.shortMessage || error.message || "Wrap transaction failed."
      );
    } finally {
      setLoading(false);
    }
  }

  const selectedTokenInfo = TOKENS[selectedToken];

  return (
    <div className="app">
      <style>{`
        * { box-sizing: border-box; }

        body {
          margin: 0;
          background: #090b12;
          color: #f4f5fa;
          font-family: Arial, sans-serif;
        }

        .app {
          min-height: 100vh;
          background: radial-gradient(circle at 50% 0%, #202044 0%, #0b0d16 48%, #090b12 100%);
        }

        .navbar {
          min-height: 76px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 7%;
          border-bottom: 1px solid #25283a;
          gap: 12px;
        }

        .brand {
          font-size: 25px;
          font-weight: 800;
          letter-spacing: 1px;
        }

        .brand span { color: #a78bfa; }

        .network {
          color: #aeb3c7;
          font-size: 13px;
          border: 1px solid #353950;
          padding: 10px 14px;
          border-radius: 20px;
        }

        .connect {
          background: #8b5cf6;
          color: white;
          border: 0;
          padding: 12px 20px;
          border-radius: 12px;
          font-weight: bold;
          cursor: pointer;
        }

        .main {
          max-width: 1080px;
          margin: 65px auto;
          padding: 0 20px;
          display: grid;
          grid-template-columns: 1fr 420px;
          gap: 55px;
          align-items: center;
        }

        .intro h1 {
          font-size: 48px;
          line-height: 1.12;
          margin: 15px 0;
        }

        .intro h1 span { color: #a78bfa; }

        .intro p {
          color: #9da3b8;
          line-height: 1.8;
          max-width: 470px;
        }

        .tag {
          color: #a78bfa;
          font-size: 12px;
          letter-spacing: 2px;
          font-weight: bold;
        }

        .stats {
          display: flex;
          gap: 30px;
          margin-top: 40px;
        }

        .stat strong {
          display: block;
          font-size: 20px;
        }

        .stat small { color: #858ba1; }

        .right-column {
          display: grid;
          gap: 18px;
        }

        .swap-card {
          background: #151827;
          border: 1px solid #30344a;
          border-radius: 22px;
          padding: 25px;
          box-shadow: 0 20px 70px #0008;
        }

        .card-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
          gap: 10px;
        }

        .card-head h2 {
          font-size: 20px;
          margin: 0;
        }

        .badge {
          font-size: 11px;
          color: #86efac;
          background: #153326;
          padding: 7px 10px;
          border-radius: 20px;
        }

        .field {
          background: #0e1120;
          border: 1px solid #30354b;
          border-radius: 15px;
          padding: 16px;
          margin-bottom: 12px;
        }

        .field-label {
          color: #8990a7;
          font-size: 12px;
          display: flex;
          justify-content: space-between;
          margin-bottom: 12px;
          gap: 10px;
        }

        .field-row {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .field input {
          min-width: 0;
          width: 100%;
          background: transparent;
          border: 0;
          outline: 0;
          color: white;
          font-size: 23px;
        }

        .token {
          background: #292d43;
          color: white;
          border-radius: 10px;
          padding: 10px 14px;
          font-weight: bold;
          white-space: nowrap;
        }

        .token-select {
          background: #292d43;
          color: white;
          border: 1px solid #444963;
          border-radius: 10px;
          padding: 10px;
          font-weight: bold;
          cursor: pointer;
        }

        .switch {
          display: block;
          margin: -4px auto 8px;
          border: 1px solid #44415e;
          background: #29213f;
          color: #c4b5fd;
          border-radius: 50%;
          width: 34px;
          height: 34px;
          font-size: 18px;
          text-align: center;
          line-height: 32px;
        }

        .quote-button, .wrap-button {
          width: 100%;
          border: 0;
          border-radius: 13px;
          padding: 16px;
          background: linear-gradient(100deg,#7c3aed,#a78bfa);
          color: white;
          font-size: 15px;
          font-weight: bold;
          cursor: pointer;
        }

        .quote-button:disabled,
        .wrap-button:disabled,
        .connect:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .quote-result, .balance-box {
          background: #0e1120;
          border: 1px solid #30354b;
          border-radius: 14px;
          padding: 14px;
          margin-top: 15px;
        }

        .result-main {
          text-align: center;
          padding: 15px 5px;
        }

        .result-main strong {
          display: block;
          color: #86efac;
          font-size: 25px;
          overflow-wrap: anywhere;
        }

        .result-main small { color: #9299af; }

        .balance-row {
          display: flex;
          justify-content: space-between;
          color: #aeb3c7;
          font-size: 13px;
          padding: 7px 0;
          gap: 10px;
        }

        .balance-row strong {
          color: #fff;
          overflow-wrap: anywhere;
          text-align: right;
        }

        .quote-error, .status {
          overflow-wrap: anywhere;
          color: #c4b5fd;
          background: #211d36;
          border: 1px solid #40345e;
          border-radius: 12px;
          padding: 12px;
          font-size: 12px;
          line-height: 1.6;
          margin-top: 14px;
        }

        .wrap-input {
          width: 100%;
          padding: 15px;
          background: #0e1120;
          border: 1px solid #30354b;
          border-radius: 13px;
          color: white;
          font-size: 22px;
          outline: none;
          margin-bottom: 12px;
        }

        .notice {
          color: #9299af;
          font-size: 11px;
          line-height: 1.6;
          margin-top: 15px;
          text-align: center;
        }

        .wallet-address {
          color: #9da3b8;
          font-size: 11px;
          overflow-wrap: anywhere;
          margin-top: 10px;
        }

        .explorer-link {
          color: #c4b5fd;
          text-decoration: underline;
        }

        .footer {
          text-align: center;
          color: #666d83;
          font-size: 12px;
          padding: 25px;
          border-top: 1px solid #24283a;
        }

        @media(max-width: 760px) {
          .main {
            grid-template-columns: 1fr;
            margin: 35px auto;
            gap: 35px;
          }

          .intro h1 { font-size: 38px; }

          .navbar {
            padding: 12px 18px;
            flex-wrap: wrap;
          }

          .network { display: none; }
        }
      `}</style>

      <header className="navbar">
        <div className="brand">AMMORA<span>.</span></div>
        <div className="network">GIWA SEPOLIA TESTNET</div>

        <button
          className="connect"
          onClick={connectWallet}
          disabled={loading}
        >
          {account
            ? `${account.slice(0, 6)}...${account.slice(-4)}`
            : "Connect Rabby"}
        </button>
      </header>

      <main className="main">
        <section className="intro">
          <div className="tag">GIWA ECOSYSTEM Â· DEFI</div>
          <h1>
            Swap tokens.
            <br />
            <span>Explore liquidity.</span>
          </h1>

          <p>
            Explore real-time token quotes powered by Ammora Protocol
            on GIWA Sepolia.
          </p>

          <div className="stats">
            <div className="stat">
              <strong>GIWA</strong>
              <small>Network</small>
            </div>
            <div className="stat">
              <strong>AMMORA</strong>
              <small>Route engine</small>
            </div>
            <div className="stat">
              <strong>TESTNET</strong>
              <small>Development mode</small>
            </div>
          </div>
        </section>

        <div className="right-column">
          <section className="swap-card">
            <div className="card-head">
              <h2>Token Swap</h2>
              <span className="badge">LIVE QUOTE</span>
            </div>

            <div className="field">
              <div className="field-label">
                <span>You pay</span>
                <span>WETH</span>
              </div>

              <div className="field-row">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setQuote(null);
                    setQuoteError("");
                  }}
                  placeholder="0.000001"
                />
                <span className="token">WETH</span>
              </div>
            </div>

            <div className="switch">â†“</div>

            <div className="field">
              <div className="field-label">
                <span>You receive</span>
                <span>Select token</span>
              </div>

              <div className="field-row">
                <input
                  readOnly
                  value={
                    quote
                      ? formatUnits(
                          quote.expectedAmountOut,
                          selectedTokenInfo.decimals
                        )
                      : "Get a quote"
                  }
                />

                <select
                  className="token-select"
                  value={selectedToken}
                  onChange={(event) => {
                    setSelectedToken(event.target.value);
                    setQuote(null);
                    setQuoteError("");
                  }}
                >
                  <option value="tAMM">tAMM</option>
                  <option value="AIV4C">AIV4C</option>
                </select>
              </div>
            </div>

            <button
              className="quote-button"
              onClick={getQuote}
              disabled={quoteLoading}
            >
              {quoteLoading ? "Getting quote..." : "Get real quote"}
            </button>

            {quoteError && (
              <div className="quote-error">{quoteError}</div>
            )}

            {quote && (
              <div className="quote-result">
                <div className="result-main">
                  <strong>
                    {formatUnits(
                      quote.expectedAmountOut,
                      selectedTokenInfo.decimals
                    )}
                  </strong>
                  <small>Expected {selectedToken} output</small>
                </div>

                <div className="balance-row">
                  <span>Minimum received</span>
                  <strong>
                    {formatUnits(
                      quote.minimumAmountOut,
                      selectedTokenInfo.decimals
                    )}{" "}
                    {selectedToken}
                  </strong>
                </div>

                <div className="balance-row">
                  <span>Provider</span>
                  <strong>{quote.providerId}</strong>
                </div>

                <div className="balance-row">
                  <span>Quote block</span>
                  <strong>{quote.quoteBlockNumber.toString()}</strong>
                </div>

                <div className="balance-row">
                  <span>Route</span>
                  <strong>
                    {quote.hops.map((hop) => hop.model).join(" â†’ ")}
                  </strong>
                </div>

                <div className="balance-row">
                  <span>Slippage</span>
                  <strong>0.50%</strong>
                </div>

                <div className="balance-row">
                  <span>Router</span>
                  <strong>{quote.router || "Not available"}</strong>
                </div>

                <div className="notice">
                  This is a read-only quote. No swap transaction has been sent.
                </div>
              </div>
            )}

            <div className="notice">
              Live route quotes from Ammora Protocol.
              Swap execution is not enabled.
            </div>
          </section>

          <section className="swap-card">
            <div className="card-head">
              <h2>Wallet Balances</h2>
              <span className="badge">GIWA</span>
            </div>

            <div className="balance-box">
              <div className="balance-row">
                <span>ETH</span>
                <strong>
                  {account ? `${ethBalance} ETH` : "Connect wallet"}
                </strong>
              </div>

              <div className="balance-row">
                <span>WETH</span>
                <strong>
                  {account ? `${wethBalance} WETH` : "Connect wallet"}
                </strong>
              </div>

              <div className="balance-row">
                <span>tAMM</span>
                <strong>
                  {account ? `${tammBalance} tAMM` : "Connect wallet"}
                </strong>
              </div>

              <div className="balance-row">
                <span>AIV4C</span>
                <strong>
                  {account ? `${aiv4cBalance} AIV4C` : "Connect wallet"}
                </strong>
              </div>
            </div>

            <div className="notice">
              tAMM contract:{" "}
              <a
                className="explorer-link"
                href={`${EXPLORER}/address/${TAMM}`}
                target="_blank"
                rel="noreferrer"
              >
                View on GIWA Explorer
              </a>
            </div>

            {account && (
              <div className="wallet-address">
                Connected: {account}
              </div>
            )}

            <button
              className="quote-button"
              style={{ marginTop: 14 }}
              onClick={() => refreshBalances(account)}
              disabled={!account || loading}
            >
              Refresh balances
            </button>
          </section>

          <section className="swap-card">
            <div className="card-head">
              <h2>Native ETH to tAMM</h2>
              <span className="badge">GIWA</span>
            </div>

            <div className="field-label">
              <span>Amount to swap</span>
              <span>ETH → tAMM</span>
            </div>

            <input
              className="wrap-input"
              type="number"
              min="0"
              step="0.001"
              value={nativeSwapAmount}
              onChange={(event) => {
                setNativeSwapAmount(event.target.value);
                setNativeSwapQuote(null);
                setNativeSwapError("");
              }}
              placeholder="0.001"
            />

            <button
              className="quote-button"
              onClick={getNativeSwapQuote}
              disabled={nativeSwapLoading || !account}
            >
              {nativeSwapLoading ? "Please wait..." : "Get Quote"}
            </button>

            {nativeSwapQuote && (
              <div className="balance-box">
                <div className="balance-row">
                  <span>Estimated tAMM</span>
                  <strong>{formatUnits(nativeSwapQuote.amountOut, 6)} tAMM</strong>
                </div>
                <div className="balance-row">
                  <span>Minimum received</span>
                  <strong>{formatUnits(nativeSwapQuote.minimumAmountOut, 6)} tAMM</strong>
                </div>
              </div>
            )}

            {nativeSwapError && (
              <div className="notice">{nativeSwapError}</div>
            )}

            <button
              className="wrap-button"
              onClick={swapNativeEth}
              disabled={nativeSwapLoading || !account || !nativeSwapQuote}
            >
              {nativeSwapLoading ? "Please wait..." : "Swap ETH"}
            </button>

            <div className="notice">
              Native ETH is sent directly to the Ammora router.
              Rabby will ask you to confirm the transaction.
            </div>
          </section>
          <section className="swap-card">
            <div className="card-head">
              <h2>Wrap ETH</h2>
              <span className="badge">WETH</span>
            </div>

            <div className="field-label">
              <span>Amount to wrap</span>
              <span>ETH â†’ WETH</span>
            </div>

            <input
              className="wrap-input"
              type="number"
              min="0"
              step="0.001"
              value={wrapAmount}
              onChange={(event) => setWrapAmount(event.target.value)}
              placeholder="0.01"
            />

            <button
              className="wrap-button"
              onClick={wrapEth}
              disabled={loading || !account}
            >
              {loading ? "Please wait..." : "Wrap ETH"}
            </button>

            {status && <div className="status">{status}</div>}

            <div className="notice">
              Wrapping sends ETH to the WETH contract on GIWA Sepolia.
              Rabby will ask you to confirm the transaction.
            </div>
          </section>
        </div>
      </main>

      <footer className="footer">
        AMMORA SWAP DASHBOARD Â· BUILT FOR GIWA SEPOLIA
      </footer>
    </div>
  );
}

export default App;








