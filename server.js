// server.js
import "dotenv/config";
import { createApp } from "./src/app.js";

const PORT = process.env.PORT || 3000;
const app = createApp();

app.listen(PORT, () => {
  console.log(`Digital Site API listening on http://localhost:${PORT}`);
  console.log(`Health check:            http://localhost:${PORT}/api/health`);
  console.log(`Demo frontend:           http://localhost:${PORT}/`);
});
