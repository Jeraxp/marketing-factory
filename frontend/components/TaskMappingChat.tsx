import React, { useState, useRef, useEffect } from 'react';
import Modal from './Modal';
import { Loader2, Send, Bot, User, ArrowLeft, CheckCircle, Edit2 } from 'lucide-react';

interface TaskMappingChatProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<void>;
    clientName?: string;
    clientId?: string | null;
}

// IMPORTANTE: as keys abaixo são as "runas" (não mudar).
// A orquestração (Dunner/Taskelangelo/Nexus) depende desses identificadores.
interface QuestionDef {
    key: string;
    label: string;
    question: string;
    type: 'text' | 'select';
    options?: string[];
}

const QUESTIONS: QuestionDef[] = [
    {
        key: 'historia_negocio',
        label: 'História do Negócio',
        type: 'text',
        question:
            'Antes de entrarmos na parte de marketing, me conte um pouco sobre seu negócio. Qual o nome da sua marca? Como e por quê esse negócio existe? Há quanto tempo você atua nesse negócio?'
    },
    {
        key: 'dor_original_validada',
        label: 'Dor Original Validada',
        type: 'text',
        question:
            'Empreender é normalmente resolver alguma coisa ou fornecer algo de bom. O que o seu negócio resolve ou entrega que faz com que o cliente obtenha valor pelo que você produz ou resolve?'
    },
    {
        key: 'sonho_grande',
        label: 'Sonho Grande',
        type: 'text',
        question:
            'Quando você empreende, abre mão de algo que a maioria das pessoas não abriria: a segurança do salário mensal. Por isso existem sonhos que ficam abafados pela correria do dia a dia. Qual o SONHO GRANDE que você tem para o seu negócio?'
    },
    {
        key: 'falha_mercado',
        label: 'Falha do Mercado',
        type: 'text',
        question:
            'Em todo nicho de mercado existem aqueles que não ligam para o que estão entregando e ainda prometem mundos e fundos. Qual é a maior falha que o seu nicho comete com o público-alvo e que mancha o mercado em geral?'
    },
    {
        key: 'filtro_ouro',
        label: 'Filtro de Ouro',
        type: 'text',
        question:
            'Se você pudesse fazer uma única pergunta para descobrir se alguém tem o perfil do seu cliente ideal, qual seria essa pergunta?'
    },
    {
        key: 'barreiras',
        label: 'Barreiras',
        type: 'text',
        question:
            'Vender é uma corrida de obstáculos, concorda? Quais as maiores barreiras ou entraves para que suas vendas ocorram?'
    },
    {
        key: 'sinais_compra',
        label: 'Sinais de Compra',
        type: 'text',
        question:
            'Também existem clientes que, mesmo sem você oferecer, dão sinais de que comprarão. Quais são os sinais que você nota em potenciais compradores antes de eles fecharem?'
    },
    {
        key: 'ed_promessa',
        label: 'E.D. Promessa',
        type: 'text',
        question:
            'Se você tivesse a oportunidade de mostrar aos seus clientes um outdoor mágico com uma proposta irresistível, o que estaria escrito nesse outdoor?'
    },
    {
        key: 'elemento_disruptivo',
        label: 'E.D. Elemento Disruptivo',
        type: 'text',
        question:
            'E como essa promessa tão especial é construída ou entregue? Qual o processo, produto ou mecanismo que torna você capaz de prometer algo assim?'
    },
    {
        key: 'kpi_sucesso',
        label: 'KPI de Sucesso',
        type: 'text',
        question:
            'Qual o indicativo de que o seu negócio está, de fato, prosperando além do faturamento? Por exemplo: índice de satisfação, procura por determinados serviços, aumento nos pedidos, etc.'
    },
    {
        key: 'objecao_principal',
        label: 'Objeção Principal',
        type: 'text',
        question:
            'Qual a maior objeção que as pessoas têm ao negociarem com você?'
    },
    {
        key: 'objetivo_campanha',
        label: 'Objetivo da Campanha',
        type: 'select',
        question:
            'Ótimo! Agora vamos falar sobre a campanha em si. Qual o seu principal objetivo com essa campanha?',
        options: [
            'Captar leads',
            'Vender diretamente',
            'Aumentar minha visibilidade',
            'Aumentar meu número de seguidores',
            'Aumentar o número de visitantes no meu site'
        ]
    },
    {
        key: 'orcamento_diario',
        label: 'Orçamento Diário',
        type: 'text',
        question:
            'Qual o orçamento que pretende investir por dia para veicular sua campanha? Saiba que o valor investido influencia diretamente na quantidade e qualidade dos resultados.'
    },
    {
        key: 'logo_status',
        label: 'Logomarca',
        type: 'select',
        question:
            'Para finalizarmos: seu negócio já possui logomarca?',
        options: [
            'Sim, já tenho minha logo',
            'Não, ainda não tenho logo'
        ]
    }
];

