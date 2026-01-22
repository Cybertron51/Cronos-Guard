import { expect } from "chai";
import hre from "hardhat";
const { ethers } = hre;

describe("Revoker", function () {
    let revoker;
    let mockToken;
    let owner, spender;

    beforeEach(async function () {
        [owner, spender] = await ethers.getSigners();

        const MockERC20Factory = await ethers.getContractFactory("MockERC20");
        mockToken = await MockERC20Factory.deploy("Mock Token", "MCK", ethers.parseEther("1000"));

        const RevokerFactory = await ethers.getContractFactory("Revoker");
        revoker = await RevokerFactory.deploy();
    });

    it("Demonstrate that Revoker contract adjusts ITS OWN allowance, not the user's", async function () {
        const amount = ethers.parseEther("100");
        // User approves Spender directly first (what we want to revoke)
        await mockToken.connect(owner).approve(spender.address, amount);
        expect(await mockToken.allowance(owner.address, spender.address)).to.equal(amount);

        // User calls Revoker to revoke
        // This calls `token.approve(spender, 0)` but `msg.sender` is the Revoker contract.
        await revoker.connect(owner).revokeERC20(await mockToken.getAddress(), spender.address);

        // CHECK: User's allowance should still be 100 (Unchanged) because Revoker revoked ITS OWN allowance.
        expect(await mockToken.allowance(owner.address, spender.address)).to.equal(amount);

        // CHECK: Revoker's allowance should be 0 (it was 0 anyway).
        expect(await mockToken.allowance(await revoker.getAddress(), spender.address)).to.equal(0);
    });
});
