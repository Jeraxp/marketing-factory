const { SearchClient, AzureKeyCredential } = require('@azure/search-documents');
const dotenv = require('dotenv');
const path = require('path');

// Load environment from backend root
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const endpoint = process.env.AZURE_SEARCH_ENDPOINT || 'https://marketingpro.search.windows.net';
const apiKey = process.env.AZURE_SEARCH_KEY || process.env.AZURE_SEARCH_API_KEY;
const indexName = process.env.AZURE_SEARCH_INDEX || 'taksindex';

async function main() {
    const args = process.argv.slice(2);
    const query = args[0];
    const topK = parseInt(args[1]) || 3;

    if (!query) {
        console.log('Usage: node query-memory-sdk.js "query" [topK]');
        return;
    }

    if (!apiKey) {
        console.error('❌ Missing AZURE_SEARCH_KEY in .env');
        return;
    }

    console.log(`Endpoint: ${endpoint}`);
    console.log(`Index: ${indexName}`);
    console.log(`Query: "${query}"`);

    const client = new SearchClient(endpoint, indexName, new AzureKeyCredential(apiKey));

    try {
        const searchResults = await client.search(query, {
            top: topK,
            includeTotalCount: true
        });

        console.log(`\n✅ Found ${searchResults.count} documents (showing top ${topK}):\n`);

        for await (const result of searchResults.results) {
            const doc = result.document;
            console.log(`📄 Title: ${doc.titulo || 'N/A'}`);
            console.log(`   ID: ${doc.id}`);
            console.log(`   Content: ${(doc.conteudo || doc.content || '').substring(0, 300).replace(/\n/g, ' ')}...`);
            console.log('--------------------------------------------------');
        }

    } catch (error) {
        console.error('❌ Error executing search:', error.message);
        if (error.details) {
            console.error('Details:', JSON.stringify(error.details, null, 2));
        }
    }
}

main();
