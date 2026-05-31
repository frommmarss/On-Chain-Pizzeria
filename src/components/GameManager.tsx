"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChefHat, Timer, Pizza, Trophy, CheckCircle2, XCircle } from 'lucide-react';
import { ethers, Eip1193Provider } from 'ethers';

declare global {
  interface Window {
    ethereum?: any;
  }
}

const INGREDIENTS = {
  crusts: ['Thick Crust', 'Thin Crust'],
  toppings: ['Mozzarella', 'Pepperoni', 'Veggies', 'Sesame'],
  sauces: ['Garlic', 'Samuray', 'Sweet Chili']
};

const WIN_STREAK_REQUIRED = 3;
const TIME_LIMIT = 15;

type Order = {
  crust: string;
  toppings: string[];
  sauces: string[];
};

// Replace with your actual contract address after deployment
const CONTRACT_ADDRESS = "0xa2c4667C6A76D78ef9bFa31fBEEB6052c5fC5DB3";
const CONTRACT_ABI = [
  "function mintNFT(string memory tokenURI) public",
  "function hasMinted(address owner) public view returns (bool)"
];

export default function GameManager() {
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'won' | 'lost'>('idle');
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [playerSelection, setPlayerSelection] = useState<Order>({ crust: '', toppings: [], sauces: [] });
  const [timeLeft, setTimeLeft] = useState(TIME_LIMIT);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  
  // Web3 State
  const [account, setAccount] = useState<string | null>(null);
  const [isMinting, setIsMinting] = useState(false);
  const [mintSuccess, setMintSuccess] = useState(false);

  const generateOrder = useCallback(() => {
    const randomCrust = INGREDIENTS.crusts[Math.floor(Math.random() * INGREDIENTS.crusts.length)];
    
    // Pick 1 to 3 toppings randomly
    const numToppings = Math.floor(Math.random() * 3) + 1;
    const shuffledToppings = [...INGREDIENTS.toppings].sort(() => 0.5 - Math.random());
    const randomToppings = shuffledToppings.slice(0, numToppings);
    
    // Pick 0 to 2 sauces
    const numSauces = Math.floor(Math.random() * 3);
    const shuffledSauces = [...INGREDIENTS.sauces].sort(() => 0.5 - Math.random());
    const randomSauces = shuffledSauces.slice(0, numSauces);

    setCurrentOrder({ crust: randomCrust, toppings: randomToppings, sauces: randomSauces });
    setPlayerSelection({ crust: '', toppings: [], sauces: [] });
    setTimeLeft(TIME_LIMIT);
  }, []);

  const startGame = () => {
    setStreak(0);
    setGameState('playing');
    setFeedback(null);
    setMintSuccess(false);
    generateOrder();
  };

  useEffect(() => {
    if (gameState !== 'playing') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleGameOver();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState, currentOrder]);

  const handleGameOver = () => {
    setGameState('lost');
    setFeedback('incorrect');
  };

  const toggleSelection = (category: keyof Order, item: string) => {
    if (gameState !== 'playing') return;

    setPlayerSelection((prev) => {
      if (category === 'crust') {
        return { ...prev, crust: prev.crust === item ? '' : item };
      }
      
      const currentList = prev[category] as string[];
      if (currentList.includes(item)) {
        return { ...prev, [category]: currentList.filter(i => i !== item) };
      } else {
        return { ...prev, [category]: [...currentList, item] };
      }
    });
  };

  const serveOrder = () => {
    if (!currentOrder) return;

    // Validation
    const isCrustCorrect = currentOrder.crust === playerSelection.crust;
    const isToppingsCorrect = 
      currentOrder.toppings.length === playerSelection.toppings.length &&
      currentOrder.toppings.every(t => playerSelection.toppings.includes(t));
    const isSaucesCorrect = 
      currentOrder.sauces.length === playerSelection.sauces.length &&
      currentOrder.sauces.every(s => playerSelection.sauces.includes(s));

    if (isCrustCorrect && isToppingsCorrect && isSaucesCorrect) {
      // Perfect order
      setFeedback('correct');
      const newStreak = streak + 1;
      setStreak(newStreak);
      
      if (newStreak >= WIN_STREAK_REQUIRED) {
        setGameState('won');
      } else {
        setTimeout(() => {
          setFeedback(null);
          generateOrder();
        }, 1000);
      }
    } else {
      // Incorrect order
      handleGameOver();
    }
  };

  const connectWalletAndMint = async () => {
    if (!window.ethereum) {
      alert("Please install MetaMask to mint your NFT.");
      return;
    }

    try {
      setIsMinting(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      setAccount(await signer.getAddress());

      // Ensure we are on Monad Testnet
      const network = await provider.getNetwork();
      if (network.chainId !== BigInt(10143)) {
        try {
          await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x279f' }], // 10143 in hex
          });
        } catch (switchError: any) {
          if (switchError.code === 4902) {
            await window.ethereum.request({
              method: 'wallet_addEthereumChain',
              params: [{
                chainId: '0x279f',
                chainName: 'Monad Testnet',
                nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
                rpcUrls: ['https://testnet-rpc.monad.xyz'],
              }],
            });
          } else {
            throw switchError;
          }
        }
      }

      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      
      // Check if already minted
      const hasMinted = await contract.hasMinted(await signer.getAddress());
      if (hasMinted) {
        alert("You have already minted your Master Chef NFT!");
        setIsMinting(false);
        return;
      }

      const tokenURI = "ipfs://QmMasterChefURI"; // Placeholder URI
      const tx = await contract.mintNFT(tokenURI);
      await tx.wait();
      
      setMintSuccess(true);
    } catch (err: any) {
      console.error(err);
      alert("Minting failed: " + err.message);
    } finally {
      setIsMinting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-900 text-white font-sans p-6">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-8 border-b border-neutral-700 pb-4">
          <div className="flex items-center gap-3 text-orange-500">
            <Pizza size={40} />
            <h1 className="text-3xl font-bold tracking-tighter">On-Chain Pizzeria</h1>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 bg-neutral-800 px-4 py-2 rounded-full border border-neutral-700">
              <Trophy className="text-yellow-500" size={20} />
              <span className="font-bold text-lg">{streak} / {WIN_STREAK_REQUIRED}</span>
            </div>
          </div>
        </header>

        {gameState === 'idle' && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <ChefHat size={80} className="text-orange-500 mb-6" />
            <h2 className="text-4xl font-black mb-4">Ready for the rush?</h2>
            <p className="text-neutral-400 text-lg mb-8 max-w-md">
              Serve {WIN_STREAK_REQUIRED} perfect orders in a row to prove your skills and mint the exclusive Master Chef NFT on Monad Testnet!
            </p>
            <button 
              onClick={startGame}
              className="bg-orange-600 hover:bg-orange-500 transition-colors text-white text-xl font-bold px-12 py-4 rounded-full shadow-[0_0_20px_rgba(234,88,12,0.4)]"
            >
              START SHIFT
            </button>
          </motion.div>
        )}

        {gameState === 'playing' && currentOrder && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Order Ticket */}
            <div className="col-span-1 bg-yellow-100 text-neutral-900 p-6 rounded-lg shadow-xl relative overflow-hidden transform -rotate-2">
              <div className="absolute top-0 left-0 w-full h-4 bg-yellow-200/50 flex space-x-2 px-4 pt-1">
                <div className="w-2 h-2 rounded-full bg-neutral-900/20"></div>
                <div className="w-2 h-2 rounded-full bg-neutral-900/20"></div>
                <div className="w-2 h-2 rounded-full bg-neutral-900/20"></div>
              </div>
              <h3 className="text-2xl font-black mb-4 border-b-2 border-neutral-300 pb-2 uppercase tracking-tight">Order Ticket</h3>
              
              <div className="space-y-4 font-mono font-medium text-lg">
                <div>
                  <span className="text-neutral-500 text-sm block uppercase tracking-wider">Crust</span>
                  • {currentOrder.crust}
                </div>
                
                <div>
                  <span className="text-neutral-500 text-sm block uppercase tracking-wider">Toppings</span>
                  {currentOrder.toppings.map(t => <div key={t}>• {t}</div>)}
                </div>
                
                {currentOrder.sauces.length > 0 ? (
                  <div>
                    <span className="text-neutral-500 text-sm block uppercase tracking-wider">Sauces</span>
                    {currentOrder.sauces.map(s => <div key={s}>• {s}</div>)}
                  </div>
                ) : (
                  <div>
                    <span className="text-neutral-500 text-sm block uppercase tracking-wider">Sauces</span>
                    • None
                  </div>
                )}
              </div>
            </div>

            {/* Kitchen Prep Area */}
            <div className="col-span-1 md:col-span-2 space-y-6">
              {/* Timer Bar */}
              <div className="bg-neutral-800 p-4 rounded-2xl flex items-center gap-4">
                <Timer className={timeLeft <= 5 ? 'text-red-500 animate-pulse' : 'text-neutral-400'} />
                <div className="flex-1 h-4 bg-neutral-900 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: "100%" }}
                    animate={{ width: `${(timeLeft / TIME_LIMIT) * 100}%` }}
                    transition={{ duration: 1, ease: "linear" }}
                    className={`h-full ${timeLeft <= 5 ? 'bg-red-500' : 'bg-orange-500'}`}
                  />
                </div>
                <span className="font-mono font-bold text-xl w-8">{timeLeft}s</span>
              </div>

              {/* Ingredients Selection */}
              <div className="bg-neutral-800 p-6 rounded-2xl border border-neutral-700">
                <div className="space-y-6">
                  {/* Crusts */}
                  <div>
                    <h4 className="text-neutral-400 uppercase tracking-widest text-sm font-bold mb-3">Select Crust</h4>
                    <div className="flex flex-wrap gap-3">
                      {INGREDIENTS.crusts.map(crust => (
                        <button
                          key={crust}
                          onClick={() => toggleSelection('crust', crust)}
                          className={`px-4 py-2 rounded-xl border-2 transition-all font-medium ${
                            playerSelection.crust === crust 
                              ? 'bg-orange-600 border-orange-500 text-white' 
                              : 'border-neutral-700 hover:border-neutral-500 text-neutral-300'
                          }`}
                        >
                          {crust}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Toppings */}
                  <div>
                    <h4 className="text-neutral-400 uppercase tracking-widest text-sm font-bold mb-3">Add Toppings</h4>
                    <div className="flex flex-wrap gap-3">
                      {INGREDIENTS.toppings.map(topping => (
                        <button
                          key={topping}
                          onClick={() => toggleSelection('toppings', topping)}
                          className={`px-4 py-2 rounded-xl border-2 transition-all font-medium ${
                            playerSelection.toppings.includes(topping)
                              ? 'bg-green-600 border-green-500 text-white' 
                              : 'border-neutral-700 hover:border-neutral-500 text-neutral-300'
                          }`}
                        >
                          {topping}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sauces */}
                  <div>
                    <h4 className="text-neutral-400 uppercase tracking-widest text-sm font-bold mb-3">Drizzle Sauces</h4>
                    <div className="flex flex-wrap gap-3">
                      {INGREDIENTS.sauces.map(sauce => (
                        <button
                          key={sauce}
                          onClick={() => toggleSelection('sauces', sauce)}
                          className={`px-4 py-2 rounded-xl border-2 transition-all font-medium ${
                            playerSelection.sauces.includes(sauce)
                              ? 'bg-red-600 border-red-500 text-white' 
                              : 'border-neutral-700 hover:border-neutral-500 text-neutral-300'
                          }`}
                        >
                          {sauce}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-8 flex justify-end">
                  <button 
                    onClick={serveOrder}
                    disabled={feedback !== null}
                    className="bg-white text-black hover:bg-neutral-200 transition-colors text-xl font-bold px-10 py-4 rounded-full flex items-center gap-2"
                  >
                    SERVE ORDER <CheckCircle2 />
                  </button>
                </div>
              </div>

              {/* Feedback Overlay */}
              <AnimatePresence>
                {feedback && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className={`absolute inset-0 flex items-center justify-center z-10 bg-black/50 rounded-2xl ${feedback === 'correct' ? 'text-green-500' : 'text-red-500'}`}
                  >
                    {feedback === 'correct' ? (
                      <div className="bg-neutral-900 p-8 rounded-full border-4 border-green-500 flex flex-col items-center shadow-[0_0_50px_rgba(34,197,94,0.3)]">
                        <CheckCircle2 size={80} className="mb-2" />
                        <span className="text-2xl font-black uppercase">Perfect!</span>
                      </div>
                    ) : (
                      <div className="bg-neutral-900 p-8 rounded-full border-4 border-red-500 flex flex-col items-center shadow-[0_0_50px_rgba(239,68,68,0.3)]">
                        <XCircle size={80} className="mb-2" />
                        <span className="text-2xl font-black uppercase">Ruined!</span>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {gameState === 'lost' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-red-950/40 border border-red-900 p-12 rounded-3xl text-center max-w-2xl mx-auto mt-12"
          >
            <XCircle size={80} className="text-red-500 mx-auto mb-6" />
            <h2 className="text-4xl font-black text-red-500 mb-4 uppercase">Customer Walked Out!</h2>
            <p className="text-xl text-neutral-300 mb-8">
              You messed up the order or ran out of time. Your streak was reset.
            </p>
            <button 
              onClick={startGame}
              className="bg-white text-black hover:bg-neutral-200 transition-colors text-xl font-bold px-10 py-4 rounded-full"
            >
              TRY AGAIN
            </button>
          </motion.div>
        )}

        {gameState === 'won' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-gradient-to-b from-orange-900/40 to-neutral-900 border border-orange-500/30 p-12 rounded-3xl text-center max-w-2xl mx-auto mt-12 shadow-[0_0_50px_rgba(234,88,12,0.1)]"
          >
            <Trophy size={100} className="text-yellow-500 mx-auto mb-6" />
            <h2 className="text-5xl font-black text-white mb-4 uppercase tracking-tight">Shift Complete!</h2>
            <p className="text-xl text-orange-200 mb-8">
              You flawlessly served {WIN_STREAK_REQUIRED} orders. You've earned the right to mint the Master Chef NFT on Monad!
            </p>
            
            {mintSuccess ? (
              <div className="bg-green-900/40 border border-green-500 text-green-400 p-6 rounded-xl text-lg font-bold flex items-center justify-center gap-3">
                <CheckCircle2 size={30} />
                Successfully Minted NFT! Welcome, Master Chef.
              </div>
            ) : (
              <button 
                onClick={connectWalletAndMint}
                disabled={isMinting}
                className="bg-orange-600 hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-white text-xl font-bold px-10 py-5 rounded-full w-full max-w-sm flex items-center justify-center gap-3 mx-auto"
              >
                {isMinting ? (
                  <>
                    <div className="animate-spin w-6 h-6 border-4 border-white border-t-transparent rounded-full" />
                    MINTING...
                  </>
                ) : (
                  <>MINT MASTER CHEF NFT</>
                )}
              </button>
            )}
            
            <button 
              onClick={startGame}
              className="mt-8 text-neutral-400 hover:text-white transition-colors underline underline-offset-4"
            >
              Play another round
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
