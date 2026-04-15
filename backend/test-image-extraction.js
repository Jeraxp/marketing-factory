import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carregar o simbiose-complete mais recente
const completePath = path.join(__dirname, 'packages', 'rca-advogados-1767102876634', 'simbiose-complete-2025-12-30T13-55-54-418Z.json');
const completeData = JSON.parse(fs.readFileSync(completePath, 'utf-8'));

console.log('🧪 TESTANDO EXTRAÇÃO DE PROMPTS DE IMAGEM\n');

// Simular a lógica de _extractImagePrompts
const taskelangeloOutput = completeData.complete.taskelangelo;
console.log('📦 Estrutura taskelangeloOutput:', Object.keys(taskelangeloOutput));

const tvid = taskelangeloOutput.tvid || taskelangeloOutput.data || taskelangeloOutput;
console.log('📦 Estrutura tvid:', Object.keys(tvid));

if (tvid.TVID) {
    console.log('📦 Estrutura TVID:', Object.keys(tvid.TVID));
}

// PRIORIDADE 1: Template estruturado (CARDS no mesmo nível que TVID)
const cardsObject = tvid?.CARDS || tvid?.Cards || tvid?.cards || tvid?.TVID?.CARDS;

if (cardsObject) {
    console.log(`\n✅ Encontrados ${Object.keys(cardsObject).length} cards estruturados:`);
    
    Object.entries(cardsObject).forEach(([cardKey, cardTemplate]) => {
        console.log(`\n🎨 ${cardKey}:`);
        
        // Verificar estrutura
        if (cardTemplate.metadata && cardTemplate.zona_texto && cardTemplate.conteudo_visual) {
            console.log('   ✅ Template estruturado completo detectado');
            console.log('   📐 Dimensões:', cardTemplate.metadata.dimensoes);
            console.log('   📍 Zona texto:', cardTemplate.zona_texto.posicao, '-', cardTemplate.zona_texto.altura_percentual);
            console.log('   🎭 Tipo visual:', cardTemplate.conteudo_visual.tipo);
            console.log('   🎬 Cena:', cardTemplate.conteudo_visual.cena_principal.substring(0, 60) + '...');
            
            if (cardTemplate.especificacoes_tecnicas) {
                const specs = cardTemplate.especificacoes_tecnicas;
                console.log('   📸 Câmera:', specs.camera?.lente, specs.camera?.abertura);
                console.log('   💡 Iluminação:', specs.iluminacao?.key_light?.substring(0, 40) + '...');
            }
        } else if (cardTemplate.prompt) {
            console.log('   📝 Prompt direto (estrutura antiga)');
        } else {
            console.log('   ⚠️  Estrutura não reconhecida');
        }
    });
} else {
    console.log('\n❌ Nenhum objeto CARDS encontrado');
    console.log('   Tentando tvid.TVID?.prompts_imagem...');
    
    if (tvid?.TVID?.prompts_imagem) {
        console.log('   ✅ Encontrado prompts_imagem (estrutura antiga)');
    } else {
        console.log('   ❌ Também não encontrado');
    }
}

console.log('\n✅ Teste de extração completo!');
