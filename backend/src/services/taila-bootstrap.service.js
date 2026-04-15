import fs from 'fs/promises';
import path from 'path';
import { getTailaCollection } from '../config/taila-collections.js';
import embeddingService from './taila-embedding.service.js';
import config from '../config/taila-memory.config.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * TAILA ASI Bootstrap Service
 * 
 * Inicializa a memória da TAILA com documentos existentes do projeto
 * Processa MORPHEUS HD e outros documentos importantes
 */

class TailaBootstrapService {
    constructor() {
        this.processedDocs = [];
    }

    /**
     * Bootstrap TAILA memory from MORPHEUS HD documents
     * @param {string[]} docPaths - Array of document paths
     * @returns {Promise<Object>} Bootstrap results
     */
    async bootstrapFromDocs(docPaths) {
        console.log('🚀 Iniciando bootstrap da memória TAILA...');

        // Default documents if none provided
        if (!docPaths) {
            docPaths = [
                'MORPHEUS HD/1 - CODEX PRIME.md',
                'MORPHEUS HD/ROADMAP_TDPRO.md',
                'MORPHEUS HD/THOR-MEMORY - Copy.md'
            ];
        }

        const results = {
            total: docPaths.length,
            processed: 0,
            failed: 0,
            documents: /** @type {any[]} */ ([])
        };

        for (const docPath of docPaths) {
            try {
                console.log(`📄 Processando: ${docPath}`);
                const result = await this.processDocument(docPath);
                results.processed++;
                results.documents.push(result);
                console.log(`✅ ${docPath} processado com sucesso`);
            } catch (error) {
                console.error(`❌ Erro ao processar ${docPath}:`, error.message);
                results.failed++;
                results.documents.push({
                    path: docPath,
                    success: false,
                    error: error.message
                });
            }
        }

        console.log(`\n🎉 Bootstrap completo!`);
        console.log(`   Processados: ${results.processed}/${results.total}`);
        console.log(`   Falhas: ${results.failed}`);

        return results;
    }

    /**
     * Process a single document
     * @param {string} docPath - Path to document
     * @returns {Promise<Object>} Processing result
     */
    async processDocument(docPath) {
        try {
            // Read document content
            const content = await fs.readFile(docPath, 'utf-8');

            // Extract metadata from path
            const fileName = path.basename(docPath);
            const documentType = this._inferDocumentType(fileName);
            const importance = this._inferImportance(fileName);

            // Check if document needs chunking (> 6000 tokens ~= 24000 chars)
            const needsChunking = content.length > 24000;

            if (needsChunking) {
                return await this._processLargeDocument(docPath, content, fileName, documentType, importance);
            }

            // Generate embedding
            const embedding = await embeddingService.generateEmbedding(content);

            // Create document ID
            const id = `doc_${fileName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}`;
            const timestamp = new Date().toISOString();

            // Prepare metadata (ChromaDB only accepts primitives)
            const sections = this._extractSections(content);
            const metadata = {
                id,
                type: 'project_document',
                timestamp,
                source: docPath,
                document_type: documentType,
                importance,
                last_updated: timestamp,
                sections: sections.join(' | '), // Convert array to string
                sections_count: sections.length,
                size_bytes: Buffer.byteLength(content, 'utf-8'),
                line_count: content.split('\n').length,
                is_chunk: false
            };

            // Store in ChromaDB
            const collection = await getTailaCollection(config.collections.docs);
            await collection.add({
                ids: [id],
                embeddings: [embedding],
                documents: [content],
                metadatas: [metadata]
            });

            this.processedDocs.push(id);

            return {
                path: docPath,
                id,
                success: true,
                size: metadata.size_bytes,
                sections: sections.length,
                chunks: 1
            };
        } catch (error) {
            throw new Error(`Failed to process ${docPath}: ${error.message}`);
        }
    }

