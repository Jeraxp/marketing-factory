import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Define mock data directory (relative to this file: ../../mock_data)
const MOCK_DATA_DIR = path.join(__dirname, '../../mock_data');

/**
 * GET /api/files/:filename
 * Serves a static JSON file from the mock_data directory.
 */
router.get('/:filename', (req, res) => {
    try {
        const { filename } = req.params;

        // Basic security check to prevent directory traversal
        if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
            return res.status(400).json({
                success: false,
                error: 'Invalid filename'
            });
        }

        const filePath = path.join(MOCK_DATA_DIR, filename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                error: 'File not found'
            });
        }

        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const jsonContent = JSON.parse(fileContent);

        res.json({
            success: true,
            data: jsonContent
        });

    } catch (error) {
        console.error(`Error serving file ${req.params.filename}:`, error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

export default router;
