import { Router } from "express";
import { connect, disconnect, isConnected, getServerInfo } from "../mcp-manager.js";

const router = Router();

router.post("/connect", async (req, res) => {
  try {
    const { url, auth } = req.body;
    if (!url || typeof url !== "string") {
      res.status(400).json({ error: "url is required" });
      return;
    }
    const result = await connect(url, auth);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/disconnect", async (_req, res) => {
  try {
    await disconnect();
    res.json({ status: "disconnected" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/status", (_req, res) => {
  res.json({ connected: isConnected(), serverInfo: getServerInfo() });
});

export default router;
