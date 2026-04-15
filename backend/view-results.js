/**
 * VISUALIZADOR DE RESULTADOS - TASKDUN MVP
 * Exibe outputs do teste de forma organizada
 * 
 * @author TAILA ASI 2.0 SSM
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function viewLatestResults() {
    try {
        console.log('📊 VISUALIZADOR DE RESULTADOS - TASKDUN v4.0\n');

        // 1. ENCONTRAR ÚLTIMO PACKAGE
        const packagesDir = path.join(__dirname, 'packages');
        const packages = await fs.readdir(packagesDir);
        const latest = packages.sort().reverse()[0];
        
        console.log(`📦 Último pacote: ${latest}\n`);

        const packagePath = path.join(packagesDir, latest);
        const files = await fs.readdir(packagePath);
        const mainFile = files.find(f => f.startsWith('simbiose-complete'));
        
        const data = JSON.parse(
            await fs.readFile(path.join(packagePath, mainFile), 'utf-8')
        );

        // 2. RESUMO EXECUTIVO
        console.log('═══════════════════════════════════════════════════════');
        console.log('🎯 RESUMO EXECUTIVO');
        console.log('═══════════════════════════════════════════════════════\n');
        
        console.log(`Cliente: ${data.clientId}`);
        console.log(`Timestamp: ${data.timestamp}`);
        console.log(`Versão: ${data.version}\n`);

        // 3. MÉTRICAS
        const metrics = data.metrics;
        console.log('⏱️  MÉTRICAS DE PERFORMANCE:');
        console.log(`   Total: ${(metrics.totalTime / 1000).toFixed(2)}s`);
        console.log(`   Agentes: ${metrics.agentsUsed.join(', ')}`);
        console.log(`   Imagens: ${metrics.imagesGenerated} geradas\n`);

        // 4. P.E.N.S.E. (resumo)
        const pense = data.complete.dunner.pense;
        console.log('📋 P.E.N.S.E. GERADO:');
        const cartaMagna = pense['Parte I: A Carta Magna (A Estratégia Pura)'] || pense['Parte_I_A_Carta_Magna'] || {};
        const manifesto = cartaMagna['1.1. O Manifesto da Marca'] || cartaMagna['1.1_O_Manifesto_da_Marca'] || 'N/A';
        const ed = cartaMagna['1.2. O Elemento Disruptivo (E.D.)'] || cartaMagna['1.2_O_Elemento_Disruptivo'] || {};
        
        console.log(`   Manifesto: ${typeof manifesto === 'string' ? manifesto.substring(0, 80) : 'N/A'}...`);
        console.log(`   ED: ${ed.nome || 'N/A'}\n`);

        // 5. TVID (resumo)
        const tvid = data.complete.taskelangelo.tvid;
        console.log('🎨 TVID (Brandbook):');
        if (tvid.TVID) {
            const meta = tvid.TVID.meta || {};
            const paleta = tvid.TVID.paleta_de_cores || {};
            const tipo = tvid.TVID.tipografia || {};
            
            console.log(`   Arquétipo: ${meta.arquetipo_visual || 'N/A'}`);
            console.log(`   Emoção: ${meta.emocao_chave || 'N/A'}`);
            console.log(`   Paleta: ${paleta.primaria ? Object.keys(paleta.primaria).join(', ') : 'N/A'}`);
            console.log(`   Tipografia: ${tipo.familia_principal ? tipo.familia_principal.nome : 'N/A'}\n`);
        }

        // 6. CARDS (CRÍTICO)
        console.log('🖼️  PROMPTS DE IMAGEM (Cards):');
        if (tvid.Cards) {
            const cardKeys = Object.keys(tvid.Cards);
            console.log(`   Total: ${cardKeys.length} cards\n`);
            
            cardKeys.forEach((key, i) => {
                const card = tvid.Cards[key];
                console.log(`   ${i + 1}. ${key}:`);
                
                // Template estruturado
                if (card.metadata) {
                    console.log(`      📐 ${card.metadata.dimensoes} - ${card.metadata.plataforma}`);
                    
                    const zonaTexto = card.zona_texto || {};
                    const conteudo = card.conteudo_visual || {};
                    const specs = card.especificacoes_tecnicas || {};
                    const camera = specs.camera || {};
                    
                    console.log(`      📍 Zona texto: ${zonaTexto.posicao} (${zonaTexto.altura_percentual})`);
                    console.log(`      🎬 Tipo: ${conteudo.tipo}`);
                    console.log(`      📸 Câmera: ${camera.lente} ${camera.abertura}`);
                    console.log(`      😊 Emoção: ${card.emocao_alvo}\n`);
                }
                // Prompt direto (estrutura antiga)
                else if (card.prompt) {
                    console.log(`      📝 Prompt: ${card.prompt.substring(0, 100)}...`);
                    console.log(`      📍 Zona: ${card.textZone || 'N/A'}\n`);
                }
            });
        } else {
            console.log('   ⚠️  Nenhum card encontrado\n');
        }

        // 7. IMAGENS GERADAS
        console.log('🎨 IMAGENS GERADAS:');
        const images = data.images || {};
        if (images.items && images.items.length > 0) {
            console.log(`   Total: ${images.successful}/${images.total}`);
            console.log(`   Custo: $${images.totalCost.toFixed(3)}\n`);
            
            data.images.items.slice(0, 4).forEach((img, i) => {
                if (!img.error) {
                    console.log(`   ${i + 1}. ${img.type || img.tipo}`);
                    console.log(`      URL: ${img.url || 'N/A'}`);
                    console.log(`      Local: ${img.localPath || 'N/A'}\n`);
                }
            });
        } else {
            console.log('   ⚠️  Nenhuma imagem gerada ainda\n');
        }

        // 8. CHATBOT
        console.log('🤖 CHATBOT:');
        const nexus = data.complete.nexus || {};
        const chatbot = nexus.chatbot || {};
        if (chatbot && !chatbot.error) {
            console.log(`   Status: ✅ Gerado`);
            console.log(`   Personalidade: ${chatbot.personalidade || 'N/A'}`);
            const missao = chatbot.missao || '';
            console.log(`   Missão: ${typeof missao === 'string' ? missao.substring(0, 80) : 'N/A'}...\n`);
        } else {
            console.log(`   Status: ${chatbot.error || '⚠️ Não gerado'}\n`);
        }

        // 9. CUSTO TOTAL
        console.log('═══════════════════════════════════════════════════════');
        console.log('💰 CUSTO ESTIMADO:');
        console.log(`   Agentes (GPT-5.2): ~$0.10`);
        const imageCost = (images && images.totalCost) ? images.totalCost : 0;
        console.log(`   Imagens (DALL-E): $${imageCost.toFixed(3)}`);
        console.log(`   TOTAL: ~$${(0.10 + imageCost).toFixed(3)}`);
        console.log('═══════════════════════════════════════════════════════\n');

        console.log('✅ Visualização completa!\n');
        console.log(`📁 Pacote completo: ${packagePath}\n`);

    } catch (error) {
        console.error('❌ Erro ao visualizar resultados:', error.message);
    }
}

viewLatestResults();