interface Message {
    sender: 'bot' | 'user';
    text: string;
}

interface TaskMappingDraft {
    version: number;
    clientId: string;
    clientName: string;
    currentStep: number;
    formData: Record<string, string>;
    updatedAt: string;
}

const DRAFT_VERSION = 5;

const TaskMappingChat: React.FC<TaskMappingChatProps> = ({ isOpen, onClose, onSubmit, clientName, clientId }) => {
    const [currentStep, setCurrentStep] = useState(0);
    const [loading, setLoading] = useState(false);
    const [isReviewMode, setIsReviewMode] = useState(false);

    const [formData, setFormData] = useState<Record<string, string>>({});

    const displayName = clientName || 'sua empresa';

    const buildInitialChatHistory = (): Message[] => ([
        { sender: 'bot', text: 'Olá! Vamos conduzir seu Task Mapping oficial. Vou registrar suas 14 respostas, revisar tudo com você ao final e, quando estiver aprovado, iniciaremos a orquestração completa da campanha.' },
        { sender: 'bot', text: QUESTIONS[0].question }
    ]);

    const [chatHistory, setChatHistory] = useState<Message[]>(buildInitialChatHistory());

    const [inputValue, setInputValue] = useState('');
    const chatEndRef = useRef<HTMLDivElement>(null);

    const getDraftKey = () => `taskdun_task_mapping_draft_${String(clientId || clientName || 'new_campaign').toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`;

    const clearDraft = () => {
        try {
            localStorage.removeItem(getDraftKey());
        } catch (error) {
            console.error('Erro ao limpar rascunho de Task Mapping:', error);
        }
    };

    const saveDraft = () => {
        try {
            const draft: TaskMappingDraft = {
                version: DRAFT_VERSION,
                clientId: String(clientId || ''),
                clientName: String(clientName || ''),
                currentStep,
                formData,
                updatedAt: new Date().toISOString()
            };
            localStorage.setItem(getDraftKey(), JSON.stringify(draft));
            return true;
        } catch (error) {
            console.error('Erro ao salvar rascunho de Task Mapping:', error);
            return false;
        }
    };

    const resetFlow = () => {
        setCurrentStep(0);
        setLoading(false);
        setIsReviewMode(false);
        setFormData({});
        setChatHistory(buildInitialChatHistory());
        setInputValue('');
    };

    useEffect(() => {
        if (!isReviewMode) {
            chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [chatHistory, isReviewMode]);

    useEffect(() => {
        if (!isOpen) return;

        try {
            const raw = localStorage.getItem(getDraftKey());
            if (!raw) {
                resetFlow();
                return;
            }

            const parsed = JSON.parse(raw) as TaskMappingDraft;
            if (!parsed || parsed.version !== DRAFT_VERSION || !parsed.formData) {
                resetFlow();
                return;
            }

            const restoredFormData = parsed.formData || {};
            const hasAnswerForQuestion = (questionKey: string) => {
                const value = String(restoredFormData?.[questionKey] || '').trim();
                return value.length > 0;
            };

            const firstPendingStep = QUESTIONS.findIndex((question) => !hasAnswerForQuestion(question.key));
            const isFullyCompleted = firstPendingStep === -1;
            const resumeStep = isFullyCompleted
                ? QUESTIONS.length - 1
                : Math.max(0, Math.min(firstPendingStep, QUESTIONS.length - 1));

            setFormData(restoredFormData);
            setCurrentStep(resumeStep);
            setIsReviewMode(isFullyCompleted);
            setChatHistory(
                isFullyCompleted
                    ? buildInitialChatHistory()
                    : [
                        { sender: 'bot', text: 'Vamos continuar exatamente de onde paramos no seu Task Mapping.' },
                        { sender: 'bot', text: QUESTIONS[resumeStep].question }
                    ]
            );
            setInputValue('');
        } catch (error) {
            console.error('Erro ao carregar rascunho de Task Mapping:', error);
            resetFlow();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, clientId, clientName]);

    const currentQuestion = QUESTIONS[currentStep];
    const isSelectStep = currentQuestion?.type === 'select';
    const shouldUseTextInput = !isSelectStep;

    const goToNextStepOrReview = (stepRef = currentStep) => {
        if (stepRef < QUESTIONS.length - 1) {
            const nextStep = stepRef + 1;
            setCurrentStep(nextStep);
            setTimeout(() => {
                setChatHistory(prev => [...prev, { sender: 'bot', text: QUESTIONS[nextStep].question }]);
            }, 500);
            return;
        }
        setIsReviewMode(true);
    };

    const handleSelectOption = (option: string) => {
        const q = QUESTIONS[currentStep];
        if (q?.type !== 'select') return;

        setFormData(prev => ({ ...prev, [q.key]: option }));
        setChatHistory(prev => [...prev, { sender: 'user', text: option }]);
        goToNextStepOrReview(currentStep);
    };

    const handleSend = async () => {
        if (!inputValue.trim() || isSelectStep) return;

        const q = QUESTIONS[currentStep];
        const answer = inputValue.trim();

        setFormData(prev => ({ ...prev, [q.key]: answer }));
        setChatHistory(prev => [...prev, { sender: 'user', text: answer }]);
        setInputValue('');
        goToNextStepOrReview(currentStep);
    };

    const handleBack = () => {
        if (currentStep > 0) {
            const prevStep = currentStep - 1;
            setCurrentStep(prevStep);

            const prevQuestion = QUESTIONS[prevStep];
            if (prevQuestion.type === 'text') {
                setInputValue(formData[prevQuestion.key] || '');
            }

            setChatHistory(prev => [...prev, { sender: 'bot', text: `Voltando para: ${QUESTIONS[prevStep].label}. Pode editar sua resposta.` }]);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!shouldUseTextInput) return;
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleSubmitFinal = async () => {
        setLoading(true);
        try {
            await onSubmit(formData);
            clearDraft();
            onClose();
        } catch (error) {
            console.error(error);
            const rawMessage = error instanceof Error ? error.message : String(error || '');
            let friendlyMessage = 'Erro ao enviar. Tente novamente.';

            try {
                const jsonStart = rawMessage.indexOf('{');
                if (jsonStart >= 0) {
                    const payload = JSON.parse(rawMessage.slice(jsonStart));
                    if (payload?.code === 'INSUFFICIENT_TASK_COINS') {
                        const required = Number(payload?.required || 0);
                        const current = Number(payload?.current || 0);
                        friendlyMessage = `Saldo insuficiente de Task Coins. Necessário: ${required}. Atual: ${current}.`;
                    } else if (/ENOENT|no such file/i.test(String(payload?.error || ''))) {
                        friendlyMessage = 'Não foi possível fabricar a campanha por um erro interno de armazenamento. Ajuste o nome detectado da empresa ou tente novamente.';
                    } else if (payload?.error) {
                        friendlyMessage = String(payload.error);
                    }
                }
            } catch {
                if (rawMessage.includes('INSUFFICIENT_TASK_COINS')) {
                    friendlyMessage = 'Saldo insuficiente de Task Coins para iniciar a orquestração.';
                } else if (/ENOENT|no such file/i.test(rawMessage)) {
                    friendlyMessage = 'Não foi possível fabricar a campanha por um erro interno de armazenamento. Ajuste o nome detectado da empresa ou tente novamente.';
                }
            }

            alert(friendlyMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleEditField = (key: string) => {
        const stepIndex = QUESTIONS.findIndex(q => q.key === key);
        if (stepIndex !== -1) {
            setIsReviewMode(false);
            setCurrentStep(stepIndex);
            const q = QUESTIONS[stepIndex];
            if (q.type === 'text') {
                setInputValue(formData[key] || '');
            }
            setChatHistory(prev => [...prev, { sender: 'bot', text: `Editando: ${q.label}. Qual a nova resposta?` }]);
        }
    }

    const handleSaveWithoutSubmit = () => {
        const hasAnswers = Object.values(formData).some((value) => String(value || '').trim().length > 0);
        if (!hasAnswers) {
            alert('Nenhum dado para salvar ainda.');
            return;
        }

        const saved = saveDraft();
        if (!saved) {
            alert('Não foi possível salvar o rascunho agora.');
            return;
        }

        alert('Rascunho salvo. Você pode continuar depois na tela de confirmação.');
        onClose();
    };

    if (isReviewMode) {
        return (
            <Modal
                isOpen={isOpen}
                onClose={() => setIsReviewMode(false)} // Volta pro chat se fechar? Ou fecha tudo? Melhor fechar tudo ou voltar.
                title={`Review do Task Mapping: ${displayName}`}
                maxWidth="max-w-4xl"
            >
                <div className="flex flex-col h-[70vh] bg-taskdun-darker p-8 overflow-y-auto">
                    <h3 className="text-2xl text-white font-bold mb-6 flex items-center gap-2">
                        <CheckCircle className="text-taskdun-cyan" />
                        Confirme os dados antes de iniciar a orquestração
                    </h3>

                    <div className="space-y-6">
                        {QUESTIONS.map((q, index) => (
                            <div key={q.key} className="bg-black/40 border border-gray-800 p-4 rounded-lg hover:border-taskdun-cyan/50 transition-colors">
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-taskdun-cyan text-xs font-bold uppercase tracking-wider">{index + 1}. {q.label}</span>
                                    <button
                                        onClick={() => handleEditField(q.key)}
                                        className="text-gray-500 hover:text-white transition-colors"
                                        title="Editar"
                                    >
                                        <Edit2 size={16} />
                                    </button>
                                </div>
                                <p className="text-gray-300 text-sm whitespace-pre-wrap">{formData[q.key] || <span className="text-red-500 italic">Não respondido</span>}</p>
                            </div>
                        ))}
                    </div>

                    <div className="mt-8 flex justify-end gap-4 border-t border-gray-800 pt-6">
                        <button
                            onClick={handleSaveWithoutSubmit}
                            className="px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold uppercase rounded transition-colors"
                        >
                            Salvar sem Enviar
                        </button>
                        <button
                            onClick={() => setIsReviewMode(false)}
                            className="px-6 py-3 text-gray-400 hover:text-white font-bold uppercase"
                        >
                            Voltar ao Chat
                        </button>
                        <button
                            onClick={handleSubmitFinal}
                            disabled={loading}
                            className="bg-taskdun-cyan hover:bg-cyan-400 text-black font-bold py-3 px-8 rounded shadow-neon-cyan flex items-center space-x-2 transition-transform hover:scale-105"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="animate-spin" size={20} />
                                    <span>FABRICANDO CAMPANHA...</span>
                                </>
                            ) : (
                                <>
                                    <Send size={20} />
                                    <span>FABRICAR CAMPANHA!</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </Modal>
        );
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Task Mapping Determinístico"
            maxWidth="max-w-2xl"
        >
            <div className="flex flex-col h-[80vh] bg-taskdun-darker rounded-b-lg overflow-hidden">

                {/* Chat Area */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {chatHistory.map((msg, index) => (
                        <div
                            key={index}
                            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                        >
                            <div className={`flex max-w-[80%] ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'} items-start gap-3`}>
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.sender === 'user' ? 'bg-taskdun-orange' : 'bg-taskdun-cyan'}`}>
                                    {msg.sender === 'user' ? <User size={16} className="text-black" /> : <Bot size={16} className="text-black" />}
                                </div>
                                <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-lg ${msg.sender === 'user'
                                    ? 'bg-taskdun-orange/10 border border-taskdun-orange/30 text-gray-100 rounded-tr-none'
                                    : 'bg-black border border-gray-800 text-gray-300 rounded-tl-none'
                                    }`}>
                                    {msg.text}
                                </div>
                            </div>
                        </div>
                    ))}
                    <div ref={chatEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-4 bg-black border-t border-gray-800">
                    {/* Progress Bar */}
                    <div className="w-full bg-gray-900 h-1 rounded-full mb-4 overflow-hidden">
                        <div
                            className="bg-taskdun-cyan h-full transition-all duration-500"
                            style={{ width: `${((currentStep) / QUESTIONS.length) * 100}%` }}
                        />
                    </div>

                    <div className="space-y-3">
                        {currentStep > 0 && (
                            <button
                                onClick={handleBack}
                                className="p-2 text-gray-500 hover:text-white transition-colors"
                                title="Voltar pergunta anterior"
                            >
                                <ArrowLeft size={20} />
                            </button>
                        )}

                        {shouldUseTextInput ? (
                            <div className="flex items-end gap-2 relative">
                                <textarea
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="Digite sua resposta..."
                                    className="w-full bg-gray-900 border border-gray-700 rounded-xl p-4 pr-12 text-white focus:border-taskdun-cyan outline-none resize-none min-h-[60px] max-h-[120px]"
                                    disabled={loading}
                                    autoFocus
                                />
                                <button
                                    onClick={handleSend}
                                    disabled={!inputValue.trim() || loading}
                                    className="absolute right-2 bottom-2 p-2 bg-taskdun-cyan text-black rounded-lg hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                >
                                    <Send size={18} />
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-2">
                                {currentQuestion?.options?.map((option) => (
                                    <button
                                        key={option}
                                        onClick={() => handleSelectOption(option)}
                                        className="px-4 py-3 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-taskdun-cyan/20 hover:border-taskdun-cyan/50 transition-colors border border-gray-700 text-left"
                                    >
                                        {option}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <p className="text-[10px] text-gray-500 text-center mt-2">
                        {shouldUseTextInput ? 'Pressione Enter para enviar.' : 'Selecione uma opção para continuar.'}
                        <span className="ml-2 font-bold text-gray-400">{currentStep + 1}/{QUESTIONS.length}</span>
                    </p>
                </div>
            </div>
        </Modal>
    );
};

export default TaskMappingChat;
