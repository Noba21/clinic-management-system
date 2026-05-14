import { createServer } from "http";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { verifyAccessToken } from "./lib/jwt.js";
import { prisma } from "./lib/prisma.js";
import { setSocketServer } from "./lib/socket.js";

const app = createApp();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: { origin: env.CLIENT_ORIGIN, credentials: true },
});

io.use(async (socket, next) => {
  try {
    const token = (socket.handshake.auth?.token as string) || (socket.handshake.query?.token as string);
    if (!token) return next(new Error("Unauthorized"));
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || user.status !== "ACTIVE") return next(new Error("Unauthorized"));
    socket.data.userId = user.id;
    socket.data.roles = payload.roles;
    next();
  } catch {
    next(new Error("Unauthorized"));
  }
});

io.on("connection", async (socket) => {
  const userId = socket.data.userId as string;
  const roles = socket.data.roles as string[];
  socket.join(`user:${userId}`);
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { patientId: true } });
  if (u?.patientId) socket.join(`patient:${u.patientId}`);
  if (roles?.some((r) => ["RECEPTIONIST", "SUPER_ADMIN"].includes(r))) {
    socket.join("reception");
  }
  if (roles?.some((r) => ["DOCTOR", "NURSE", "SUPER_ADMIN"].includes(r))) {
    socket.join("doctors");
  }
  if (roles?.some((r) => ["LAB_TECH", "SUPER_ADMIN"].includes(r))) {
    socket.join("lab");
  }
  socket.join("staff:messaging");
});

setSocketServer(io);

httpServer.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
