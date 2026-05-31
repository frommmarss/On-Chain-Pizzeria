const hre = require("hardhat");

async function main() {
  console.log("Starting deployment...");
  
  const MasterChefNFT = await hre.ethers.getContractFactory("MasterChefNFT");
  const masterChefNFT = await MasterChefNFT.deploy();

  await masterChefNFT.waitForDeployment();

  const address = await masterChefNFT.getAddress();
  console.log("MasterChefNFT deployed to:", address);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
