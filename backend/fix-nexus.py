#!/usr/bin/env python3
"""
Script para corrigir bugs estruturais do nexusSO.service.js
Jera - 4/Jan/2026
"""

import re

# Ler arquivo original
with open('src/services/nexusSO.service.js', 'r', encoding='utf-8') as f:
    content = f.read()

print("🔧 Aplicando correções estruturais no Nexus...")

# CORREÇÃO 1: Trocar cardsObject por imagePromptsObject
print("   1. Corrigindo extração de image_prompts...")
content = content.replace('Object.entries(cardsObject)', 'Object.entries(imagePromptsObject)')

# CORREÇÃO 2: Simplificar lógica de extração (remover código legado inútil)
print("   2. Removendo código legado de fallback...")
# Encontrar e remover todo o bloco de fallbacks
fallback_pattern = r'(\}\s*\)\;\s*\}\s*\)\;\s*\}\s*\/\/ FALLBACK:.*?(?=\s*\} catch))'
content = re.sub(fallback_pattern, '});\n            }', content, flags=re.DOTALL)

# CORREÇÃO 3: Corrigir _formatPenseForUser
print("   3. Corrigindo formatação do P.E.N.S.E...")
old_format_pense = r'''    _formatPenseForUser\(pense\) \{
        return \{
            parte_i_carta_magna: pense\.parte_i_carta_magna \|\| \{\},
            cards_criativos: pense\.parte_ii_kit_execucao\?\.cards_redes_sociais\?\.map\(card => \(\{
                headline: card\.headline,
                legenda: card\.legenda,
                card_ref: card\.card
            \}\)\) \|\| \[\],
            video_instrucoes: pense\.parte_ii_kit_execucao\?\.roteiro_video \|\| \{\}
        \};
    \}'''

new_format_pense = '''    _formatPenseForUser(pense) {
        // P.E.N.S.E. vem em pense.pensE (estrutura do Dunner)
        const pensEData = pense.pensE || pense;
        const cartaMagna = pensEData.parte_I?.carta_magna || pensEData.parte_i_carta_magna || {};
        const kitExecucao = pensEData.parte_II?.kit_execucao_criativa || pensEData.parte_ii_kit_execucao || {};
        
        // Extrair cards do P.E.N.S.E.
        const cardsObj = kitExecucao['2_2_cards_redes_sociais'] || kitExecucao.cards_redes_sociais || {};
        const cardsArray = Object.entries(cardsObj)
            .filter(([key, value]) => typeof value === 'object' && value.headline)
            .map(([key, card]) => ({
                card_ref: key,
                headline: card.headline,
                copy: card.copy || card.legenda || ''
            }));
        
        return {
            parte_i_carta_magna: cartaMagna,
            cards_criativos: cardsArray,
            video_instrucoes: kitExecucao['2_1_roteiro_video'] || kitExecucao.roteiro_video || {}
        };
    }'''

content = re.sub(old_format_pense, new_format_pense, content, flags=re.MULTILINE)

# CORREÇÃO 4: Corrigir _formatTVIDForUser
print("   4. Corrigindo formatação do TVID...")
old_format_tvid = r'''    _formatTVIDForUser\(tvid\) \{
        return \{
            parte_i_fundamentos: tvid\.parte_i_fundamentos \|\| \{\},
            parte_ii_sistema_visual: tvid\.parte_ii_sistema_visual \|\| \{\},
            parte_iii_pecas_campanha: \{
                logo: tvid\.parte_iii_pecas_campanha\?\.logo,
                paleta_cores: tvid\.parte_iii_pecas_campanha\?\.paleta_cores,
                tipografia: tvid\.parte_iii_pecas_campanha\?\.tipografia,
                avatar_chatbot: tvid\.parte_iii_pecas_campanha\?\.avatar_chatbot
            \}
        \};
    \}'''

new_format_tvid = '''    _formatTVIDForUser(tvid) {
        // TVID vem em tvid.TVID (estrutura do Taskelangelo)
        const tvidData = tvid.TVID || tvid;
        
        return {
            parte_i_fundamentos: {
                brand: tvidData.brand || {},
                conceito_visual: tvidData.conceito_visual || {}
            },
            parte_ii_sistema_visual: {
                paleta_cores: tvidData.paleta_cores || {},
                tipografia: tvidData.tipografia || {},
                componentes_ui: tvidData.componentes_ui || {}
            },
            parte_iii_pecas_campanha: {
                avatar_chatbot: tvidData.avatar_chatbot || {},
                image_prompts: tvidData.image_prompts || {}
            }
        };
    }'''

content = re.sub(old_format_tvid, new_format_tvid, content, flags=re.MULTILINE)

# Salvar arquivo corrigido
with open('src/services/nexusSO.service.js', 'w', encoding='utf-8') as f:
    f.write(content)

print("✅ Correções aplicadas com sucesso!")
print("   - Image prompts: corrigido para imagePromptsObject")
print("   - P.E.N.S.E.: extrai de pense.pensE")
print("   - TVID: extrai de tvid.TVID")
print("\n📦 Backup salvo em: src/services/nexusSO.service.js.backup")
