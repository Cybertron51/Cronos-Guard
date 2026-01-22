// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title PhishingProxy
 * @dev A contract that pretends to be a legitimate proxy but offers no functionality.
 * Used for demo purposes to simulate a phishing contract that users might accidentally approve.
 */
contract PhishingProxy {
    string public constant name = "EarnYieldV2"; // Deceptive name
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    // Function that looks like it accepts tokens but does nothing useful
    function deposit() external payable {
        // Trap funds
    }

    // Typical phishing function signature
    function clamRewards() external {
        // Misspelled "Claim"
    }
}
