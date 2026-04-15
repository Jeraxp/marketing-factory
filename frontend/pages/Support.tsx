import React, { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Plus } from 'lucide-react';
import Modal from '../components/Modal';
import {
  addSupportInteraction as addSupportInteractionApi,
  createSupportTicket as createSupportTicketApi,
  listSupportTickets as listSupportTicketsApi,
  updateSupportTicketStatus as updateSupportTicketStatusApi,
  SupportStatus,
  SupportTicket
} from '../services/support';
import { useAuth } from '../context/AuthContext';

type SupportQuestionKey = 'demand' | 'occurredAt' | 'bestContactTime';

const SUPPORT_QUESTIONS: Array<{
  key: SupportQuestionKey;
  question: string;
  placeholder: string;
  inputType: 'textarea' | 'datetime' | 'time';
}> = [
  {
    key: 'demand',
    question: 'Olá Taskdunner! Imagino que precise de ajuda, acertei? O que podemos fazer para ajudar?',
    placeholder: 'descreva aqui sua demanda o mais detalhadamente possível',
    inputType: 'textarea'
  },
  {
    key: 'occurredAt',
    question: 'Certo, vamos ajudá-lo com isso! Quando isso aconteceu aproximadamente?',
    placeholder: 'Data e hora',
    inputType: 'datetime'
  },
  {
    key: 'bestContactTime',
    question: 'Qual o melhor horário para entrarmos em contato com você?',
    placeholder: 'Horário de contato',
    inputType: 'time'
  }
];

const SUPPORT_CONTACT_NOTE = 'IMPORTANTE: nosso contato será via Whatsapp, através do número que consta em seu cadastro. Caso não esteja correto, pedimos que faça a alteração em sua Tela de Usuários.';

