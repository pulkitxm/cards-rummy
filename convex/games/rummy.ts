import { v } from "convex/values";
import { mutation, query } from "../_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

// Rummy game constants
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const JOKERS = ["🃏", "🂿"]; // Printed jokers

// Create a standard deck of cards
function createDeck(): string[] {
  const deck: string[] = [];
  
  // Add regular cards
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push(`${rank}${suit}`);
    }
  }
  
  // Add jokers
  deck.push(...JOKERS);
  
  return deck;
}

// Shuffle deck using Fisher-Yates algorithm
function shuffleDeck(deck: string[]): string[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Deal cards to players
function dealCards(deck: string[], numPlayers: number): { playerHands: Record<string, string[]>, remainingDeck: string[], openCard: string } {
  const cardsPerPlayer = numPlayers <= 4 ? 13 : 10;
  const playerHands: Record<string, string[]> = {};
  let deckIndex = 0;
  
  // Deal cards to each player
  for (let position = 0; position < numPlayers; position++) {
    playerHands[position.toString()] = [];
    for (let i = 0; i < cardsPerPlayer; i++) {
      playerHands[position.toString()].push(deck[deckIndex++]);
    }
  }
  
  // Take one card for open deck
  const openCard = deck[deckIndex++];
  const remainingDeck = deck.slice(deckIndex);
  
  return { playerHands, remainingDeck, openCard };
}

// Choose wild joker (random card from remaining deck)
function chooseWildJoker(deck: string[]): string {
  const randomIndex = Math.floor(Math.random() * deck.length);
  return deck[randomIndex];
}

// Start a new Rummy game
export const startRummyGame = mutation({
  args: { roomId: v.id("gameRooms") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Get room and verify host
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.hostId !== userId) throw new Error("Only host can start the game");
    if (room.status !== "waiting") throw new Error("Game already started");

    // Get all players in the room
    const roomPlayers = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .collect();

    if (roomPlayers.length < 2) throw new Error("Need at least 2 players to start");

    // Create and shuffle deck
    let deck = createDeck();
    if (roomPlayers.length > 4) {
      // Use two decks for more than 4 players
      deck = [...deck, ...createDeck()];
    }
    deck = shuffleDeck(deck);

    // Deal cards
    const { playerHands, remainingDeck, openCard } = dealCards(deck, roomPlayers.length);
    
    // Choose wild joker
    const wildJoker = chooseWildJoker(remainingDeck);

    // Create game state
    await ctx.db.insert("gameStates", {
      roomId: args.roomId,
      gameType: "rummy",
      currentTurn: 0,
      round: 1,
      deck: remainingDeck,
      openDeck: [openCard],
      wildJoker,
      gameData: {
        playerHands,
        lastAction: {
          playerId: userId,
          action: "game_started",
          timestamp: Date.now(),
        },
      },
    });

    // Update room status
    await ctx.db.patch(args.roomId, { status: "playing" });

    return { success: true };
  },
});

// Get current game state for a player
export const getGameState = query({
  args: { roomId: v.id("gameRooms") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    // Check if user is in this room
    const playerInRoom = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .filter((q) => q.eq(q.field("playerId"), userId))
      .first();

    if (!playerInRoom) return null;

    // Get game state
    const gameState = await ctx.db
      .query("gameStates")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .first();

    if (!gameState) return null;

    // Get all players in room
    const roomPlayers = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .collect();

    // Get player details
    const playersWithDetails = await Promise.all(
      roomPlayers.map(async (rp) => {
        const user = await ctx.db.get(rp.playerId);
        return {
          ...rp,
          name: user?.name || "Unknown",
          email: user?.email || "",
        };
      })
    );

    // Return game state with player's hand visible
    return {
      ...gameState,
      players: playersWithDetails,
      myPosition: playerInRoom.position,
      myHand: gameState.gameData.playerHands?.[playerInRoom.position.toString()] || [],
      isMyTurn: gameState.currentTurn === playerInRoom.position,
    };
  },
});

