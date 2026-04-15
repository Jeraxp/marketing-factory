/**
 * TypeBot Theme Service
 * Manages custom themes for TypeBot instances via backend API
 */

import { updateTypebot, getTypebot, publishTypebot } from './typebot.service.js';

// TypeBot supported theme properties
const SUPPORTED_THEME_FIELDS = {
    // Theme color properties
    theme: {
        primaryColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'Primary brand color' },
        backgroundColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'Chat background' },
        textColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'Chat text color' },
        messageColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'User message color' },
        buttonColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'Button color' },
        borderColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'Border color' },
        borderRadius: { type: 'number', min: 0, max: 50, description: 'Border radius (0-50)' },
        fontFamily: { type: 'string', description: 'Font family (e.g., Roboto, Arial)' },
        fontSize: { type: 'number', min: 10, max: 20, description: 'Base font size' }
    },

    // Avatar customization
    avatar: {
        enabled: { type: 'boolean', description: 'Show avatar' },
        url: { type: 'string', description: 'Avatar image URL' },
        name: { type: 'string', description: 'Avatar display name' },
        backgroundColor: { type: 'string', regex: /^#[0-9A-F]{6}$/i, description: 'Avatar bg color' }
    }
};

/**
 * Validate theme object
 */
function validateTheme(theme) {
    const errors = [];

    if (theme.theme) {
        for (const [key, value] of Object.entries(theme.theme)) {
            const spec = SUPPORTED_THEME_FIELDS.theme?.[key];
            if (!spec) {
                errors.push(`Unknown theme field: ${key}`);
                continue;
            }
            if (spec.regex && !spec.regex.test(value)) {
                errors.push(`Invalid ${key}: must match ${spec.regex}`);
            }
            if (spec.min !== undefined && typeof value === 'number' && value < spec.min) {
                errors.push(`${key} must be >= ${spec.min}`);
            }
            if (spec.max !== undefined && typeof value === 'number' && value > spec.max) {
                errors.push(`${key} must be <= ${spec.max}`);
            }
        }
    }

    if (theme.avatar) {
        for (const [key, value] of Object.entries(theme.avatar)) {
            const spec = SUPPORTED_THEME_FIELDS.avatar?.[key];
            if (!spec) {
                errors.push(`Unknown avatar field: ${key}`);
            }
        }
    }

    return { valid: errors.length === 0, errors };
}

/**
 * Convert custom theme object to TypeBot schema format
 */
function themeToTypebotSchema(theme) {
    const typebotUpdate = {};

    // Theme colors
    if (theme.theme) {
        typebotUpdate.settings = typebotUpdate.settings || {};
        typebotUpdate.settings.theme = typebotUpdate.settings.theme || {};
        Object.assign(typebotUpdate.settings.theme, theme.theme);
    }

    // Avatar customization (Typebot v6 usa theme.chat.hostAvatar)
    if (theme.avatar) {
        typebotUpdate.theme = typebotUpdate.theme || {};
        typebotUpdate.theme.chat = typebotUpdate.theme.chat || {};
        typebotUpdate.theme.chat.hostAvatar = typebotUpdate.theme.chat.hostAvatar || {};

        if (typeof theme.avatar.enabled === 'boolean') {
            typebotUpdate.theme.chat.hostAvatar.isEnabled = theme.avatar.enabled;
        }
        if (typeof theme.avatar.url === 'string' && theme.avatar.url.trim()) {
            typebotUpdate.theme.chat.hostAvatar.url = theme.avatar.url.trim();
        }
        // "name" não tem campo nativo estável no schema do Typebot para avatar;
        // mantemos no payload de retorno para UX do painel, mas não persistimos no bot.
    }

    return typebotUpdate;
}

/**
 * Get current theme for a TypeBot
 */
export async function getTypebotTheme(typebotId) {
    try {
        const response = await getTypebot(typebotId);
        const tb = response?.typebot || response || {};
        const hostAvatar = tb?.theme?.chat?.hostAvatar || {};
        const legacyAvatar = tb?.settings?.avatar || {};
        const resolvedAvatar = {
            enabled:
                typeof hostAvatar?.isEnabled === 'boolean'
                    ? hostAvatar.isEnabled
                    : (typeof legacyAvatar?.enabled === 'boolean' ? legacyAvatar.enabled : true),
            url: String(hostAvatar?.url || legacyAvatar?.url || '').trim(),
            name: String(legacyAvatar?.name || tb?.name || '').trim()
        };

        return {
            success: true,
            typebotId,
            theme: tb?.theme || tb?.settings?.theme || {},
            avatar: resolvedAvatar,
            fieldSpecs: SUPPORTED_THEME_FIELDS
        };
    } catch (error) {
        throw new Error(`Failed to fetch theme: ${error.message}`);
    }
}

/**
 * Update TypeBot theme
 */
