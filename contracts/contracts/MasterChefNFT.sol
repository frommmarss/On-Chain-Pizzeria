// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract MasterChefNFT is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId;
    
    // Mapping to track if an address has already minted a Master Chef NFT
    mapping(address => bool) public hasMinted;

    event MasterChefMinted(address indexed player, uint256 tokenId);

    constructor() ERC721("MasterChef", "CHEF") Ownable(msg.sender) {}

    /**
     * @dev Mints a Master Chef NFT to the player.
     * In a production environment, this would have off-chain verification (e.g., signatures)
     * to prove the player actually won the game.
     * @param tokenURI The URI containing the NFT metadata.
     */
    function mintNFT(string memory tokenURI) public {
        require(!hasMinted[msg.sender], "Player has already minted the Master Chef NFT");
        
        uint256 tokenId = _nextTokenId++;
        _safeMint(msg.sender, tokenId);
        _setTokenURI(tokenId, tokenURI);
        
        hasMinted[msg.sender] = true;
        
        emit MasterChefMinted(msg.sender, tokenId);
    }
}
