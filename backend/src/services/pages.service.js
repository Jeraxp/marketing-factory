import fs from 'fs';
import path from 'path';
import { findClientByCustomDomain, normalizeCustomDomain } from './storage.service.js';

const GENERATED_PAGES_DIR = path.join(process.cwd(), 'data', 'generated-pages');

function sanitizeClientSegment(rawValue, fallback = 'client') {
    const normalized = String(rawValue || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const safe = normalized
        .replace(/[\\/]+/g, '-')
        .replace(/\.\.+/g, '.')
        .replace(/[^A-Za-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 120);

    if (!safe || safe === '.' || safe === '..') return fallback;
    return safe;
}

function resolvePublicApiBaseUrl() {
    const candidates = [
        process.env.PUBLIC_API_BASE_URL,
        process.env.API_PUBLIC_BASE_URL,
        process.env.TYPEBOT_LEADS_WEBHOOK_BASE_URL,
        'https://api.taskdun.com.br'
    ];

    for (const candidate of candidates) {
        const value = String(candidate || '').trim();
        if (value) return value.replace(/\/+$/, '');
    }

    return 'https://api.taskdun.com.br';
}

function safeClientPagesDir(clientSegment) {
    const safeClient = sanitizeClientSegment(clientSegment, 'client');
    const root = path.resolve(GENERATED_PAGES_DIR);
    const pagesDir = path.resolve(root, safeClient);
    const rootPrefix = `${root}${path.sep}`;
    if (!(pagesDir === root || pagesDir.startsWith(rootPrefix))) {
        throw new Error(`Invalid pages path for client "${clientSegment}"`);
    }
    return { safeClient, pagesDir, root };
}

function pickLatestHtmlFile(dirPath) {
    if (!fs.existsSync(dirPath)) return null;
    const files = fs.readdirSync(dirPath).filter((name) => /\.html$/i.test(name));
    if (!files.length) return null;

    const stats = files.map((name) => {
        const filePath = path.join(dirPath, name);
        const stat = fs.statSync(filePath);
        return { name, filePath, mtimeMs: stat.mtimeMs };
    });
    stats.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return stats[0] || null;
}

export function resolveLatestTaskPageForClient(clientSegment) {
    try {
        const { safeClient, pagesDir } = safeClientPagesDir(clientSegment);
        const latest = pickLatestHtmlFile(pagesDir);

        if (!latest) {
            return {
                success: false,
                error: 'Nenhuma Task Page encontrada para este cliente.',
                clientSegment: safeClient
            };
        }

        const relativePath = `/api/pages/${encodeURIComponent(safeClient)}/${encodeURIComponent(latest.name)}`;
        const latestPath = `/api/pages/${encodeURIComponent(safeClient)}/latest.html`;
        const apiBase = resolvePublicApiBaseUrl();

        return {
            success: true,
            clientSegment: safeClient,
            fileName: latest.name,
            filePath: latest.filePath,
            relativePath,
            latestPath,
            publicUrl: `${apiBase}${relativePath}`,
            latestUrl: `${apiBase}${latestPath}`,
            updatedAt: new Date(latest.mtimeMs).toISOString()
        };
    } catch (error) {
        return {
            success: false,
            error: error?.message || String(error)
        };
    }
}

export function resolveLatestTaskPageByDomain(domain) {
    try {
        const normalizedDomain = normalizeCustomDomain(domain);
        if (!normalizedDomain) {
            return { success: false, error: 'Domínio vazio.' };
        }

        const found = findClientByCustomDomain(normalizedDomain);
        if (!found?.success || !found?.clientId) {
            return { success: false, error: 'Domínio não encontrado para nenhum cliente.', domain: normalizedDomain };
        }

        const latest = resolveLatestTaskPageForClient(found.clientId);
        if (!latest.success) {
            return {
                success: false,
                error: latest.error || 'Task Page não encontrada para este domínio.',
                domain: normalizedDomain,
                clientId: found.clientId
            };
        }

        return {
            success: true,
            domain: normalizedDomain,
            clientId: found.clientId,
            client: found.client,
            latest
        };
    } catch (error) {
        return {
            success: false,
            error: error?.message || String(error)
        };
    }
}

export function setTaskPageHtmlSecurityHeaders(res, filePath = '') {
    const isHtml = String(filePath || '').toLowerCase().endsWith('.html');
    if (isHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader(
            'Content-Security-Policy',
            "default-src 'self'; " +
            "base-uri 'none'; " +
            "object-src 'none'; " +
            "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; " +
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
            "font-src 'self' https://fonts.gstatic.com data:; " +
            "img-src 'self' data: https: http:; " +
            "connect-src 'self' https: http:; " +
            "frame-src 'self' https: http:; " +
            "frame-ancestors 'self' https://app.taskdun.com.br https://*.taskdun.com.br http://localhost:3001 http://localhost:5173;"
        );
        res.setHeader('Cache-Control', 'private, max-age=120');
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}
