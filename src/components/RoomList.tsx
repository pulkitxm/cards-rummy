import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

interface Room {
  _id: Id<"gameRooms">;
  name: string;
  gameType: string;
  maxPlayers: number;
  currentPlayers: number;
  status: "waiting" | "playing" | "finished";
  hostName: string;
}

interface RoomListProps {
  rooms: Room[];
  onJoinRoom: (roomId: string) => void;
}

export function RoomList({ rooms, onJoinRoom }: RoomListProps) {
  const joinRoom = useMutation(api.rooms.joinRoom);

  const handleJoinRoom = async (roomId: Id<"gameRooms">) => {
    try {
      await joinRoom({ roomId });
      onJoinRoom(roomId);
    } catch (error) {
      console.error("Failed to join room:", error);
    }
  };

  if (rooms.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <div className="text-4xl mb-2">🎮</div>
        <p>No rooms available. Create one to get started!</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {rooms.map((room) => (
        <div key={room._id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
          <div className="flex justify-between items-start mb-2">
            <h3 className="font-bold text-lg truncate">{room.name}</h3>
            <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
              {room.gameType}
            </span>
          </div>
          
          <div className="text-sm text-gray-600 mb-3">
            <p>Host: {room.hostName}</p>
            <p>Players: {room.currentPlayers}/{room.maxPlayers}</p>
          </div>
          
          <button
            onClick={() => handleJoinRoom(room._id)}
            disabled={room.currentPlayers >= room.maxPlayers}
            className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
              room.currentPlayers >= room.maxPlayers
                ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                : "bg-blue-500 text-white hover:bg-blue-600"
            }`}
          >
            {room.currentPlayers >= room.maxPlayers ? "Room Full" : "Join Room"}
          </button>
        </div>
      ))}
    </div>
  );
}
