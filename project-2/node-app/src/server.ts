import express, { Request, Response } from "express";
import os from "os";

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.get("/", (_req: Request, res: Response) => {
  res.json({
    message: "Hello World!",
    hostname: os.hostname()
  });
});

app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "healthy" });
});

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server started on port ${PORT}`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down...`);
  server.close(() => process.exit(0));
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
