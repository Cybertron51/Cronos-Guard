const hre = require("hardhat");

async function main() {
    console.log("Deploying PhishingProxy to Cronos Testnet...");

    const PhishingProxy = await hre.ethers.getContractFactory("PhishingProxy");
    const contract = await PhishingProxy.deploy();

    await contract.waitForDeployment();

    console.log("PhishingProxy deployed to:", contract.target);
    console.log("Name:", await contract.name());
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
