
// EIP-712 Domain Separator construction
const getDomain = (chainId, verifyingContract) => ({
    name: "Bridged USDC (Stargate)", // Check exact name on Cronos Testnet for devUSDC.e
    version: "1",
    chainId: chainId,
    verifyingContract: verifyingContract,
});

// EIP-3009 transferWithAuthorization Type
const EIP3009_TYPES = {
    TransferWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
    ],
};

export const createAuth = async (signer, from, to, value, validAfter, validBefore, nonce) => {
    const chainId = (await signer.provider.getNetwork()).chainId;
    // devUSDC.e on Cronos Testnet
    const usdcAddress = "0xc01efAaF7C5C61bEbFAeb358E1161b537b8bC0e0";

    const domain = getDomain(Number(chainId), usdcAddress);

    const message = {
        from,
        to,
        value: value.toString(),
        validAfter: validAfter.toString(),
        validBefore: validBefore.toString(),
        nonce,
    };

    const signature = await signer.signTypedData(domain, EIP3009_TYPES, message);
    const { r, s, v } = splitSignature(signature);

    return {
        ...message,
        v, r, s,
        signature,
        chainId: Number(chainId),
        usdcAddress
    };
};

function splitSignature(signature) {
    // Ethers v6 might differ, but this is standard hex parsing
    const r = '0x' + signature.slice(2, 66);
    const s = '0x' + signature.slice(66, 130);
    const v = parseInt(signature.slice(130, 132), 16);
    return { r, s, v };
}
