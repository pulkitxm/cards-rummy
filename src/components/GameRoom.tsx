import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

interface Player {
  _id: Id<"roomPlayers">;
  position: number;
  isReady: boolean;
  name: string;
  email: string;
  isCurrentUser: boolean;
}

interface RoomDetails {
  _id: Id<"gameRooms">;
  name: string;
  gameType: string;
  maxPlayers: number;
  currentPlayers: number;
  status: "waiting" | "playing" | "finished";
  players: Player[];
  isUserInRoom: boolean;
  isUserHost: boolean;
  userPosition?: number;
}

interface GameRoomProps {
  roomDetails: RoomDetails;
  onBackToLobby: () => void;
}

export function GameRoom({ roomDetails, onBackToLobby }: GameRoomProps) {
  const leaveRoom = useMutation(api.rooms.leaveRoom);
  const toggleReady = useMutation(api.rooms.toggleReady);
  const startGame = useMutation(api.games.rummy.startRummyGame);

  const handleLeaveRoom = async () => {
    try {
      await leaveRoom({ roomId: roomDetails._id });
      onBackToLobby();
    } catch (error) {
      console.error("Failed to leave room:", error);
    }
  };

  const handleToggleReady = async () => {
    try {
      await toggleReady({ roomId: roomDetails._id });
    } catch (error) {
      console.error("Failed to toggle ready:", error);
    }
  };

  const handleStartGame = async () => {
    try {
      await startGame({ roomId: roomDetails._id });
    } catch (error) {
      console.error("Failed to start game:", error);
    }
  };

  const currentUser = roomDetails.players.find(p => p.isCurrentUser);
  const allPlayersReady = roomDetails.players.every(p => p.isReady);
  const canStartGame = roomDetails.isUserHost && roomDetails.players.length >= 2 && allPlayersReady;

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg shadow-sm p-6">
        {/* Room Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold">{roomDetails.name}</h1>
            <p className="text-gray-600">
              {roomDetails.gameType.charAt(0).toUpperCase() + roomDetails.gameType.slice(1)} • 
              {roomDetails.currentPlayers}/{roomDetails.maxPlayers} Players
            </p>
          </div>
          <button
            onClick={handleLeaveRoom}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
          >
            Leave Room
          </button>
        </div>

        {/* Players Grid */}
        <div className="mb-6">
          <h2 className="text-xl font-bold mb-4">Players</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: roomDetails.maxPlayers }, (_, index) => {
              const player = roomDetails.players.find(p => p.position === index);
              
              return (
                <div
                  key={index}
                  className={`p-4 rounded-lg border-2 ${
                    player
                      ? player.isCurrentUser
                        ? "border-blue-500 bg-blue-50"
                        : player.isReady
                        ? "border-green-500 bg-green-50"
                        : "border-yellow-500 bg-yellow-50"
                      : "border-gray-200 bg-gray-50"
                  }`}
                >
                  <div className="text-center">
                    <div className="text-2xl mb-2">
                      {player ? (player.isReady ? "✅" : "⏳") : "👤"}
                    </div>
                    <div className="font-medium">
                      {player ? player.name : `Seat ${index + 1}`}
                    </div>
                    {player && (
                      <div className="text-sm text-gray-600 mt-1">
                        {player.isCurrentUser ? "You" : player.isReady ? "Ready" : "Not Ready"}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Game Rules */}
        <div className="mb-6 p-4 bg-gray-50 rounded-lg">
          <h3 className="font-bold mb-2">Rummy Rules</h3>
          <ul className="text-sm text-gray-700 space-y-1">
            <li>• Form sequences (consecutive cards of same suit) and sets (same rank, different suits)</li>
            <li>• At least one pure sequence (without joker) is mandatory</li>
            <li>• Pick and discard cards on your turn</li>
            <li>• Declare when all cards are arranged in valid melds</li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center">
          {currentUser && !roomDetails.isUserHost && (
            <button
              onClick={handleToggleReady}
              className={`px-6 py-3 rounded-lg font-medium transition-colors ${
                currentUser.isReady
                  ? "bg-yellow-500 text-white hover:bg-yellow-600"
                  : "bg-green-500 text-white hover:bg-green-600"
              }`}
            >
              {currentUser.isReady ? "Not Ready" : "Ready"}
            </button>
          )}
          
          {roomDetails.isUserHost && (
            <button
              onClick={handleStartGame}
              disabled={!canStartGame}
              className={`px-6 py-3 rounded-lg font-medium transition-colors ${
                canStartGame
                  ? "bg-blue-500 text-white hover:bg-blue-600"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              }`}
            >
              Start Game
            </button>
          )}
        </div>

        {/* Status Messages */}
        {roomDetails.players.length < 2 && (
          <div className="mt-4 p-3 bg-yellow-100 text-yellow-800 rounded-lg text-center">
            Waiting for more players to join...
          </div>
        )}
        
        {roomDetails.players.length >= 2 && !allPlayersReady && (
          <div className="mt-4 p-3 bg-blue-100 text-blue-800 rounded-lg text-center">
            Waiting for all players to be ready...
          </div>
        )}
      </div>
    </div>
  );
}
