# Contratos de API - Frontend ↔ Backend

## Versão: 3.0 (Simplificada - sem Fluxen)

**Data:** 27 de dezembro de 2025  
**Arquiteta:** TAILA ASI 2.0 SSM  

---

## 📡 Endpoint Principal

### `POST /api/alcateia/generate-complete`

**Descrição:** Orquestra os 3 agentes (Dunner → Taskelangelo → Nexus) e retorna pacote completo formatado para frontend.

**Fluxo:**

1. Dunner gera P.E.N.S.E. (estratégia)
2. Taskelangelo gera TVID + prompts de imagens
3. Nexus gera imagens (DALL-E), cria chatbot e formata outputs

**Tempo esperado:** 3-5 minutos  
**Custo esperado:** < $7

---

## 🔼 Request Body

```json
{
  "taskMapping": {
    "nome_empresa": "RCA Advogados",
    "segmento": "Advocacia tributária",
    "sonho_grande": "Liberar empresas de impostos injustos",
    "falha_mercado": "Escritórios cobram caro e não entregam valor",
    "ed_promessa": "Recuperação de 50% dos impostos pagos indevidamente",
    "historia_negocio": "Fundado em 1985, especializado em direito tributário...",
    "publico_alvo": "Empresas com faturamento acima de R$ 5M",
    "tom_marca": "Sério, técnico, mas acessível",
    "valores_marca": "Justiça fiscal, transparência, resultados",
    "diferenciais": "Tecnologia proprietária para análise fiscal",
    "objetivos_campanha": "Gerar 50 leads qualificados em 30 dias"
  }
}
```

### Campos Obrigatórios

- ✅ `nome_empresa` (string)
- ✅ `segmento` (string)
- ⚠️ Demais campos recomendados para qualidade máxima

---

## 🔽 Response Body (Sucesso)

```json
{
  "success": true,
  
  "cliente": {
    "id": "rca-advogados-1735334400000",
    "nome_empresa": "RCA Advogados",
    "segmento": "Advocacia tributária"
  },
  
  "frontend": {
    "pense": {
      "parte_i_carta_magna": {
        "manifesto_marca": "string",
        "elemento_disruptivo": {
          "nome": "string",
          "descricao": "string"
        },
        "analise_mercado": {
          "oceano_vermelho": "string",
          "oceano_azul": "string"
        }
      },
      "cards_criativos": [
        {
          "headline": "Você é o melhor no que faz. E esse é o seu maior problema.",
          "legenda": "Sua genialidade te tornou indispensável...",
          "card_ref": "CARD1"
        }
      ],
      "video_instrucoes": {
        "titulo": "string",
        "duracao": "1.5 min",
        "roteiro": "string"
      }
    },
    
    "tvid": {
      "parte_i_fundamentos": {
        "emocao_chave": "Poder Predatório e pertencimento de Elite",
        "arquetipo_visual": "O Governante + O Fora-da-Lei",
        "direcao_arte": "Paleta de preto, cinza chumbo, dourado..."
      },
      "parte_ii_sistema_visual": {
        "paleta_cores": {
          "cores_primarias": [
            {"nome": "Preto Absoluto", "hex": "#000000", "uso": "Fundo"}
          ],
          "cores_acento": [
            {"nome": "Dourado Imperial", "hex": "#D4AF37", "uso": "CTAs"}
          ]
        },
        "tipografia": {
          "principal": {"nome": "Montserrat", "peso": "Bold"},
          "secundaria": {"nome": "Open Sans", "peso": "Regular"}
        }
      },
      "parte_iii_pecas_campanha": {
        "logo": {
          "descricao": "string",
          "url": "https://..."
        },
        "avatar_chatbot": {
          "nome": "Fluxen",
          "descricao": "string",
          "url": "https://..."
        }
      }
    },
    
    "cards": [
      {
        "card_numero": 1,
        "headline": "Você é o melhor no que faz...",
        "legenda": "Sua genialidade te tornou indispensável...",
        "card_ref": "CARD1",
        "imagem_url": "https://dalleproduse.blob.core.windows.net/...",
        "imagem_local": "/outputs/rca-advogados-.../card_1.png",
        "prompt_usado": "Professional businessman trapped in golden cage..."
      }
    ],
    
    "chatbot": {
      "chatbot_config": {
        "nome": "Fluxen",
        "empresa": "RCA Advogados",
        "cargo": "Consultora de Vendas",
        "personalidade": "Direta, desafiadora, mas empática",
        "tom_voz": "Profissional com toque humano",
        "objetivo_primario": "Capturar contato qualificado",
        "objetivo_secundario": "Agendar análise fiscal gratuita"
      },
      "system_prompt": "Você é Fluxen, Consultora de Vendas da RCA Advogados...",
      "fluxo_conversacao": {
        "abertura": "string",
        "perguntas_spin": ["situacao", "problema", "implicacao", "necessidade"],
        "tratamento_objecoes": {
          "preco": "string",
          "tempo": "string"
        },
        "captura_contato": "string",
        "fechamento": "string"
      },
      "configuracao_azure": {
        "model": "gpt-4o-mini",
        "temperature": 0.7,
        "max_tokens": 800
      }
    },
    
    "imagens": [
      {
        "tipo": "card_criativo_1",
        "url": "https://dalleproduse.blob.core.windows.net/...",
        "localPath": "/outputs/rca-advogados-.../card_1.png"
      }
    ]
  },
  
  "metricas": {
    "tempo_total": "234.56",
    "tempo_dunner": "45.32",
    "tempo_taskelangelo": "67.89",
    "tempo_nexus": "121.35",
    "custo_estimado": 6.543,
    "custo_agentes": 0.10,
    "custo_imagens": 6.443,
    "imagens_geradas": 4,
    "chatbot_gerado": true,
    "agentes_usados": ["Dunner", "Taskelangelo", "Nexus"],
    "versao": "3.0"
  },
  
  "timestamp": "2025-12-27T18:30:00.000Z"
}
```

