
import hre from "hardhat";

async function main() {
    const Revoker = await hre.ethers.getContractFactory("Revoker");
    const revoker = await Revoker.deploy();

    await revoker.waitForDeployment();

    console.log("Revoker contract deployed to:", await revoker.getAddress());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
