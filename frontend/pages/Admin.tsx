import React, { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft, Archive, Building, Coins, Edit, Eye, Key, Loader2, Lock, Mail, MessageSquare, Plus,
    RotateCcw, Search, Smartphone, User, BadgePercent
} from 'lucide-react';
import { Page } from '../types';
import Modal from '../components/Modal';
import { API_URL } from '../services/api';
import {
    adjustAdminUserTaskCoins,
    getAdminUserTaskCoins,
    listAdminCoupons as listAdminCouponsApi,
    setAdminCouponStatus as setAdminCouponStatusApi,
    upsertAdminCoupon as upsertAdminCouponApi,
    type AdminCouponDefinition
} from '../services/billing';
import {
    adminCreateUser,
    adminImpersonate,
    adminResetUserPassword,
    adminUpdateUser
} from '../services/auth';
import { formatCPFOrCNPJ, validateCPFOrCNPJ } from '../utils/cpfCnpjValidator';
import {
    addSupportInteraction as addSupportInteractionApi,
    createSupportTicket as createSupportTicketApi,
    listSupportTickets as listSupportTicketsApi,
    updateSupportTicketStatus as updateSupportTicketStatusApi
} from '../services/support';
import {
    addTaskLeadInteraction as addTaskLeadInteractionApi,
    listTaskLeads as listTaskLeadsApi,
    updateTaskLeadStatus as updateTaskLeadStatusApi
} from '../services/leads';
import { useAuth } from '../context/AuthContext';

interface AdminProps {
    onNavigate: (page: Page, clientId?: string) => void;
    initialView?: ViewMode;
}

type ViewMode = 'dashboard' | 'management' | 'support' | 'leads' | 'promotions';
type ManagementType = 'agencies' | 'clients';
type SupportStatus = 'new' | 'in_progress' | 'resolved';
type SupportQuestionKey = 'demand' | 'occurredAt' | 'bestContactTime';
type LeadStatus = 'new' | 'in_progress' | 'registered' | 'lost';

type AgencyRow = {
    id: string;
    name: string;
    manager: string;
    email: string;
    phone?: string;
    cpf_cnpj?: string;
    company_name?: string;
    clientsCount: number;
    baseStatus: 'NOVA' | 'ATIVA';
    taskCoins: number;
};

type ClientRow = {
    id: string;
    sequentialId: number;
    name: string;
    manager: string;
    archived_at?: string | null;
    baseParams: 'ATIVA' | 'PENDENTE' | 'ARQUIVADO';
};

type SupportTicket = {
    id: string;
    userName: string;
    demand: string;
    openedAt: string;
    status: SupportStatus;
    occurredAt: string;
    bestContactTime: string;
    interactions: Array<{
        id: string;
        author: 'taskdunner' | 'suporte';
        message: string;
        createdAt: string;
    }>;
};

type TaskLead = {
    id: string;
    name: string;
    whatsapp: string;
    email?: string | null;
    status: LeadStatus;
    openedAt: string;
    updatedAt: string;
    interactions: Array<{
        id: string;
        author: 'lead' | 'taila' | 'operator';
        message: string;
        createdAt: string;
    }>;
};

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

