/**
 * ChatWidget.tsx
 * Widget de chat para Azure Assistants API
 * 
 * Conecta ao chatbot de vendas gerado pelo Nexus
 * Design: Mobile-style, tema dark Taskdun
 * 
 * @author TAILA ASI 2.0 SSM (CTO Taskdun)
 * @date 2026-01-12
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, RefreshCw } from 'lucide-react';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

interface ChatWidgetProps {
    assistantId: string;
    threadId?: string;
    assistantName?: string;
    welcomeMessage?: string;
    apiBaseUrl?: string;
}

const ChatWidget: React.FC<ChatWidgetProps> = ({
    assistantId,
    threadId: initialThreadId,
    assistantName = 'Assistente de Vendas',
    welcomeMessage = 'Olá! Como posso ajudar você hoje?',
    apiBaseUrl = ''
}) => {
    const [messages, setMessages] = useState<Message[]>([
        {
            id: 'welcome',
            role: 'assistant',
            content: welcomeMessage,
            timestamp: new Date()
        }
    ]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [threadId, setThreadId] = useState(initialThreadId || '');
    const [error, setError] = useState<string | null>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-scroll para última mensagem
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Focus no input quando carrega
    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const sendMessage = async () => {
        if (!inputValue.trim() || isLoading) return;

        const userMessage: Message = {
            id: `user-${Date.now()}`,
            role: 'user',
            content: inputValue.trim(),
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMessage]);
        setInputValue('');
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch(`${apiBaseUrl}/api/chat/message`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    assistantId,
                    threadId: threadId || undefined,
                    message: userMessage.content
                })
            });

            const data = await response.json();

            if (data.success) {
                // Atualizar threadId se for nova conversa
                if (data.threadId && !threadId) {
                    setThreadId(data.threadId);
                }

                const assistantMessage: Message = {
                    id: `assistant-${Date.now()}`,
                    role: 'assistant',
                    content: data.response,
                    timestamp: new Date()
                };

                setMessages(prev => [...prev, assistantMessage]);
            } else {
                setError(data.error || 'Erro ao obter resposta');
            }
        } catch (err) {
            console.error('Erro no chat:', err);
            setError('Erro de conexão. Tente novamente.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const resetChat = () => {
        setMessages([
            {
                id: 'welcome',
                role: 'assistant',
                content: welcomeMessage,
                timestamp: new Date()
            }
        ]);
        setThreadId('');
        setError(null);
    };

    return (
        <div className="flex flex-col h-full bg-gradient-to-b from-gray-900 to-black rounded-xl overflow-hidden border border-gray-700">
            {/* Header */}
            <div className="bg-gray-800 border-b border-gray-700 p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center">
                        <Bot className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h3 className="text-white font-bold text-sm">{assistantName}</h3>
                        <div className="flex items-center gap-1">
                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                            <span className="text-[10px] text-gray-400">Online</span>
                        </div>
                    </div>
                </div>
                <button
                    onClick={resetChat}
                    className="p-2 hover:bg-gray-700 rounded-lg transition-colors"
                    title="Reiniciar conversa"
                >
                    <RefreshCw className="w-4 h-4 text-gray-400" />
                </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message) => (
                    <div
                        key={message.id}
                        className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        <div
                            className={`max-w-[80%] rounded-2xl px-4 py-3 ${message.role === 'user'
                                ? 'bg-purple-600 text-white rounded-br-sm'
                                : 'bg-gray-800 text-gray-100 rounded-bl-sm border border-gray-700'
                                }`}
                        >
                            <div className="flex items-start gap-2">
                                {message.role === 'assistant' && (
                                    <Bot className="w-4 h-4 text-purple-400 mt-0.5 flex-shrink-0" />
                                )}
                                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                                {message.role === 'user' && (
                                    <User className="w-4 h-4 text-purple-200 mt-0.5 flex-shrink-0" />
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                {/* Loading indicator */}
                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-gray-800 rounded-2xl rounded-bl-sm px-4 py-3 border border-gray-700">
                            <div className="flex items-center gap-2">
                                <Bot className="w-4 h-4 text-purple-400" />
                                <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                                <span className="text-sm text-gray-400">Digitando...</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Error message */}
                {error && (
                    <div className="flex justify-center">
                        <div className="bg-red-900/30 border border-red-500/50 rounded-lg px-4 py-2">
                            <p className="text-sm text-red-400">{error}</p>
                        </div>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="border-t border-gray-700 p-3 bg-gray-800">
                <div className="flex gap-2">
                    <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Digite sua mensagem..."
                        className="flex-1 bg-gray-900 border border-gray-600 rounded-full px-4 py-2 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
                        disabled={isLoading}
                    />
                    <button
                        onClick={sendMessage}
                        disabled={!inputValue.trim() || isLoading}
                        className="bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white p-2 rounded-full transition-colors"
                    >
                        {isLoading ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                            <Send className="w-5 h-5" />
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ChatWidget;
