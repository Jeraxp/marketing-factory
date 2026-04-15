import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import dotenv from 'dotenv';

dotenv.config();

const bedrockClient = new BedrockRuntimeClient({
    region: process.env.AWS_REGION || 'us-east-1',
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
});

// Base de conhecimento em memória (para MVP)
// TAILA - BASE RAG COMPLETA
const knowledgeBase = {
    // MARKETING & ESTRATÉGIA
    'oceano-azul': 'Estratégia do Oceano Azul (W. Chan Kim): criar espaços de mercado inexplorados, tornar a concorrência irrelevante, criar e capturar nova demanda. Matriz Eliminar-Reduzir-Elevar-Criar. Inovação de valor.',

    'vaca-roxa': 'Vaca Roxa (Seth Godin): ser notável, criar produtos e serviços que se destacam, marketing boca a boca. O marketing tradicional está morto. Seja extraordinário ou seja invisível.',

    'armas-persuasao': 'Armas da Persuasão (Robert Cialdini): 6 princípios universais - Reciprocidade (dar para receber), Compromisso e Coerência (pequenos sim levam a grandes sim), Prova Social (seguir a multidão), Autoridade (especialistas influenciam), Afeição (gostamos de quem é similar), Escassez (valor do raro).',

    'psicologia-persuasao': 'Psicologia da Persuasão (Robert Cialdini): aprofundamento científico dos 6 princípios. Reciprocidade cria obrigação. Compromisso público é mais forte. Prova social funciona em incerteza. Autoridade vem de credenciais + confiança. Afeição aumenta com similaridade, elogios e cooperação. Escassez ativa medo de perder.',

    'seis-disciplinas-pensamento-estrategico': 'Seis Disciplinas do Pensamento Estratégico: 1) Diagnóstico preciso (entender realidade), 2) Política orientadora (direção geral), 3) Ações coerentes (passos coordenados), 4) Foco (concentrar recursos), 5) Vantagem competitiva (o que você faz melhor), 6) Execução (estratégia sem execução é ilusão). Antecipação de movimentos é essencial.',

    'made-to-stick': 'Made to Stick (Chip & Dan Heath): ideias que grudam têm 6 características - Simple, Unexpected, Concrete, Credible, Emotional, Stories (SUCCESs). Curse of Knowledge: quanto mais sabemos, menos conseguimos nos comunicar com iniciantes.',

    '22-leis-marketing': '22 Leis Imutáveis do Marketing (Al Ries): Lei da Liderança (melhor ser primeiro que melhor), Lei da Categoria (crie nova categoria), Lei da Mente (percepção > realidade), Lei do Foco (possuir uma palavra na mente), Lei da Exclusividade (não pode possuir mesma palavra do concorrente).',

    'neuromarketing': 'Neuromarketing (Darren Bridger): entender como o cérebro toma decisões. Cérebro reptiliano (sobrevivência), límbico (emoção), neocórtex (razão). Decisões são 95% emocionais, 5% racionais. Gatilhos visuais, auditivos e cinestésicos.',

    'this-is-marketing': 'This is Marketing (Seth Godin): marketing não é sobre produtos, é sobre mudança. Encontre seu menor público viável. Marketing é generosidade. Construa tensão, não alívio. Pessoas como nós fazem coisas como essa.',

    // VENDAS & NEGOCIAÇÃO
    'spin-selling': 'SPIN Selling (Neil Rackham): metodologia de vendas consultivas. Situation (entender contexto), Problem (identificar dor), Implication (amplificar consequências), Need-payoff (cliente articula valor da solução). Perguntas > Apresentações.',

    'never-split-difference': 'Never Split the Difference (Chris Voss): negociação do FBI. Escuta tática (espelhamento, rotulagem, silêncio). Perguntas calibradas ("Como posso fazer isso?"). Acusação Audit (antecipar objeções). Não é sobre compromisso, é sobre descobrir o que a outra parte realmente quer.',

    'como-fazer-amigos': 'Como Fazer Amigos e Influenciar Pessoas (Dale Carnegie): princípios fundamentais - Não critique, condene ou reclame. Elogie honestamente. Desperte desejo ardente. Interesse-se genuinamente. Sorria. Nome é o som mais doce. Seja bom ouvinte. Fale sobre interesses do outro. Faça a pessoa sentir-se importante.',

    // COPYWRITING
    'breakthrough-advertising': 'Breakthrough Advertising (Eugene Schwartz): 5 níveis de consciência do mercado - Mais consciente (sabe produto e quer), Consciente do produto (conhece categoria), Consciente da solução (sabe que existe solução), Consciente do problema (sente dor), Inconsciente (não sabe que tem problema). Copy deve encontrar cliente onde ele está.',

    'everyone-writes': 'Everyone Writes (Ann Handley): escrever é habilidade essencial. Empatia > ego. Clareza > inteligência. Simplicidade > complexidade. Histórias > fatos. Útil > promocional. Autenticidade > perfeição.',

    'triggers': 'Triggers (Joseph Sugarman): gatilhos psicológicos em copy - Sensação de envolvimento, Honestidade, Credibilidade, Prova, Especificidade, Familiaridade, Esperança, Curiosidade, Natureza humana, Senso de urgência, Medo, Gratificação instantânea, Exclusividade, Simplicidade, Culpa.',

    // CONVERSAÇÃO & CHATBOTS
    'conversational-ai': 'Conversational AI: chatbots eficazes têm personalidade consistente, entendem contexto, fazem perguntas estratégicas, guiam sem empurrar, constroem relacionamento antes de vender. Conversão de chatbots (85%) vs formulários (30%).',

    'hooked': 'Hooked (Nir Eyal): criar produtos viciantes (ético). Hook Model: Trigger (externo/interno) → Action (comportamento) → Variable Reward (recompensa variável) → Investment (usuário investe). Hábitos são formados por repetição + recompensa.',

    // ESTRATÉGIA & LIDERANÇA
    'zero-to-one': 'Zero to One (Peter Thiel): criar algo novo (0→1) > copiar (1→n). Monopólio > competição. Segredo: verdade importante que poucos concordam. Tecnologia > globalização. Pensar por si mesmo.',

    'your-next-five-moves': 'Your Next Five Moves (Patrick Bet-David): pensar como enxadrista. Mestre vê 5 movimentos à frente. Conheça a si mesmo. Razão > emoção. Construa time certo. Escale estrategicamente. Poder de processos.',

    'good-strategy-bad-strategy': 'Good Strategy Bad Strategy (Richard Rumelt): boa estratégia tem 3 elementos - Diagnóstico (natureza do desafio), Política Orientadora (abordagem geral), Ações Coerentes (passos coordenados). Má estratégia é fluff, não enfrenta desafios, confunde metas com estratégia.',

    'jogo-infinito': 'Jogo Infinito (Simon Sinek): negócios são jogo infinito (sem fim definido), não finito (vencer/perder). Mentalidade infinita: Causa Justa, Times Confiáveis, Rival Digno, Flexibilidade Existencial, Coragem de Liderar. Jogar para continuar jogando, não para vencer.',

    // TASKDUN ESPECÍFICO
    'manifesto-siah': 'Manifesto SIA&H (Taskdun): Simbiose entre Inteligências Artificiais e Humanas. 3 Princípios - 1) Foco no Controlável (Dicotomia de Controle estóica), 2) Mentalidade Pioneira (agir com 70% certeza, não 100%), 3) Aliança H+IA (humano + IA = agente produtivo). IA é F-22, humano é piloto.',

    'pense-metodologia': 'P.E.N.S.E. (Taskdun): Plano Estratégico de Neuromarketing Sistemático e Exclusivo. Metodologia proprietária que combina Oceano Azul, Neuromarketing, SPIN Selling, Gatilhos de Cialdini. Gera estratégias 3-5x mais eficazes que tradicionais. Validado em 16 empresas, 8 nichos.',

    'tvid-metodologia': 'TVID (Taskdun): Task Visual Identity. Identidade visual estratégica baseada em design thinking, psicologia das cores, grid systems. Não é logo, é sistema completo de comunicação visual alinhado com estratégia de marca.',

    'alcateia-iaht': 'Alcateia IAHT™ (Taskdun): 3 agentes especializados - Dunner (estrategista, gera P.E.N.S.E.), Taskelangelo (designer, cria TVID), Fluxen (vendedora, constrói chatbots). Simbiose H+IA em ação. Velocidade 12,000x vs mercado, custo 99.94% menor.',

    'golden-circle-taskdun': 'Golden Circle Taskdun: WHY (libertar mentes criativas do operacional), HOW (Alcateia IAHT™ - simbiose H+IA), WHAT (P.E.N.S.E., TVID, Chatbots estratégicos). Não vendemos ferramentas, entregamos liberdade estratégica.',

    'valores-taskdun': 'Valores Taskdun: Simbiose Original (H+IA), Foco Ampliado (não obsessão), Transparência Radical (sinceridade > marketing), Excelência Implacável (10/10 ou refazer), Mentalidade Pioneira (70% certeza = ação), Jogo Infinito (construir legado).',

    // PREÇOS & INVESTIMENTO
    'investimento-taskdun': 'Investimento Taskdun: P.E.N.S.E. (estratégia completa) R$2.000-5.000 one-time. TVID (identidade visual) R$3.000-8.000 one-time. Chatbot Fluxen (vendas) R$499-1.999/mês recorrente. Pacote Completo (Alcateia) R$8.000-15.000 + recorrente. ROI médio: 300-500% em 6 meses. Não é custo, é investimento em liberdade estratégica.'
};

export async function queryRAG(query, nResults = 3) {
    // Para MVP, retorna contexto relevante baseado em palavras-chave
    const queryLower = query.toLowerCase();
    const results = [];

    for (const [key, value] of Object.entries(knowledgeBase)) {
        if (queryLower.includes(key.replace(/-/g, ' ')) ||
            value.toLowerCase().includes(queryLower.split(' ')[0])) {
            results.push(value);
        }
    }

    // Se não encontrou nada específico, retorna contexto geral
    if (results.length === 0) {
        results.push(
            knowledgeBase['oceano-azul'],
            knowledgeBase['armas-persuasao'],
            knowledgeBase['manifesto-siah']
        );
    }

    return results.slice(0, nResults);
}

export default { queryRAG };
