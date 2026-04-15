import memoryService from './taila-memory.service.js';
import contextService from './taila-context.service.js';
import config from '../config/taila-memory.config.js';

/**
 * TAILA ASI Kiro IDE Integration Service
 * 
 * Integra o sistema de memória com o workflow do Kiro IDE
 * Captura conversas automaticamente e injeta contexto relevante
 */

class TailaKiroIntegrationService {
    constructor() {
        /** @type {any} */
        this.currentSession = null;
        this.sessionStartTime = null;
    }

    /**
     * Start a new conversation session
     * @param {string} initialMessage - First message from user
     */
    async startSession(initialMessage) {
        this.currentSession = {
            id: `session_${Date.now()}`,
            startTime: new Date(),
            messages: [{ role: 'user', content: initialMessage, timestamp: new Date() }],
            filesModified: new Set(),
            decisions: [],
            codeChanges: []
        };

        this.sessionStartTime = Date.now();

        console.log(`🎬 Nova sessão iniciada: ${this.currentSession.id}`);

        // Retrieve relevant context for initial message
        return await this.getContextForMessage(initialMessage);
    }

    /**
     * Add a message to current session
     * @param {string} role - 'user' or 'assistant'
     * @param {string} content - Message content
     */
    addMessage(role, content) {
        if (!this.currentSession) {
            console.warn('⚠️ Nenhuma sessão ativa');
            return;
        }

        this.currentSession.messages.push({
            role,
            content,
            timestamp: new Date()
        });
    }

    /**
     * Record a file modification
     * @param {string} filePath - Path to modified file
     * @param {string} changes - Description of changes
     * @param {string} reason - Reason for changes
     */
    recordFileModification(filePath, changes, reason) {
        if (!this.currentSession) {
            console.warn('⚠️ Nenhuma sessão ativa');
            return;
        }

        this.currentSession.filesModified.add(filePath);
        this.currentSession.codeChanges.push({
            file: filePath,
            changes,
            reason,
            timestamp: new Date()
        });
    }

    /**
     * Record a technical decision
     * @param {string} decision - The decision made
     * @param {string} reason - Reason for decision
     * @param {string[]} alternatives - Alternatives considered
     */
    recordDecision(decision, reason, alternatives = []) {
        if (!this.currentSession) {
            console.warn('⚠️ Nenhuma sessão ativa');
            return;
        }

        this.currentSession.decisions.push({
            decision,
            reason,
            alternatives,
            timestamp: new Date()
        });
    }

    /**
     * Get relevant context for a message
     * @param {string} message - User message
     * @returns {Promise<Object>} Context object
     */
    async getContextForMessage(message) {
        if (!config.enabled) {
            return { hasContext: false, memories: [] };
        }

        try {
            const context = await contextService.getRelevantContext(message, {
                limit: config.contextLimit,
                threshold: config.relevanceThreshold
            });

            if (context.hasContext) {
                console.log(`💡 Contexto recuperado: ${context.memoriesFound} memórias relevantes`);
            }

            return context;
        } catch (error) {
            console.error('❌ Erro ao recuperar contexto:', error);
            return { hasContext: false, memories: [], error: error.message };
        }
    }

    /**
     * Format context for prompt injection
     * @param {Object} context - Context object from getContextForMessage
     * @returns {string} Formatted context string
     */
    formatContextForPrompt(context) {
        if (!context.hasContext) {
            return '';
        }

        return contextService.formatContextForPrompt(context.memories);
    }

    /**
     * End current session and save to memory
     * @returns {Promise<Object>} Save results
     */
    async endSession() {
        if (!this.currentSession) {
            console.warn('⚠️ Nenhuma sessão ativa para finalizar');
            return { success: false, reason: 'no_active_session' };
        }

        if (!config.enabled) {
            console.log('ℹ️ Sistema de memória desabilitado, sessão não será salva');
            this.currentSession = null;
            return { success: false, reason: 'memory_disabled' };
        }

        try {
            await memoryService.initialize();

            const session = this.currentSession;
            const durationMinutes = Math.round((Date.now() - (this.sessionStartTime || Date.now())) / 60000);

            // Build conversation content
            const conversationContent = session.messages
                .map(msg => `[${msg.role}]: ${msg.content}`)
                .join('\n\n');

            // Extract topics from messages (simple keyword extraction)
            const topics = this._extractTopics(conversationContent);

            // Store conversation
            const convId = await memoryService.storeConversation(
                { content: conversationContent },
                {
                    duration_minutes: durationMinutes,
                    messages_count: session.messages.length,
                    topics,
                    files_modified: Array.from(session.filesModified),
                    decisions_made: session.decisions.length,
                    code_created: session.codeChanges.length > 0
                }
            );

            console.log(`💾 Conversa salva: ${convId}`);

            // Store code changes
            const codeChangeIds = [];
            for (const change of session.codeChanges) {
                const codeId = await memoryService.storeCodeChange(
                    change.file,
                    change.changes,
                    change.reason,
                    {
                        related_conversation: convId
                    }
                );
                codeChangeIds.push(codeId);
            }

            if (codeChangeIds.length > 0) {
                console.log(`💾 ${codeChangeIds.length} mudanças de código salvas`);
            }

            // Store technical decisions
            const decisionIds = [];
            for (const decision of session.decisions) {
                const decId = await memoryService.storeTechnicalDecision(
                    decision.decision,
                    decision.reason,
                    decision.alternatives,
                    {
                        related_conversation: convId,
                        related_files: Array.from(session.filesModified)
                    }
                );
                decisionIds.push(decId);
            }

            if (decisionIds.length > 0) {
                console.log(`💾 ${decisionIds.length} decisões técnicas salvas`);
            }

            // Clear session
            this.currentSession = null;
            this.sessionStartTime = null;

            return {
                success: true,
                conversationId: convId,
                codeChanges: codeChangeIds.length,
                decisions: decisionIds.length,
                duration: durationMinutes
            };

        } catch (error) {
            console.error('❌ Erro ao salvar sessão:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Extract topics from conversation content
     * @private
     * @param {string} content - Conversation content
     * @returns {string[]} Array of topics
     */
    _extractTopics(content) {
        const keywords = [
            'frontend', 'backend', 'api', 'database', 'aws', 'bedrock',
            'react', 'node', 'express', 'chromadb', 'embedding', 'memory',
            'taila', 'dunner', 'taskelangelo', 'fluxen', 'alcateia',
            'vite', 'typescript', 'javascript', 'config', 'service',
            'test', 'debug', 'error', 'fix', 'feature', 'refactor'
        ];

        const lowerContent = content.toLowerCase();
        const foundTopics = keywords.filter(keyword =>
            lowerContent.includes(keyword)
        );

        return [...new Set(foundTopics)]; // Remove duplicates
    }

    /**
     * Get current session info
     * @returns {Object|null} Session info or null
     */
    getCurrentSession() {
        if (!this.currentSession) {
            return null;
        }

        return {
            id: this.currentSession.id,
            duration: Math.round((Date.now() - (this.sessionStartTime || Date.now())) / 60000),
            messages: this.currentSession.messages.length,
            filesModified: this.currentSession.filesModified.size,
            decisions: this.currentSession.decisions.length
        };
    }
}

// Export singleton instance
const kiroIntegration = new TailaKiroIntegrationService();
export default kiroIntegration;
