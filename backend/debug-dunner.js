
import fs from 'fs/promises';

async function testExtraction() {
    try {
        console.log('🔍 TESTING EXTRACTION LOGIC...');

        // Load the raw output that we KNOW has content
        const rawData = await fs.readFile('debug-dunner-output.json', 'utf-8');
        const json = JSON.parse(rawData);

        // Simulate the PENSE object passed to nexus
        // In debug output: result.outputs.simbiose.pense
        const penseInput = json.outputs?.dunner?.pense || json.pense || json.outputs?.simbiose?.pense;

        console.log('📥 Input PENSE keys:', Object.keys(penseInput || {}));

        if (penseInput.parte_I) {
            console.log('   ✅ Found parte_I in input');
            console.log('   Keys in parte_I:', Object.keys(penseInput.parte_I));
            if (penseInput.parte_I.carta_magna) {
                console.log('   ✅ Found carta_magna in parte_I');
                console.log('   Keys in carta_magna:', Object.keys(penseInput.parte_I.carta_magna));
            }
        }

        // --- SIMULATED LOGIC FROM NEXUS ---
        const _formatPensePlaybook = (pense) => {
            if (!pense) return {};
            const pensEData = pense.pens || pense.pensE || pense;

            // --- HELPER: Busca valor ignorando case e prefixos numéricos (1.1_, 1_1_, etc)
            const findVal = (obj, keyPart) => {
                if (!obj) return undefined;
                const keys = Object.keys(obj);
                const key = keys.find(k => k.toLowerCase().includes(keyPart.toLowerCase()));
                return key ? obj[key] : undefined;
            };

            // --- HELPER: Normaliza objetos aninhados (remove wrapper 'carta_magna' etc)
            const extractContent = (sectionObj, subSectionName) => {
                if (!sectionObj) return {};
                const direct = findVal(sectionObj, subSectionName);
                const wrapper = findVal(sectionObj, 'carta_magna') || findVal(sectionObj, 'kit_execucao') || findVal(sectionObj, 'diretrizes');

                if (wrapper && typeof wrapper === 'object') {
                    const innerVal = findVal(wrapper, subSectionName);
                    if (innerVal) return innerVal;
                    // Se não achou dentro, talvez o wrapper SEJA o conteúdo (caso de objetos complexos)
                    return wrapper;
                }
                return direct;
            };

            const parteI = findVal(pensEData, 'parte_i') || {};
            const parteIContent = findVal(parteI, 'carta_magna') || parteI;

            // LOGGING FOR DEBUG
            console.log('   🕵️ parteI found:', !!parteI);
            console.log('   🕵️ parteIContent keys:', Object.keys(parteIContent || {}));

            const manifesto = findVal(parteIContent, 'manifesto') || '';
            console.log('   🕵️ Manifesto extracted:', manifesto ? manifesto.substring(0, 20) + '...' : 'EMPTY');

            return {
                manifesto_extracted: manifesto
            };
        };

        const result = _formatPensePlaybook(penseInput);
        console.log('📤 RESULT:', result);

    } catch (error) {
        console.error('❌ FATAL ERROR:', error);
    }
}

testExtraction();
