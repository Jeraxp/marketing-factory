import React from 'react';
import { Send, Phone, Mail, Linkedin, Instagram, Cat, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../services/api';

type ChatRole = 'user' | 'assistant';

type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
};

function newId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const Taila: React.FC = () => {
  const { user, token } = useAuth();

  const tailaAvatarUrl =
    (import.meta as any)?.env?.VITE_TAILA_AVATAR_URL ||
    'https://www.taskdun.com.br/taila-ccm-avatar.png';

  const [input, setInput] = React.useState('');
  const [isSending, setIsSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [conversationId, setConversationId] = React.useState<string | null>(null);

  // Mensagem de boas-vindas com nome do usuário
  const welcomeBubbles = React.useMemo(() => {
    const name = user?.name?.split(' ')[0] || '';
    const greeting = name ? `Oi, ${name}!` : 'Oi!';
    return [
      { id: newId(), role: 'assistant' as ChatRole, content: `${greeting} Eu sou a Taila, sua mentora de marketing aqui na Taskdun.` },
      { id: newId(), role: 'assistant' as ChatRole, content: 'Estou aqui pra te ajudar com estratégias, tirar dúvidas sobre o sistema e dar aquele suporte que você precisa.' },
      { id: newId(), role: 'assistant' as ChatRole, content: 'Como posso te ajudar hoje?' },
    ];
  }, [user?.name]);

  const [messages, setMessages] = React.useState<ChatMessage[]>(welcomeBubbles);

  const bottomRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  async function send() {
    const content = input.trim();
    if (!content || isSending) return;

    setError(null);
    setIsSending(true);
    setInput('');

    const nextUserMessage: ChatMessage = { id: newId(), role: 'user', content };
    const nextMessages = [...messages, nextUserMessage];
    setMessages(nextMessages);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${API_URL}/taila/client/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          conversationId,
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text || `Falha ao enviar mensagem (HTTP ${res.status}).`);
      }

      const data: any = await res.json().catch(() => ({}));

      // Salvar conversationId para continuidade
      if (data?.conversationId) {
        setConversationId(data.conversationId);
      }

      const replyText =
        (typeof data?.reply === 'string' && data.reply) ||
        (typeof data?.message?.content === 'string' && data.message.content) ||
        (typeof data?.choices?.[0]?.message?.content === 'string' && data.choices[0].message.content) ||
        '';

      if (!replyText) {
        throw new Error('Resposta vazia do servidor.');
      }

      // Split em múltiplos balões via |||
      const bubbles = replyText
        .split('|||')
        .map((b: string) => b.trim())
        .filter((b: string) => b.length > 0);

      for (let i = 0; i < bubbles.length; i++) {
        if (i > 0) {
          await new Promise((resolve) => setTimeout(resolve, 600 + Math.random() * 400));
        }
        setMessages((prev) => [...prev, { id: newId(), role: 'assistant', content: bubbles[i] }]);
      }
    } catch (e: any) {
      setError(e?.message || 'Erro inesperado.');
      setMessages((prev) => [
        ...prev,
        {
          id: newId(),
          role: 'assistant',
          content: 'Não consegui responder agora. Tente novamente em alguns instantes ou entre em contato pelo suporte@taskdun.com.br.',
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

  return (
    <div className="w-full min-h-screen bg-taskdun-dark relative overflow-hidden flex flex-col items-center justify-center p-8">

      {/* Background Ambience */}
      <div className="absolute top-0 right-0 w-1/2 h-full bg-blue-900/10 blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-1/3 h-1/2 bg-taskdun-orange/5 blur-3xl pointer-events-none"></div>

      {/* Main Content Area */}
      <div className="w-full max-w-7xl relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">

        {/* Left Column: Identity */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-8">

          <h1 className="text-5xl font-modular text-taskdun-cyan leading-tight drop-shadow-[0_0_15px_rgba(3,191,254,0.4)]">
            TAILA CCM 1.0
          </h1>

          <p className="text-gray-400 font-light leading-relaxed max-w-sm border-l-2 border-taskdun-cyan pl-4">
            A primeira Concierge de Mentes Criativas por IA. Especialista em cada detalhe do Taskdun Marketing PRO, suas funcionalidades e em estratégias de neuromarketing.
          </p>

          {/* Avatar */}
          <div className="relative w-64 h-64 mt-8 rounded-full overflow-hidden border-2 border-taskdun-cyan/20 shadow-[0_0_40px_rgba(3,191,254,0.15)] group">
            <img
              src={tailaAvatarUrl}
              alt="Taila AI"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-taskdun-dark via-transparent to-transparent"></div>
          </div>
        </div>

        {/* Right Column: Chat Interface */}
        <div className="lg:col-span-8 flex flex-col h-full">
          <div className="flex justify-end mb-4">
            <h3 className="font-modular text-white text-xl tracking-widest uppercase border-b-2 border-gray-700 pb-1">
              Suporte, Mentoria e Solicitações
            </h3>
          </div>

          {/* Glass Card */}
          <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl relative shadow-2xl flex flex-col h-[620px] max-h-[72vh]">

            {/* Decorative top line */}
            <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"></div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'} gap-3 animate-fadeIn`}
                >
                  {/* User avatar */}
                  {m.role === 'user' && (
                    <div className="w-9 h-9 bg-taskdun-orange rounded-full flex items-center justify-center flex-shrink-0 mt-1 shadow-neon-orange">
                      <span className="text-xs font-bold text-black">
                        {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                      </span>
                    </div>
                  )}

                  <div
                    className={`max-w-[75%] px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-gradient-to-r from-taskdun-orange/20 to-taskdun-orange/5 border border-taskdun-orange/30 rounded-r-2xl rounded-bl-2xl text-white'
                        : 'bg-gradient-to-l from-taskdun-cyan/20 to-taskdun-cyan/5 border border-taskdun-cyan/30 rounded-l-2xl rounded-br-2xl text-white'
                    }`}
                  >
                    {m.role === 'user' && (
                      <p className="font-bold text-taskdun-orange text-[10px] mb-1 uppercase tracking-wider">Você</p>
                    )}
                    {m.role === 'assistant' && (
                      <p className="font-bold text-taskdun-cyan text-[10px] mb-1 uppercase tracking-wider">Taila AI</p>
                    )}
                    {m.content}
                  </div>

                  {/* Taila avatar */}
                  {m.role === 'assistant' && (
                    <div className="w-9 h-9 bg-taskdun-cyan rounded-full flex items-center justify-center flex-shrink-0 mt-1 shadow-neon-cyan overflow-hidden border border-white/20">
                      <img src={tailaAvatarUrl} className="w-full h-full object-cover" alt="" />
                    </div>
                  )}
                </div>
              ))}

              {/* Typing indicator */}
              {isSending && (
                <div className="flex justify-end gap-3 animate-fadeIn">
                  <div className="max-w-[75%] px-4 py-3 text-sm bg-gradient-to-l from-taskdun-cyan/10 to-transparent border border-taskdun-cyan/20 rounded-l-2xl rounded-br-2xl text-white/60">
                    <Loader2 size={14} className="animate-spin inline-block" />
                    <span className="ml-2 text-xs">Taila está digitando...</span>
                  </div>
                  <div className="w-9 h-9 bg-taskdun-cyan rounded-full flex items-center justify-center flex-shrink-0 mt-1 shadow-neon-cyan overflow-hidden border border-white/20">
                    <img src={tailaAvatarUrl} className="w-full h-full object-cover" alt="" />
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Error */}
            {error && (
              <div className="px-6 pb-2">
                <p className="text-xs text-red-400">{error}</p>
              </div>
            )}

            {/* Input Area */}
            <div className="p-4 border-t border-white/5">
              <div className="relative">
                <div className="absolute inset-0 bg-gradient-to-r from-taskdun-orange/10 to-transparent rounded-full blur pointer-events-none"></div>
                <div className="bg-black/40 border border-taskdun-orange/50 rounded-full p-2 flex items-center pl-6 pr-2 shadow-[0_0_15px_rgba(243,113,24,0.15)] focus-within:shadow-[0_0_20px_rgba(243,113,24,0.3)] transition-shadow">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder="Digite sua pergunta sobre marketing ou o sistema..."
                    className="flex-1 bg-transparent border-none outline-none text-taskdun-orange placeholder-taskdun-orange/50 font-medium text-sm"
                    disabled={isSending}
                  />
                  <button
                    type="button"
                    onClick={() => void send()}
                    disabled={isSending || !input.trim()}
                    className="w-10 h-10 bg-taskdun-orange hover:bg-orange-500 rounded-full flex items-center justify-center text-black transition-transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Enviar mensagem"
                  >
                    <Send size={18} className="ml-0.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-16 w-full max-w-7xl flex flex-col lg:flex-row justify-between items-center text-center lg:text-left space-y-8 lg:space-y-0 relative z-10 border-t border-white/5 pt-8">

        <div className="max-w-xl">
          <p className="text-white font-medium italic mb-1 uppercase tracking-wide">
            A Taila Concierge é a solução mais rápida e a especialista em marketing que você encontrará na Taskdun
          </p>
          <p className="text-gray-400 text-sm">
            Sem esperar um segundo, mas se quiser falar com a gente sinta-se totalmente à vontade!
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center space-y-4 md:space-y-0 md:space-x-12">
          <div className="flex items-center space-x-3 group cursor-pointer">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-taskdun-dark group-hover:bg-taskdun-cyan transition-colors">
              <Phone size={20} />
            </div>
            <div className="text-left">
              <p className="text-white font-bold text-sm">Telefone</p>
              <p className="text-gray-400 text-xs">+55 (48) 4042-5176</p>
            </div>
          </div>

          <div className="flex items-center space-x-3 group cursor-pointer">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-taskdun-dark group-hover:bg-taskdun-cyan transition-colors">
              <Mail size={20} />
            </div>
            <div className="text-left">
              <p className="text-white font-bold text-sm">E-mail</p>
              <p className="text-gray-400 text-xs">suporte@taskdun.com.br</p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <p className="text-white font-bold text-sm mb-2">Social:</p>
            <div className="flex space-x-2">
              <a href="https://instagram.com/taskdun" target="_blank" rel="noopener noreferrer" aria-label="Instagram Taskdun" className="p-2 bg-white rounded-lg text-black hover:bg-taskdun-cyan transition-colors"><Instagram size={20} /></a>
              <a href="https://linkedin.com/company/taskdun" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn Taskdun" className="p-2 bg-white rounded-lg text-black hover:bg-taskdun-cyan transition-colors"><Linkedin size={20} /></a>
              <a href="#" aria-label="GitHub Taskdun" className="p-2 bg-white rounded-lg text-black hover:bg-taskdun-cyan transition-colors"><Cat size={20} /></a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Taila;
