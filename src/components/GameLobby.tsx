import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";
import { RoomList } from "./RoomList";
import { GameRoom } from "./GameRoom";
import { RummyGame } from "./RummyGame";

interface GameLobbyProps {
  onJoinGame: (roomId: string) => void;
  onBackToLobby: () => void;
  currentView: "lobby" | "game";
  currentRoomId: string | null;
}

export function GameLobby({ onJoinGame, onBackToLobby, currentView, currentRoomId }: GameLobbyProps) {
  const [selectedGame, setSelectedGame] = useState<"rummy" | "seep" | "chatai">("rummy");
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [maxPlayers, setMaxPlayers] = useState(4);
  
  const createRoom = useMutation(api.rooms.createRoom);
  const rooms = useQuery(api.rooms.listRooms, { gameType: selectedGame });
  const roomDetails = useQuery(
    api.rooms.getRoomDetails, 
    currentRoomId ? { roomId: currentRoomId as Id<"gameRooms"> } : "skip"
  );
  const gameState = useQuery(
    api.games.rummy.getGameState,
    currentRoomId ? { roomId: currentRoomId as Id<"gameRooms"> } : "skip"
  );

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;

    try {
      const roomId = await createRoom({
        name: roomName.trim(),
        gameType: selectedGame,
        maxPlayers,
        settings: {
          dealType: "points",
          pointsLimit: 100,
        },
      });
      
      setRoomName("");
      setShowCreateRoom(false);
      onJoinGame(roomId);
    } catch (error) {
      console.error("Failed to create room:", error);
    }
  };

  if (currentView === "game" && currentRoomId) {
    // If game is active, show the game interface
    if (gameState && roomDetails?.status === "playing") {
      return (
        <RummyGame 
          gameState={gameState}
          roomDetails={roomDetails}
          onBackToLobby={onBackToLobby}
        />
      );
    }
    
    // Otherwise show the room waiting area
    if (roomDetails) {
      return (
        <GameRoom 
          roomDetails={roomDetails}
          onBackToLobby={onBackToLobby}
        />
      );
    }
  }

  return (
    <div className="space-y-6">
      {/* Game Selection */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-2xl font-bold mb-4">Select Game</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => setSelectedGame("rummy")}
            className={`p-6 rounded-lg border-2 transition-all ${
              selectedGame === "rummy"
                ? "border-blue-500 bg-blue-50"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="text-4xl mb-2">🎯</div>
            <h3 className="font-bold text-lg">Rummy</h3>
            <p className="text-sm text-gray-600 mt-2">
              Classic card melding game. Form sequences and sets to win!
            </p>
          </button>
          
          <button
            disabled
            className="p-6 rounded-lg border-2 border-gray-200 opacity-50 cursor-not-allowed"
          >
            <div className="text-4xl mb-2">🎲</div>
            <h3 className="font-bold text-lg">Seep</h3>
            <p className="text-sm text-gray-600 mt-2">
              Coming Soon - Traditional Indian card game
            </p>
          </button>
          
          <button
            disabled
            className="p-6 rounded-lg border-2 border-gray-200 opacity-50 cursor-not-allowed"
          >
            <div className="text-4xl mb-2">🎪</div>
            <h3 className="font-bold text-lg">Chatai</h3>
            <p className="text-sm text-gray-600 mt-2">
              Coming Soon - Fast-paced card game
            </p>
          </button>
        </div>
      </div>

      {/* Room Management */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold">
            {selectedGame.charAt(0).toUpperCase() + selectedGame.slice(1)} Rooms
          </h2>
          <button
            onClick={() => setShowCreateRoom(!showCreateRoom)}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            Create Room
          </button>
        </div>

        {/* Create Room Form */}
        {showCreateRoom && (
          <form onSubmit={handleCreateRoom} className="mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">Room Name</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Enter room name..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Max Players</label>
                <select
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value={2}>2 Players</option>
                  <option value={3}>3 Players</option>
                  <option value={4}>4 Players</option>
                  <option value={6}>6 Players</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button
                type="submit"
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowCreateRoom(false)}
                className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Room List */}
        <RoomList rooms={rooms || []} onJoinRoom={onJoinGame} />
      </div>
    </div>
  );
}