function formatOpenedAgo(dateIso: string) {
  const diffMs = Date.now() - new Date(dateIso).getTime();
  const minutes = Math.max(1, Math.floor(diffMs / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function formatDateToShortBr(dateValue: string) {
  const [year, month, day] = dateValue.split('-');
  if (!year || !month || !day) return dateValue;
  return `${day}/${month}/${year.slice(-2)}`;
}

const Support: React.FC = () => {
  const { token, user } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const isSupportOperator = role === 'admin' || role === 'colaborador';

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [isSupportFormOpen, setIsSupportFormOpen] = useState(false);
  const [supportStep, setSupportStep] = useState(0);
  const [supportInput, setSupportInput] = useState('');
  const [supportOccurredDate, setSupportOccurredDate] = useState('');
  const [supportOccurredTime, setSupportOccurredTime] = useState('');
  const [supportBestContactTime, setSupportBestContactTime] = useState('');
  const [supportDraft, setSupportDraft] = useState<Record<SupportQuestionKey, string>>({
    demand: '',
    occurredAt: '',
    bestContactTime: ''
  });

  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [supportReply, setSupportReply] = useState('');

  const fetchTickets = async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const result = await listSupportTicketsApi(token);
      if (!result.success) {
        alert(result.error || 'Falha ao carregar tickets de suporte');
        return;
      }
      setTickets(result.tickets || []);
    } catch (error: any) {
      alert(error?.message || 'Erro ao carregar tickets de suporte');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [token]);

  useEffect(() => {
    if (!activeTicket?.id) return;
    const fresh = tickets.find((ticket) => ticket.id === activeTicket.id);
    if (!fresh) {
      setActiveTicket(null);
      return;
    }
    setActiveTicket(fresh);
  }, [tickets, activeTicket?.id]);

  const resetSupportIntake = () => {
    setSupportStep(0);
    setSupportInput('');
    setSupportOccurredDate('');
    setSupportOccurredTime('');
    setSupportBestContactTime('');
    setSupportDraft({
      demand: '',
      occurredAt: '',
      bestContactTime: ''
    });
  };

  const openSupportIntake = () => {
    resetSupportIntake();
    setIsSupportFormOpen(true);
  };

  const handleSupportIntakeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const question = SUPPORT_QUESTIONS[supportStep];
    let answer = '';

    if (question.key === 'demand') {
      answer = supportInput.trim();
    } else if (question.key === 'occurredAt') {
      if (!supportOccurredDate || !supportOccurredTime) return;
      answer = `${formatDateToShortBr(supportOccurredDate)} ${supportOccurredTime}`;
    } else if (question.key === 'bestContactTime') {
      answer = supportBestContactTime.trim();
    }

    if (!answer) return;

    const nextDraft: Record<SupportQuestionKey, string> = {
      ...supportDraft,
      [question.key]: answer
    };
    setSupportDraft(nextDraft);

    if (supportStep < SUPPORT_QUESTIONS.length - 1) {
      setSupportStep((prev) => prev + 1);
      setSupportInput('');
      return;
    }

    if (!token) {
      alert('Sessão inválida. Faça login novamente.');
      return;
    }

    try {
      const result = await createSupportTicketApi(token, {
        demand: nextDraft.demand,
        occurredAt: nextDraft.occurredAt,
        bestContactTime: nextDraft.bestContactTime
      });
      if (!result.success) {
        alert(result.error || 'Falha ao abrir chamado');
        return;
      }
      setIsSupportFormOpen(false);
      resetSupportIntake();
      await fetchTickets();
    } catch (error: any) {
      alert(error?.message || 'Erro ao abrir chamado');
    }
  };

  const openTicket = (ticket: SupportTicket) => {
    setActiveTicket(ticket);
  };

  const handleSupportReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    const message = supportReply.trim();
    if (!message) return;
    if (!token) return;

    const result = await addSupportInteractionApi(token, activeTicket.id, message);
    if (!result.success) {
      alert(result.error || 'Falha ao adicionar interação');
      return;
    }

    if (result.ticket) {
      setTickets((prev) => prev.map((ticket) => ticket.id === activeTicket.id ? result.ticket! : ticket));
      setActiveTicket(result.ticket);
    }
    setSupportReply('');
  };

  const handleResolveTicket = async () => {
    if (!activeTicket || !token) return;
    const result = await updateSupportTicketStatusApi(token, activeTicket.id, 'resolved');
    if (!result.success) {
      alert(result.error || 'Falha ao finalizar chamado');
      return;
    }
    if (result.ticket) {
      setTickets((prev) => prev.map((ticket) => ticket.id === activeTicket.id ? result.ticket! : ticket));
      setActiveTicket(result.ticket);
    }
  };

  const byStatus = (status: SupportStatus) => tickets.filter((ticket) => ticket.status === status);

  return (
    <div className="p-8 h-full">
      <div className="flex items-center justify-between mb-8 gap-4">
        <div>
          <h2 className="text-4xl font-modular text-white">Suporte</h2>
          <p className="text-gray-400 mt-1">Abra e acompanhe seus chamados.</p>
        </div>
        <button
          onClick={openSupportIntake}
          className="bg-taskdun-cyan text-black font-bold py-2 px-4 rounded flex items-center gap-2"
        >
          <Plus size={16} />
          NOVO CHAMADO
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {(['new', 'in_progress', 'resolved'] as SupportStatus[]).map((status) => (
          <div key={status} className="bg-taskdun-darker border border-gray-800 rounded-lg p-4">
            <h3 className="text-white font-bold mb-3">{status === 'new' ? 'Novos' : status === 'in_progress' ? 'Em Atendimento' : 'Resolvidos'}</h3>
            <div className="space-y-2">
              {isLoading && (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-5 h-5 text-taskdun-cyan animate-spin" />
                </div>
              )}
              {!isLoading && byStatus(status).length === 0 && (
                <p className="text-xs text-gray-500 py-4">Sem chamados nesta coluna.</p>
              )}
              {byStatus(status).map((ticket) => (
                <div key={ticket.id} className="border border-gray-800 rounded p-3 bg-black/30">
                  <p className="text-white text-sm font-bold">{ticket.userName}</p>
                  <p className="text-xs text-gray-400 line-clamp-2">{ticket.demand}</p>
                  <p className="text-[11px] text-gray-500 mt-1">Aberto há: {formatOpenedAgo(ticket.openedAt)}</p>
                  <div className="flex gap-2 mt-2">
                    <button className="text-xs px-2 py-1 bg-gray-800 rounded" onClick={() => openTicket(ticket)}>Acessar</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={isSupportFormOpen}
        onClose={() => {
          setIsSupportFormOpen(false);
          resetSupportIntake();
        }}
        title="Abrir chamado de suporte"
        maxWidth="max-w-2xl"
      >
        <div className="p-8 bg-taskdun-darker">
          <form onSubmit={handleSupportIntakeSubmit} className="space-y-4">
            <div className="bg-black/40 border border-gray-800 rounded-lg p-4">
              <p className="text-sm text-gray-200 leading-relaxed">
                {SUPPORT_QUESTIONS[supportStep].question}
              </p>
            </div>

            {SUPPORT_QUESTIONS[supportStep].inputType === 'textarea' ? (
              <textarea
                value={supportInput}
                onChange={(e) => setSupportInput(e.target.value)}
                placeholder={SUPPORT_QUESTIONS[supportStep].placeholder}
                className="w-full min-h-[130px] bg-black/50 border border-gray-700 rounded p-3 text-white"
                required
              />
            ) : SUPPORT_QUESTIONS[supportStep].inputType === 'datetime' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Data</label>
                  <input
                    type="date"
                    value={supportOccurredDate}
                    onChange={(e) => setSupportOccurredDate(e.target.value)}
                    className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1">Hora</label>
                  <input
                    type="time"
                    value={supportOccurredTime}
                    onChange={(e) => setSupportOccurredTime(e.target.value)}
                    className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                    required
                  />
                </div>
              </div>
            ) : SUPPORT_QUESTIONS[supportStep].inputType === 'time' ? (
              <div>
                <label className="block text-xs text-gray-400 mb-1">Melhor horário de contato</label>
                <input
                  type="time"
                  value={supportBestContactTime}
                  onChange={(e) => setSupportBestContactTime(e.target.value)}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                  required
                />
              </div>
            ) : (
              <input
                type="text"
                value={supportInput}
                onChange={(e) => setSupportInput(e.target.value)}
                placeholder={SUPPORT_QUESTIONS[supportStep].placeholder}
                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                required
              />
            )}

            <p className="text-xs text-gray-400 leading-relaxed">
              {SUPPORT_CONTACT_NOTE}
            </p>

            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={supportStep === 0}
                onClick={() => {
                  if (supportStep === 0) return;
                  setSupportStep((prev) => prev - 1);
                  const previousQuestion = SUPPORT_QUESTIONS[supportStep - 1];
                  if (previousQuestion.key === 'demand') {
                    setSupportInput(supportDraft.demand || '');
                  }
                }}
                className="text-sm text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Voltar
              </button>
              <button
                type="submit"
                className="bg-taskdun-cyan text-black font-bold py-2 px-4 rounded"
              >
                {supportStep === SUPPORT_QUESTIONS.length - 1 ? 'ABRIR CHAMADO' : 'CONTINUAR'}
              </button>
            </div>
            <p className="text-[11px] text-gray-500 text-right">
              Etapa {supportStep + 1} de {SUPPORT_QUESTIONS.length}
            </p>
          </form>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(activeTicket)}
        onClose={() => {
          setActiveTicket(null);
          setSupportReply('');
        }}
        title={`Atendimento • ${activeTicket?.userName || ''}`}
        maxWidth="max-w-3xl"
      >
        <div className="p-8 bg-taskdun-darker space-y-4">
          {activeTicket && (
            <>
              <div className="border border-gray-800 rounded-lg p-4 bg-black/30 space-y-1">
                <p className="text-sm text-gray-300">Demanda: <span className="text-white">{activeTicket.demand}</span></p>
                <p className="text-sm text-gray-300">Quando aconteceu: <span className="text-white">{activeTicket.occurredAt}</span></p>
                <p className="text-sm text-gray-300">Melhor horário de contato: <span className="text-white">{activeTicket.bestContactTime}</span></p>
                <p className="text-sm text-gray-300">Aberto em: <span className="text-white">{new Date(activeTicket.openedAt).toLocaleString('pt-BR')}</span></p>
              </div>

              <div className="border border-gray-800 rounded-lg p-4 bg-black/30 max-h-72 overflow-y-auto space-y-2">
                {activeTicket.interactions.map((interaction) => (
                  <div
                    key={interaction.id}
                    className={`p-3 rounded text-sm ${interaction.author === 'suporte' ? 'bg-taskdun-cyan/15 border border-taskdun-cyan/30 text-white' : 'bg-black/40 border border-gray-700 text-gray-200'}`}
                  >
                    <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-1">
                      {interaction.author === 'suporte' ? 'Suporte Taskdun' : 'Taskdunner'} • {new Date(interaction.createdAt).toLocaleString('pt-BR')}
                    </p>
                    <p>{interaction.message}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSupportReplySubmit} className="space-y-3">
                <textarea
                  value={supportReply}
                  onChange={(e) => setSupportReply(e.target.value)}
                  placeholder="Registre aqui uma interação..."
                  className="w-full min-h-[110px] bg-black/50 border border-gray-700 rounded p-3 text-white"
                />
                <div className="flex items-center justify-between">
                  {isSupportOperator ? (
                    <button
                      type="button"
                      onClick={handleResolveTicket}
                      className="bg-taskdun-cyan text-black font-bold px-4 py-2 rounded"
                    >
                      TASKDUN! (Solucionado)
                    </button>
                  ) : <div />}
                  <button
                    type="submit"
                    className="bg-gray-800 text-white font-semibold px-4 py-2 rounded flex items-center gap-2"
                  >
                    <MessageSquare size={14} />
                    Adicionar interação
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default Support;
