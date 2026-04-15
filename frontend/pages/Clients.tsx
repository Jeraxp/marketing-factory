import React, { useState, useEffect } from 'react';
import { Plus, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import TaskMappingChat from '../components/TaskMappingChat';
import CampaignLoadingScreen from '../components/CampaignLoadingScreen';
import { API_URL, orchestrateAlcateia } from '../services/api';
import { Page } from '../types';
import { normalizeTaskMappingPayload } from '../utils/taskMapping';

interface ClientsProps {
  onNavigate: (page: Page, clientId?: string) => void;
}

interface Client {
  id: string;
  name: string;
  displayName?: string | null;
  segment: string;
  statusPENSE: 'Rascunho' | 'Revisão' | 'Aprovada' | 'Lançada' | 'Pendente' | 'Em Andamento' | 'Pronto';
  onboardingStatus: 'Pendente' | 'Agendado' | 'Concluído';
  onboardingDate?: string;
  startDate: string;
  manager: string;
  logo?: string;
  archivedAt?: string | null;
}

const Clients: React.FC<ClientsProps> = ({ onNavigate }) => {
  const { user } = useAuth();

  // States
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isTaskMappingOpen, setIsTaskMappingOpen] = useState(false);
  const [isCampaignLoading, setIsCampaignLoading] = useState(false);
  const [loadingCompanyName, setLoadingCompanyName] = useState('');

  // Fetch Clients
  const fetchClients = async () => {
    try {
      const response = await fetch(`${API_URL}/storage/clients`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('taskdun_token')}` }
      });
      const data = await response.json();

      if (data.success) {
        const toCampaignStatus = (status: string | null | undefined, hasPense: boolean): Client['statusPENSE'] => {
          const normalized = String(status || '').toLowerCase();
          if (normalized === 'rascunho') return 'Rascunho';
          if (normalized === 'revisao') return 'Revisão';
          if (normalized === 'aprovada') return 'Aprovada';
          if (normalized === 'lancada') return 'Lançada';
          return hasPense ? 'Pronto' : 'Pendente';
        };

        const mappedClients: Client[] = data.clients.map((c: any) => ({
          id: c.id,
          name: c.name || 'Sem nome',
          displayName: c.display_name || null,
          segment: c.segment || 'Geral',
          statusPENSE: toCampaignStatus(c.campaign_state_status, Boolean(c.has_pense)),
          onboardingStatus: c.onboarding_scheduled_at ? 'Agendado' : 'Pendente',
          onboardingDate: c.onboarding_scheduled_at,
          startDate: new Date(c.created_at || Date.now()).toLocaleDateString('pt-BR'),
          manager: c.manager || user?.name,
          archivedAt: c.archived_at || null
        }));

        // Ativos primeiro, arquivados no final (espelha o backend)
        mappedClients.sort((a, b) => {
          const aArchived = a.archivedAt ? 1 : 0;
          const bArchived = b.archivedAt ? 1 : 0;
          if (aArchived !== bArchived) return aArchived - bArchived;
          return 0;
        });

        setClients(mappedClients);
      }
    } catch (error) {
      console.error('Erro ao buscar clientes:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleTaskMappingSubmit = async (rawData: any) => {
    const payload = normalizeTaskMappingPayload(rawData || {});
    setLoadingCompanyName(payload.nome_empresa || payload.display_name || 'Sua campanha');
    setIsCampaignLoading(true);

    try {
      const data = await orchestrateAlcateia(payload);
      const campaignId = data?.clientId || data?.cliente?.id || data?.campaign_id || data?.id;

      await fetchClients();

      if (campaignId) {
        onNavigate('taskmedia', campaignId);
        return;
      }

      setIsTaskMappingOpen(false);
    } catch (error) {
      console.error('Erro ao iniciar orquestração determinística:', error);
      throw error;
    } finally {
      setIsCampaignLoading(false);
      setLoadingCompanyName('');
    }
  };

  const setClientArchived = async (clientId: string, archived: boolean) => {
    try {
      const response = await fetch(`${API_URL}/storage/clients/${clientId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('taskdun_token')}`
        },
        body: JSON.stringify({
          archived_at: archived ? new Date().toISOString() : null
        })
      });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || 'Falha ao atualizar cliente');
      }
      await fetchClients();
    } catch (err: any) {
      alert(err?.message || 'Erro ao atualizar cliente.');
    }
  };

  const getRandomColor = (name: string) => {
    const colors = ['bg-orange-500', 'bg-blue-500', 'bg-purple-500', 'bg-green-500', 'bg-pink-500'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-8 gap-6">
        <h2 className="text-3xl font-modular text-white tracking-wide whitespace-nowrap">Campanhas</h2>

        {/* Busca */}
        <div className="flex-1 flex justify-center">
          <div className="w-full max-w-sm relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar"
              className="w-full bg-white/90 text-black placeholder-gray-500 rounded-full py-2.5 pl-11 pr-4 shadow-lg border border-white/20 focus:outline-none focus:ring-2 focus:ring-taskdun-cyan/60 text-sm"
              title="Buscar clientes"
            />
          </div>
        </div>

        <button
          onClick={() => setIsTaskMappingOpen(true)}
          className="bg-taskdun-cyan hover:bg-cyan-400 text-black font-bold py-2.5 px-5 rounded shadow-neon-cyan flex items-center space-x-2 transition-transform hover:scale-105 whitespace-nowrap text-sm"
        >
          <Plus size={18} />
          <span>CRIAR CAMPANHA</span>
        </button>
      </div>

      {isLoading && <div className="text-white animate-pulse">Carregando universos...</div>}

      {(() => {
        const q = searchQuery.trim().toLowerCase();
        const visibleClients = q
          ? clients.filter((c) =>
            [c.name, c.segment, c.manager].some((v) => String(v || '').toLowerCase().includes(q))
          )
          : clients;

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {visibleClients.map((client) => {
          const hasPense = ['Pronto', 'Revisão', 'Aprovada', 'Lançada'].includes(client.statusPENSE);
          const isArchived = !!client.archivedAt;

          return (
            <div
              key={client.id}
              className={`bg-taskdun-darker border border-gray-800 rounded-xl p-5 shadow-2xl transition-all duration-300 group relative overflow-hidden ${isArchived
                ? 'opacity-60 grayscale border-gray-900'
                : 'hover:border-taskdun-cyan/50'
                }`}
            >

              {/* Header Card */}
              <div className="flex items-start justify-between gap-3 mb-5">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-base ${getRandomColor(client.displayName || client.name)}`}>
                    {(client.displayName || client.name).substring(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-white leading-tight group-hover:text-taskdun-cyan transition-colors truncate">
                      {client.displayName || client.name}
                    </h3>
                    <p className="text-gray-500 text-xs truncate">{client.name} · {client.segment}</p>
                  </div>
                </div>
                <div className="shrink-0 pt-0.5">
                  {!isArchived ? (
                    <button
                      onClick={() => setClientArchived(client.id, true)}
                      className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-800/80 text-gray-200 hover:bg-gray-700 border border-gray-700"
                      title="Arquivar campanha"
                    >
                      Arquivar
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/40 text-gray-300 border border-gray-800">
                      Arquivado
                    </span>
                  )}
                </div>
              </div>

              {/* Status Bar */}
              <div className="flex items-center justify-between bg-black/30 rounded p-2.5 mb-5">
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase text-gray-500 font-bold tracking-wider">Status</span>
                  {isArchived ? (
                    <span className="text-gray-300 font-bold text-sm">ARQUIVADO</span>
                  ) : hasPense ? (
                    <span className="text-taskdun-cyan font-bold text-sm">{client.statusPENSE.toUpperCase()}</span>
                  ) : (
                    <span className="text-gray-400 font-bold text-sm">{client.statusPENSE.toUpperCase()}</span>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                {isArchived && (
                  <button
                    onClick={() => setClientArchived(client.id, false)}
                    className="w-full py-3.5 bg-taskdun-cyan hover:bg-cyan-400 text-black font-bold rounded-lg shadow-neon-cyan transition-all flex items-center justify-center space-x-2 text-sm"
                  >
                    <span>REATIVAR CAMPANHA</span>
                  </button>
                )}

                {hasPense && !isArchived && (
                  <button
                    onClick={() => onNavigate('taskmedia', client.id)}
                    className="w-full py-3.5 bg-taskdun-cyan hover:bg-cyan-400 text-black font-bold rounded-lg shadow-neon-cyan transition-all flex items-center justify-center space-x-2 text-sm"
                  >
                    <span>ACESSAR CAMPANHA</span>
                  </button>
                )}
              </div>
            </div>
          );
            })}
          </div>
        );
      })()}

      <TaskMappingChat
        isOpen={isTaskMappingOpen}
        onClose={() => setIsTaskMappingOpen(false)}
        onSubmit={handleTaskMappingSubmit}
      />

      <CampaignLoadingScreen
        isOpen={isCampaignLoading}
        companyName={loadingCompanyName}
      />
    </div>
  );
};

export default Clients;
