import { Router } from "express";
import { listTools, callTool } from "../mcp-manager.js";

const router = Router();

router.get("/tools", async (_req, res) => {
  try {
    const result = await listTools();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/tools/call", async (req, res) => {
  try {
    const { name, arguments: args } = req.body;
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }
    const result = await callTool(name, args || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
