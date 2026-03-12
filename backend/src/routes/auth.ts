import { Router } from "express";
import { finishOAuth, hasOAuthPending, isConnected } from "../mcp-manager.js";

const router = Router();

router.post("/auth/callback", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code || typeof code !== "string") {
      res.status(400).json({ error: "code is required" });
      return;
    }
    const result = await finishOAuth(code);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/auth/status", (_req, res) => {
  res.json({
    connected: isConnected(),
    oauthPending: hasOAuthPending(),
  });
});

export default router;
