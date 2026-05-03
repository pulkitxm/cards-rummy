import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SignInForm } from "./SignInForm";
import { SignOutButton } from "./SignOutButton";
import { Toaster } from "sonner";
import { GameLobby } from "./components/GameLobby";
import { useState } from "react";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm h-16 flex justify-between items-center border-b shadow-sm px-4">
        <h2 className="text-xl font-semibold text-primary">🃏 Cards Arena</h2>
        <Authenticated>
          <SignOutButton />
        </Authenticated>
      </header>
      <main className="flex-1 p-4">
        <Content />
      </main>
      <Toaster />
    </div>
  );
}

function Content() {
  const loggedInUser = useQuery(api.auth.loggedInUser);
  const [currentView, setCurrentView] = useState<"lobby" | "game">("lobby");
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null);

  if (loggedInUser === undefined) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <Authenticated>
        <div className="mb-6 text-center">
          <h1 className="text-4xl font-bold text-primary mb-2">Welcome to Cards Arena</h1>
          <p className="text-lg text-secondary">
            Hello, {loggedInUser?.name || loggedInUser?.email || "Player"}! Ready to play some cards?
          </p>
        </div>
        
        <GameLobby 
          onJoinGame={(roomId) => {
            setCurrentRoomId(roomId);
            setCurrentView("game");
          }}
          onBackToLobby={() => {
            setCurrentView("lobby");
            setCurrentRoomId(null);
          }}
          currentView={currentView}
          currentRoomId={currentRoomId}
        />
      </Authenticated>

      <Unauthenticated>
        <div className="max-w-md mx-auto mt-20">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-primary mb-4">🃏 Cards Arena</h1>
            <p className="text-xl text-secondary mb-6">
              Play multiplayer card games with friends online
            </p>
            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-2xl mb-2">🎯</div>
                <div className="text-sm font-medium">Rummy</div>
              </div>
              <div className="text-center p-4 bg-white rounded-lg shadow-sm opacity-50">
                <div className="text-2xl mb-2">🎲</div>
                <div className="text-sm font-medium">Seep</div>
                <div className="text-xs text-gray-500">Coming Soon</div>
              </div>
              <div className="text-center p-4 bg-white rounded-lg shadow-sm opacity-50">
                <div className="text-2xl mb-2">🎪</div>
                <div className="text-sm font-medium">Chatai</div>
                <div className="text-xs text-gray-500">Coming Soon</div>
              </div>
            </div>
          </div>
          <SignInForm />
        </div>
      </Unauthenticated>
    </div>
  );
}