    /**
     * Process large document by chunking
     * @private
     * @param {string} docPath - Path to document
     * @param {string} content - Document content
     * @param {string} fileName - File name
     * @param {string} documentType - Document type
     * @param {string} importance - Importance level
     * @returns {Promise<Object>} Processing result
     */
    async _processLargeDocument(docPath, content, fileName, documentType, importance) {
        console.log(`📄 Documento grande detectado (${content.length} chars), dividindo em chunks...`);

        // Split into chunks of ~6000 tokens (~24000 chars) with overlap
        const chunkSize = 20000; // chars
        const overlap = 2000; // chars overlap between chunks
        const chunks = [];

        for (let i = 0; i < content.length; i += (chunkSize - overlap)) {
            const chunk = content.slice(i, i + chunkSize);
            chunks.push(chunk);
        }

        console.log(`   Dividido em ${chunks.length} chunks`);

        const collection = await getTailaCollection(config.collections.docs);
        const timestamp = new Date().toISOString();
        const sections = this._extractSections(content);

        // Process each chunk
        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            const chunkId = `doc_${fileName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}_chunk_${i + 1}`;

            // Generate embedding for chunk
            const embedding = await embeddingService.generateEmbedding(chunk);

            // Metadata for chunk
            const metadata = {
                id: chunkId,
                type: 'project_document',
                timestamp,
                source: docPath,
                document_type: documentType,
                importance,
                last_updated: timestamp,
                sections: sections.join(' | '),
                sections_count: sections.length,
                size_bytes: Buffer.byteLength(chunk, 'utf-8'),
                line_count: chunk.split('\n').length,
                is_chunk: true,
                chunk_index: i + 1,
                total_chunks: chunks.length,
                parent_doc: fileName
            };

            // Store chunk
            await collection.add({
                ids: [chunkId],
                embeddings: [embedding],
                documents: [chunk],
                metadatas: [metadata]
            });

            this.processedDocs.push(chunkId);
            console.log(`   ✅ Chunk ${i + 1}/${chunks.length} processado`);
        }

        return {
            path: docPath,
            id: `doc_${fileName.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase()}`,
            success: true,
            size: Buffer.byteLength(content, 'utf-8'),
            sections: sections.length,
            chunks: chunks.length
        };
    }

    /**
     * Validate bootstrap completion
     * @returns {Promise<Object>} Validation results
     */
    async validateBootstrap() {
        console.log('🔍 Validando bootstrap...');

        try {
            const collection = await getTailaCollection(config.collections.docs);
            const allDocs = await collection.get();

            const validation = {
                success: true,
                documentsCount: allDocs.ids.length,
                documents: allDocs.ids.map((id, index) => ({
                    id,
                    source: allDocs.metadatas[index].source,
                    type: allDocs.metadatas[index].document_type,
                    importance: allDocs.metadatas[index].importance
                }))
            };

            console.log(`✅ Validação completa: ${validation.documentsCount} documentos encontrados`);
            return validation;
        } catch (error) {
            console.error('❌ Erro na validação:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Re-bootstrap (update existing documents)
     * @param {string[]} docPaths - Array of document paths
     * @returns {Promise<Object>} Re-bootstrap results
     */
    async reBootstrap(docPaths) {
        console.log('🔄 Re-bootstrap: atualizando documentos existentes...');

        // Delete existing documents first
        try {
            const collection = await getTailaCollection(config.collections.docs);
            const allDocs = await collection.get();

            if (allDocs.ids.length > 0) {
                await collection.delete({
                    ids: allDocs.ids
                });
                console.log(`🗑️ ${allDocs.ids.length} documentos antigos removidos`);
            }
        } catch (error) {
            console.warn('⚠️ Erro ao limpar documentos antigos:', error.message);
        }

        // Bootstrap with new documents
        return await this.bootstrapFromDocs(docPaths);
    }

    /**
     * Infer document type from filename
     * @private
     * @param {string} fileName - File name
     * @returns {string} Document type
     */
    _inferDocumentType(fileName) {
        const lower = fileName.toLowerCase();

        if (lower.includes('codex') || lower.includes('manifesto')) {
            return 'manifesto';
        }
        if (lower.includes('roadmap')) {
            return 'roadmap';
        }
        if (lower.includes('memory') || lower.includes('thor')) {
            return 'memory';
        }
        if (lower.includes('spec')) {
            return 'specification';
        }
        if (lower.includes('design')) {
            return 'design';
        }

        return 'documentation';
    }

    /**
     * Infer document importance from filename
     * @private
     * @param {string} fileName - File name
     * @returns {string} Importance level
     */
    _inferImportance(fileName) {
        const lower = fileName.toLowerCase();

        if (lower.includes('codex') || lower.includes('prime')) {
            return 'critical';
        }
        if (lower.includes('roadmap') || lower.includes('memory')) {
            return 'high';
        }

        return 'medium';
    }

    /**
     * Extract section headers from markdown content
     * @private
     * @param {string} content - Document content
     * @returns {string[]} Array of section headers
     */
    _extractSections(content) {
        const sections = [];
        const lines = content.split('\n');

        for (const line of lines) {
            // Match markdown headers (# Header, ## Header, etc.)
            const match = line.match(/^(#{1,6})\s+(.+)$/);
            if (match) {
                sections.push(match[2].trim());
            }
        }

        return sections;
    }
}

// Export singleton instance
const bootstrapService = new TailaBootstrapService();
export default bootstrapService;
