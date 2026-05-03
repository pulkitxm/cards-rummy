import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

// Create a new game room
export const createRoom = mutation({
  args: {
    name: v.string(),
    gameType: v.string(),
    maxPlayers: v.number(),
    settings: v.optional(v.object({
      pointsLimit: v.optional(v.number()),
      dealType: v.optional(v.string()),
    })),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Create the room
    const roomId = await ctx.db.insert("gameRooms", {
      name: args.name,
      gameType: args.gameType,
      hostId: userId,
      maxPlayers: args.maxPlayers,
      currentPlayers: 1,
      status: "waiting",
      settings: args.settings || {},
    });

    // Add the host as the first player
    await ctx.db.insert("roomPlayers", {
      roomId,
      playerId: userId,
      position: 0,
      isReady: true,
      score: 0,
    });

    return roomId;
  },
});

// Join an existing room
export const joinRoom = mutation({
  args: { roomId: v.id("gameRooms") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.status !== "waiting") throw new Error("Game already started");
    if (room.currentPlayers >= room.maxPlayers) throw new Error("Room is full");

    // Check if player is already in the room
    const existingPlayer = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .filter((q) => q.eq(q.field("playerId"), userId))
      .first();

    if (existingPlayer) throw new Error("Already in this room");

    // Find the next available position
    const existingPlayers = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .collect();

    const takenPositions = new Set(existingPlayers.map(p => p.position));
    let position = 0;
    while (takenPositions.has(position)) {
      position++;
    }

    // Add player to room
    await ctx.db.insert("roomPlayers", {
      roomId: args.roomId,
      playerId: userId,
      position,
      isReady: false,
      score: 0,
    });

    // Update room player count
    await ctx.db.patch(args.roomId, {
      currentPlayers: room.currentPlayers + 1,
    });

    return { success: true, position };
  },
});

// Leave a room
export const leaveRoom = mutation({
  args: { roomId: v.id("gameRooms") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");

    // Find player in room
    const playerInRoom = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .filter((q) => q.eq(q.field("playerId"), userId))
      .first();

    if (!playerInRoom) throw new Error("Not in this room");

    // Remove player from room
    await ctx.db.delete(playerInRoom._id);

    // Update room player count
    await ctx.db.patch(args.roomId, {
      currentPlayers: room.currentPlayers - 1,
    });

    // If host left and there are other players, assign new host
    if (room.hostId === userId && room.currentPlayers > 1) {
      const remainingPlayers = await ctx.db
        .query("roomPlayers")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect();

      if (remainingPlayers.length > 0) {
        await ctx.db.patch(args.roomId, {
          hostId: remainingPlayers[0].playerId,
        });
      }
    }

    // If no players left, delete the room
    if (room.currentPlayers <= 1) {
      await ctx.db.delete(args.roomId);
      
      // Also delete any game state
      const gameState = await ctx.db
        .query("gameStates")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .first();
      
      if (gameState) {
        await ctx.db.delete(gameState._id);
      }
    }

    return { success: true };
  },
});

// Toggle ready status
export const toggleReady = mutation({
  args: { roomId: v.id("gameRooms") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const playerInRoom = await ctx.db
      .query("roomPlayers")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .filter((q) => q.eq(q.field("playerId"), userId))
      .first();

    if (!playerInRoom) throw new Error("Not in this room");

    await ctx.db.patch(playerInRoom._id, {
      isReady: !playerInRoom.isReady,
    });

    return { success: true };
  },
});

// List available rooms
export const listRooms = query({
  args: { gameType: v.optional(v.string()) },
  handler: async (ctx, args) => {
    let rooms;
    
    if (args.gameType) {
      rooms = await ctx.db
        .query("gameRooms")
        .withIndex("by_game_type", (q) => q.eq("gameType", args.gameType!))
        .filter((q) => q.eq(q.field("status"), "waiting"))
        .collect();
    } else {
      rooms = await ctx.db
        .query("gameRooms")
        .filter((q) => q.eq(q.field("status"), "waiting"))
        .collect();
    }

    // Get host details for each room
    const roomsWithHosts = await Promise.all(
      rooms.map(async (room) => {
        const host = await ctx.db.get(room.hostId);
        return {
          ...room,
          hostName: host?.name || "Unknown",
        };
      })
    );

    return roomsWithHosts;
  },
});

// Get room details with players
export const getRoomDetails = query({
  args: { roomId: v.id("gameRooms") },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const room = await ctx.db.get(args.roomId);
    if (!room) return null;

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
          isCurrentUser: rp.playerId === userId,
        };
      })
    );

    // Check if current user is in room
    const currentUserInRoom = roomPlayers.find(p => p.playerId === userId);

    return {
      ...room,
      players: playersWithDetails,
      isUserInRoom: !!currentUserInRoom,
      isUserHost: room.hostId === userId,
      userPosition: currentUserInRoom?.position,
    };
  },
});
