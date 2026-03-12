import { Router } from "express";
import { listResources, readResource, listResourceTemplates } from "../mcp-manager.js";

const router = Router();

router.get("/resources", async (_req, res) => {
  try {
    const result = await listResources();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/resources/read", async (req, res) => {
  try {
    const { uri } = req.body;
    if (!uri) {
      res.status(400).json({ error: "uri is required" });
      return;
    }
    const result = await readResource(uri);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/resource-templates", async (_req, res) => {
  try {
    const result = await listResourceTemplates();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
