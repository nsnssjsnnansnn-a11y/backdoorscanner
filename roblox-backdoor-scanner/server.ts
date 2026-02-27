import express from "express";
import { createServer as createViteServer } from "vite";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// In-memory storage for uploaded files (limit 20)
interface StoredFile {
  id: string;
  name: string;
  size: number;
  type: string;
  timestamp: number;
  scanResult: 'clean' | 'infected' | 'unknown';
  buffer: Buffer; // Store file content in memory (careful with size!)
}

let fileHistory: StoredFile[] = [];
const MAX_HISTORY = 20;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB limit

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Increase payload limit for file uploads
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // API Routes
  
  // Get History
  app.get("/api/history", (req, res) => {
    try {
      console.log("GET /api/history hit");
      // Return metadata only, not the buffer
      const history = fileHistory.map(({ buffer, ...meta }) => meta);
      res.setHeader('Cache-Control', 'no-store');
      res.json(history);
    } catch (e) {
      console.error("Error fetching history:", e);
      res.status(500).json({ error: "Internal Server Error" });
    }
  });

  // Upload File (for scanning/history)
  // We expect the client to send the file as base64 or raw bytes in body
  // Actually, let's use multer or just raw body parsing for simplicity if possible,
  // but for binary files, raw body is best.
  // Let's use a simple JSON payload with base64 for now to avoid multipart complexity without multer
  app.post("/api/upload", (req, res) => {
    try {
      const { name, size, type, contentBase64, scanResult } = req.body;
      
      if (!contentBase64) {
        return res.status(400).json({ error: "No content provided" });
      }

      const buffer = Buffer.from(contentBase64, 'base64');
      
      if (buffer.length > MAX_FILE_SIZE) {
        return res.status(400).json({ error: "File too large" });
      }

      const id = Math.random().toString(36).substring(7);
      const newFile: StoredFile = {
        id,
        name,
        size,
        type,
        timestamp: Date.now(),
        scanResult: scanResult || 'unknown',
        buffer
      };

      // Add to history
      fileHistory.unshift(newFile);
      
      // Trim history
      if (fileHistory.length > MAX_HISTORY) {
        fileHistory = fileHistory.slice(0, MAX_HISTORY);
      }

      res.json({ success: true, id });
    } catch (e) {
      console.error("Upload error:", e);
      res.status(500).json({ error: "Upload failed" });
    }
  });

  // Download File
  app.get("/api/download/:id", (req, res) => {
    const file = fileHistory.find(f => f.id === req.params.id);
    if (!file) {
      return res.status(404).send("File not found");
    }

    res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.send(file.buffer);
  });

  // API 404 Handler - Prevent falling through to Vite
  app.use("/api/*", (req, res) => {
    res.status(404).json({ error: "API endpoint not found" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, 'dist')));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
