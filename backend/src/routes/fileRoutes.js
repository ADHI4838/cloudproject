const express = require("express");
const multer = require("multer");

const router = express.Router();

const {
  uploadFile,
  listFiles,
  viewFile,
  getReplicationStatus
} = require("../controllers/fileController");

// Store uploaded files in memory
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

// Upload
router.post(
  "/upload",
  upload.single("file"),
  uploadFile
);

// List
router.get(
  "/",
  listFiles
);

// View
router.get(
  "/view",
  viewFile
);

// Replication status
router.get(
  "/status",
  getReplicationStatus
);

module.exports = router;