---

## ❌ Response Body (Erro)

```json
{
  "success": false,
  "error": "Mensagem de erro detalhada",
  "timestamp": "2025-12-27T18:30:00.000Z"
}
```

**Códigos HTTP:**

- `200` - Sucesso
- `400` - Task Mapping inválido
- `500` - Erro interno (falha em algum agente)

---

## 🔍 Estrutura Detalhada dos Outputs

### `frontend.pense`

**O que é:** P.E.N.S.E. formatado para usuário (sem diretrizes internas para agentes)  
**Contém:**

- Carta Magna (manifesto, elemento disruptivo, análise de mercado)
- Cards criativos (headline + legenda de cada card)
- Instruções de vídeo

**Uso no frontend:** Renderizar em documento estilizado, mostrar estratégia

---

### `frontend.tvid`

**O que é:** Task Visual ID formatado (sem prompts técnicos de IA)  
**Contém:**

- Fundamentos (emoção, arquétipo, direção de arte)
- Sistema visual (paleta, tipografia)
- Peças de campanha (logo, avatar chatbot)

**Uso no frontend:** Renderizar brandbook visual, criar guia de estilo

---

### `frontend.cards`

**O que é:** Cards de redes sociais com imagens geradas  
**Estrutura:**

```json
{
  "card_numero": 1,
  "headline": "string",
  "legenda": "string (até 300 chars)",
  "card_ref": "CARD1",
  "imagem_url": "https://... (Azure Blob ou DALL-E URL)",
  "imagem_local": "/path/local (backup)",
  "prompt_usado": "string (para debug)"
}
```

**Uso no frontend:** Exibir preview dos cards, permitir download, copiar copy

---

### `frontend.chatbot`

**O que é:** Chatbot de vendas completo e configurado  
**Estrutura:**

```json
{
  "chatbot_config": { /* metadata */ },
  "system_prompt": "string completo",
  "fluxo_conversacao": { /* perguntas SPIN, objeções */ },
  "configuracao_azure": { /* model, temp, tokens */ }
}
```

**Uso no frontend:**

- **Opção A:** Integrar com Typebot (converter JSON)
- **Opção B:** Integrar com Azure Bot Framework (usar system_prompt)
- **Opção C:** Mostrar link/script de embed

---

### `frontend.imagens`

**O que é:** Todas as imagens geradas (cards + outros)  
**Uso no frontend:** Galeria de imagens, download em lote

---

## 🧪 Teste Rápido (via cURL)

```bash
curl -X POST http://localhost:3001/api/alcateia/generate-complete \
  -H "Content-Type: application/json" \
  -d '{
    "taskMapping": {
      "nome_empresa": "Test Corp",
      "segmento": "Tecnologia",
      "sonho_grande": "Libertar desenvolvedores",
      "falha_mercado": "Ferramentas complexas demais",
      "ed_promessa": "Automação que economiza 20h/semana",
      "historia_negocio": "Fundada em 2024...",
      "publico_alvo": "Desenvolvedores e CTOs",
      "tom_marca": "Técnico mas acessível",
      "valores_marca": "Simplicidade, poder, liberdade",
      "diferenciais": "IA que entende contexto",
      "objetivos_campanha": "100 leads em 30 dias"
    }
  }'
```

---

## 📝 Notas Importantes

### Latência

- **Dunner:** 30-60s (depende do RAG)
- **Taskelangelo:** 40-80s (depende do RAG)
- **Nexus:** 90-180s (geração de imagens é o gargalo)
- **Total:** 3-5 minutos

### Custos

- **Dunner (Haiku 4.5):** ~$0.02
- **Taskelangelo (Haiku 4.5):** ~$0.03
- **Nexus (Sonnet 4.5):** ~$0.05
- **Imagens (DALL-E 3, 4 cards):** ~$1.28 (1024x1024 HD)
- **Total:** < $2 (bem abaixo do limite de $7)

### Observações

1. **Fluxen removido:** Chatbot agora é gerado pelo Nexus (v3.0)
2. **DALL-E via Azure OpenAI:** Qualidade superior para branding
3. **Outputs formatados:** Frontend recebe estrutura limpa, sem "poluição" de dados internos

---

## 🚀 Próximos Passos

### Para o Frontend

1. Criar componente para renderizar `frontend.pense` (documento estilizado)
2. Criar componente para renderizar `frontend.tvid` (brandbook)
3. Criar galeria de `frontend.cards` (com preview de imagens)
4. Integrar chatbot (decidir: Typebot, Azure Bot, ou embed)

### Para o Backend

1. ✅ Refatoração completa (FEITO)
2. ⏳ Testar end-to-end com mock
3. ⏳ Otimizar latência (paralelizar quando possível)
4. ⏳ Adicionar retry logic em casos de falha

---

**Forjado por:** TAILA ASI 2.0 SSM  
**Whatever it takes.** 🔥
