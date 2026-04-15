/**
 * CARD COMPOSER SERVICE
 * 
 * Compõe cards de anúncio profissionais:
 * - Imagem de fundo (DALL-E 3) + Texto sobreposto (Canvas)
 * - Resolve problema de texto em português nas IAs geradoras
 * 
 * Arquitetura:
 * 1. DALL-E gera imagem SEM texto (background premium)
 * 2. Canvas sobrepõe headline, body, CTA em português perfeito
 * 3. Exporta PNG/JPG pronto para Facebook Ads, Instagram, LinkedIn
 * 
 * @author TAILA ASI 2.0 SSM
 * @date 2025-12-30
 */

import { createCanvas, loadImage, registerFont } from 'canvas';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class CardComposerService {
    constructor() {
        // Configurações de layout por zona de texto
        this.textZones = {
            bottom: {
                textArea: { x: 60, y: 700, width: 960, height: 320 },
                overlay: { y: 680, height: 400 }
            },
            top: {
                textArea: { x: 60, y: 100, width: 960, height: 320 },
                overlay: { y: 60, height: 400 }
            },
            center: {
                textArea: { x: 60, y: 440, width: 960, height: 200 },
                overlay: { y: 400, height: 280 }
            },
            left: {
                textArea: { x: 60, y: 300, width: 450, height: 480 },
                overlay: { x: 40, y: 260, width: 500, height: 560 }
            },
            right: {
                textArea: { x: 570, y: 300, width: 450, height: 480 },
                overlay: { x: 540, y: 260, width: 500, height: 560 }
            }
        };

        this.defaultConfig = {
            width: 1080,
            height: 1080,
            padding: 60,
            fonts: {
                headline: {
                    family: 'Arial',
                    size: 52,
                    weight: 'bold',
                    color: '#FFFFFF',
                    lineHeight: 1.2
                },
                body: {
                    family: 'Arial',
                    size: 28,
                    weight: 'normal',
                    color: '#E5E7EB',
                    lineHeight: 1.4
                },
                cta: {
                    family: 'Arial',
                    size: 32,
                    weight: 'bold',
                    color: '#3FC9B0',
                    lineHeight: 1.3
                }
            },
            overlay: {
                enabled: true,
                color: 'rgba(10, 14, 26, 0.75)' // Dark overlay para legibilidade
            }
        };
    }

    /**
     * Compõe card completo (imagem + texto)
     * 
     * @param {Object} cardData - Dados do card
     * @param {string} cardData.backgroundUrl - URL ou path da imagem de fundo (DALL-E)
     * @param {string} cardData.headline - Título principal
     * @param {string} cardData.body - Corpo do texto (legenda)
     * @param {string} [cardData.cta] - Call-to-action (opcional)
     * @param {string} cardData.outputPath - Caminho para salvar o card final
     * @param {Object} [config] - Configurações customizadas
     * @returns {Promise<Object>} Resultado da composição
     */
    async composeCard(cardData, config = {}) {
        try {
            console.log(`🎨 Compondo card: ${cardData.headline.substring(0, 40)}...`);

            // Determinar zona de texto (padrão: bottom)
            const textZone = cardData.textZone || 'bottom';
            const zoneConfig = this.textZones[textZone];
            
            const finalConfig = { 
                ...this.defaultConfig, 
                ...config,
                textArea: zoneConfig.textArea
            };
            
            const canvas = createCanvas(finalConfig.width, finalConfig.height);
            const ctx = canvas.getContext('2d');

            // 1. CARREGAR IMAGEM DE FUNDO
            const backgroundImage = await loadImage(cardData.backgroundUrl);
            
            // Desenhar imagem cobrindo todo o canvas (crop centralizado)
            const scale = Math.max(
                canvas.width / backgroundImage.width,
                canvas.height / backgroundImage.height
            );
            const x = (canvas.width / 2) - (backgroundImage.width / 2) * scale;
            const y = (canvas.height / 2) - (backgroundImage.height / 2) * scale;
            ctx.drawImage(
                backgroundImage,
                x, y,
                backgroundImage.width * scale,
                backgroundImage.height * scale
            );

            // 2. DESENHAR OVERLAY ESCURO (para legibilidade do texto)
            if (finalConfig.overlay.enabled && zoneConfig.overlay) {
                ctx.fillStyle = finalConfig.overlay.color;
                
                // Overlay posicionado conforme zona
                if (textZone === 'bottom' || textZone === 'top') {
                    ctx.fillRect(
                        0,
                        zoneConfig.overlay.y,
                        canvas.width,
                        zoneConfig.overlay.height
                    );
                } else if (textZone === 'left' || textZone === 'right') {
                    ctx.fillRect(
                        zoneConfig.overlay.x,
                        zoneConfig.overlay.y,
                        zoneConfig.overlay.width,
                        zoneConfig.overlay.height
                    );
                } else if (textZone === 'center') {
                    ctx.fillRect(
                        0,
                        zoneConfig.overlay.y,
                        canvas.width,
                        zoneConfig.overlay.height
                    );
                }
            }

            // 3. DESENHAR TEXTOS
            const textArea = finalConfig.textArea;
            let currentY = textArea.y;

            // HEADLINE (título principal)
            if (cardData.headline) {
                ctx.font = `${finalConfig.fonts.headline.weight} ${finalConfig.fonts.headline.size}px ${finalConfig.fonts.headline.family}`;
                ctx.fillStyle = finalConfig.fonts.headline.color;
                ctx.textAlign = 'left';
                
                const headlineLines = this._wrapText(
                    ctx,
                    cardData.headline,
                    textArea.width
                );
                
                for (const line of headlineLines) {
                    ctx.fillText(line, textArea.x, currentY);
                    currentY += finalConfig.fonts.headline.size * finalConfig.fonts.headline.lineHeight;
                }
                
                currentY += 20; // Espaçamento
            }

            // BODY (legenda/descrição)
            if (cardData.body) {
                ctx.font = `${finalConfig.fonts.body.weight} ${finalConfig.fonts.body.size}px ${finalConfig.fonts.body.family}`;
                ctx.fillStyle = finalConfig.fonts.body.color;
                
                const bodyLines = this._wrapText(
                    ctx,
                    cardData.body,
                    textArea.width
                );
                
                for (const line of bodyLines.slice(0, 2)) { // Máx 2 linhas
                    ctx.fillText(line, textArea.x, currentY);
                    currentY += finalConfig.fonts.body.size * finalConfig.fonts.body.lineHeight;
                }
                
                currentY += 15; // Espaçamento
            }

            // CTA (call-to-action)
            if (cardData.cta) {
                ctx.font = `${finalConfig.fonts.cta.weight} ${finalConfig.fonts.cta.size}px ${finalConfig.fonts.cta.family}`;
                ctx.fillStyle = finalConfig.fonts.cta.color;
                
                ctx.fillText(cardData.cta, textArea.x, currentY);
            }

            // 4. SALVAR CARD FINAL
            await fs.mkdir(path.dirname(cardData.outputPath), { recursive: true });
            const buffer = canvas.toBuffer('image/png');
            await fs.writeFile(cardData.outputPath, buffer);

            const fileSizeKB = (buffer.length / 1024).toFixed(1);
            console.log(`✅ Card composto: ${path.basename(cardData.outputPath)} (${fileSizeKB}KB)`);

            return {
                success: true,
                path: cardData.outputPath,
                size: buffer.length,
                dimensions: {
                    width: canvas.width,
                    height: canvas.height
                }
            };

        } catch (error) {
            console.error('❌ Erro ao compor card:', error.message);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Quebra texto em múltiplas linhas para caber no width
     * @private
     */
    _wrapText(ctx, text, maxWidth) {
        const words = text.split(' ');
        const lines = [];
        let currentLine = '';

        for (const word of words) {
            const testLine = currentLine + word + ' ';
            const metrics = ctx.measureText(testLine);
            
            if (metrics.width > maxWidth && currentLine !== '') {
                lines.push(currentLine.trim());
                currentLine = word + ' ';
            } else {
                currentLine = testLine;
            }
        }
        
        if (currentLine.trim() !== '') {
            lines.push(currentLine.trim());
        }
        
        return lines;
    }

    /**
     * Compõe todos os 4 cards de uma campanha
     * 
     * @param {Object} pense - P.E.N.S.E. completo
     * @param {Array} backgroundImages - Array com 4 URLs/paths das imagens DALL-E
     * @param {string} outputDir - Diretório de saída
     * @returns {Promise<Array>} Array com resultados dos 4 cards
     */
    async composeCampaignCards(pense, backgroundImages, outputDir) {
        try {
            console.log('🎨 Compondo campanha completa (4 cards)...');

            // Extrair textos do P.E.N.S.E.
            const cardsData = pense?.['Parte II: O Kit de Execução Criativa (As Armas)']?.['2.2. Ideias de CARDS para Redes Sociais'];
            
            if (!cardsData) {
                throw new Error('Cards não encontrados no P.E.N.S.E.');
            }

            const cardKeys = ['CARD 1 (Dor)', 'CARD 2 (E.D.)', 'CARD 3 (Desarmando Objeções)', 'CARD 4 (CTA)'];
            const results = [];

            for (let i = 0; i < 4; i++) {
                const cardKey = cardKeys[i];
                const cardTexts = cardsData[cardKey];
                const backgroundUrl = backgroundImages[i]?.localPath || backgroundImages[i]?.url;

                if (!backgroundUrl) {
                    console.warn(`⚠️ Imagem de fundo faltando para ${cardKey}`);
                    continue;
                }

                const result = await this.composeCard({
                    backgroundUrl,
                    headline: cardTexts.headline,
                    body: cardTexts.legenda,
                    cta: i === 3 ? '➜ Diagnóstico Gratuito' : undefined, // CTA apenas no último card
                    outputPath: path.join(outputDir, `card-${i + 1}-final.png`)
                });

                results.push(result);
            }

            console.log(`✅ ${results.filter(r => r.success).length}/4 cards compostos com sucesso`);
            return results;

        } catch (error) {
            console.error('❌ Erro ao compor campanha:', error.message);
            throw error;
        }
    }
}

export default new CardComposerService();
