/**
 * P.E.N.S.E. Parser Service
 * 
 * Extrai copys e headlines da Parte II do P.E.N.S.E.
 * para associar com as imagens Lucid Origin
 */

/**
 * Extrai cards da Parte II do P.E.N.S.E.
 * @param {string} penseText - Texto completo do P.E.N.S.E.
 * @returns {Array<Object>} Array de { cardNumber, headline, copy }
 */
export function extractCardsFromPENSE(penseText) {
    const cards = [];

    try {
        // Regex para capturar CARD X com Headline e Legenda
        const cardRegex = /CARD\s+(\d+)[^:]*:\s*\n*Headline:\s*([^\n]+)\s*\n*LEGENDA:\s*([^\n]+(?:\n(?!CARD)[^\n]+)*)/gi;

        let match;
        while ((match = cardRegex.exec(penseText)) !== null) {
            const cardNumber = parseInt(match[1]);
            const headline = match[2].trim();
            const copy = match[3].trim();

            cards.push({
                cardNumber,
                headline,
                copy,
                name: `card-${cardNumber}`
            });
        }

        console.log(`✅ Extraídos ${cards.length} cards do P.E.N.S.E.`);
        return cards;

    } catch (error) {
        console.error('❌ Erro ao extrair cards do P.E.N.S.E.:', error);
        return [];
    }
}

/**
 * Extrai roteiro de vídeo da Parte II
 * @param {string} penseText - Texto completo do P.E.N.S.E.
 * @returns {Object} { title, duration, script }
 */
export function extractVideoScriptFromPENSE(penseText) {
    try {
        // Regex para capturar roteiro de vídeo
        const videoRegex = /2\.1\.\s*Roteiro de Vídeo\s*-\s*"([^"]+)"\s*\(([^)]+)\)\s*\n*([\s\S]*?)(?=2\.2\.|Parte III|$)/i;

        const match = penseText.match(videoRegex);

        if (match) {
            return {
                title: match[1].trim(),
                duration: match[2].trim(),
                script: match[3].trim()
            };
        }

        return null;

    } catch (error) {
        console.error('❌ Erro ao extrair roteiro de vídeo:', error);
        return null;
    }
}

/**
 * Extrai diretrizes do Taskelangelo (Parte III)
 * @param {string} penseText - Texto completo do P.E.N.S.E.
 * @returns {Object} { emocaoChave, arquetipoVisual, direcaoArte }
 */
export function extractTaskelangeloDiretrizes(penseText) {
    try {
        const diretrizes = {
            emocaoChave: '',
            arquetipoVisual: '',
            direcaoArte: ''
        };

        // Emoção-Chave
        const emocaoMatch = penseText.match(/Emoção-Chave:\s*([^\n]+)/i);
        if (emocaoMatch) {
            diretrizes.emocaoChave = emocaoMatch[1].trim();
        }

        // Arquétipo Visual
        const arquetipoMatch = penseText.match(/Arquétipo Visual:\s*([^\n]+(?:\n(?!Direção)[^\n]+)*)/i);
        if (arquetipoMatch) {
            diretrizes.arquetipoVisual = arquetipoMatch[1].trim();
        }

        // Direção de Arte
        const direcaoMatch = penseText.match(/Direção de Arte:\s*([^\n]+(?:\n(?!3\.2)[^\n]+)*)/i);
        if (direcaoMatch) {
            diretrizes.direcaoArte = direcaoMatch[1].trim();
        }

        return diretrizes;

    } catch (error) {
        console.error('❌ Erro ao extrair diretrizes Taskelangelo:', error);
        return null;
    }
}

/**
 * Extrai diretrizes do Fluxen (Parte III)
 * @param {string} penseText - Texto completo do P.E.N.S.E.
 * @returns {Object} { missao, personalidade, perguntaChave }
 */
export function extractFluxenDiretrizes(penseText) {
    try {
        const diretrizes = {
            missao: '',
            personalidade: '',
            perguntaChave: ''
        };

        // Missão
        const missaoMatch = penseText.match(/Missão:\s*([^\n]+)/i);
        if (missaoMatch) {
            diretrizes.missao = missaoMatch[1].trim();
        }

        // Personalidade
        const personalidadeMatch = penseText.match(/Personalidade:\s*([^\n]+(?:\n(?!Pergunta)[^\n]+)*)/i);
        if (personalidadeMatch) {
            diretrizes.personalidade = personalidadeMatch[1].trim();
        }

        // Pergunta Chave
        const perguntaMatch = penseText.match(/Pergunta Chave[^:]*:\s*"([^"]+)"/i);
        if (perguntaMatch) {
            diretrizes.perguntaChave = perguntaMatch[1].trim();
        }

        return diretrizes;

    } catch (error) {
        console.error('❌ Erro ao extrair diretrizes Fluxen:', error);
        return null;
    }
}

/**
 * Parse completo do P.E.N.S.E.
 * @param {string} penseText - Texto completo do P.E.N.S.E.
 * @returns {Object} Estrutura completa parseada
 */
export function parsePENSEComplete(penseText) {
    return {
        cards: extractCardsFromPENSE(penseText),
        videoScript: extractVideoScriptFromPENSE(penseText),
        taskelangeloDiretrizes: extractTaskelangeloDiretrizes(penseText),
        fluxenDiretrizes: extractFluxenDiretrizes(penseText)
    };
}
