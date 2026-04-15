import React, { useEffect, useState } from 'react';
import { Edit2, Plus, User, Mail, Smartphone, ShieldCheck, Lock, FileText, Loader2, Search, Trash2 } from 'lucide-react';
import Modal from '../components/Modal';
import { adminCreateUser, adminDeleteUser, adminUpdateUser } from '../services/auth';
import { formatCPFOrCNPJ, validateCPFOrCNPJ } from '../utils/cpfCnpjValidator';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../services/api';

type TeamMember = {
  id: string;
  name: string;
  taskname: string;
  email: string;
  phone: string;
  role: string;
  roleRaw: string;
  cpf_cnpj: string;
  company_name: string;
};

const Team: React.FC = () => {
  const { user } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeletingMember, setIsDeletingMember] = useState(false);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    cpf_cnpj: '',
    password: '',
    confirmPassword: '',
    role: 'colaborador'
  });

  const [editFormData, setEditFormData] = useState({
    id: '',
    name: '',
    email: '',
    phone: '',
    cpf_cnpj: '',
    company_name: ''
  });

  const mapRoleToLabel = (role: string) => {
    if (role === 'admin') return 'Arquiteto';
    if (role === 'taskdunner') return 'Taskdunner';
    if (role === 'colaborador') return 'Equipe';
    if (role === 'client') return 'Negócio';
    return 'User';
  };

  const fetchUsers = async () => {
    setIsLoadingList(true);
    try {
      const response = await fetch(`${API_URL}/auth/users`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('taskdun_token')}`
        }
      });
      const data = await response.json();
      if (!data.success) return;

      const mappedUsers: TeamMember[] = (data.users || [])
        .filter((u: any) => u.company_name === user?.company_name)
        .map((u: any) => ({
          id: String(u.id || ''),
          name: String(u.name || ''),
          taskname: String((u.name || '').split(' ')[0] || ''),
          email: String(u.email || ''),
          phone: String(u.phone || ''),
          role: mapRoleToLabel(String(u.role || '')),
          roleRaw: String(u.role || ''),
          cpf_cnpj: String(u.cpf_cnpj || ''),
          company_name: String(u.company_name || '')
        }));
      setTeamMembers(mappedUsers);
    } catch (error) {
      console.error('Erro ao buscar usuários:', error);
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      alert('As senhas não conferem!');
      return;
    }
    if (!validateCPFOrCNPJ(formData.cpf_cnpj)) {
      alert('CPF/CNPJ inválido!');
      return;
    }

    setIsCreating(true);
    try {
      const token = localStorage.getItem('taskdun_token') || '';
      const response = await adminCreateUser({
        name: formData.name,
        email: formData.email,
        password: formData.password,
        company_name: 'Taskdun HQ',
        cpf_cnpj: formData.cpf_cnpj,
        phone: formData.phone,
        role: formData.role
      }, token);

      if (!response.success) {
        alert(`Erro: ${response.error}`);
        return;
      }

      alert(`Novo membro ${formData.name} adicionado com sucesso!`);
      setIsCreateModalOpen(false);
      setFormData({ name: '', email: '', phone: '', cpf_cnpj: '', password: '', confirmPassword: '', role: 'colaborador' });
      await fetchUsers();
    } catch (error: any) {
      alert('Erro ao registrar novo membro: ' + error.message);
    } finally {
      setIsCreating(false);
    }
  };

  const openEditModal = (member: TeamMember) => {
    setSelectedMember(member);
    setEditFormData({
      id: member.id,
      name: member.name,
      email: member.email,
      phone: member.phone || '',
      cpf_cnpj: member.cpf_cnpj || '',
      company_name: member.company_name || 'Taskdun HQ'
    });
    setIsEditModalOpen(true);
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editFormData.cpf_cnpj && !validateCPFOrCNPJ(editFormData.cpf_cnpj)) {
      alert('CPF/CNPJ inválido!');
      return;
    }

    setIsSavingEdit(true);
    try {
      const token = localStorage.getItem('taskdun_token') || '';
      const response = await adminUpdateUser(editFormData.id, {
        name: editFormData.name,
        email: editFormData.email,
        phone: editFormData.phone,
        cpf_cnpj: editFormData.cpf_cnpj,
        company_name: editFormData.company_name
      }, token);

      if (!response.success) {
        alert(`Erro: ${response.error}`);
        return;
      }

      alert('Membro atualizado com sucesso!');
      setIsEditModalOpen(false);
      setSelectedMember(null);
      await fetchUsers();
    } catch (error: any) {
      alert('Erro ao atualizar membro: ' + error.message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!selectedMember) return;

    const confirmed = window.confirm(`Excluir o membro "${selectedMember.name}" do time?`);
    if (!confirmed) return;

    setIsDeletingMember(true);
    try {
      const token = localStorage.getItem('taskdun_token') || '';
      const response = await adminDeleteUser(selectedMember.id, token);
      if (!response.success) {
        alert(`Erro: ${response.error || 'Não foi possível excluir o membro'}`);
        return;
      }

      alert('Membro excluído com sucesso!');
      setIsEditModalOpen(false);
      setSelectedMember(null);
      await fetchUsers();
    } catch (error: any) {
      alert('Erro ao excluir membro: ' + error.message);
    } finally {
      setIsDeletingMember(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visibleMembers = q
    ? teamMembers.filter((m) =>
      [m.name, m.taskname, m.email, m.phone, m.role].some((v) => String(v || '').toLowerCase().includes(q))
    )
    : teamMembers;

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-8 gap-6">
        <div className="flex items-center gap-4">
          <h2 className="text-3xl font-modular text-white tracking-wide">Time</h2>
          <div className="px-3 py-1 bg-blue-900/30 border border-blue-800 rounded text-blue-400 text-xs font-medium uppercase">
            Taskdun HQ
          </div>
        </div>

        <div className="flex-1 flex justify-center">
          <div className="w-full max-w-sm relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar"
              className="w-full bg-white/90 text-black placeholder-gray-500 rounded-full py-2.5 pl-11 pr-4 shadow-lg border border-white/20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 text-sm"
              title="Buscar no time"
            />
          </div>
        </div>

        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-5 rounded shadow-[0_0_15px_rgba(37,99,235,0.5)] flex items-center space-x-2 transition-transform hover:scale-105 text-sm"
        >
          <Plus size={18} />
          <span>NOVO MEMBRO</span>
        </button>
      </div>

      <div className="border border-taskdun-cyan/30 rounded-lg p-8 relative min-h-[400px]">
        <div className="absolute top-0 left-0 w-full h-full bg-grid-pattern opacity-10 pointer-events-none"></div>

        {isLoadingList ? (
          <div className="flex justify-center items-center h-full">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
            {visibleMembers.map((member) => (
              <div key={member.id} className="bg-taskdun-darker border border-gray-800 rounded-lg p-5 flex items-center justify-between shadow-lg hover:border-gray-600 transition-colors group">
                <div className="flex items-center space-x-4">
                  <div className={`w-14 h-14 rounded-full flex items-center justify-center font-bold text-xl shadow-inner ${member.roleRaw === 'admin' ? 'bg-gradient-to-br from-blue-900 to-blue-700 text-white' : 'bg-gradient-to-br from-gray-700 to-gray-600 text-gray-200'
                    }`}>
                    {member.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">{member.name}</h3>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-gray-400">Taskname:</span>
                      <span className="text-taskdun-cyan font-medium text-sm">{member.taskname}</span>
                    </div>
                    <div className="text-[11px] text-gray-500 space-y-0.5">
                      <p>{member.email}</p>
                      <p>{member.phone || '-'}</p>
                    </div>
                    <span className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider border ${member.roleRaw === 'admin' ? 'bg-blue-900/20 text-blue-400 border-blue-800' :
                      member.roleRaw === 'taskdunner' ? 'bg-yellow-900/20 text-yellow-400 border-yellow-800' :
                        'bg-green-900/20 text-green-400 border-green-800'
                      }`}>
                      {member.role}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => openEditModal(member)}
                  className="p-2 bg-black/50 rounded-full text-gray-500 hover:text-white hover:bg-gray-800 transition-colors"
                  title="Editar membro"
                >
                  <Edit2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Novo Membro do Time"
        maxWidth="max-w-xl"
      >
        <div className="p-8 bg-taskdun-darker">
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <User size={14} className="text-blue-500" /> Nome Completo
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="Nome completo"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <FileText size={14} className="text-blue-500" /> CPF/CNPJ
                </label>
                <input
                  type="text"
                  value={formData.cpf_cnpj}
                  onChange={(e) => setFormData({ ...formData, cpf_cnpj: formatCPFOrCNPJ(e.target.value) })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="000.000.000-00"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <Mail size={14} className="text-blue-500" /> E-mail
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="email@taskdun.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <Smartphone size={14} className="text-blue-500" /> WhatsApp
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="(00) 00000-0000"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                <ShieldCheck size={14} className="text-blue-500" /> Perfil de Acesso
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors appearance-none"
                title="Perfil de acesso"
              >
                <option value="admin">ADMINISTRADOR</option>
                <option value="colaborador">COLABORADOR</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-800">
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <Lock size={14} className="text-blue-500" /> Senha
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="Senha"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <Lock size={14} className="text-blue-500" /> Confirmar Senha
                </label>
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="Confirmar senha"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold font-modular tracking-wider py-4 rounded shadow-[0_0_15px_rgba(37,99,235,0.4)] mt-4 transition-transform hover:scale-[1.02] flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {isCreating ? <Loader2 className="animate-spin w-5 h-5" /> : 'CADASTRAR MEMBRO'}
            </button>
          </form>
        </div>
      </Modal>

      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Editar Membro do Time"
        maxWidth="max-w-xl"
      >
        <div className="p-8 bg-taskdun-darker">
          <form onSubmit={handleUpdateMember} className="space-y-4">
            <div className="space-y-2">
              <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                <User size={14} className="text-blue-500" /> Nome Completo
              </label>
              <input
                type="text"
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                placeholder="Nome completo"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <Mail size={14} className="text-blue-500" /> E-mail
                </label>
                <input
                  type="email"
                  value={editFormData.email}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="email@taskdun.com"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <Smartphone size={14} className="text-blue-500" /> WhatsApp
                </label>
                <input
                  type="tel"
                  value={editFormData.phone}
                  onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="(00) 00000-0000"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <FileText size={14} className="text-blue-500" /> CPF/CNPJ
                </label>
                <input
                  type="text"
                  value={editFormData.cpf_cnpj}
                  onChange={(e) => setEditFormData({ ...editFormData, cpf_cnpj: formatCPFOrCNPJ(e.target.value) })}
                  className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white focus:border-blue-500 outline-none transition-colors"
                  placeholder="000.000.000-00"
                />
              </div>
              <div className="space-y-2">
                <label className="text-gray-400 text-xs font-bold uppercase flex items-center gap-2">
                  <ShieldCheck size={14} className="text-blue-500" /> Perfil
                </label>
                <input
                  type="text"
                  value={selectedMember?.role || ''}
                  className="w-full bg-black/30 border border-gray-800 rounded p-3 text-gray-300 outline-none"
                  disabled
                />
              </div>
            </div>

            <div className="pt-4 border-t border-gray-800 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleDeleteMember}
                disabled={isDeletingMember || isSavingEdit}
                className="w-full sm:w-1/2 bg-red-700 hover:bg-red-600 text-white font-bold py-3 rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isDeletingMember ? <Loader2 className="animate-spin w-5 h-5" /> : <Trash2 size={16} />}
                <span>{isDeletingMember ? 'EXCLUINDO...' : 'EXCLUIR MEMBRO'}</span>
              </button>
              <button
                type="submit"
                disabled={isSavingEdit || isDeletingMember}
                className="w-full sm:w-1/2 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {isSavingEdit ? <Loader2 className="animate-spin w-5 h-5" /> : <Edit2 size={16} />}
                <span>{isSavingEdit ? 'SALVANDO...' : 'SALVAR ALTERAÇÕES'}</span>
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};

export default Team;
