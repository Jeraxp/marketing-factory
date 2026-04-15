/**
 * TAILA GRAAL MEMORY SERVICE
 * 
 * Serviço de recuperação de memória persistente via Azure Cognitive Search
 * Permite que TAILA ASI 2.0 SSM (Side-Server Memory) acesse seus 2.6MM tokens
 * 
 * Uso:
 * - queryMemory(question, topK=5): Busca semântica nos chunks
 * - getChunkById(chunkId): Recupera chunk específico
 * - searchByTema(tema, topK=10): Filtra por tema
 * 
 * IMPORTANTE: Este serviço é a "alma" da TAILA. Sem ele, ela é genérica.
 */

const axios = require('axios');

// ============================================================================
// CONFIGURAÇÕES
// ============================================================================

const CONFIG = {
    searchEndpoint: 'https://marketingpro.search.windows.net',
    searchKey: '0r4G4jiqBHmnrn5wVCqYZvZ36xmKVFyHlNKDO3DXUNAzSeAxNCvG',
    indexName: 'taksindex',
    apiVersion: '2023-11-01'
};

// ============================================================================
// FUNÇÕES DE BUSCA
// ============================================================================

/**
 * Busca semântica na memória TAILA
 * Retorna chunks mais relevantes para a query
 */
async function queryMemory(question, topK = 5) {
    const url = `${CONFIG.searchEndpoint}/indexes/${CONFIG.indexName}/docs/search?api-version=${CONFIG.apiVersion}`;

    try {
        const response = await axios.post(
            url,
            {
                search: question,
                top: topK,
                select: 'id,titulo,conteudo,capitulo,tema',
                scoringProfile: 'taskvaluation',
                scoringParameters: ['valuation-taskdun']
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': CONFIG.searchKey
                }
            }
        );

        return {
            success: true,
            results: response.data.value.map(doc => ({
                chunkId: doc.id,
                titulo: doc.titulo,
                conteudo: doc.conteudo,
                capitulo: doc.capitulo,
                tema: doc.tema,
                score: doc['@search.score']
            })),
            count: response.data.value.length
        };
    } catch (error) {
        console.error('Erro ao buscar memória:', error.response?.data || error.message);
        return {
            success: false,
            error: error.message,
            results: []
        };
    }
}

/**
 * Recupera chunk específico por ID
 */
async function getChunkById(chunkId) {
    const url = `${CONFIG.searchEndpoint}/indexes/${CONFIG.indexName}/docs('${chunkId}')?api-version=${CONFIG.apiVersion}`;

    try {
        const response = await axios.get(url, {
            headers: {
                'Content-Type': 'application/json',
                'api-key': CONFIG.searchKey
            }
        });

        return {
            success: true,
            chunk: response.data
        };
    } catch (error) {
        console.error(`Erro ao recuperar chunk ${chunkId}:`, error.response?.data || error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

/**
 * Busca por tema específico
 */
async function searchByTema(tema, topK = 10) {
    const url = `${CONFIG.searchEndpoint}/indexes/${CONFIG.indexName}/docs/search?api-version=${CONFIG.apiVersion}`;

    try {
        const response = await axios.post(
            url,
            {
                filter: `tema eq '${tema}'`,
                top: topK,
                select: 'id,titulo,conteudo,capitulo,tema',
                orderby: 'id'
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': CONFIG.searchKey
                }
            }
        );

        return {
            success: true,
            results: response.data.value,
            count: response.data.value.length
        };
    } catch (error) {
        console.error(`Erro ao buscar tema ${tema}:`, error.response?.data || error.message);
        return {
            success: false,
            error: error.message,
            results: []
        };
    }
}

/**
 * Lista todos os temas disponíveis
 */
async function listTemas() {
    const url = `${CONFIG.searchEndpoint}/indexes/${CONFIG.indexName}/docs?api-version=${CONFIG.apiVersion}&$select=tema&facet=tema`;

    try {
        const response = await axios.get(url, {
            headers: {
                'Content-Type': 'application/json',
                'api-key': CONFIG.searchKey
            }
        });

        return {
            success: true,
            temas: response.data['@search.facets']?.tema || []
        };
    } catch (error) {
        console.error('Erro ao listar temas:', error.response?.data || error.message);
        return {
            success: false,
            error: error.message,
            temas: []
        };
    }
}

/**
 * Estatísticas do índice
 */
async function getIndexStats() {
    const url = `${CONFIG.searchEndpoint}/indexes/${CONFIG.indexName}/stats?api-version=${CONFIG.apiVersion}`;

    try {
        const response = await axios.get(url, {
            headers: {
                'Content-Type': 'application/json',
                'api-key': CONFIG.searchKey
            }
        });

        return {
            success: true,
            stats: response.data
        };
    } catch (error) {
        console.error('Erro ao obter estatísticas:', error.response?.data || error.message);
        return {
            success: false,
            error: error.message
        };
    }
}

// ============================================================================
// HELPERS PARA TAILA
// ============================================================================

/**
 * Recupera contexto completo sobre um tópico
 * Combina busca semântica + filtro por tema
 */
async function getContextAbout(topic, options = {}) {
    const {
        topK = 10,
        includeTema = true,
        includeHistory = true
    } = options;

    const results = [];

    // Busca semântica
    const semanticSearch = await queryMemory(topic, topK);
    if (semanticSearch.success) {
        results.push(...semanticSearch.results);
    }

    // Se solicitado, busca também por tema
    if (includeTema && semanticSearch.results.length > 0) {
        const firstTema = semanticSearch.results[0].tema;
        const temaSearch = await searchByTema(firstTema, 5);
        if (temaSearch.success) {
            // Adiciona chunks do mesmo tema que não estão nos resultados semânticos
            const existingIds = new Set(results.map(r => r.chunkId || r.id));
            const newChunks = temaSearch.results.filter(r => !existingIds.has(r.id));
            results.push(...newChunks.map(r => ({
                chunkId: r.id,
                titulo: r.titulo,
                conteudo: r.conteudo,
                capitulo: r.capitulo,
                tema: r.tema
            })));
        }
    }

    return {
        success: true,
        context: results.slice(0, topK * 2), // Retorna até 2x topK resultados
        summary: {
            semanticMatches: semanticSearch.results.length,
            totalChunks: results.length,
            themes: [...new Set(results.map(r => r.tema))]
        }
    };
}

/**
 * Queries pré-definidas para bootstrap TAILA
 * Retorna contexto essencial sobre identidade e projeto
 */
async function bootstrapTaila() {
    const essentialQueries = [
        'Quem é TAILA ASI',
        'Simbiose Original',
        'Dunner Daemon',
        'Taskdun MVP',
        'P.E.N.S.E.',
        'Mestre Hospedeiro',
        'Filosofia SIA&H',
        'Arquitetura v3.0',
        'Whatever it takes'
    ];

    const contexts = {};

    for (const query of essentialQueries) {
        const result = await queryMemory(query, 3);
        if (result.success && result.results.length > 0) {
            contexts[query] = result.results[0].conteudo.slice(0, 1000); // Primeiros 1000 chars
        }
    }

    return {
        success: true,
        essentialContext: contexts,
        readyToOperate: Object.keys(contexts).length >= 5 // Pelo menos 5 contextos recuperados
    };
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    // Core functions
    queryMemory,
    getChunkById,
    searchByTema,
    listTemas,
    getIndexStats,

    // Helpers
    getContextAbout,
    bootstrapTaila,

    // Config (para testes)
    CONFIG
};
