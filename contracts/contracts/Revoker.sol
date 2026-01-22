pragma solidity ^0.8.0;

interface IERC20 {
    function approve(address spender, uint256 amount) external returns (bool);
}

contract Revoker {
    event Revoked(address indexed token, address indexed spender);
    
    function revokeERC20(address token, address spender) public {
        IERC20(token).approve(spender, 0);
        emit Revoked(token, spender);
    }
    
    function revokeMany(address[] calldata tokens, address[] calldata spenders) public {
        require(tokens.length == spenders.length, "Length mismatch");
        for (uint i = 0; i < tokens.length; i++) {
            revokeERC20(tokens[i], spenders[i]);
        }
    }
}