const Admin: React.FC<AdminProps> = ({ onNavigate, initialView }) => {
    const { token } = useAuth();
    const [view, setView] = useState<ViewMode>(initialView || 'dashboard');
    const [managementType, setManagementType] = useState<ManagementType>('clients');
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoadingList, setIsLoadingList] = useState(false);

    const [agencies, setAgencies] = useState<AgencyRow[]>([]);
    const [clients, setClients] = useState<ClientRow[]>([]);

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCoinsModalOpen, setIsCoinsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedAgency, setSelectedAgency] = useState<AgencyRow | null>(null);
    const [coinsSnapshot, setCoinsSnapshot] = useState<any>(null);
    const [coinsAmount, setCoinsAmount] = useState('');
    const [coinsReason, setCoinsReason] = useState('admin_manual_adjustment');

    const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
    const [isSupportLoading, setIsSupportLoading] = useState(false);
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
    const [activeSupportTicket, setActiveSupportTicket] = useState<SupportTicket | null>(null);
    const [supportReply, setSupportReply] = useState('');

    const [taskLeads, setTaskLeads] = useState<TaskLead[]>([]);
    const [isLeadsLoading, setIsLeadsLoading] = useState(false);
    const [activeLead, setActiveLead] = useState<TaskLead | null>(null);
    const [leadReply, setLeadReply] = useState('');
    const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
    const [coupons, setCoupons] = useState<AdminCouponDefinition[]>([]);
    const [isCouponsLoading, setIsCouponsLoading] = useState(false);
    const [isCouponSubmitting, setIsCouponSubmitting] = useState(false);
    const [couponForm, setCouponForm] = useState({
        code: '',
        discountPct: '',
        maxUses: '',
        expiresAfterHours: '',
        description: '',
        firstPurchaseOnly: true,
        active: true
    });

    const [formData, setFormData] = useState({
        name: '', email: '', phone: '', cpf_cnpj: '', company_name: '', password: '', confirmPassword: ''
    });
    const [editFormData, setEditFormData] = useState({
        id: '', name: '', email: '', phone: '', cpf_cnpj: '', company_name: ''
    });
    const isStandaloneLeadsView = initialView === 'leads';

    useEffect(() => {
        setView(initialView || 'dashboard');
    }, [initialView]);

    const coinsSummary = useMemo(() => {
        const txs = Array.isArray(coinsSnapshot?.transactions) ? coinsSnapshot.transactions : [];
        return txs.reduce(
            (acc: { credited: number; used: number }, tx: any) => {
                const amount = Number(tx?.amount || 0);
                if (!Number.isFinite(amount)) return acc;
                if (amount > 0) acc.credited += amount;
                if (amount < 0) acc.used += Math.abs(amount);
                return acc;
            },
            { credited: 0, used: 0 }
        );
    }, [coinsSnapshot]);

    const visibleRows = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const source = managementType === 'agencies' ? agencies : clients;
        if (!q) return source;
        return source.filter((item: any) =>
            [item.name, item.manager, item.email, item.baseParams, item.baseStatus, String(item.clientsCount || '')]
                .some((v) => String(v || '').toLowerCase().includes(q))
        );
    }, [searchQuery, managementType, agencies, clients]);

    const fetchManagementData = async () => {
        setIsLoadingList(true);
        try {
            const token = localStorage.getItem('taskdun_token') || '';
            const headers = { Authorization: `Bearer ${token}` };

            if (managementType === 'agencies') {
                const [usersRes, clientsRes] = await Promise.all([
                    fetch(`${API_URL}/auth/users`, { headers }),
                    fetch(`${API_URL}/storage/clients`, { headers })
                ]);
                const usersData = await usersRes.json();
                const clientsData = await clientsRes.json();
                if (!usersData.success) throw new Error(usersData.error || 'Falha ao buscar usuários');

                const allClients = clientsData.success ? (clientsData.clients || []) : [];
                const mapped: AgencyRow[] = (usersData.users || [])
                    .filter((u: any) => String(u.role || '').toLowerCase() === 'taskdunner')
                    .map((u: any) => {
                        const count = allClients.filter((c: any) =>
                            c.owner_id === u.id || (!!u.company_name && c.owner_company_name === u.company_name)
                        ).length;
                        return {
                            id: u.id,
                            name: u.company_name || u.name,
                            manager: u.name || '-',
                            email: u.email || '-',
                            phone: u.phone || '',
                            cpf_cnpj: u.cpf_cnpj || '',
                            company_name: u.company_name || '',
                            clientsCount: count,
                            baseStatus: count > 0 ? 'ATIVA' : 'NOVA',
                            taskCoins: Number(u.task_coins || 0)
                        };
                    });
                setAgencies(mapped);
            } else {
                const response = await fetch(`${API_URL}/storage/clients`, { headers });
                const data = await response.json();
                if (!data.success) throw new Error(data.error || 'Falha ao buscar clientes');
                const mapped: ClientRow[] = (data.clients || []).map((c: any, i: number) => ({
                    id: c.id,
                    sequentialId: i + 1,
                    name: c.name || c.client_info?.name || 'Sem nome',
                    manager: c.owner_company_name || c.manager || (c.owner_id ? 'N2 (Agência)' : 'N1 (Taskdun HQ)'),
                    archived_at: c.archived_at || null,
                    baseParams: c.archived_at ? 'ARQUIVADO' : (c.has_pense ? 'ATIVA' : 'PENDENTE')
                }));
                setClients(mapped);
            }
        } catch (err: any) {
            alert(err?.message || 'Erro ao carregar dados');
        } finally {
            setIsLoadingList(false);
        }
    };

    useEffect(() => {
        if (view === 'management') fetchManagementData();
    }, [view, managementType]);

    const fetchSupportTickets = async () => {
        if (!token) return;
        setIsSupportLoading(true);
        try {
            const result = await listSupportTicketsApi(token);
            if (!result.success) {
                alert(result.error || 'Falha ao carregar tickets de suporte');
                return;
            }
            setSupportTickets((result.tickets as any) || []);
        } catch (error: any) {
            alert(error?.message || 'Erro ao carregar tickets de suporte');
        } finally {
            setIsSupportLoading(false);
        }
    };

    useEffect(() => {
        if (view === 'support') {
            fetchSupportTickets();
        }
    }, [view, token]);

    useEffect(() => {
        if (!activeSupportTicket?.id) return;
        const fresh = supportTickets.find((ticket) => ticket.id === activeSupportTicket.id);
        if (!fresh) {
            setActiveSupportTicket(null);
            return;
        }
        setActiveSupportTicket(fresh);
    }, [supportTickets, activeSupportTicket?.id]);

    const handleRegisterAgency = async (e: React.FormEvent) => {
        e.preventDefault();
        if (formData.password !== formData.confirmPassword) return alert('Senha e confirmação não conferem.');
        if (!validateCPFOrCNPJ(formData.cpf_cnpj)) return alert('CPF/CNPJ inválido.');

        setIsSubmitting(true);
        try {
            const token = localStorage.getItem('taskdun_token') || '';
            const resp = await adminCreateUser({ ...formData, role: 'taskdunner' }, token);
            if (!resp.success) throw new Error(resp.error || 'Falha ao cadastrar');
            setIsCreateModalOpen(false);
            setFormData({ name: '', email: '', phone: '', cpf_cnpj: '', company_name: '', password: '', confirmPassword: '' });
            await fetchManagementData();
        } catch (err: any) {
            alert(err?.message || 'Erro ao cadastrar agência');
        } finally {
            setIsSubmitting(false);
        }
    };

    const openEditModal = (agency: AgencyRow) => {
        setEditFormData({
            id: agency.id,
            name: agency.manager,
            email: agency.email,
            phone: agency.phone || '',
            cpf_cnpj: agency.cpf_cnpj || '',
            company_name: agency.company_name || agency.name
        });
        setIsEditModalOpen(true);
    };

    const handleUpdateAgency = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateCPFOrCNPJ(editFormData.cpf_cnpj)) return alert('CPF/CNPJ inválido.');

        setIsSubmitting(true);
        try {
            const token = localStorage.getItem('taskdun_token') || '';
            const resp = await adminUpdateUser(editFormData.id, editFormData, token);
            if (!resp.success) throw new Error(resp.error || 'Falha ao atualizar');
            setIsEditModalOpen(false);
            await fetchManagementData();
        } catch (err: any) {
            alert(err?.message || 'Erro ao atualizar agência');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleImpersonate = async (agency: AgencyRow) => {
        if (!window.confirm(`Acessar base da agência "${agency.name}"?`)) return;
        const token = localStorage.getItem('taskdun_token') || '';
        const resp = await adminImpersonate(agency.id, token);
        if (!resp.success || !resp.token) return alert(resp.error || 'Falha no login as');
        localStorage.setItem('taskdun_admin_backup_token', token);
        localStorage.setItem('taskdun_token', resp.token);
        window.location.reload();
    };

    const handleResetPassword = async (agency: AgencyRow) => {
        if (!window.confirm(`Resetar senha da agência "${agency.name}"?`)) return;
        const token = localStorage.getItem('taskdun_token') || '';
        const resp = await adminResetUserPassword(agency.id, token);
        if (!resp.success) return alert(resp.error || 'Erro ao resetar senha');
        alert(`Senha temporária: ${resp.temporaryPassword}`);
    };

    const openCoinsModal = async (agency: AgencyRow) => {
        setSelectedAgency(agency);
        setCoinsSnapshot(null);
        setIsCoinsModalOpen(true);
        const resp = await getAdminUserTaskCoins(agency.id);
        if (!resp.success) return alert(resp.error || 'Falha ao carregar extrato');
        setCoinsSnapshot(resp);
    };

    const handleAdjustCoins = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedAgency) return;
        const amount = Number(coinsAmount);
        if (!Number.isFinite(amount) || amount === 0) return alert('Informe valor positivo (crédito) ou negativo (débito).');
        const resp = await adjustAdminUserTaskCoins(selectedAgency.id, amount, coinsReason);
        if (!resp.success) return alert(resp.error || 'Falha no ajuste');
        const refreshed = await getAdminUserTaskCoins(selectedAgency.id);
        setCoinsSnapshot(refreshed);
        setCoinsAmount('');
        await fetchManagementData();
    };

    const setClientArchived = async (clientId: string, archived: boolean) => {
        const response = await fetch(`${API_URL}/storage/clients/${clientId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('taskdun_token')}` },
            body: JSON.stringify({ archived_at: archived ? new Date().toISOString() : null })
        });
        const data = await response.json();
        if (!data.success) return alert(data.error || 'Falha ao atualizar cliente');
        fetchManagementData();
    };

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
            await fetchSupportTickets();
        } catch (error: any) {
            alert(error?.message || 'Erro ao abrir chamado');
        }
    };

    const moveSupportTicket = async (id: string, status: SupportStatus) => {
        if (!token) return;
        const result = await updateSupportTicketStatusApi(token, id, status as any);
        if (!result.success) {
            alert(result.error || 'Falha ao atualizar status');
            return;
        }
        await fetchSupportTickets();
    };

    const openSupportTicket = (ticket: SupportTicket) => {
        setActiveSupportTicket(ticket);
    };

    const handleSupportReplySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeSupportTicket) return;
        const message = supportReply.trim();
        if (!message) return;

        if (!token) return;
        const result = await addSupportInteractionApi(token, activeSupportTicket.id, message);
        if (!result.success) {
            alert(result.error || 'Falha ao adicionar interação');
            return;
        }

        const updatedTicket = result.ticket as any;
        if (updatedTicket) {
            setSupportTickets((prev) => prev.map((ticket) => ticket.id === activeSupportTicket.id ? updatedTicket : ticket));
            setActiveSupportTicket(updatedTicket);
        }
        setSupportReply('');
    };

    const handleResolveSupportTicket = async () => {
        if (!activeSupportTicket) return;
        if (!token) return;
        const result = await updateSupportTicketStatusApi(token, activeSupportTicket.id, 'resolved');
        if (!result.success) {
            alert(result.error || 'Falha ao finalizar chamado');
            return;
        }

        const updatedTicket = result.ticket as any;
        if (updatedTicket) {
            setSupportTickets((prev) => prev.map((ticket) => ticket.id === activeSupportTicket.id ? updatedTicket : ticket));
            setActiveSupportTicket(updatedTicket);
        }
    };

    const fetchTaskLeads = async () => {
        if (!token) return;
        setIsLeadsLoading(true);
        try {
            const result = await listTaskLeadsApi(token);
            if (!result.success) {
                alert(result.error || 'Falha ao carregar leads');
                return;
            }
            setTaskLeads((result.leads as any) || []);
        } catch (error: any) {
            alert(error?.message || 'Erro ao carregar leads');
        } finally {
            setIsLeadsLoading(false);
        }
    };

    useEffect(() => {
        if (view === 'leads') {
            fetchTaskLeads();
        }
    }, [view, token]);

    useEffect(() => {
        if (!activeLead?.id) return;
        const fresh = taskLeads.find((lead) => lead.id === activeLead.id);
        if (!fresh) {
            setActiveLead(null);
            return;
        }
        setActiveLead(fresh);
    }, [taskLeads, activeLead?.id]);

    const moveLeadStatus = async (leadId: string, status: LeadStatus) => {
        if (!token) return;
        const result = await updateTaskLeadStatusApi(token, leadId, status as any);
        if (!result.success) {
            alert(result.error || 'Falha ao atualizar status do lead');
            return;
        }
        const updated = result.lead as any;
        if (updated) {
            setTaskLeads((prev) => prev.map((lead) => lead.id === updated.id ? updated : lead));
            if (activeLead?.id === updated.id) setActiveLead(updated);
        } else {
            await fetchTaskLeads();
        }
    };

    const handleLeadInteractionSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeLead || !token) return;
        const message = leadReply.trim();
        if (!message) return;

        const result = await addTaskLeadInteractionApi(token, activeLead.id, message);
        if (!result.success) {
            alert(result.error || 'Falha ao registrar interação');
            return;
        }

        const updated = result.lead as any;
        if (updated) {
            setTaskLeads((prev) => prev.map((lead) => lead.id === updated.id ? updated : lead));
            setActiveLead(updated);
        }
        setLeadReply('');
    };

    const resetCouponForm = () => {
        setCouponForm({
            code: '',
            discountPct: '',
            maxUses: '',
            expiresAfterHours: '',
            description: '',
            firstPurchaseOnly: true,
            active: true
        });
    };

    const fetchCoupons = async () => {
        setIsCouponsLoading(true);
        try {
            const result = await listAdminCouponsApi();
            if (!result.success) {
                alert(result.error || 'Falha ao carregar cupons');
                return;
            }
            setCoupons((result.coupons || []).sort((a, b) => a.code.localeCompare(b.code)));
        } catch (error: any) {
            alert(error?.message || 'Erro ao carregar cupons');
        } finally {
            setIsCouponsLoading(false);
        }
    };

    useEffect(() => {
        if (view === 'promotions') {
            fetchCoupons();
        }
    }, [view]);

    const fillCouponForm = (coupon: AdminCouponDefinition) => {
        setCouponForm({
            code: coupon.code || '',
            discountPct: String(coupon.discountPct ?? ''),
            maxUses: coupon.maxUses == null ? '' : String(coupon.maxUses),
            expiresAfterHours: coupon.expiresAfterHours == null ? '' : String(coupon.expiresAfterHours),
            description: coupon.description || '',
            firstPurchaseOnly: Boolean(coupon.firstPurchaseOnly),
            active: Boolean(coupon.active)
        });
    };

    const handleCouponSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = couponForm.code.trim().toUpperCase();
        const discountPct = Number(couponForm.discountPct);

        if (!code) {
            alert('Informe o código do cupom.');
            return;
        }
        if (!Number.isFinite(discountPct) || discountPct <= 0 || discountPct > 100) {
            alert('Discount deve ser entre 1 e 100.');
            return;
        }

        setIsCouponSubmitting(true);
        try {
            const result = await upsertAdminCouponApi({
                code,
                discountPct,
                maxUses: couponForm.maxUses.trim() ? Number(couponForm.maxUses) : null,
                expiresAfterHours: couponForm.expiresAfterHours.trim() ? Number(couponForm.expiresAfterHours) : null,
                description: couponForm.description.trim(),
                firstPurchaseOnly: couponForm.firstPurchaseOnly,
                active: couponForm.active
            });
            if (!result.success) {
                alert(result.error || 'Falha ao salvar cupom');
                return;
            }
            resetCouponForm();
            await fetchCoupons();
        } catch (error: any) {
            alert(error?.message || 'Erro ao salvar cupom');
        } finally {
            setIsCouponSubmitting(false);
        }
    };

    const handleToggleCouponStatus = async (code: string, active: boolean) => {
        try {
            const result = await setAdminCouponStatusApi(code, active);
            if (!result.success) {
                alert(result.error || 'Falha ao atualizar status do cupom');
                return;
            }
            await fetchCoupons();
        } catch (error: any) {
            alert(error?.message || 'Erro ao atualizar status do cupom');
        }
    };

    if (view === 'promotions') {
        return (
            <div className="p-8 h-full flex flex-col gap-6">
                <div className="flex items-center gap-4">
                    <button onClick={() => setView('dashboard')} className="p-2 hover:bg-gray-800 rounded-full">
                        <ArrowLeft className="text-white" />
                    </button>
                    <h2 className="text-3xl font-modular text-white">Gestão Promoções</h2>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                    <div className="xl:col-span-1 bg-taskdun-darker border border-gray-800 rounded-lg p-5">
                        <h3 className="text-lg text-white font-bold mb-4">Cadastrar / Editar Cupom</h3>
                        <form onSubmit={handleCouponSubmit} className="space-y-3">
                            <input
                                value={couponForm.code}
                                onChange={(e) => setCouponForm((prev) => ({ ...prev, code: e.target.value.toUpperCase().replace(/\s+/g, '') }))}
                                placeholder="Código (ex: TASKDUN20)"
                                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                                required
                            />
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={couponForm.discountPct}
                                onChange={(e) => setCouponForm((prev) => ({ ...prev, discountPct: e.target.value }))}
                                placeholder="Desconto %"
                                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                                required
                            />
                            <input
                                type="number"
                                min={1}
                                value={couponForm.maxUses}
                                onChange={(e) => setCouponForm((prev) => ({ ...prev, maxUses: e.target.value }))}
                                placeholder="Uso máximo global (vazio = sem limite)"
                                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                            />
                            <input
                                type="number"
                                min={1}
                                value={couponForm.expiresAfterHours}
                                onChange={(e) => setCouponForm((prev) => ({ ...prev, expiresAfterHours: e.target.value }))}
                                placeholder="Expira em horas (vazio = sem expiração)"
                                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
                            />
                            <textarea
                                value={couponForm.description}
                                onChange={(e) => setCouponForm((prev) => ({ ...prev, description: e.target.value }))}
                                placeholder="Descrição interna do cupom"
                                className="w-full min-h-[90px] bg-black/50 border border-gray-700 rounded p-3 text-white"
                            />
                            <label className="flex items-center gap-2 text-sm text-gray-300">
                                <input
                                    type="checkbox"
                                    checked={couponForm.firstPurchaseOnly}
                                    onChange={(e) => setCouponForm((prev) => ({ ...prev, firstPurchaseOnly: e.target.checked }))}
                                />
                                Válido apenas para primeira compra
                            </label>
                            <label className="flex items-center gap-2 text-sm text-gray-300">
                                <input
                                    type="checkbox"
                                    checked={couponForm.active}
                                    onChange={(e) => setCouponForm((prev) => ({ ...prev, active: e.target.checked }))}
                                />
                                Cupom ativo
                            </label>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="submit"
                                    disabled={isCouponSubmitting}
                                    className="flex-1 bg-taskdun-cyan text-black font-bold py-2 rounded disabled:opacity-70"
                                >
                                    {isCouponSubmitting ? 'Salvando...' : 'Salvar Cupom'}
                                </button>
                                <button
                                    type="button"
                                    onClick={resetCouponForm}
                                    className="px-4 py-2 bg-gray-800 text-gray-200 rounded"
                                >
                                    Limpar
                                </button>
                            </div>
                        </form>
                    </div>

                    <div className="xl:col-span-2 bg-taskdun-darker border border-gray-800 rounded-lg p-5">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg text-white font-bold">Cupons Cadastrados</h3>
                            <button onClick={fetchCoupons} className="text-sm bg-gray-800 text-white px-3 py-1.5 rounded">
                                Atualizar
                            </button>
                        </div>

                        {isCouponsLoading ? (
                            <div className="py-14 flex justify-center">
                                <Loader2 className="w-6 h-6 text-taskdun-cyan animate-spin" />
                            </div>
                        ) : coupons.length === 0 ? (
                            <p className="text-sm text-gray-500">Nenhum cupom cadastrado.</p>
                        ) : (
                            <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
                                {coupons.map((coupon) => (
                                    <div key={coupon.code} className="border border-gray-800 rounded-lg p-4 bg-black/30">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <p className="text-white font-bold">{coupon.code}</p>
                                                <p className="text-xs text-gray-400">{coupon.description || 'Sem descrição'}</p>
                                            </div>
                                            <span className={`text-xs font-bold px-2 py-1 rounded ${coupon.active ? 'bg-green-900/30 text-green-300 border border-green-700' : 'bg-red-900/30 text-red-300 border border-red-700'}`}>
                                                {coupon.active ? 'ATIVO' : 'INATIVO'}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-3 text-xs">
                                            <div className="bg-black/40 border border-gray-800 rounded p-2">
                                                <p className="text-gray-500 uppercase">Desconto</p>
                                                <p className="text-white font-bold">{coupon.discountPct}%</p>
                                            </div>
                                            <div className="bg-black/40 border border-gray-800 rounded p-2">
                                                <p className="text-gray-500 uppercase">Max usos</p>
                                                <p className="text-white font-bold">{coupon.maxUses ?? 'Sem limite'}</p>
                                            </div>
                                            <div className="bg-black/40 border border-gray-800 rounded p-2">
                                                <p className="text-gray-500 uppercase">Usos</p>
                                                <p className="text-white font-bold">{coupon.usageCount ?? 0}</p>
                                            </div>
                                            <div className="bg-black/40 border border-gray-800 rounded p-2">
                                                <p className="text-gray-500 uppercase">Expira em</p>
                                                <p className="text-white font-bold">{coupon.expiresAfterHours ? `${coupon.expiresAfterHours}h` : 'Sem prazo'}</p>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap gap-2 mt-3">
                                            <button
                                                onClick={() => fillCouponForm(coupon)}
                                                className="px-3 py-1.5 bg-gray-800 text-white text-xs rounded"
                                            >
                                                Editar
                                            </button>
                                            <button
                                                onClick={() => handleToggleCouponStatus(coupon.code, !coupon.active)}
                                                className={`px-3 py-1.5 text-xs rounded font-semibold ${coupon.active ? 'bg-red-700 text-white' : 'bg-green-700 text-white'}`}
                                            >
                                                {coupon.active ? 'Desativar' : 'Ativar'}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (view === 'leads') {
        const byLeadStatus = (status: LeadStatus) => taskLeads.filter((lead) => lead.status === status);
        const leadColumns: Array<{ status: LeadStatus; title: string }> = [
            { status: 'new', title: 'Novos Leads' },
            { status: 'in_progress', title: 'Em atendimento' },
            { status: 'registered', title: 'Cadastrado' },
            { status: 'lost', title: 'Perdido' }
        ];

        return (
            <div className="p-8 h-full">
                <div className="flex items-center justify-between mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => {
                                if (isStandaloneLeadsView) {
                                    onNavigate('clients');
                                } else {
                                    setView('dashboard');
                                }
                            }}
                            className="p-2 hover:bg-gray-800 rounded-full"
                        >
                            <ArrowLeft className="text-white" />
                        </button>
                        <h2 className="text-3xl font-modular text-white tracking-wide">Task Sales (MVP)</h2>
                    </div>
                    <button onClick={fetchTaskLeads} className="bg-taskdun-cyan text-black font-bold py-2 px-4 rounded flex items-center gap-2">
                        <RotateCcw size={14} />
                        ATUALIZAR
                    </button>
                </div>

                <div
                    className="grid gap-4"
                    style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}
                >
                    {leadColumns.map((column) => (
                        <div
                            key={column.status}
                            className="bg-taskdun-darker border border-gray-800 rounded-lg p-4 min-h-[360px]"
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={async () => {
                                if (!draggedLeadId) return;
                                await moveLeadStatus(draggedLeadId, column.status);
                                setDraggedLeadId(null);
                            }}
                        >
                            <h3 className="text-white font-bold mb-3">
                                {column.title}
                                <span className="ml-2 text-xs text-gray-400">({byLeadStatus(column.status).length})</span>
                            </h3>
                            <div className="space-y-2">
                                {isLeadsLoading && (
                                    <div className="py-8 flex justify-center">
                                        <Loader2 className="w-5 h-5 text-taskdun-cyan animate-spin" />
                                    </div>
                                )}
                                {byLeadStatus(column.status).map((lead) => (
                                    <div
                                        key={lead.id}
                                        draggable
                                        onDragStart={() => setDraggedLeadId(lead.id)}
                                        onDragEnd={() => setDraggedLeadId(null)}
                                        className="border border-gray-800 rounded p-3 bg-black/30 cursor-grab active:cursor-grabbing"
                                    >
                                        <p className="text-sm text-white font-bold">{lead.name || 'Lead sem nome'}</p>
                                        <p className="text-xs text-taskdun-cyan mt-1">{lead.whatsapp || '-'}</p>
                                        <p className="text-xs text-gray-400">{lead.email || '-'}</p>
                                        <p className="text-[11px] text-gray-500 mt-1">Atualizado: {formatOpenedAgo(lead.updatedAt)}</p>
                                        <div className="flex gap-2 mt-2">
                                            <button className="text-xs px-2 py-1 bg-gray-800 rounded" onClick={() => setActiveLead(lead)}>Acessar</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>

                <Modal
                    isOpen={Boolean(activeLead)}
                    onClose={() => {
                        setActiveLead(null);
                        setLeadReply('');
                    }}
                    title={`Lead • ${activeLead?.name || ''}`}
                    maxWidth="max-w-3xl"
                >
                    <div className="p-8 bg-taskdun-darker space-y-4">
                        {activeLead && (
                            <>
                                <div className="border border-gray-800 rounded-lg p-4 bg-black/30 space-y-1">
                                    <p className="text-sm text-gray-300">Nome: <span className="text-white">{activeLead.name || 'Lead sem nome'}</span></p>
                                    <p className="text-sm text-gray-300">WhatsApp: <span className="text-white">{activeLead.whatsapp || '-'}</span></p>
                                    <p className="text-sm text-gray-300">Email: <span className="text-white">{activeLead.email || '-'}</span></p>
                                    <p className="text-sm text-gray-300">Status: <span className="text-white">{activeLead.status}</span></p>
                                </div>

                                <div className="border border-gray-800 rounded-lg p-4 bg-black/30 max-h-72 overflow-y-auto space-y-2">
                                    {(activeLead.interactions || []).map((interaction) => (
                                        <div key={interaction.id} className="p-3 rounded text-sm bg-black/40 border border-gray-700 text-gray-200">
                                            <p className="text-[11px] uppercase tracking-wider text-gray-400 mb-1">
                                                {interaction.author} • {new Date(interaction.createdAt).toLocaleString('pt-BR')}
                                            </p>
                                            <p>{interaction.message}</p>
                                        </div>
                                    ))}
                                    {(!activeLead.interactions || activeLead.interactions.length === 0) && (
                                        <p className="text-sm text-gray-500">Sem interações registradas.</p>
                                    )}
                                </div>

                                <form onSubmit={handleLeadInteractionSubmit} className="space-y-3">
                                    <textarea
                                        value={leadReply}
                                        onChange={(e) => setLeadReply(e.target.value)}
                                        placeholder="Registre uma interação comercial..."
                                        className="w-full min-h-[110px] bg-black/50 border border-gray-700 rounded p-3 text-white"
                                        required
                                    />
                                    <div className="flex flex-wrap gap-2">
                                        <button type="submit" className="bg-taskdun-cyan text-black font-bold py-2 px-4 rounded">Adicionar interação</button>
                                        <button type="button" className="bg-green-700 text-white font-bold py-2 px-4 rounded" onClick={() => moveLeadStatus(activeLead.id, 'registered')}>Marcar como cadastrado</button>
                                        <button type="button" className="bg-red-700 text-white font-bold py-2 px-4 rounded" onClick={() => moveLeadStatus(activeLead.id, 'lost')}>Marcar como perdido</button>
                                    </div>
                                </form>
                            </>
                        )}
                    </div>
                </Modal>
            </div>
        );
    }

    if (view === 'support') {
        const byStatus = (status: SupportStatus) => supportTickets.filter((t) => t.status === status);

        return (
            <div className="p-8 h-full">
                <div className="flex items-center justify-between mb-8 gap-4">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setView('dashboard')} className="p-2 hover:bg-gray-800 rounded-full"><ArrowLeft className="text-white" /></button>
                        <h2 className="text-3xl font-modular text-white tracking-wide">Suporte (MVP)</h2>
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
                                {isSupportLoading && (
                                    <div className="py-8 flex justify-center">
                                        <Loader2 className="w-5 h-5 text-taskdun-cyan animate-spin" />
                                    </div>
                                )}
                                {byStatus(status).map((ticket) => (
                                    <div key={ticket.id} className="border border-gray-800 rounded p-3 bg-black/30">
                                        <p className="text-white text-sm font-bold">{ticket.userName}</p>
                                        <p className="text-xs text-gray-400 line-clamp-2">{ticket.demand}</p>
                                        <p className="text-[11px] text-gray-500 mt-1">Aberto há: {formatOpenedAgo(ticket.openedAt)}</p>
                                        <div className="flex gap-2 mt-2">
                                            <button className="text-xs px-2 py-1 bg-gray-800 rounded" onClick={() => openSupportTicket(ticket)}>Acessar</button>
                                            {status === 'in_progress' && <button className="text-xs px-2 py-1 bg-taskdun-cyan text-black rounded" onClick={() => moveSupportTicket(ticket.id, 'resolved')}>TASKDUN! (Solucionado)</button>}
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
                    isOpen={Boolean(activeSupportTicket)}
                    onClose={() => {
                        setActiveSupportTicket(null);
                        setSupportReply('');
                    }}
                    title={`Atendimento • ${activeSupportTicket?.userName || ''}`}
                    maxWidth="max-w-3xl"
                >
                    <div className="p-8 bg-taskdun-darker space-y-4">
                        {activeSupportTicket && (
                            <>
                                <div className="border border-gray-800 rounded-lg p-4 bg-black/30 space-y-1">
                                    <p className="text-sm text-gray-300">Demanda: <span className="text-white">{activeSupportTicket.demand}</span></p>
                                    <p className="text-sm text-gray-300">Quando aconteceu: <span className="text-white">{activeSupportTicket.occurredAt}</span></p>
                                    <p className="text-sm text-gray-300">Melhor horário de contato: <span className="text-white">{activeSupportTicket.bestContactTime}</span></p>
                                    <p className="text-sm text-gray-300">Aberto em: <span className="text-white">{new Date(activeSupportTicket.openedAt).toLocaleString('pt-BR')}</span></p>
                                </div>

                                <div className="border border-gray-800 rounded-lg p-4 bg-black/30 max-h-72 overflow-y-auto space-y-2">
                                    {activeSupportTicket.interactions.map((interaction) => (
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
                                        placeholder="Registre aqui a interação de atendimento..."
                                        className="w-full min-h-[110px] bg-black/50 border border-gray-700 rounded p-3 text-white"
                                    />
                                    <div className="flex items-center justify-between">
                                        <button
                                            type="button"
                                            onClick={handleResolveSupportTicket}
                                            className="bg-taskdun-cyan text-black font-bold px-4 py-2 rounded"
                                        >
                                            TASKDUN! (Solucionado)
                                        </button>
                                        <button
                                            type="submit"
                                            className="bg-gray-800 text-white font-semibold px-4 py-2 rounded"
                                        >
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
    }

    if (view === 'management') {
        const isAgencies = managementType === 'agencies';
        return (
            <div className="p-8 h-full flex flex-col">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-4">
                        <button onClick={() => setView('dashboard')} className="p-2 hover:bg-gray-800 rounded-full"><ArrowLeft className="text-white" /></button>
                        <h2 className="text-3xl font-modular text-white">Gestão de {isAgencies ? 'Agências (N2)' : 'Clientes (N3)'}</h2>
                    </div>
                    <div className="flex-1 max-w-md relative mx-6">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={18} />
                        <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Buscar" className="w-full bg-white/90 text-black rounded-full py-2.5 pl-12 pr-5" />
                    </div>
                    {isAgencies && <button onClick={() => setIsCreateModalOpen(true)} className="bg-taskdun-cyan text-black font-bold py-2 px-4 rounded flex items-center gap-2"><Plus size={18} />NOVA AGÊNCIA</button>}
                </div>

                <div className="bg-taskdun-darker border border-gray-800 rounded-lg overflow-hidden flex-1">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-gray-400">
                            <thead className="bg-[#050505] text-xs uppercase font-bold text-gray-500 border-b border-gray-800">
                                <tr><th className="px-6 py-4">ID</th><th className="px-6 py-4">{isAgencies ? 'Nome da Agência' : 'Nome do Cliente'}</th><th className="px-6 py-4">{isAgencies ? 'Responsável' : 'Gestor'}</th><th className="px-6 py-4 text-center">Base / Status</th><th className="px-6 py-4 text-right">Ações</th></tr>
                            </thead>
                            <tbody className="divide-y divide-gray-800">
                                {isLoadingList ? <tr><td colSpan={5} className="px-6 py-12 text-center"><Loader2 className="w-8 h-8 text-taskdun-cyan animate-spin mx-auto" /></td></tr> :
                                    visibleRows.map((item: any) => (
                                        <tr key={item.id} className="group hover:bg-gray-900/50">
                                            <td className="px-6 py-4 font-mono text-xs text-gray-500">{isAgencies ? item.id.slice(0, 12) : `#${item.sequentialId}`}</td>
                                            <td className="px-6 py-4 font-bold text-white">{item.name}</td>
                                            <td className="px-6 py-4">{item.manager}</td>
                                            <td className="px-6 py-4 text-center">{isAgencies ? `${item.clientsCount} cliente(s) • ${item.baseStatus}` : item.baseParams}</td>
                                            <td className="px-6 py-4 text-right"><div className="flex items-center justify-end gap-2 opacity-100">
                                                {isAgencies ? <>
                                                    <button className="p-2 hover:text-taskdun-cyan" title="Editar Dados" onClick={() => openEditModal(item)}><Edit size={16} /></button>
                                                    <button className="p-2 hover:text-taskdun-cyan" title="Acessar Base" onClick={() => handleImpersonate(item)}><Key size={16} /></button>
                                                    <button className="p-2 hover:text-taskdun-cyan" title="Gerenciar Task Coins" onClick={() => openCoinsModal(item)}><Coins size={16} /></button>
                                                    <button className="p-2 hover:text-taskdun-cyan" title="Resetar Senha" onClick={() => handleResetPassword(item)}><RotateCcw size={16} /></button>
                                                </> : <>
                                                    {item.baseParams === 'ARQUIVADO'
                                                        ? <button className="p-2 hover:text-taskdun-cyan" title="Reativar cliente" onClick={() => setClientArchived(item.id, false)}><RotateCcw size={16} /></button>
                                                        : <button className="p-2 hover:text-taskdun-cyan" title="Arquivar cliente" onClick={() => setClientArchived(item.id, true)}><Archive size={16} /></button>}
                                                    <button className="p-2 hover:text-taskdun-cyan" title="Acessar Cliente" onClick={() => onNavigate('taskmedia', item.id)}><Eye size={16} /></button>
                                                </>}
                                            </div></td>
                                        </tr>
                                    ))
                                }
                            </tbody>
                        </table>
                    </div>
                </div>

                <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Cadastrar Nova Agência (N2)" maxWidth="max-w-2xl">
                    <div className="p-8 bg-taskdun-darker">
                        <form onSubmit={handleRegisterAgency} className="space-y-4">
                            <input type="text" value={formData.company_name} onChange={(e) => setFormData({ ...formData, company_name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Nome da Agência" required />
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Responsável" required />
                                <input type="text" value={formData.cpf_cnpj} onChange={(e) => setFormData({ ...formData, cpf_cnpj: formatCPFOrCNPJ(e.target.value) })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="CPF/CNPJ" required />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Email" required />
                                <input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="WhatsApp" required />
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <input type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Senha Inicial" required />
                                <input type="password" value={formData.confirmPassword} onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Confirmar senha" required />
                            </div>
                            <button type="submit" disabled={isSubmitting} className="w-full bg-taskdun-cyan text-black font-bold py-4 rounded">{isSubmitting ? <Loader2 className="animate-spin mx-auto" /> : 'CADASTRAR AGÊNCIA'}</button>
                        </form>
                    </div>
                </Modal>

                <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Editar Dados da Agência" maxWidth="max-w-2xl">
                    <div className="p-8 bg-taskdun-darker">
                        <form onSubmit={handleUpdateAgency} className="space-y-4">
                            <input type="text" value={editFormData.company_name} onChange={(e) => setEditFormData({ ...editFormData, company_name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Nome da Agência" required />
                            <input type="text" value={editFormData.name} onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Responsável" required />
                            <input type="email" value={editFormData.email} onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Email" required />
                            <input type="tel" value={editFormData.phone} onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="WhatsApp" />
                            <input type="text" value={editFormData.cpf_cnpj} onChange={(e) => setEditFormData({ ...editFormData, cpf_cnpj: formatCPFOrCNPJ(e.target.value) })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="CPF/CNPJ" required />
                            <button type="submit" disabled={isSubmitting} className="w-full bg-taskdun-cyan text-black font-bold py-4 rounded">{isSubmitting ? <Loader2 className="animate-spin mx-auto" /> : 'SALVAR ALTERAÇÕES'}</button>
                        </form>
                    </div>
                </Modal>

                <Modal isOpen={isCoinsModalOpen} onClose={() => setIsCoinsModalOpen(false)} title={`Gerenciar Task Coins${selectedAgency ? ` — ${selectedAgency.name}` : ''}`} maxWidth="max-w-3xl">
                    <div className="p-8 bg-taskdun-darker space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="border border-gray-800 rounded p-3 bg-black/30">
                                <p className="text-xs text-gray-400 uppercase tracking-wide">Saldo atual</p>
                                <p className="text-xl text-taskdun-cyan font-bold">{Number(coinsSnapshot?.balance ?? 0)} TC</p>
                            </div>
                            <div className="border border-gray-800 rounded p-3 bg-black/30">
                                <p className="text-xs text-gray-400 uppercase tracking-wide">Já utilizada</p>
                                <p className="text-xl text-orange-300 font-bold">{coinsSummary.used} TC</p>
                            </div>
                            <div className="border border-gray-800 rounded p-3 bg-black/30">
                                <p className="text-xs text-gray-400 uppercase tracking-wide">Créditos lançados</p>
                                <p className="text-xl text-green-300 font-bold">{coinsSummary.credited} TC</p>
                            </div>
                        </div>
                        <form onSubmit={handleAdjustCoins} className="space-y-3 border border-gray-800 rounded p-4 bg-black/30">
                            <p className="text-xs text-gray-400">Valor positivo = crédito; valor negativo = débito</p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <input type="number" value={coinsAmount} onChange={(e) => setCoinsAmount(e.target.value)} className="bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Ex: 100 ou -50" required />
                                <input type="text" value={coinsReason} onChange={(e) => setCoinsReason(e.target.value)} className="bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Motivo" required />
                            </div>
                            <button type="submit" className="bg-taskdun-cyan text-black font-bold px-4 py-2 rounded">Aplicar Ajuste</button>
                        </form>
                        <div className="max-h-64 overflow-y-auto space-y-2">
                            {(coinsSnapshot?.transactions || []).map((tx: any) => (
                                <div key={tx.id} className="border border-gray-800 rounded p-3 flex items-center justify-between">
                                    <div><p className="text-sm text-white">{tx.reason || 'movimentação'}</p><p className="text-xs text-gray-500">{new Date(tx.timestamp || Date.now()).toLocaleString('pt-BR')}</p></div>
                                    <p className={`font-bold ${Number(tx.amount) >= 0 ? 'text-green-400' : 'text-red-400'}`}>{Number(tx.amount) >= 0 ? '+' : ''}{tx.amount} TC</p>
                                </div>
                            ))}
                            {!coinsSnapshot?.transactions?.length && (
                                <p className="text-sm text-gray-500">Nenhuma movimentação registrada.</p>
                            )}
                        </div>
                    </div>
                </Modal>
            </div>
        );
    }

    return (
        <div className="p-8">
            <div className="flex justify-between items-center mb-10">
                <h2 className="text-4xl font-modular text-white">Task Admin</h2>
                <button onClick={() => setIsCreateModalOpen(true)} className="bg-taskdun-cyan text-black font-bold py-3 px-6 rounded flex items-center gap-2"><Plus size={20} />NOVA AGÊNCIA</button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 mb-12">
                <div onClick={() => { setManagementType('agencies'); setView('management'); }} className="bg-taskdun-darker border border-taskdun-cyan/30 rounded-lg p-6 text-center cursor-pointer"><h3 className="text-xl font-bold text-white mb-3">Taskdunners (Agências)</h3><User className="w-16 h-16 mx-auto text-gray-600" /></div>
                <div onClick={() => { setManagementType('clients'); setView('management'); }} className="bg-taskdun-darker border border-taskdun-cyan/30 rounded-lg p-6 text-center cursor-pointer"><h3 className="text-xl font-bold text-white mb-3">Clientes Finais (N3)</h3><Building className="w-16 h-16 mx-auto text-gray-600" /></div>
                <div onClick={() => setView('support')} className="bg-taskdun-darker border border-taskdun-orange rounded-lg p-6 text-center cursor-pointer"><h3 className="text-xl font-bold text-white mb-3">Suporte</h3><MessageSquare className="w-16 h-16 mx-auto text-taskdun-orange" /></div>
                <div onClick={() => setView('promotions')} className="bg-taskdun-darker border border-purple-500/40 rounded-lg p-6 text-center cursor-pointer"><h3 className="text-xl font-bold text-white mb-3">Gestão Promoções</h3><BadgePercent className="w-16 h-16 mx-auto text-purple-400" /></div>
            </div>

            <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Cadastrar Nova Agência (N2)" maxWidth="max-w-2xl">
                <div className="p-8 bg-taskdun-darker">
                    <form onSubmit={handleRegisterAgency} className="space-y-4">
                        <input type="text" value={formData.company_name} onChange={(e) => setFormData({ ...formData, company_name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Nome da Agência" required />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Responsável" required />
                            <input type="text" value={formData.cpf_cnpj} onChange={(e) => setFormData({ ...formData, cpf_cnpj: formatCPFOrCNPJ(e.target.value) })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="CPF/CNPJ" required />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Email" required />
                            <input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="WhatsApp" required />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <input type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Senha Inicial" required />
                            <input type="password" value={formData.confirmPassword} onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Confirmar senha" required />
                        </div>
                        <button type="submit" disabled={isSubmitting} className="w-full bg-taskdun-cyan text-black font-bold py-4 rounded">{isSubmitting ? <Loader2 className="animate-spin mx-auto" /> : 'CADASTRAR AGÊNCIA'}</button>
                    </form>
                </div>
            </Modal>

            <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Editar Dados da Agência" maxWidth="max-w-2xl">
                <div className="p-8 bg-taskdun-darker">
                    <form onSubmit={handleUpdateAgency} className="space-y-4">
                        <input type="text" value={editFormData.company_name} onChange={(e) => setEditFormData({ ...editFormData, company_name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Nome da Agência" required />
                        <input type="text" value={editFormData.name} onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Responsável" required />
                        <input type="email" value={editFormData.email} onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Email" required />
                        <input type="tel" value={editFormData.phone} onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="WhatsApp" />
                        <input type="text" value={editFormData.cpf_cnpj} onChange={(e) => setEditFormData({ ...editFormData, cpf_cnpj: formatCPFOrCNPJ(e.target.value) })} className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="CPF/CNPJ" required />
                        <button type="submit" disabled={isSubmitting} className="w-full bg-taskdun-cyan text-black font-bold py-4 rounded">{isSubmitting ? <Loader2 className="animate-spin mx-auto" /> : 'SALVAR ALTERAÇÕES'}</button>
                    </form>
                </div>
            </Modal>

            <Modal isOpen={isCoinsModalOpen} onClose={() => setIsCoinsModalOpen(false)} title={`Gerenciar Task Coins${selectedAgency ? ` — ${selectedAgency.name}` : ''}`} maxWidth="max-w-3xl">
                <div className="p-8 bg-taskdun-darker space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="border border-gray-800 rounded p-3 bg-black/30">
                            <p className="text-xs text-gray-400 uppercase tracking-wide">Saldo atual</p>
                            <p className="text-xl text-taskdun-cyan font-bold">{Number(coinsSnapshot?.balance ?? 0)} TC</p>
                        </div>
                        <div className="border border-gray-800 rounded p-3 bg-black/30">
                            <p className="text-xs text-gray-400 uppercase tracking-wide">Já utilizada</p>
                            <p className="text-xl text-orange-300 font-bold">{coinsSummary.used} TC</p>
                        </div>
                        <div className="border border-gray-800 rounded p-3 bg-black/30">
                            <p className="text-xs text-gray-400 uppercase tracking-wide">Créditos lançados</p>
                            <p className="text-xl text-green-300 font-bold">{coinsSummary.credited} TC</p>
                        </div>
                    </div>
                    <form onSubmit={handleAdjustCoins} className="space-y-3 border border-gray-800 rounded p-4 bg-black/30">
                        <p className="text-xs text-gray-400">Valor positivo = crédito; valor negativo = débito</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <input type="number" value={coinsAmount} onChange={(e) => setCoinsAmount(e.target.value)} className="bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Ex: 100 ou -50" required />
                            <input type="text" value={coinsReason} onChange={(e) => setCoinsReason(e.target.value)} className="bg-black/50 border border-gray-700 rounded p-3 text-white" placeholder="Motivo" required />
                        </div>
                        <button type="submit" className="bg-taskdun-cyan text-black font-bold px-4 py-2 rounded">Aplicar Ajuste</button>
                    </form>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                        {(coinsSnapshot?.transactions || []).map((tx: any) => (
                            <div key={tx.id} className="border border-gray-800 rounded p-3 flex items-center justify-between">
                                <div><p className="text-sm text-white">{tx.reason || 'movimentação'}</p><p className="text-xs text-gray-500">{new Date(tx.timestamp || Date.now()).toLocaleString('pt-BR')}</p></div>
                                <p className={`font-bold ${Number(tx.amount) >= 0 ? 'text-green-400' : 'text-red-400'}`}>{Number(tx.amount) >= 0 ? '+' : ''}{tx.amount} TC</p>
                            </div>
                        ))}
                        {!coinsSnapshot?.transactions?.length && (
                            <p className="text-sm text-gray-500">Nenhuma movimentação registrada.</p>
                        )}
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default Admin;
