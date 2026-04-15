const axios = require('axios');
require('dotenv').config();

const SEARCH_ENDPOINT = process.env.AZURE_SEARCH_ENDPOINT || 'https://marketingpro.search.windows.net';
const SEARCH_API_KEY = process.env.AZURE_SEARCH_API_KEY || process.env.AZURE_SEARCH_KEY;
const INDEX_NAME = process.env.AZURE_SEARCH_INDEX || 'taksindex';

async function queryMemory(searchText, topResults = 3) {
  if (!SEARCH_API_KEY) {
    throw new Error('AZURE_SEARCH_API_KEY (or AZURE_SEARCH_KEY) not set in .env');
  }

  const url = `${SEARCH_ENDPOINT}/indexes/${INDEX_NAME}/docs/search?api-version=2023-11-01`;

  try {
    const response = await axios.post(
      url,
      {
        search: searchText,
        top: topResults
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'api-key': SEARCH_API_KEY
        }
      }
    );

    console.log(`Query: "${searchText}" - Top ${topResults} results:`);
    const results = response.data.value;

    if (!results || results.length === 0) {
      console.log('No results found.');
      return;
    }

    results.forEach((result, index) => {
      console.log(`[${index + 1}] Title: ${result.titulo || 'N/A'}`);
      console.log(`    Chapter: ${result.capitulo || 'N/A'}`);
      console.log(`    Theme: ${result.tema || 'N/A'}`);
      console.log(`    Content: ${(result.conteudo || '').slice(0, 300).replace(/\n/g, ' ')}...`);
      console.log('---');
    });

  } catch (error) {
    console.error(`❌ Error querying memory: ${error.message}`);
    if (error.response) {
      console.error('Details:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

const args = process.argv.slice(2);
const query = args[0];
const top = parseInt(args[1]) || 3;

if (!query) {
  console.log('Usage: node query-memory.js "query text" [top]');
  process.exit(1);
}

queryMemory(query, top).catch(err => console.error('Fatal:', err));