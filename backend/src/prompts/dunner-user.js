export function buildDunnerPrompt(inputs, ragContext) {
  // ✅ Aceita tanto snake_case quanto camelCase para compatibilidade
  const historiaNegocio = inputs.historia_negocio || inputs.historiaNegocio || '';
  const dorOriginalValidada = inputs.dor_original_validada || inputs.dorOriginalValidada || '';
  const sonhoGrande = inputs.sonho_grande || inputs.sonhoGrande || '';
  const falhaMercado = inputs.falha_mercado || inputs.falhaMercado || '';
  const filtroOuro = inputs.filtro_ouro || inputs.filtroOuro || '';
  const barreiras = inputs.barreiras || '';
  const sinaisCompra = inputs.sinais_compra || inputs.sinaisCompra || '';
  const edPromessa = inputs.ed_promessa || inputs.edPromessa || '';
  const edMecanismo = inputs.ed_mecanismo || inputs.edMecanismo || inputs.elemento_disruptivo || '';
  const kpiSucesso = inputs.kpi_sucesso || inputs.kpiSucesso || '';
  const objecaoPrincipal = inputs.objecao_principal || inputs.objecaoPrincipal || '';
  const objetivoCampanha = inputs.objetivo_campanha || inputs.objetivoCampanha || '';
  const orcamentoDiario = inputs.orcamento_diario || inputs.orcamentoDiario || '';
  const possuiLogomarca = inputs.logo_status || inputs.possui_logomarca || inputs.possuiLogomarca || '';

  return `
CONTEXTO ESTRATÉGICO DA BASE DE CONHECIMENTO:
${ragContext}

---

INPUTS DO CLIENTE PARA ANÁLISE:

1. HISTÓRIA DO NEGÓCIO:
${historiaNegocio}

2. DOR ORIGINAL VALIDADA:
${dorOriginalValidada}

3. SONHO GRANDE (Visão):
${sonhoGrande}

4. FALHA DO MERCADO:
${falhaMercado}

5. FILTRO OURO (Cliente Ideal):
${filtroOuro}

6. BARREIRAS E OBJEÇÕES:
${barreiras}

7. SINAIS DE COMPRA:
${sinaisCompra}

8. ELEMENTO DISRUPTIVO - PROMESSA:
${edPromessa}

9. ELEMENTO DISRUPTIVO - MECANISMO:
${edMecanismo}

10. KPI DE SUCESSO:
${kpiSucesso}

11. OBJEÇÃO PRINCIPAL:
${objecaoPrincipal}

12. OBJETIVO DA CAMPANHA:
${objetivoCampanha}

13. ORÇAMENTO DIÁRIO:
${orcamentoDiario}

14. POSSUI LOGOMARCA:
${possuiLogomarca}

---

TAREFA:
Com base nos inputs acima e no conhecimento estratégico da sua BASE RAG, crie um P.E.N.S.E. v4.2 completo.

USE SUA BASE RAG PARA:
- Manifesto: Sinek (Start With Why), Schwartz (Breakthrough Advertising)
- Oceano Azul: Kim & Mauborgne (Blue Ocean Strategy)
- Copys: Ogilvy, Hopkins, Sugarman, Cialdini (Influence)
- Storytelling: Pixar, Hero's Journey

NÃO INVENTE AO UTILIZAR A BASE RAG. SINTETIZE OS MESTRES AO SEU VIÉS CRIATIVO, MAS LEMBRE-SE QUE ESTAMOS LIDANDO COM GRANDES MENTES DO MARKETING CONDENSADAS EM VOCÊ.

Retorne o resultado em formato JSON seguindo EXATAMENTE esta estrutura P.E.N.S.E. v4.2:

{
  "parte_i_carta_magna": {
    "manifesto_marca": "Parágrafo poderoso que captura a dor primal e a promessa transformadora. Use storytelling visceral. OBRIGATÓRIO, não pode ser vazio.",
    "elemento_disruptivo": "O que torna este negócio único e inimitável. O que só eles fazem desta forma.",
    "analise_mercado": {
      "oceano_vermelho": "A guerra sangrenta do mercado atual. Por que competir ali é perder. OBRIGATÓRIO, não pode ser vazio.",
      "oceano_azul": "O espaço inexplorado que este negócio pode criar. Torne a competição irrelevante. OBRIGATÓRIO, não pode ser vazio."
    }
  },

  "parte_ii_kit_execucao": {
    "roteiro_video": {
      "titulo": "Título do vídeo",
      "duracao": "1-2 minutos",
      "cena_abertura": "Descrição da cena de abertura",
      "dialogos": [
        "Diálogo 1",
        "Diálogo 2",
        "Diálogo 3"
      ],
      "cena_fechamento": "Descrição do fechamento",
      "tom_emocional": "Emoção que o vídeo deve evocar"
    },
    "cards_redes_sociais": [
      {
        "nome": "Card 1 - Dor",
        "headline": "Gancho poderoso que para o scroll",
        "copy": "Copy completo com storytelling, gatilhos e CTA claro"
      },
      {
        "nome": "Card 2 - E.D.",
        "headline": "Gancho poderoso",
        "copy": "Copy completo"
      },
      {
        "nome": "Card 3 - Contra-objeção",
        "headline": "Gancho poderoso",
        "copy": "Copy completo"
      },
      {
        "nome": "Card 4 - CTA",
        "headline": "Gancho poderoso",
        "copy": "Copy completo"
      }
    ]
  },
  
  "parte_iii_diretrizes_siah": {
    "para_taskelangelo": {
      "emocao_chave": "Qual emoção cada elemento visual deve evocar",
      "arquetipo_visual": "Qual arquétipo de marca (ex: Governante, Sábio, Rebelde, Herói)",
      "direcao_arte": "Paleta de cores, referências visuais, estilo estético"
    },
    "para_fluxen": {
      "missao": "Qual o papel do chatbot na jornada do cliente",
      "personalidade": "Como ele deve falar e agir (tom, estilo, abordagem)",
      "pergunta_chave": "A pergunta de qualificação principal que separa prospects qualificados"
    }
  }
}

REGRAS CRÍTICAS:
✅ SIGA EXATAMENTE ESTA ESTRUTURA (não invente campos novos)
✅ USE SUA BASE RAG - Não invente, sintetize os mestres
✅ SEM LIMITE DE CARACTERES - Seja profundo, completo, louvável
✅ QUALIDADE > CUSTO - Prefira $5 louvável a $0.50 medíocre
✅ COPYS COMPLETOS - Headlines + Copies completos para cada card
✅ ESPECÍFICO PARA ESTE CLIENTE - Não seja genérico
🚨 PROIBIDO STRINGS VAZIAS - NENHUM campo do JSON pode ser "" (string vazia). Especialmente "manifesto_marca", "oceano_vermelho" e "oceano_azul" — esses TRÊS campos da Carta Magna são o coração do P.E.N.S.E. e DEVEM conter parágrafos substanciais (mínimo 60 palavras cada). Se você se sentir tentado a deixar vazio, PARE e escreva. Sem manifesto não há Carta Magna. Sem oceano vermelho/azul não há posicionamento. Sem isso o produto entregue ao cliente final está incompleto e a orquestração inteira falha.
✅ COPIES EM PROSA DIRETA - Nunca rotule passos, etapas, estágios ou campos dentro do texto do copy ("Passo 1:", "Passo 2:", "Etapa 1", "Step 1", "CTA:", "Headline:", "Título:", "Hook:", "Gancho:", "Legenda:", "Copy:"). A estrutura narrativa deve ser invisível ao leitor. O campo "headline" já existe separado no JSON — dentro de "copy" escreva apenas o corpo do texto, em prosa corrida, como um copywriter humano escreveria uma legenda de Instagram: frases naturais, quebras orgânicas, ZERO rótulos de construção.
`;
}