// Pick a card from deck
export const pickCard = mutation({
  args: { 
    roomId: v.id("gameRooms"),
    fromDeck: v.union(v.literal("closed"), v.literal("open"))
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Get player position in room
    const playerInRoom = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .filter((q) => q.eq(q.field("playerId"), userId))
      .first();

    if (!playerInRoom) throw new Error("Player not in room");

    // Get game state
    const gameState = await ctx.db
      .query("gameStates")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .first();

    if (!gameState) throw new Error("Game not found");
    if (gameState.currentTurn !== playerInRoom.position) throw new Error("Not your turn");

    let pickedCard: string;
    let newDeck = [...gameState.deck];
    let newOpenDeck = [...gameState.openDeck];

    if (args.fromDeck === "closed") {
      if (newDeck.length === 0) throw new Error("Closed deck is empty");
      pickedCard = newDeck.pop()!;
    } else {
      if (newOpenDeck.length === 0) throw new Error("Open deck is empty");
      pickedCard = newOpenDeck.pop()!;
    }

    // Add card to player's hand
    const playerHands = { ...gameState.gameData.playerHands };
    const playerPosition = playerInRoom.position.toString();
    playerHands[playerPosition] = [...(playerHands[playerPosition] || []), pickedCard];

    // Update game state
    await ctx.db.patch(gameState._id, {
      deck: newDeck,
      openDeck: newOpenDeck,
      gameData: {
        ...gameState.gameData,
        playerHands,
        lastAction: {
          playerId: userId,
          action: "pick",
          card: pickedCard,
          timestamp: Date.now(),
        },
      },
    });

    // Record the move
    await ctx.db.insert("gameMoves", {
      roomId: args.roomId,
      playerId: userId,
      moveType: args.fromDeck === "closed" ? "pick_closed" : "pick_open",
      card: pickedCard,
      fromDeck: args.fromDeck,
      timestamp: Date.now(),
      round: gameState.round,
    });

    return { success: true, pickedCard };
  },
});

// Discard a card
export const discardCard = mutation({
  args: { 
    roomId: v.id("gameRooms"),
    card: v.string()
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Get player position in room
    const playerInRoom = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .filter((q) => q.eq(q.field("playerId"), userId))
      .first();

    if (!playerInRoom) throw new Error("Player not in room");

    // Get game state
    const gameState = await ctx.db
      .query("gameStates")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .first();

    if (!gameState) throw new Error("Game not found");
    if (gameState.currentTurn !== playerInRoom.position) throw new Error("Not your turn");

    // Remove card from player's hand
    const playerHands = { ...gameState.gameData.playerHands };
    const playerPosition = playerInRoom.position.toString();
    const playerHand = [...(playerHands[playerPosition] || [])];
    
    const cardIndex = playerHand.indexOf(args.card);
    if (cardIndex === -1) throw new Error("Card not in hand");
    
    playerHand.splice(cardIndex, 1);
    playerHands[playerPosition] = playerHand;

    // Add card to open deck
    const newOpenDeck = [...gameState.openDeck, args.card];

    // Get total players to determine next turn
    const totalPlayers = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .collect();

    const nextTurn = (gameState.currentTurn + 1) % totalPlayers.length;

    // Update game state
    await ctx.db.patch(gameState._id, {
      currentTurn: nextTurn,
      openDeck: newOpenDeck,
      gameData: {
        ...gameState.gameData,
        playerHands,
        lastAction: {
          playerId: userId,
          action: "discard",
          card: args.card,
          timestamp: Date.now(),
        },
      },
    });

    // Record the move
    await ctx.db.insert("gameMoves", {
      roomId: args.roomId,
      playerId: userId,
      moveType: "discard",
      card: args.card,
      timestamp: Date.now(),
      round: gameState.round,
    });

    return { success: true };
  },
});
