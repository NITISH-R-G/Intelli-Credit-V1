import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import multer from "multer";
import * as pdf from "pdf-parse";

dotenv.config();

const upload = multer({ storage: multer.memoryStorage() });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes go here
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // File upload and text extraction endpoint
  app.post("/api/extract-text", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const fileBuffer = req.file.buffer;
      const fileType = req.file.mimetype;

      if (fileType === "application/pdf") {
        // Handle potential default export issue in ESM
        const pdfParser = (pdf as any).default || pdf;
        const data = await pdfParser(fileBuffer);
        return res.json({ text: data.text });
      } else if (fileType.startsWith("image/")) {
        // For images, we return the base64 data to the client
        // and let Gemini handle the OCR.
        const base64Data = fileBuffer.toString("base64");
        return res.json({ base64: base64Data, mimeType: fileType });
      } else {
        return res.status(400).json({ error: "Unsupported file type" });
      }
    } catch (error) {
      console.error("Error extracting text:", error);
      res.status(500).json({ error: "Failed to process file" });
    }
  });

  // Vite middleware for development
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

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
