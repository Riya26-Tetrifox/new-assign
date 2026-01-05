import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { parseXML } from "./src/parser/xmlParser.js";
import { classifyParcelObj } from "./src/routing/classifier.js";
import cors from "cors";

// Ensure uploads folder exists
const UPLOADS_DIR = path.resolve("uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR);
}

// Multer setup
const upload = multer({ dest: UPLOADS_DIR });

const app = express();
app.use(express.static("public"));
app.use(cors());

const PORT = process.env.PORT || 3000;

// Root route
app.get("/", (req, res) => {
  res.send("Parcel Routing API is running. Use POST /upload to send XML.");
});

// POST endpoint to upload XML
app.post("/upload", upload.single("xmlfile"), async (req, res) => {
  console.log("Upload API hit"); // Debug log

  try {
    if (!req.file) {
      console.log("No file uploaded:", req.file);
      return res.status(400).json({ error: "No file uploaded" });
    }

    const xmlPath = path.resolve(req.file.path);
    console.log("File path:", xmlPath);

    let data;
    try {
      data = await parseXML(xmlPath);
      console.log("Parsed XML successfully");
    } catch (err) {
      console.error("XML parsing error:", err);
      return res.status(400).json({ error: "Invalid XML format" });
    }

    const parcelsNode = data?.Container?.parcels?.Parcel;
    if (!parcelsNode) {
      console.log("No parcels found in XML");
      return res.status(400).json({ error: "No parcels found" });
    }

    const parcelsArray = Array.isArray(parcelsNode) ? parcelsNode : [parcelsNode];

    const results = parcelsArray.map((p, idx) => {
      const id = `${data.Container.Id}-${idx + 1}`;
      return classifyParcelObj(p, id);
    });

    // Delete uploaded file safely
    try {
      fs.unlinkSync(xmlPath);
    } catch (err) {
      console.error("Failed to delete uploaded file:", err);
    }

    res.json(results);
  } catch (err) {
    console.error("Error in /upload route:", err);
    res.status(500).json({ error: "Error processing XML" });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
