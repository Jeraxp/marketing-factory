import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, RefreshCw, Upload, Camera } from 'lucide-react';

interface NativeChatbotProps {
    config: any; // Using any for flexibility with the dynamic JSON structure
    onClose: () => void;
    apiBaseUrl?: string;
}

interface Message {
    id: string;
    sender: 'user' | 'bot';
    text: string;
}

const NativeChatbot: React.FC<NativeChatbotProps> = ({ config, onClose, apiBaseUrl = 'http://localhost:3000' }) => {
    const chatbotConfig = config?.data?.chatbot_config || {};
    const flow = config?.data?.fluxo_conversacao || {};

    const sanitizeOpening = (opening: string) => {
        const raw = String(opening || '').trim();
        if (!raw) return "Olá, como posso ajudar?";

        const redFlags = [
            'REGRAS PÉTREAS',
            'MVP WEBCHAT',
            'FLUXO MVP',
            'INTERAÇÃO',
            'PROIBIDO',
            'SYSTEM',
            'PROMPT'
        ];
        const hasInternal = redFlags.some(flag => raw.toUpperCase().includes(flag));
        if (hasInternal) return "Olá! Como posso ajudar você hoje?";

        if (raw.length > 240) {
            const cut = raw.split('\n').map(s => s.trim()).filter(Boolean)[0] || raw;
            return cut.length > 240 ? cut.slice(0, 220).trim() + '…' : cut;
        }

        return raw;
    };

    // Initial State
    const [messages, setMessages] = useState<Message[]>([
        {
            id: 'welcome',
            sender: 'bot',
            text: sanitizeOpening(flow.abertura) || "Olá, como posso ajudar?"
        }
    ]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [threadId, setThreadId] = useState('');
    const [botAvatar, setBotAvatar] = useState('https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=2680&auto=format&fit=crop');

    const chatEndRef = useRef<HTMLDivElement>(null);

    // Config Extraction
    const botName = chatbotConfig.nome || "Nexus Bot";
    const botRole = chatbotConfig.cargo || "Assistente Digital";
    const assistantId = config?.metadata?.azure_deployment?.assistant_id || 'asst_3buap9iQ2Eu2zQ2JUlLrNh7D'; // Default or extracted

    // Carregar thread persistida (evita repetir onboarding ao reabrir)
    useEffect(() => {
        if (!assistantId) return;
        const persisted = localStorage.getItem(`taskdun_thread_${assistantId}`);
        if (persisted && !threadId) setThreadId(persisted);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [assistantId]);

    // Auto-scroll
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isLoading]);

    const handleSendMessage = async () => {
        if (!inputValue.trim() || isLoading) return;

        const userText = inputValue.trim();

        // Add User Message
        const userMsg: Message = {
            id: `user-${Date.now()}`,
            sender: 'user',
            text: userText
        };
        setMessages(prev => [...prev, userMsg]);
        setInputValue('');
        setIsLoading(true);

        try {
            console.log('Sending message to:', `${apiBaseUrl}/api/chat/message`);

            // Call Backend
            const response = await fetch(`${apiBaseUrl}/api/chat/message`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    assistantId,
                    threadId: threadId || undefined,
                    message: userText
                })
            });

            const data = await response.json();

            if (data.success) {
                if (data.threadId) {
                    setThreadId(data.threadId);
                    localStorage.setItem(`taskdun_thread_${assistantId}`, data.threadId);
                }

                const botMsg: Message = {
                    id: `bot-${Date.now()}`,
                    sender: 'bot',
                    text: data.response
                };
                setMessages(prev => [...prev, botMsg]);
            } else {
                // Fallback / Error
                setMessages(prev => [...prev, {
                    id: `error-${Date.now()}`,
                    sender: 'bot',
                    text: `[Sistema]: ${data.error || 'Erro de conexão com o Nexus.'}`
                }]);
            }
        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, {
                id: `error-${Date.now()}`,
                sender: 'bot',
                text: "[Sistema]: Falha na conexão com a API."
            }]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleAvatarChange = () => {
        const nextAvatar = botAvatar.includes('1535713875002')
            ? 'https://images.unsplash.com/photo-1633332755192-727a05c4013d?q=80&w=2680&auto=format&fit=crop'
            : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=2680&auto=format&fit=crop';
        setBotAvatar(nextAvatar);
    }

    return (
        <div className="flex h-[750px] bg-taskdun-dark">
            {/* Chat Simulator (Phone View) */}
            <div className="flex-1 bg-black/50 p-8 flex items-center justify-center border-r border-gray-800 relative overflow-hidden">
                {/* Cyber Grid Background */}
                <div className="absolute inset-0 bg-grid-pattern opacity-5 pointer-events-none"></div>

                <div className="w-[380px] h-[680px] bg-white rounded-[3rem] border-8 border-gray-900 shadow-2xl overflow-hidden relative flex flex-col">
                    {/* Notch */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-6 bg-gray-900 rounded-b-xl z-20"></div>

                    {/* Chat Header */}
                    <div className="bg-taskdun-darker p-4 pt-10 text-center border-b border-gray-800 relative z-10 transition-colors duration-300">
                        <div className="w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center shadow-lg overflow-hidden border-2 border-white/20">
                            <img src={botAvatar} alt="Bot Avatar" className="w-full h-full object-cover" />
                        </div>
                        <h3 className="text-white font-bold text-sm">{botName}</h3>
                        <p className="text-gray-400 text-[10px]">{botRole}</p>
                    </div>

                    {/* Chat Messages */}
                    <div className="flex-1 bg-gray-50 overflow-y-auto p-4 space-y-4">
                        {messages.map((msg, idx) => (
                            <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[80%] p-3 rounded-2xl text-sm shadow-sm ${msg.sender === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-gray-800 border border-gray-200 rounded-bl-none'}`}>
                                    {msg.text}
                                </div>
                            </div>
                        ))}
                        {isLoading && (
                            <div className="flex justify-start">
                                <div className="bg-white border border-gray-200 p-3 rounded-2xl rounded-bl-none shadow-sm flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-100"></span>
                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-200"></span>
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Chat Input */}
                    <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2">
                        <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            placeholder="Digite sua resposta..."
                            className="flex-1 bg-gray-100 rounded-full px-4 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                            disabled={isLoading}
                        />
                        <button
                            onClick={handleSendMessage}
                            disabled={!inputValue.trim()}
                            className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white hover:bg-blue-700 transition-colors shadow-lg disabled:bg-gray-400"
                            title="Enviar mensagem"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Right Panel: Simbiose Details (Config) */}
            <div className="w-[400px] bg-taskdun-darker p-8 border-l border-gray-800 flex flex-col">
                <h3 className="text-taskdun-cyan font-modular text-xl mb-6 tracking-widest uppercase border-b border-gray-800 pb-2">Configurações da Simbiose</h3>

                <div className="space-y-6">
                    <div className="bg-gray-900/50 p-4 rounded border border-gray-800">
                        <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Personalidade (Nexus DNA)</p>
                        <p className="text-sm text-gray-300 italic">"{chatbotConfig.personalidade || 'Padrão'}"</p>
                    </div>

                    <div className="bg-gray-900/50 p-4 rounded border border-gray-800">
                        <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Tom de Voz</p>
                        <p className="text-sm text-gray-300">"{chatbotConfig.tom_voz || 'Neutro'}"</p>
                    </div>

                    <div className="bg-gray-900/50 p-4 rounded border border-gray-800">
                        <p className="text-[10px] text-gray-500 uppercase font-bold mb-1">Objetivo Primário</p>
                        <div className="flex items-center gap-2 mt-1">
                            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                            <p className="text-sm text-white font-bold">{chatbotConfig.objetivo_primario || 'Atendimento'}</p>
                        </div>
                    </div>

                    {/* Avatar Control */}
                    <div className="mt-8 flex flex-col items-center">
                        <p className="text-[10px] text-gray-500 uppercase font-bold mb-3">Customização de Avatar</p>
                        <div className="relative group cursor-pointer" onClick={handleAvatarChange}>
                            <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-taskdun-cyan/30 shadow-neon-cyan">
                                <img src={botAvatar} alt="Bot Avatar" className="w-full h-full object-cover" />
                            </div>
                            <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                <Camera className="text-white w-6 h-6" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-auto">
                    <div className="bg-taskdun-cyan/10 border border-taskdun-cyan/30 p-4 rounded">
                        <p className="text-xs text-taskdun-cyan font-mono flex items-center gap-2">
                            <span className="w-2 h-2 bg-taskdun-cyan rounded-full"></span>
                            AZURE CONNECTION: ACTIVE
                        </p>
                        <p className="text-[10px] text-gray-500 mt-1 break-all">ID: {assistantId}</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NativeChatbot;
