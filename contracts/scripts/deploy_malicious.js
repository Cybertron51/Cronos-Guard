import hre from "hardhat";

async function main() {
    console.log("Deploying MaliciousSpender...");

    const MaliciousSpender = await hre.ethers.getContractFactory("MaliciousSpender");
    const spender = await MaliciousSpender.deploy();

    await spender.waitForDeployment();
    const address = await spender.getAddress();

    console.log("MaliciousSpender deployed to:", address);
    console.log("WARNING: This contract interacts with tokens. Verify it on Explorer so Slither can scan it.");
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
