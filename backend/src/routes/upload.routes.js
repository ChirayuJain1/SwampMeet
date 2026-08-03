const express = require('express');
const fs = require('fs');
const router = express.Router();
const upload = require('../middleware/upload');

// Read the first 12 bytes of a file and verify it matches a known image magic signature.
// Prevents renamed non-image files (e.g. PDF → .jpeg) from being stored.
const isValidImageFile = (filePath) => {
  let fd;
  try {
    const buf = Buffer.alloc(12);
    fd = fs.openSync(filePath, 'r');
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    if (bytesRead < 3) return false;
    // JPEG: FF D8 FF
    if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return true;
    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return true;
    // GIF: 47 49 46 38 (GIF8)
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true;
    // WebP: RIFF????WEBP
    if (bytesRead >= 12 &&
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return true;
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch {}
  }
};

router.post('/', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // Validate actual file content — reject files that merely have an image extension
  if (!isValidImageFile(req.file.path)) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: 'Uploaded file is not a valid image.' });
  }

  res.json({ url: `/uploads/${req.file.filename}` });
});

module.exports = router;
