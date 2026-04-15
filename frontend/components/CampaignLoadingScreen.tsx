import React, { useEffect, useMemo, useState } from 'react';

interface CampaignLoadingScreenProps {
  isOpen: boolean;
  companyName?: string;
}

interface Quote {
  text: string;
  author: string;
}

const QUOTES: Quote[] = [
  { text: 'O marketing não é mais sobre as coisas que você faz, mas sobre as histórias que você conta.', author: 'Seth Godin' },
  { text: 'A melhor estratégia de marketing de todos os tempos é: Importar-se.', author: 'Gary Vaynerchuk' },
  { text: 'A melhor propaganda é feita por clientes satisfeitos.', author: 'Philip Kotler' },
  { text: 'Pare de vender. Comece a ajudar.', author: 'Zig Ziglar' },
  { text: 'O conteúdo é o fogo, a mídia social é a gasolina.', author: 'Jay Baer' },
  { text: 'A influência é a habilidade de mover as pessoas à ação.', author: 'Robert Cialdini' },
  { text: 'O futuro pertence àqueles que veem as possibilidades antes que elas se tornem óbvias.', author: 'John Sculley' },
  { text: 'A empatia é a ferramenta de negociação mais poderosa que existe.', author: 'Chris Voss' },
  { text: 'O consumidor não é um idiota; ela é sua esposa.', author: 'David Ogilvy' },
  { text: 'Marketing é sobre valores. É um mundo complicado e barulhento, e não vamos ter a chance de fazer com que as pessoas se lembrem de muito sobre nós.', author: 'Steve Jobs' },
];

const ENCOURAGEMENTS = [
  'Nosso time de especialistas está a todo vapor, construindo sua campanha!',
  'Apenas mais alguns instantes e voalá, uma campanha de marketing de alto nível será sua!',
  'Dunner Alfa está costurando estratégia, manifesto e oceano azul.',
  'Taskelangelo está pintando a identidade visual da sua marca.',
  'NEXUS está orquestrando os criativos finais em alta resolução.',
  'Grandes marcas levam meses pra chegar onde você chegará em minutos.',
];

const ESTIMATED_SECONDS = 240;

function getPhase(elapsed: number): { label: string; pct: number } {
  if (elapsed < 30) return { label: 'Dunner Alfa · Decodificando sua estratégia', pct: Math.min(25, (elapsed / 30) * 25) };
  if (elapsed < 90) return { label: 'Taskelangelo · Esculpindo identidade visual', pct: 25 + ((elapsed - 30) / 60) * 30 };
  if (elapsed < 180) return { label: 'NEXUS · Orquestrando criativos', pct: 55 + ((elapsed - 90) / 90) * 30 };
  return { label: 'Finalizando sua campanha', pct: Math.min(95, 85 + ((elapsed - 180) / 60) * 10) };
}

const CampaignLoadingScreen: React.FC<CampaignLoadingScreenProps> = ({ isOpen, companyName }) => {
  const [elapsed, setElapsed] = useState(0);
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [encourageIdx, setEncourageIdx] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setElapsed(0);
      setQuoteIdx(0);
      setEncourageIdx(0);
      return;
    }
    const start = Date.now();
    const tick = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    const quoteTimer = setInterval(() => setQuoteIdx((i) => (i + 1) % QUOTES.length), 8000);
    const encTimer = setInterval(() => setEncourageIdx((i) => (i + 1) % ENCOURAGEMENTS.length), 5000);
    return () => {
      clearInterval(tick);
      clearInterval(quoteTimer);
      clearInterval(encTimer);
    };
  }, [isOpen]);

  const phase = useMemo(() => getPhase(elapsed), [elapsed]);
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');
  const quote = QUOTES[quoteIdx];
  const encouragement = ENCOURAGEMENTS[encourageIdx];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] bg-black/90 backdrop-blur-md flex items-center justify-center p-6">
      <div className="relative max-w-2xl w-full bg-taskdun-darker border border-taskdun-cyan/40 rounded-2xl p-10 shadow-neon-cyan">
        <div className="absolute -top-px left-10 right-10 h-px bg-gradient-to-r from-transparent via-taskdun-cyan to-transparent" />

        <div className="flex flex-col items-center text-center space-y-6">
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-2 border-taskdun-cyan/20 border-t-taskdun-cyan animate-spin" />
            <div className="absolute inset-0 rounded-full bg-taskdun-cyan/10 animate-pulse" />
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-taskdun-cyan/70 font-bold mb-2">
              Task Squad em operação
            </p>
            <h2 className="text-2xl md:text-3xl font-modular text-white tracking-wide">
              {companyName || 'Sua campanha'}
            </h2>
          </div>

          <div className="w-full">
            <div className="flex justify-between text-[10px] uppercase tracking-wider text-gray-500 font-bold mb-2">
              <span>{phase.label}</span>
              <span className="text-taskdun-cyan">{mm}:{ss}</span>
            </div>
            <div className="w-full h-2 bg-black/50 rounded-full overflow-hidden border border-gray-800">
              <div
                className="h-full bg-gradient-to-r from-taskdun-cyan to-cyan-300 transition-all duration-1000 ease-out shadow-neon-cyan"
                style={{ width: `${phase.pct}%` }}
              />
            </div>
          </div>

          <p className="text-gray-200 text-base md:text-lg font-medium leading-relaxed min-h-[3.5rem] transition-opacity duration-500">
            {encouragement}
          </p>

          <div className="w-full border-t border-gray-800 pt-6">
            <blockquote className="text-gray-300 italic text-sm md:text-base leading-relaxed min-h-[4.5rem] transition-opacity duration-500">
              “{quote.text}”
            </blockquote>
            <p className="text-taskdun-cyan text-xs font-bold tracking-wider mt-3">
              — {quote.author.toUpperCase()}
            </p>
          </div>

          <p className="text-gray-600 text-[11px] uppercase tracking-wider">
            Tempo estimado total ~{Math.floor(ESTIMATED_SECONDS / 60)} minutos · Não feche esta janela
          </p>
        </div>
      </div>
    </div>
  );
};

export default CampaignLoadingScreen;
