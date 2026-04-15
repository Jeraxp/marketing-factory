import React from 'react';
import { Send, Loader2, Sparkles, Bot } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../services/api';
import { Page } from '../types';
import { normalizeTaskMappingPayload } from '../utils/taskMapping';

type ChatRole = 'user' | 'assistant';

interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
}

interface ChatProps {
  onNavigate: (page: Page, id?: string) => void;
}

const TASKMAPPING_COMPLETE_TAG = '[TASKMAPPING_COMPLETE]';
const TASKMAPPING_COMPLETE_END_TAG = '[/TASKMAPPING_COMPLETE]';

function newId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function extractTaskMappingJson(text: string): object | null {
  const start = text.indexOf(TASKMAPPING_COMPLETE_TAG);
  const end = text.indexOf(TASKMAPPING_COMPLETE_END_TAG);
  if (start === -1 || end === -1) return null;
  const raw = text.slice(start + TASKMAPPING_COMPLETE_TAG.length, end).trim();
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function stripTaskMappingBlock(text: string): string {
  const start = text.indexOf(TASKMAPPING_COMPLETE_TAG);
  if (start === -1) return text;
  return text.slice(0, start).trim();
}

const WELCOME_MESSAGE =
  'Olá! Eu me chamo Taila e sou a Concierge de Mentes Criativas aqui na Taskdun. Estou aqui para entender sobre seu negócio e farei algumas perguntas para que nossos especialistas possam entregar uma campanha de marketing vencedora! Para isso precisarei de 20 a 30 minutos do seu tempo. Pronto para começar?';

const Chat: React.FC<ChatProps> = ({ onNavigate }) => {
  const { user, token } = useAuth();

  const tailaAvatarUrl =
    (import.meta as any)?.env?.VITE_TAILA_AVATAR_URL ||
    'https://www.taskdun.com.br/taila-ccm-avatar.png';

  const [input, setInput] = React.useState('');
  const [isSending, setIsSending] = React.useState(false);
  const [isOrchestrating, setIsOrchestrating] = React.useState(false);
  const [orchestrationStep, setOrchestrationStep] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [conversationId, setConversationId] = React.useState<string | null>(null);

  const welcomeBubble: ChatMessage = React.useMemo(() => ({
    id: newId(),
    role: 'assistant',
    content: WELCOME_MESSAGE,
  }), []);

  const [messages, setMessages] = React.useState<ChatMessage[]>([welcomeBubble]);

  const bottomRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isOrchestrating]);

  async function triggerOrchestration(taskMappingData: Record<string, unknown>) {
    setIsOrchestrating(true);
    setOrchestrationStep('Dunner está analisando seu negócio...');

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      // Simulate step updates for UX
      const stepTimer1 = setTimeout(() => setOrchestrationStep('Taskelangelo está criando sua identidade visual...'), 25000);
      const stepTimer2 = setTimeout(() => setOrchestrationStep('NEXUS está montando seu chatbot e landing page...'), 50000);

      // Garantir que nome_empresa existe (obrigatório para a orquestração)
      const payload = normalizeTaskMappingPayload(taskMappingData);

      const res = await fetch(`${API_URL}/alcateia/generate-complete`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ taskMapping: payload }),
      });

      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Erro na orquestração (HTTP ${res.status})`);
      }

      const data: any = await res.json().catch(() => ({}));
      const campaignId = data?.clientId || data?.cliente?.id || data?.campaign_id || data?.id;

      setIsOrchestrating(false);

      if (campaignId) {
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: 'assistant',
            content: '🎉 Sua campanha está pronta! Vou te levar para ver os resultados agora.',
          },
        ]);
        setTimeout(() => onNavigate('taskmedia', campaignId), 1500);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            role: 'assistant',
            content: 'Sua campanha foi gerada! Acesse "Campanhas" no menu para visualizá-la.',
          },
        ]);
        setTimeout(() => onNavigate('clients'), 2000);
      }
    } catch (e: any) {
      setIsOrchestrating(false);
      setError(e?.message || 'Erro ao gerar campanha.');
      setMessages((prev) => [
        ...prev,
        {
          id: newId(),
          role: 'assistant',
          content: 'Tive um problema ao gerar sua campanha. Por favor, tente novamente ou entre em contato com o suporte.',
        },
      ]);
    }
  }

  async function send(overrideContent?: string) {
    const content = (overrideContent ?? input).trim();
    if (!content || isSending || isOrchestrating) return;

    setError(null);
    setIsSending(true);
    if (!overrideContent) setInput('');

    const nextUserMessage: ChatMessage = { id: newId(), role: 'user', content };
    const nextMessages = [...messages, nextUserMessage];
    setMessages(nextMessages);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/taila/client/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          conversationId,
          context: { mode: 'taskmapping', userId: user?.id },
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Falha ao enviar mensagem (HTTP ${res.status})`);
      }

      const data: any = await res.json().catch(() => ({}));

      if (data?.conversationId) setConversationId(data.conversationId);

      const replyText =
        (typeof data?.reply === 'string' && data.reply) ||
        (typeof data?.message?.content === 'string' && data.message.content) ||
        '';

      if (!replyText) throw new Error('Resposta vazia do servidor.');

      // Detect Task Mapping completion
      const taskMappingData = extractTaskMappingJson(replyText) as Record<string, unknown> | null;
      const visibleText = taskMappingData ? stripTaskMappingBlock(replyText) : replyText;

      // Split in bubbles via |||
      const bubbles = visibleText
        .split('|||')
        .map((b: string) => b.trim())
        .filter((b: string) => b.length > 0);

      for (let i = 0; i < bubbles.length; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, 600 + Math.random() * 400));
        setMessages((prev) => [...prev, { id: newId(), role: 'assistant', content: bubbles[i] }]);
      }

      if (taskMappingData) {
        await new Promise((r) => setTimeout(r, 800));
        void triggerOrchestration(taskMappingData);
      }
    } catch (e: any) {
      setError(e?.message || 'Erro inesperado.');
      setMessages((prev) => [
        ...prev,
        {
          id: newId(),
          role: 'assistant',
          content: 'Não consegui responder agora. Tente novamente em alguns instantes.',
        },
      ]);
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  }

  const quickReplies = messages.length === 1 ? ['Sim, vamos começar!', 'Ainda não, volto depois'] : [];

  return (
    <div className="w-full min-h-screen bg-taskdun-dark flex flex-col relative overflow-hidden">

      {/* Background ambience */}
      <div className="absolute top-0 right-0 w-1/2 h-full bg-taskdun-cyan/5 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-1/3 h-1/2 bg-purple-900/10 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 px-6 pt-6 pb-4 border-b border-white/5 flex items-center space-x-3">
        <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-taskdun-cyan/40 shadow-neon-cyan flex-shrink-0">
          <img src={tailaAvatarUrl} alt="Taila" className="w-full h-full object-cover" />
        </div>
        <div>
          <h1 className="text-white font-modular text-lg tracking-wide">NOVA CAMPANHA</h1>
          <p className="text-taskdun-cyan text-xs font-light">Taila · Concierge de Mentes Criativas</p>
        </div>
        <div className="ml-auto flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs text-gray-400">online</span>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4 relative z-10 pb-32">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} gap-3 animate-fadeIn`}
          >
            {m.role === 'assistant' && (
              <div className="w-8 h-8 rounded-full overflow-hidden border border-taskdun-cyan/30 flex-shrink-0 mt-1">
                <img src={tailaAvatarUrl} alt="" className="w-full h-full object-cover" />
              </div>
            )}

            <div
              className={`max-w-[80%] lg:max-w-[60%] px-4 py-3 text-sm leading-relaxed rounded-2xl ${
                m.role === 'user'
                  ? 'bg-taskdun-cyan/10 border border-taskdun-cyan/30 text-white rounded-tr-sm'
                  : 'bg-white/5 border border-white/10 text-gray-200 rounded-tl-sm'
              }`}
            >
              {m.content}
            </div>

            {m.role === 'user' && (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-taskdun-cyan to-blue-500 flex items-center justify-center flex-shrink-0 mt-1 text-xs font-bold text-black">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
            )}
          </div>
        ))}

        {/* Quick replies */}
        {quickReplies.length > 0 && !isSending && (
          <div className="flex flex-wrap gap-2 pl-11">
            {quickReplies.map((reply) => (
              <button
                key={reply}
                onClick={() => void send(reply)}
                className="px-4 py-2 text-sm bg-taskdun-cyan/10 border border-taskdun-cyan/40 text-taskdun-cyan rounded-full hover:bg-taskdun-cyan/20 transition-colors"
              >
                {reply}
              </button>
            ))}
          </div>
        )}

        {/* Typing indicator */}
        {isSending && (
          <div className="flex justify-start gap-3 animate-fadeIn">
            <div className="w-8 h-8 rounded-full overflow-hidden border border-taskdun-cyan/30 flex-shrink-0 mt-1">
              <img src={tailaAvatarUrl} alt="" className="w-full h-full object-cover" />
            </div>
            <div className="px-4 py-3 bg-white/5 border border-white/10 rounded-2xl rounded-tl-sm text-sm text-gray-400 flex items-center space-x-2">
              <Loader2 size={14} className="animate-spin" />
              <span>Taila está digitando...</span>
            </div>
          </div>
        )}

        {/* Orchestration progress */}
        {isOrchestrating && (
          <div className="flex justify-start gap-3 animate-fadeIn">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-taskdun-cyan to-purple-500 flex items-center justify-center flex-shrink-0 mt-1">
              <Bot size={14} className="text-black" />
            </div>
            <div className="px-4 py-3 bg-gradient-to-r from-taskdun-cyan/10 to-purple-500/10 border border-taskdun-cyan/30 rounded-2xl rounded-tl-sm text-sm">
              <div className="flex items-center space-x-2 text-taskdun-cyan mb-1">
                <Sparkles size={14} className="animate-pulse" />
                <span className="font-medium">Task Squad em ação</span>
              </div>
              <p className="text-gray-300">{orchestrationStep}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="text-xs text-red-400 text-center">{error}</div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="fixed bottom-0 left-64 right-0 p-4 bg-taskdun-dark/95 backdrop-blur-sm border-t border-white/5 z-20">
        <div className="max-w-3xl mx-auto">
          <div className="bg-black/40 border border-white/10 rounded-2xl p-2 flex items-center pl-5 pr-2 focus-within:border-taskdun-cyan/50 transition-colors">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Digite sua resposta..."
              className="flex-1 bg-transparent border-none outline-none text-white placeholder-gray-500 text-sm"
              disabled={isSending || isOrchestrating}
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={isSending || isOrchestrating || !input.trim()}
              className="w-9 h-9 bg-taskdun-cyan hover:bg-cyan-400 rounded-xl flex items-center justify-center text-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Enviar"
            >
              <Send size={16} className="ml-0.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Chat;
