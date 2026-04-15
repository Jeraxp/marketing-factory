/**
 * TAILA GRAAL QUERY - ESM Version with File Output
 */

import fs from 'fs';

const SEARCH_ENDPOINT = 'https://marketingpro.search.windows.net';
const SEARCH_KEY = '0r4G4jiqBHmnrn5wVCqYZvZ36xmKVFyHlNKDO3DXUNAzSeAxNCvG';
const INDEX_NAME = 'taksindex';
const API_VERSION = '2023-11-01';

async function queryMemory(question, topK = 5) {
    const url = `${SEARCH_ENDPOINT}/indexes/${INDEX_NAME}/docs/search?api-version=${API_VERSION}`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': SEARCH_KEY
            },
            body: JSON.stringify({
                search: question,
                top: topK,
                select: 'id,titulo,conteudo,capitulo,tema',
                scoringProfile: 'taskvaluation',
                scoringParameters: ['valuation-taskdun']
            })
        });

        if (!response.ok) {
            const error = await response.json();
            console.error('❌ Erro:', JSON.stringify(error, null, 2));
            return;
        }

        const data = await response.json();

        let output = `\n🔍 Query: "${question}" - Top ${topK} results:\n\n`;

        if (!data.value || data.value.length === 0) {
            output += 'Nenhum resultado encontrado.\n';
            console.log(output);
            fs.writeFileSync('graal-result.txt', output, 'utf-8');
            return;
        }

        data.value.forEach((doc, index) => {
            output += `\n═══════════════════════════════════════════════════\n`;
            output += `📚 [${index + 1}] ${doc.titulo || 'N/A'}\n`;
            output += `📖 Capítulo: ${doc.capitulo || 'N/A'}\n`;
            output += `🏷️ Tema: ${doc.tema || 'N/A'}\n`;
            output += `⭐ Score: ${doc['@search.score']}\n`;
            output += `───────────────────────────────────────────────────\n`;
            output += `${doc.conteudo || ''}\n`;
            output += `═══════════════════════════════════════════════════\n\n`;
        });

        // Save to file
        fs.writeFileSync('graal-result.txt', output, 'utf-8');
        console.log('✅ Resultado salvo em graal-result.txt');

    } catch (error) {
        console.error('❌ Erro na query:', error.message);
    }
}

const query = process.argv[2] || 'construção prompt sentido';
const top = parseInt(process.argv[3]) || 5;

queryMemory(query, top);
