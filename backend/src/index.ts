import express from "express";
import cors from "cors";
import connectionRoutes from "./routes/connection.js";
import toolsRoutes from "./routes/tools.js";
import resourcesRoutes from "./routes/resources.js";
import promptsRoutes from "./routes/prompts.js";
import authRoutes from "./routes/auth.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use("/api", connectionRoutes);
app.use("/api", toolsRoutes);
app.use("/api", resourcesRoutes);
app.use("/api", promptsRoutes);
app.use("/api", authRoutes);

app.listen(PORT, () => {
  console.log(`MCP Explorer backend running on port ${PORT}`);
});
