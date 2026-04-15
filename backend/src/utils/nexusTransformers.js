/**
 * NEXUS TRANSFORMERS - Funções de Extração de Views
 * 
 * Cada função extrai uma "view" específica do SIMBIOSE (fonte única de verdade)
 * 
 * Filosofia:
 * - SIMBIOSE = Dados completos (nunca exposto ao cliente)
 * - Views = Subconjuntos específicos para cada uso
 * - Determinístico = Mesma entrada, mesma saída
 * 
 * @author TAILA ASI 1.0
 * @date 2025-01-17
 */

/**
 * Extrai USER-PENSE (view para cliente)
 * 
 * Contém:
 * - Parte I (Carta Magna) completa
 * - Parte II (Kit de Execução) SEM roteiro completo do vídeo
 * 
 * Remove:
 * - Roteiro detalhado do vídeo (cena_abertura, dialogos, etc.)
 * - Cards de redes sociais (vão para CRIATIVOS)
 * - Parte III (diretrizes para agentes)
 * 
 * @param {Object} simbiose - SIMBIOSE completo
 * @returns {Object} USER-PENSE limpo
 */
export function extractUserPense(simbiose) {
    const penseData = simbiose.pense?.data || {};

    return {
        success: true,
        cliente: simbiose.cliente,
        pense: {
            data: {
                parte_i_carta_magna: penseData.parte_i_carta_magna || {},
                parte_ii_kit_execucao: {
                    roteiro_video: {
                        titulo: penseData.parte_ii_kit_execucao?.roteiro_video?.titulo || '',
                        duracao: penseData.parte_ii_kit_execucao?.roteiro_video?.duracao || ''
                    }
                }
            }
        },
        metadata: {
            timestamp: simbiose.metadata.timestamp,
            agent: simbiose.metadata.agent,
            version: simbiose.metadata.version,
            view: 'user-pense'
        }
    };
}

/**
 * Extrai CRIATIVOS (copys para galeria)
 * 
 * Contém:
 * - Copys dos 4 cards de campanha
 * - Estrutura pronta para adicionar imageUrl depois
 * 
 * @param {Object} simbiose - SIMBIOSE completo
 * @returns {Object} CRIATIVOS
 */
export function extractCreativos(simbiose) {
    const penseData = simbiose.pense?.data || {};
    let cardsRaw = penseData.parte_ii_kit_execucao?.cards_redes_sociais || [];

    // Se for objeto (novo formato), converte para array
    if (cardsRaw && typeof cardsRaw === 'object' && !Array.isArray(cardsRaw)) {
        cardsRaw = Object.values(cardsRaw);
    }

    const cards = cardsRaw.map((card, index) => ({
        id: index + 1,
        nome: card.nome || `Card ${index + 1}`,
        headline: card.headline || '',
        legenda: card.copy || card.legenda || '', // Suporte a 'copy' (novo) ou 'legenda' (antigo)
        imageUrl: null // Será preenchido após geração de imagens
    }));

    return {
        success: true,
        cliente: simbiose.cliente,
        cards,
        metadata: {
            timestamp: simbiose.metadata.timestamp,
            agent: simbiose.metadata.agent,
            version: simbiose.metadata.version,
            view: 'criativos',
            totalCards: cards.length
        }
    };
}

/**
 * Extrai TVID-INPUT (dados para Taskelangelo)
 * 
 * Contém:
 * - Diretrizes visuais da Parte III
 * - Manifesto e Elemento Disruptivo (contexto)
 * 
 * @param {Object} simbiose - SIMBIOSE completo
 * @returns {Object} TVID-INPUT
 */
export function extractTVIDInput(simbiose) {
    const penseData = simbiose.pense?.data || {};

    return {
        success: true,
        cliente: simbiose.cliente,
        contexto: {
            manifesto_marca: penseData.parte_i_carta_magna?.manifesto_marca || '',
            elemento_disruptivo: penseData.parte_i_carta_magna?.elemento_disruptivo || ''
        },
        copys_cards: penseData.parte_ii_kit_execucao?.cards_redes_sociais || {},
        diretrizes: penseData.parte_iii_diretrizes_siah?.para_taskelangelo || {},
        metadata: {
            timestamp: simbiose.metadata.timestamp,
            agent: simbiose.metadata.agent,
            version: simbiose.metadata.version,
            view: 'tvid-input'
        }
    };
}

/**
 * Extrai CHATBOT-INPUT (dados para Nexus Chatbot)
 * 
 * Contém:
 * - Diretrizes de chatbot da Parte III
 * - Contexto de negócio
 * 
 * @param {Object} simbiose - SIMBIOSE completo
 * @returns {Object} CHATBOT-INPUT
 */
export function extractChatbotInput(simbiose) {
    const penseData = simbiose.pense?.data || {};

    return {
        success: true,
        cliente: simbiose.cliente,
        contexto: {
            manifesto_marca: penseData.parte_i_carta_magna?.manifesto_marca || '',
            elemento_disruptivo: penseData.parte_i_carta_magna?.elemento_disruptivo || ''
        },
        // Nexus assumiu o papel de chatbot
        diretrizes: penseData.parte_iii_diretrizes_siah?.para_nexus || penseData.parte_iii_diretrizes_siah?.para_fluxen || {},
        metadata: {
            timestamp: simbiose.metadata.timestamp,
            agent: simbiose.metadata.agent,
            version: simbiose.metadata.version,
            view: 'chatbot-input'
        }
    };
}

/**
 * Valida estrutura do SIMBIOSE
 * 
 * @param {Object} simbiose - SIMBIOSE a validar
 * @returns {Object} Resultado da validação
 */
export function validateSimbiose(simbiose) {
    const errors = [];

    if (!simbiose.success) {
        errors.push('SIMBIOSE não tem success=true');
    }

    if (!simbiose.cliente) {
        errors.push('SIMBIOSE não tem dados do cliente');
    }

    if (!simbiose.pense?.data) {
        errors.push('SIMBIOSE não tem pense.data');
    }

    const penseData = simbiose.pense?.data || {};

    if (!penseData.parte_i_carta_magna) {
        errors.push('SIMBIOSE não tem parte_i_carta_magna');
    }

    if (!penseData.parte_ii_kit_execucao) {
        errors.push('SIMBIOSE não tem parte_ii_kit_execucao');
    }

    if (!penseData.parte_iii_diretrizes_siah) {
        errors.push('SIMBIOSE não tem parte_iii_diretrizes_siah');
    }

    return {
        valid: errors.length === 0,
        errors
    };
}
