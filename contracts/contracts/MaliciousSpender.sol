// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * @title MaliciousSpender
 * @dev This contract is INTENTIONALLY VULNERABLE.
 * It is used to test the capabilities of the Wallet Security Agent (Slither/Mythril).
 * DO NOT USE IN PRODUCTION.
 */
interface IERC20 {
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
}

contract MaliciousSpender {
    address public owner;
    mapping(address => uint256) public balances;

    constructor() {
        owner = msg.sender;
    }

    // Vulnerability 1: Arbitrary Transfer (The "Backdoor")
    // Use this to drain funds from anyone who approved this contract
    // Slither should detect: arbitrary-send-erc20
    function drain(address token, address from, address to, uint256 amount) external {
        require(msg.sender == owner, "Only owner");
        IERC20(token).transferFrom(from, to, amount);
    }

    // Vulnerability 2: Reentrancy (Classic)
    // Slither should detect: reentrancy-eth
    function deposit() public payable {
        balances[msg.sender] += msg.value;
    }

    function withdraw() public {
        uint256 bal = balances[msg.sender];
        require(bal > 0);

        (bool sent, ) = msg.sender.call{value: bal}("");
        require(sent, "Failed to send Ether");

        balances[msg.sender] = 0;
    }

    // Vulnerability 3: Unchecked Low Level Call
    // Slither should detect: unchecked-lowlevel
    function unsafeCall(address target, bytes memory data) external {
        // We perform a call but don't check return value properly in a way that matters for state
        target.call(data); 
    }
}
