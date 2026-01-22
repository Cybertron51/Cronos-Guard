import "@nomicfoundation/hardhat-toolbox";
import dotenv from "dotenv";

dotenv.config();

/** @type import('hardhat/config').HardhatUserConfig */
export default {
    solidity: "0.8.28",
    networks: {
        cronosTestnet: {
            url: process.env.CRONOS_TESTNET_RPC || "https://evm-t3.cronos.org",
            accounts: process.env.TESTNET_PRIVATE_KEY ? [process.env.TESTNET_PRIVATE_KEY] : [],
        }
    }
};
