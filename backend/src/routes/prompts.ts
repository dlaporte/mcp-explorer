import { Router } from "express";
import { listPrompts, getPrompt } from "../mcp-manager.js";

const router = Router();

router.get("/prompts", async (_req, res) => {
  try {
    const result = await listPrompts();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/prompts/get", async (req, res) => {
  try {
    const { name, arguments: args } = req.body;
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }
    const result = await getPrompt(name, args || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
