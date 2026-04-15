import express from 'express';
import {
    resolveLatestTaskPageForClient,
    resolveLatestTaskPageByDomain,
    setTaskPageHtmlSecurityHeaders
} from '../services/pages.service.js';

const router = express.Router();

router.get('/_domain/resolve', (req, res) => {
    try {
        const domain = String(req.query?.domain || '').trim();
        const result = resolveLatestTaskPageByDomain(domain);

        if (!result.success) {
            return res.status(404).json(result);
        }

        return res.json({
            success: true,
            domain: result.domain,
            clientId: result.clientId,
            latest: {
                path: result.latest?.latestPath,
                publicUrl: result.latest?.latestUrl,
                updatedAt: result.latest?.updatedAt
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error?.message || String(error)
        });
    }
});

router.get('/:clientSegment/latest-meta', (req, res) => {
    try {
        const { clientSegment } = req.params;
        const result = resolveLatestTaskPageForClient(clientSegment);
        if (!result.success) {
            return res.status(404).json(result);
        }

        return res.json({
            success: true,
            clientSegment: result.clientSegment,
            fileName: result.fileName,
            relativePath: result.relativePath,
            latestPath: result.latestPath,
            publicUrl: result.publicUrl,
            latestUrl: result.latestUrl,
            updatedAt: result.updatedAt
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error?.message || String(error)
        });
    }
});

const serveLatestHandler = (req, res) => {
    try {
        const { clientSegment } = req.params;
        const result = resolveLatestTaskPageForClient(clientSegment);

        if (!result.success) {
            return res.status(404).json(result);
        }

        setTaskPageHtmlSecurityHeaders(res, result.filePath);
        return res.sendFile(result.filePath);
    } catch (error) {
        return res.status(500).json({
            success: false,
            error: error?.message || String(error)
        });
    }
};

router.get('/:clientSegment/latest', serveLatestHandler);
router.get('/:clientSegment/latest.html', serveLatestHandler);

export default router;
