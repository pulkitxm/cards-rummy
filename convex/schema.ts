import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  // Game rooms where players can join and play
  gameRooms: defineTable({
    name: v.string(),
    gameType: v.string(), // "rummy", "seep", "chatai" etc.
    hostId: v.id("users"),
    maxPlayers: v.number(),
    currentPlayers: v.number(),
    status: v.union(v.literal("waiting"), v.literal("playing"), v.literal("finished")),
    settings: v.object({
      pointsLimit: v.optional(v.number()),
      dealType: v.optional(v.string()), // "points", "deals", "pool"
    }),
  })
    .index("by_game_type", ["gameType"])
    .index("by_status", ["status"])
    .index("by_host", ["hostId"]),

  // Players in each game room
  roomPlayers: defineTable({
    roomId: v.id("gameRooms"),
    playerId: v.id("users"),
    position: v.number(), // seat position in the game
    isReady: v.boolean(),
    score: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_player", ["playerId"])
    .index("by_room_and_position", ["roomId", "position"]),

  // Game states for active games
  gameStates: defineTable({
    roomId: v.id("gameRooms"),
    gameType: v.string(),
    currentTurn: v.number(), // position of current player
    round: v.number(),
    deck: v.array(v.string()), // closed deck
    openDeck: v.array(v.string()), // open deck (discarded cards)
    wildJoker: v.optional(v.string()),
    gameData: v.object({
      // Rummy specific data
      playerHands: v.optional(v.record(v.string(), v.array(v.string()))), // position -> cards
      lastAction: v.optional(v.object({
        playerId: v.id("users"),
        action: v.string(), // "pick", "discard", "declare"
        card: v.optional(v.string()),
        timestamp: v.number(),
      })),
    }),
  })
    .index("by_room", ["roomId"]),

  // Game moves/actions for history and real-time updates
  gameMoves: defineTable({
    roomId: v.id("gameRooms"),
    playerId: v.id("users"),
    moveType: v.string(), // "pick_closed", "pick_open", "discard", "declare"
    card: v.optional(v.string()),
    fromDeck: v.optional(v.string()), // "closed" or "open"
    timestamp: v.number(),
    round: v.number(),
  })
    .index("by_room_and_round", ["roomId", "round"])
    .index("by_room_and_timestamp", ["roomId", "timestamp"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
