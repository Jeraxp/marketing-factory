import React, { useMemo, useState, useEffect } from 'react';
import { Wifi, ExternalLink, CheckCircle2, Clock, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createTaskTalkCheckout } from '../services/billing';
import { requestTaskTalkActivation, requestTaskTalkChannel } from '../services/tasktalk';

const TaskTalk: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const chatwootUrl = (import.meta as any)?.env?.VITE_TASKTALK_URL || 'https://tasktalk.taskdun.com.br';
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [channelType, setChannelType] = useState('WhatsApp');
  const [channelDetails, setChannelDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [awaitingActivation, setAwaitingActivation] = useState(false);
  const [hasAutoOpenedActive, setHasAutoOpenedActive] = useState(false);
  const role = String(user?.role || '').toLowerCase();
  const isAdmin = role === 'admin' || role === 'colaborador';
  const [showEmbedded, setShowEmbedded] = useState(false);

  const tasktalkStatus = useMemo(() => {
    const status = String((user as any)?.tasktalk_status || '').toLowerCase();
    if (status) return status;
    return (user as any)?.tasktalk_enabled ? 'active' : 'none';
  }, [user]);

  const isActive = isAdmin || tasktalkStatus === 'active';
  const isPending = ['requested', 'pending'].includes(tasktalkStatus);
  const isBlocked = tasktalkStatus === 'blocked';

  useEffect(() => {
    if (isAdmin) setShowEmbedded(true);
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) return;
    if (tasktalkStatus !== 'active') return;
    if (hasAutoOpenedActive) return;
    setShowEmbedded(true);
    setHasAutoOpenedActive(true);
  }, [isAdmin, tasktalkStatus, hasAutoOpenedActive]);

  useEffect(() => {
    if (isAdmin) return;
    if (!awaitingActivation && !['requested', 'pending'].includes(tasktalkStatus)) return;

    const timer = window.setInterval(() => {
      refreshUser().catch(() => {});
    }, 10000);

    return () => window.clearInterval(timer);
  }, [isAdmin, awaitingActivation, tasktalkStatus, refreshUser]);

  useEffect(() => {
    if (isAdmin) return;
    if (!awaitingActivation) return;
    if (tasktalkStatus !== 'active') return;

    setStatusMsg('Pagamento confirmado. Task Talk liberado automaticamente.');
    setErrorMsg(null);
    setAwaitingActivation(false);
    setShowEmbedded(true);
  }, [isAdmin, awaitingActivation, tasktalkStatus]);

  const handleCheckout = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      const result = await createTaskTalkCheckout();
      if (!result?.checkoutUrl) {
        throw new Error(result?.error || 'Não foi possível iniciar o checkout');
      }
      window.open(result.checkoutUrl, '_blank', 'noopener');
      setAwaitingActivation(true);
      setStatusMsg('Checkout aberto em outra aba. Após o pagamento confirmado, o Task Talk será liberado automaticamente.');
    } catch (error: any) {
      setErrorMsg(error.message || 'Falha ao iniciar checkout');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestActivation = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      const result = await requestTaskTalkActivation('Solicitação de ativação via Task Talk');
      if (!result?.success) {
        throw new Error(result?.error || 'Não foi possível enviar sua solicitação');
      }
      setStatusMsg('Solicitação enviada. Nossa equipe fará o provisionamento.');
    } catch (error: any) {
      setErrorMsg(error.message || 'Falha ao enviar solicitação');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestChannel = async () => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      const result = await requestTaskTalkChannel({ channelType, details: channelDetails });
      if (!result?.success) {
        throw new Error(result?.error || 'Não foi possível abrir o pedido');
      }
      setChannelDetails('');
      setStatusMsg('Pedido enviado. Em breve entraremos em contato para configurar o canal.');
    } catch (error: any) {
      setErrorMsg(error.message || 'Falha ao enviar pedido');
    } finally {
      setIsSubmitting(false);
    }
  };

  // FULLSCREEN MODE: Quando Chatwoot está ativo, ocupa a tela toda (menos sidebar)
  if (showEmbedded && isActive) {
    return (
      <div className="w-full h-screen bg-gray-900 flex flex-col overflow-hidden">
        {/* Mini header - apenas o essencial */}
        <div className="px-4 py-2 bg-taskdun-darker border-b border-gray-800 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center space-x-3">
            <h2 className="text-lg font-modular text-white">Task Talk</h2>
            <div className="flex items-center space-x-1.5 px-2 py-0.5 bg-green-900/30 border border-green-500/30 rounded-full">
              <Wifi className="w-3 h-3 text-green-400" />
              <span className="text-[10px] font-mono text-green-400 tracking-wider">ONLINE</span>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => window.open(chatwootUrl, '_blank', 'noopener')}
              className="px-3 py-1.5 border border-gray-700 text-gray-400 hover:text-white text-xs rounded-lg flex items-center space-x-1.5 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Nova aba</span>
            </button>
            <button
              onClick={() => setShowEmbedded(false)}
              className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white text-xs rounded-lg transition-colors"
            >
              Minimizar
            </button>
          </div>
        </div>

        {/* Iframe fullscreen */}
        <div className="flex-1 overflow-hidden bg-black">
          <iframe
            src={chatwootUrl}
            title="Chatwoot Taskdun"
            className="block w-full h-full border-none bg-black xl:origin-top-left xl:scale-[0.9] xl:w-[111.111%] xl:h-[111.111%]"
            allow="camera; microphone; geolocation"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-gray-900 flex flex-col">
      <div className="p-6 bg-taskdun-darker border-b border-gray-800 flex justify-between items-center">
        <h2 className="text-3xl font-modular text-white">Task Talk</h2>
        <div className="flex items-center space-x-2 px-3 py-1 bg-blue-900/30 border border-blue-500/30 rounded-full">
          <MessageSquare className="w-4 h-4 text-blue-300" />
          <span className="text-xs font-mono text-blue-300 tracking-wider">OMNICHANNEL MANAGED</span>
        </div>
      </div>

      <div className="flex-1 p-8 space-y-6">
        <div className="bg-black/40 border border-gray-800 rounded-2xl p-6">
          <h3 className="text-2xl text-white font-bold mb-2">Atendimento omnichannel para agências</h3>
          <p className="text-gray-300 text-sm leading-relaxed">
            {isAdmin
              ? 'Console interno de atendimento da Taskdun (Chatwoot).'
              : 'O Task Talk é a camada omnichannel da Taskdun. Nós provisionamos o ambiente e apoiamos a configuração de canais (WhatsApp, Instagram, Facebook, Email e Website).'}
          </p>
        </div>

        <div className={`grid gap-6 ${isAdmin ? 'md:grid-cols-1' : 'md:grid-cols-2'}`}>
          <div className="bg-black/40 border border-gray-800 rounded-2xl p-6">
            <h4 className="text-lg text-white font-semibold mb-4">Status da sua agência</h4>

            {isActive && (
              <div className="flex items-center space-x-2 text-green-400 mb-4">
                <CheckCircle2 className="w-5 h-5" />
                <span className="text-sm font-semibold">
                  {isAdmin ? 'Console interno Taskdun' : 'Task Talk ativo'}
                </span>
              </div>
            )}

            {isPending && (
              <div className="flex items-center space-x-2 text-yellow-400 mb-4">
                <Clock className="w-5 h-5" />
                <span className="text-sm font-semibold">Ativação em andamento</span>
              </div>
            )}

            {isBlocked && (
              <div className="text-red-400 text-sm font-semibold mb-4">
                Conta bloqueada. Fale com o suporte Taskdun.
              </div>
            )}

            {!isAdmin && !isActive && !isPending && !isBlocked && (
              <div className="text-gray-300 text-sm mb-4">
                Você ainda não contratou o Task Talk. Ao ativar, nossa equipe provisiona o ambiente
                e ajuda na configuração de canais.
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {isActive && !showEmbedded && (
                <button
                  onClick={() => setShowEmbedded(true)}
                  className="px-4 py-2 bg-taskdun-cyan text-black font-bold rounded-lg flex items-center space-x-2"
                >
                  <span>{isAdmin ? 'Abrir Chatwoot Taskdun aqui' : 'Abrir Task Talk'}</span>
                  {isAdmin ? null : <ExternalLink className="w-4 h-4" />}
                </button>
              )}

              {isAdmin && (
                <button
                  onClick={() => window.open(chatwootUrl, '_blank', 'noopener')}
                  className="px-4 py-2 border border-taskdun-cyan text-taskdun-cyan font-semibold rounded-lg"
                >
                  Abrir em nova aba
                </button>
              )}

              {!isAdmin && !isActive && !isBlocked && !isPending && (
                <button
                  onClick={handleCheckout}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-taskdun-cyan text-black font-bold rounded-lg disabled:opacity-50"
                >
                  Contratar Task Talk
                </button>
              )}

              {!isAdmin && !isActive && !isPending && !isBlocked && (
                <button
                  onClick={handleRequestActivation}
                  disabled={isSubmitting}
                  className="px-4 py-2 border border-taskdun-cyan text-taskdun-cyan font-semibold rounded-lg disabled:opacity-50"
                >
                  Solicitar ativação
                </button>
              )}
            </div>

            {statusMsg && <div className="mt-4 text-green-400 text-sm">{statusMsg}</div>}
            {errorMsg && <div className="mt-4 text-red-400 text-sm">{errorMsg}</div>}
            {!isAdmin && isPending && (
              <div className="mt-4 text-yellow-300 text-sm">
                Seu Task Talk esta em provisionamento. Assim que ativarmos, o acesso ao Chatwoot sera liberado aqui.
              </div>
            )}
          </div>

          {!isAdmin && (
            <div className="bg-black/40 border border-gray-800 rounded-2xl p-6">
              <h4 className="text-lg text-white font-semibold mb-4">Solicitar configuração de canal</h4>
              <p className="text-gray-400 text-sm mb-4">
                Conte o canal desejado e detalhes (ex.: WhatsApp Business, Instagram, e-mail corporativo).
              </p>

              <div className="space-y-3">
                <select
                  value={channelType}
                  onChange={(e) => setChannelType(e.target.value)}
                  aria-label="Canal desejado"
                  className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                >
                  {['WhatsApp', 'Instagram', 'Facebook', 'E-mail', 'Website', 'Outro'].map(option => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>

                <textarea
                  value={channelDetails}
                  onChange={(e) => setChannelDetails(e.target.value)}
                  rows={4}
                  placeholder="Descreva o canal, login, número, requisitos…"
                  className="w-full bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white"
                />

                <button
                  onClick={handleRequestChannel}
                  disabled={isSubmitting || !channelDetails.trim()}
                  className="px-4 py-2 border border-gray-600 text-gray-200 font-semibold rounded-lg disabled:opacity-50"
                >
                  Enviar solicitação
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-black/40 border border-gray-800 rounded-2xl p-6">
          <h4 className="text-lg text-white font-semibold mb-2">Como funciona</h4>
          {isAdmin ? (
            <ul className="text-sm text-gray-300 space-y-2">
              <li>1) A Taskdun utiliza o console interno para atendimento.</li>
              <li>2) Centralizamos conversas e canais em um único painel.</li>
              <li>3) Times internos acompanham e resolvem tickets.</li>
            </ul>
          ) : (
            <ul className="text-sm text-gray-300 space-y-2">
              <li>1) Você contrata o add-on Task Talk.</li>
              <li>2) A Taskdun provisiona sua conta omnichannel.</li>
              <li>3) Você solicita canais (WhatsApp, Instagram, etc.).</li>
              <li>4) Nossa equipe ajuda na configuração e validação.</li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default TaskTalk;