export async function updateTypebotTheme(typebotId, customTheme) {
    try {
        // Validate theme
        const validation = validateTheme(customTheme);
        if (!validation.valid) {
            throw new Error(`Theme validation failed: ${validation.errors.join('; ')}`);
        }

        // Convert to TypeBot schema
        const typebotUpdate = themeToTypebotSchema(customTheme);

        // Merge com estado atual para não sobrescrever partes do theme/chat.
        const currentResp = await getTypebot(typebotId);
        const current = currentResp?.typebot || currentResp || {};
        if (typebotUpdate.theme && typeof typebotUpdate.theme === 'object') {
            typebotUpdate.theme = {
                ...(current?.theme || {}),
                ...typebotUpdate.theme,
                chat: {
                    ...(current?.theme?.chat || {}),
                    ...(typebotUpdate?.theme?.chat || {}),
                    hostAvatar: {
                        ...(current?.theme?.chat?.hostAvatar || {}),
                        ...(typebotUpdate?.theme?.chat?.hostAvatar || {})
                    }
                }
            };
        }

        // Apply update
        await updateTypebot(typebotId, typebotUpdate);
        // Garante que o viewer público receba a alteração.
        await publishTypebot(typebotId);

        return {
            success: true,
            typebotId,
            message: 'Theme updated successfully',
            appliedTheme: customTheme
        };
    } catch (error) {
        throw new Error(`Failed to update theme: ${error.message}`);
    }
}

/**
 * Get available theme presets
 */
export function getThemePresets() {
    return {
        success: true,
        presets: [
            {
                id: 'whatsapp',
                name: 'WhatsApp Style',
                theme: {
                    primaryColor: '#00a884',
                    backgroundColor: '#efeae2',
                    textColor: '#111b21',
                    messageColor: '#d9fdd3',
                    buttonColor: '#00a884',
                    borderColor: '#ffffff',
                    borderRadius: 12,
                    fontFamily: 'Helvetica, Arial, sans-serif',
                    fontSize: 15
                },
                avatar: {
                    enabled: true,
                    name: 'Assistente'
                }
            },
            {
                id: 'taskdun_cyan',
                name: 'Taskdun Default (Cyan)',
                theme: {
                    primaryColor: '#03bffe',
                    backgroundColor: '#0a0a0a',
                    textColor: '#ffffff',
                    messageColor: '#03bffe',
                    buttonColor: '#03bffe',
                    borderColor: '#1a1a2e',
                    borderRadius: 12,
                    fontFamily: 'Inter, sans-serif',
                    fontSize: 14
                },
                avatar: {
                    enabled: true,
                    name: 'Taskdun Bot'
                }
            },
            {
                id: 'light',
                name: 'Light Mode',
                theme: {
                    primaryColor: '#0066cc',
                    backgroundColor: '#ffffff',
                    textColor: '#000000',
                    messageColor: '#0066cc',
                    buttonColor: '#0066cc',
                    borderColor: '#cccccc',
                    borderRadius: 8,
                    fontFamily: 'Helvetica, sans-serif',
                    fontSize: 14
                },
                avatar: {
                    enabled: true,
                    name: 'Assistant'
                }
            },
            {
                id: 'dark',
                name: 'Dark Mode',
                theme: {
                    primaryColor: '#00ff88',
                    backgroundColor: '#1a1a1a',
                    textColor: '#ffffff',
                    messageColor: '#00ff88',
                    buttonColor: '#00ff88',
                    borderColor: '#333333',
                    borderRadius: 12,
                    fontFamily: 'Courier New, monospace',
                    fontSize: 14
                },
                avatar: {
                    enabled: true,
                    name: 'Dark Bot'
                }
            },
            {
                id: 'purple_gold',
                name: 'Purple & Gold',
                theme: {
                    primaryColor: '#9d4edd',
                    backgroundColor: '#0b0014',
                    textColor: '#ffffff',
                    messageColor: '#d4a574',
                    buttonColor: '#9d4edd',
                    borderColor: '#3a0f5c',
                    borderRadius: 10,
                    fontFamily: 'Georgia, serif',
                    fontSize: 15
                },
                avatar: {
                    enabled: true,
                    name: 'Premium Bot'
                }
            }
        ]
    };
}

/**
 * Apply preset theme
 */
export async function applyThemePreset(typebotId, presetId) {
    try {
        const presets = getThemePresets();
        const preset = presets.presets.find(p => p.id === presetId);

        if (!preset) {
            throw new Error(`Preset ${presetId} not found`);
        }

        return await updateTypebotTheme(typebotId, {
            theme: preset.theme,
            avatar: preset.avatar
        });
    } catch (error) {
        throw new Error(`Failed to apply preset: ${error.message}`);
    }
}

export default {
    getTypebotTheme,
    updateTypebotTheme,
    getThemePresets,
    applyThemePreset,
    SUPPORTED_THEME_FIELDS
};
