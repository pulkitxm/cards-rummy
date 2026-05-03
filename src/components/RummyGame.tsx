import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

interface GameState {
  _id: Id<"gameStates">;
  roomId: Id<"gameRooms">;
  currentTurn: number;
  round: number;
  openDeck: string[];
  wildJoker?: string;
  players: Array<{
    _id: Id<"roomPlayers">;
    position: number;
    name: string;
    email: string;
  }>;
  myPosition: number;
  myHand: string[];
  isMyTurn: boolean;
}

interface RoomDetails {
  _id: Id<"gameRooms">;
  name: string;
  status: string;
}

interface RummyGameProps {
  gameState: GameState;
  roomDetails: RoomDetails;
  onBackToLobby: () => void;
}

export function RummyGame({ gameState, roomDetails, onBackToLobby }: RummyGameProps) {
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const pickCard = useMutation(api.games.rummy.pickCard);
  const discardCard = useMutation(api.games.rummy.discardCard);

  const handlePickCard = async (fromDeck: "closed" | "open") => {
    try {
      await pickCard({ roomId: gameState.roomId, fromDeck });
    } catch (error) {
      console.error("Failed to pick card:", error);
    }
  };

  const handleDiscardCard = async (card: string) => {
    try {
      await discardCard({ roomId: gameState.roomId, card });
      setSelectedCard(null);
    } catch (error) {
      console.error("Failed to discard card:", error);
    }
  };

  const renderCard = (card: string, isSelectable = false, onClick?: () => void) => {
    const isSelected = selectedCard === card;
    const isJoker = card === gameState.wildJoker || card === "🃏" || card === "🂿";
    
    return (
      <div
        key={card}
        onClick={onClick}
        className={`
          relative w-16 h-24 bg-white border-2 rounded-lg flex items-center justify-center
          text-xs font-bold cursor-pointer transition-all shadow-sm
          ${isSelected ? "border-blue-500 -translate-y-2 shadow-lg" : "border-gray-300"}
          ${isSelectable ? "hover:border-blue-400 hover:-translate-y-1" : ""}
          ${isJoker ? "bg-yellow-100 border-yellow-400" : ""}
        `}
      >
        <span className={getCardColor(card)}>{card}</span>
        {isJoker && (
          <div className="absolute top-0 right-0 w-3 h-3 bg-yellow-400 rounded-full text-xs flex items-center justify-center">
            J
          </div>
        )}
      </div>
    );
  };

  const getCardColor = (card: string) => {
    if (card.includes("♥") || card.includes("♦")) return "text-red-600";
    if (card.includes("♠") || card.includes("♣")) return "text-black";
    return "text-purple-600"; // jokers
  };

  const sortedHand = [...gameState.myHand].sort((a, b) => {
    // Sort by suit first, then by rank
    const suitOrder = { "♠": 0, "♥": 1, "♦": 2, "♣": 3 };
    const rankOrder = { "A": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10, "J": 11, "Q": 12, "K": 13 };
    
    const aSuit = a.slice(-1);
    const bSuit = b.slice(-1);
    const aRank = a.slice(0, -1);
    const bRank = b.slice(0, -1);
    
    if (aSuit !== bSuit) {
      return (suitOrder[aSuit as keyof typeof suitOrder] || 99) - (suitOrder[bSuit as keyof typeof suitOrder] || 99);
    }
    
    return (rankOrder[aRank as keyof typeof rankOrder] || 99) - (rankOrder[bRank as keyof typeof rankOrder] || 99);
  });

  const currentPlayer = gameState.players.find(p => p.position === gameState.currentTurn);
  const topCard = gameState.openDeck[gameState.openDeck.length - 1];

  return (
    <div className="max-w-6xl mx-auto">
      {/* Game Header */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">{roomDetails.name}</h1>
            <p className="text-gray-600">
              Round {gameState.round} • {currentPlayer?.name}'s Turn
              {gameState.wildJoker && ` • Wild Joker: ${gameState.wildJoker}`}
            </p>
          </div>
          <button
            onClick={onBackToLobby}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            Leave Game
          </button>
        </div>
      </div>

      {/* Game Board */}
      <div className="bg-green-600 rounded-lg p-6 mb-4 min-h-[400px]">
        {/* Players around the table */}
        <div className="relative h-80">
          {gameState.players.map((player, index) => {
            const isCurrentTurn = player.position === gameState.currentTurn;
            const isMe = player.position === gameState.myPosition;
            
            // Position players around the table
            let positionClass = "";
            switch (gameState.players.length) {
              case 2:
                positionClass = index === 0 ? "bottom-0 left-1/2 transform -translate-x-1/2" : "top-0 left-1/2 transform -translate-x-1/2";
                break;
              case 3:
                if (index === 0) positionClass = "bottom-0 left-1/2 transform -translate-x-1/2";
                else if (index === 1) positionClass = "top-0 left-4";
                else positionClass = "top-0 right-4";
                break;
              case 4:
                if (index === 0) positionClass = "bottom-0 left-1/2 transform -translate-x-1/2";
                else if (index === 1) positionClass = "left-0 top-1/2 transform -translate-y-1/2";
                else if (index === 2) positionClass = "top-0 left-1/2 transform -translate-x-1/2";
                else positionClass = "right-0 top-1/2 transform -translate-y-1/2";
                break;
            }
            
            return (
              <div key={player._id} className={`absolute ${positionClass}`}>
                <div className={`
                  p-3 rounded-lg text-center min-w-[120px]
                  ${isCurrentTurn ? "bg-yellow-400 text-black" : "bg-white text-gray-800"}
                  ${isMe ? "border-2 border-blue-500" : ""}
                `}>
                  <div className="font-bold">{player.name}</div>
                  <div className="text-sm">
                    {isMe ? `${gameState.myHand.length} cards` : "? cards"}
                  </div>
                  {isCurrentTurn && <div className="text-xs">Current Turn</div>}
                </div>
              </div>
            );
          })}

          {/* Center area with decks */}
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex gap-4">
            {/* Closed Deck */}
            <div
              onClick={() => gameState.isMyTurn && handlePickCard("closed")}
              className={`
                w-20 h-28 bg-blue-800 border-2 border-white rounded-lg flex items-center justify-center
                text-white font-bold cursor-pointer transition-all
                ${gameState.isMyTurn ? "hover:bg-blue-700 hover:scale-105" : "cursor-not-allowed opacity-50"}
              `}
            >
              🂠
            </div>

            {/* Open Deck */}
            <div
              onClick={() => gameState.isMyTurn && topCard && handlePickCard("open")}
              className={`
                w-20 h-28 bg-white border-2 border-gray-300 rounded-lg flex items-center justify-center
                font-bold cursor-pointer transition-all
                ${gameState.isMyTurn && topCard ? "hover:border-blue-400 hover:scale-105" : "cursor-not-allowed opacity-50"}
              `}
            >
              {topCard ? <span className={getCardColor(topCard)}>{topCard}</span> : "Empty"}
            </div>
          </div>
        </div>
      </div>

      {/* My Hand */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Your Hand ({gameState.myHand.length} cards)</h2>
          {gameState.isMyTurn && selectedCard && (
            <button
              onClick={() => handleDiscardCard(selectedCard)}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              Discard {selectedCard}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 justify-center">
          {sortedHand.map((card) =>
            renderCard(
              card,
              gameState.isMyTurn,
              () => gameState.isMyTurn && setSelectedCard(selectedCard === card ? null : card)
            )
          )}
        </div>

        {gameState.isMyTurn && (
          <div className="mt-4 p-3 bg-blue-100 text-blue-800 rounded-lg text-center">
            It's your turn! Pick a card from the closed deck or open deck, then discard a card.
          </div>
        )}
      </div>
    </div>
  );
}
