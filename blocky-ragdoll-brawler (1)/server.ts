import express from "express";
import path from "path";
import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";

interface PlayerState {
  id: string;
  name: string;
  color: string; // hex string or number
  roomId: string; // Room ID player belongs to
  position: { x: number; y: number; z: number };
  rotationY: number;
  velocity: { x: number; y: number; z: number };
  health: number;
  maxHealth: number;
  isRagdoll: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  gunType?: "laser" | "plasma" | "rocket" | "grenade" | null;
  heldPropName?: string | null;
  lastUpdate: number;
}

const activePlayers = new Map<string, PlayerState>();
const sockets = new Map<string, WebSocket>();

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  // Simple API health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", playersConnected: activePlayers.size });
  });

  // Create WebSocket Server
  const wss = new WebSocketServer({ noServer: true });

  // Handle upgrade manually so we are 100% compliant with Express and Vite setup on port 3000
  server.on("upgrade", (request, socket, head) => {
    const pathname = new URL(request.url || "", `http://${request.headers.host}`).pathname;

    // Direct WebSocket upgrades to Socket.io or standard WebSockets
    if (pathname === "/ws" || pathname === "/socket" || pathname === "/") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  // Helper to broadcast to clients in the same room
  function broadcastToRoom(payload: any, roomId: string, excludePlayerId?: string) {
    const raw = JSON.stringify(payload);
    sockets.forEach((socket, id) => {
      const player = activePlayers.get(id);
      if (player && player.roomId === roomId && id !== excludePlayerId && socket.readyState === WebSocket.OPEN) {
        socket.send(raw);
      }
    });
  }

  // Handle WebSocket connections
  wss.on("connection", (ws: WebSocket) => {
    let playerId = `player_${Math.floor(1000 + Math.random() * 9000)}`;
    
    ws.on("message", (message: string) => {
      try {
        const data = JSON.parse(message);
        
        switch (data.type) {
          case "join": {
            playerId = data.id || playerId;
            const joinRoomId = (data.roomId || "default").toLowerCase().trim() || "default";
            
            // Register player
            const newPlayer: PlayerState = {
              id: playerId,
              name: data.name || `Player ${playerId.split("_")[1]}`,
              color: data.color || "#a2d2ff",
              roomId: joinRoomId,
              position: data.position || { x: 0, y: 1.5, z: 20 },
              rotationY: data.rotationY || Math.PI,
              velocity: data.velocity || { x: 0, y: 0, z: 0 },
              health: data.health || 100,
              maxHealth: 100,
              isRagdoll: data.isRagdoll || false,
              isSprinting: data.isSprinting || false,
              isCrouching: data.isCrouching || false,
              isSliding: data.isSliding || false,
              gunType: data.gunType || null,
              heldPropName: data.heldPropName || null,
              lastUpdate: Date.now()
            };

            activePlayers.set(playerId, newPlayer);
            sockets.set(playerId, ws);

            // Send initialization info back to the player, filtering only players in the same room
            const playersInRoom = Array.from(activePlayers.values()).filter(p => p.roomId === joinRoomId);
            ws.send(JSON.stringify({
              type: "init",
              playerId: playerId,
              players: playersInRoom
            }));

            // Notify everyone else in the same room that a player has joined
            broadcastToRoom({
              type: "player_joined",
              player: newPlayer
            }, joinRoomId, playerId);

            // Print status
            console.log(`[Multiplayer] ${newPlayer.name} (${playerId}) connected to room [${joinRoomId}]. Online room players: ${playersInRoom.length}`);
            break;
          }

          case "update": {
            const player = activePlayers.get(playerId);
            if (player) {
              player.position = data.position;
              player.rotationY = data.rotationY;
              player.velocity = data.velocity;
              player.health = data.health;
              player.isRagdoll = data.isRagdoll;
              player.isSprinting = data.isSprinting;
              player.isCrouching = data.isCrouching;
              player.isSliding = data.isSliding;
              player.gunType = data.gunType;
              player.heldPropName = data.heldPropName;
              player.lastUpdate = Date.now();

              // Broadcast update to all other players in the same room
              broadcastToRoom({
                type: "player_updated",
                player: player
              }, player.roomId, playerId);
            }
            break;
          }

          case "shoot": {
            const player = activePlayers.get(playerId);
            if (player) {
              // Forward shooting/projectiles event to everyone else in the same room
              broadcastToRoom({
                type: "player_shot",
                playerId: playerId,
                projId: data.projId,
                startX: data.startX,
                startY: data.startY,
                startZ: data.startZ,
                velX: data.velX,
                velY: data.velY,
                velZ: data.velZ,
                gunType: data.gunType,
                damage: data.damage
              }, player.roomId, playerId);
            }
            break;
          }

          case "damage_player": {
            // Direct targeted hit event
            const targetId = data.targetId;
            const targetPlayer = activePlayers.get(targetId);
            if (targetPlayer) {
              targetPlayer.health = Math.max(0, targetPlayer.health - data.damage);
              // Broadcast to everyone in the same room
              broadcastToRoom({
                type: "player_damaged",
                playerId: targetId,
                damage: data.damage,
                attackerId: playerId,
                isExplosion: data.isExplosion || false,
                position: data.position
              }, targetPlayer.roomId);
            }
            break;
          }

          case "chat": {
            const player = activePlayers.get(playerId);
            if (player) {
              // Broadcast chat to everyone in the same room
              broadcastToRoom({
                type: "chat_message",
                playerId: playerId,
                name: data.name,
                text: data.text,
                color: data.color
              }, player.roomId);
            }
            break;
          }
          
          default:
            break;
        }
      } catch (err) {
        console.error("Error processing WebSocket message", err);
      }
    });

    ws.on("close", () => {
      const player = activePlayers.get(playerId);
      if (player) {
        console.log(`[Multiplayer] ${player.name} (${playerId}) disconnected from room [${player.roomId}].`);
        const playerRoomId = player.roomId;
        activePlayers.delete(playerId);
        sockets.delete(playerId);
        
        // Notify others in the same room
        broadcastToRoom({
          type: "player_left",
          playerId: playerId
        }, playerRoomId);
      }
    });

    ws.on("error", (err) => {
      console.error(`WebSocket error for player ${playerId}:`, err);
    });
  });

  // Periodic cleanup of stale players (timeout in 15 seconds of no updates)
  setInterval(() => {
    const now = Date.now();
    activePlayers.forEach((player, id) => {
      if (now - player.lastUpdate > 15000) {
        console.log(`[Multiplayer] Removing stale player ${player.name} (${id}) from room [${player.roomId}]`);
        const playerRoomId = player.roomId;
        activePlayers.delete(id);
        sockets.delete(id);
        broadcastToRoom({
          type: "player_left",
          playerId: id
        }, playerRoomId);
      }
    });
  }, 10000);

  // Integrate Vite for dev mode / static bundle serving for production mode
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Bind server to port 3000 and 0.0.0.0
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Full-stack environment initialized successfully.`);
    console.log(`[Server] Game server running at http://localhost:${PORT}`);
  });
}

startServer();
