import GameManager from "@/components/GameManager";

export const metadata = {
  title: "On-Chain Pizzeria",
  description: "A fast-paced pizza making game on the Monad Testnet.",
};

export default function Home() {
  return (
    <main>
      <GameManager />
    </main>
  );
}
