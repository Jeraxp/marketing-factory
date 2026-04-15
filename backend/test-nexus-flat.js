
import 'dotenv/config';
import nexusSO from './src/services/nexusSO.service.js';
import fs from 'fs/promises';
import path from 'path';

async function testFlatSchema() {
    console.log('🧪 TESTANDO: Adaptabilidade do Nexus ao "Flat Schema" do Taskelangelo...');

    try {
        // 1. Mock do P.E.N.S.E. (Estrutura padrão)
        const penseMock = {
            data: {
                parte_i_carta_magna: { manifesto_marca: "Teste Manifesto" },
                parte_ii_kit_execucao: { cards_redes_sociais: [] },
                parte_iii_diretrizes_siah: { para_nexus: {} }
            }
        };

        // 2. Mock do TVID "Flat" (Exatamente como o user colou - SEM containers parte_i, etc)
        const tvidFlat = {
            tvid: {
                marca: {
                    nome: "Tech Solutions",
                    segmento: "Robótica"
                },
                conceito_visual: {
                    nome: "Ordem Invisível",
                    descricao: "Um sistema visual que mostra a tecnologia...",
                    metafora_visual: "The Engine Room"
                },
                paleta_cores: {
                    primaria: { azul_confianca: { hex: "#1F4FD8" } }
                },
                tipografia: {
                    familias: { primaria: { nome: "Inter Tight" } }
                },
                componentes_ui: {
                    botoes: { forma: "Retângulo" }
                },
                arquitetura_interfaces: {
                    home_site: { hero: "Mensagem clara" }
                },
                image_prompts: {
                    "card_1": { prompt: "Foto cinemática..." }
                }
            }
        };

        const clientId = "FLAT-SCHEMA-TEST";

        // 3. Executar o Nexus (Connector)
        console.log('🚀 Rodando nexusSO.finalizePackage()...');
        const result = await nexusSO.finalizePackage(penseMock, tvidFlat, clientId);

        // 4. Verificar o Resultado
        const outputDir = path.join(process.cwd(), 'outputs', clientId);
        const userTvidFile = path.join(outputDir, 'user-tvid.json');

        const content = JSON.parse(await fs.readFile(userTvidFile, 'utf-8'));

        console.log('📂 Verificando se o Nexus organizou a bagunça criativa...');
        const conceito = content.data.parte_i_filosofia_visual.conceito_central;
        const cor = content.data.parte_ii_pilares_identidade.paleta_cores?.primaria?.azul_confianca?.hex;

        console.log(`   Conceito Extraído: "${conceito?.substring(0, 30)}..."`);
        console.log(`   Cor Extraída: ${cor}`);

        if (conceito && cor === "#1F4FD8") {
            console.log('🎉 SUCESSO: Nexus entendeu o formato Flat do Artista!');
        } else {
            console.error('❌ FALHA: Nexus não mapeou os campos corretamente.');
            console.log('Recebido:', JSON.stringify(content.data, null, 2));
        }

    } catch (e) {
        console.error('❌ ERRO NO TESTE:', e);
    }
}

testFlatSchema();
