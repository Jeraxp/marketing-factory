import 'dotenv/config';

async function testEndpoint(name, endpoint, key) {
    console.log(`\nTesting ${name}...`);
    console.log(`Endpoint: ${endpoint}`);
    console.log(`Key (first 5): ${key?.substring(0, 5)}...`);

    if (!endpoint || !key) {
        console.log('SKYPPED: Missing endpoint or key');
        return;
    }

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': key
            },
            body: JSON.stringify({
                messages: [{ role: 'user', content: 'Ping' }],
                max_tokens: 5
            })
        });

        if (res.ok) {
            console.log('✅ SUCCESS! Status:', res.status);
            const data = await res.json();
            console.log('Response:', data.choices?.[0]?.message?.content);
        } else {
            console.log('❌ FAILED! Status:', res.status);
            console.log('Text:', await res.text());
        }
    } catch (err) {
        console.log('❌ ERROR:', err.message);
    }
}

async function main() {
    // Test Tasksweden (Taila CCM config)
    await testEndpoint(
        'Taila CCM (TaskSweden)',
        process.env.AZURE_TAILA_CCM_ENDPOINT,
        process.env.AZURE_TAILA_CCM_KEY
    );

    // Test SimbioseTask (Dunner config - usually reliable)
    // Constructing chat endpoint from base URL if needed, or using a known structure
    // Dunner endpoint in .env is: https://simbiosetask-resource.cognitiveservices.azure.com/openai/responses?api-version=...
    // But 'responses' might be a different API. Let's try standard chat completions for it too?
    // Actually, let's just use the URL from .env as is, assuming it accepts the same payload structure or close enough.
    // Spec for 'responses' might be different (Foundry?), but let's try standard chat completion structure first, 
    // or correct the URL to chat/completions if the provided one is weird.

    // Dunner env: AZURE_DUNNER_ENDPOINT=https://simbiosetask-resource.cognitiveservices.azure.com/openai/responses?api-version=2025-04-01-preview
    // This looks like it might NOT be a chat completion endpoint. 
    // Let's construct a standard chat completion URL for SimbioseTask to test the KEY.

    const simbioseBase = 'https://simbiosetask-resource.cognitiveservices.azure.com';
    const simbioseDep = process.env.AZURE_DUNNER_DEPLOYMENT || 'gpt-5.2-chat'; // assuming default
    const simbioseUrl = `${simbioseBase}/openai/deployments/${simbioseDep}/chat/completions?api-version=2024-05-01-preview`;

    await testEndpoint(
        'SimbioseTask (Derived)',
        simbioseUrl,
        process.env.AZURE_DUNNER_KEY
    );
}

main();
