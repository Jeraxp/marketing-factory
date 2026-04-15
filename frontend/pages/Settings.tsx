import React, { useEffect, useState } from 'react';
import { Loader2, Save, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { updateMe } from '../services/auth';

const Settings: React.FC = () => {
  const { user, token, refreshUser } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const isTaskdunner = role === 'taskdunner';

  const [formData, setFormData] = useState({
    name: '',
    company_name: '',
    email: '',
    phone: '',
    cpf_cnpj: ''
  });

  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_new_password: ''
  });

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setFormData({
      name: user?.name || '',
      company_name: user?.company_name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      cpf_cnpj: user?.cpf_cnpj || ''
    });
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!token) {
      setFeedback({ type: 'error', text: 'Sessão inválida. Faça login novamente.' });
      return;
    }

    const wantsPasswordChange = Boolean(passwordData.new_password.trim());
    if (wantsPasswordChange) {
      if (!passwordData.current_password.trim()) {
        setFeedback({ type: 'error', text: 'Informe sua senha atual para trocar a senha.' });
        return;
      }
      if (passwordData.new_password.trim().length < 8) {
        setFeedback({ type: 'error', text: 'A nova senha deve ter ao menos 8 caracteres.' });
        return;
      }
      if (passwordData.new_password !== passwordData.confirm_new_password) {
        setFeedback({ type: 'error', text: 'A confirmação da nova senha não confere.' });
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload: any = {
        name: formData.name,
        company_name: formData.company_name,
        email: formData.email,
        phone: formData.phone
      };

      if (wantsPasswordChange) {
        payload.current_password = passwordData.current_password;
        payload.new_password = passwordData.new_password;
      }

      const resp = await updateMe(payload, token);
      if (!resp.success) {
        setFeedback({ type: 'error', text: resp.error || 'Falha ao salvar configurações.' });
        return;
      }

      await refreshUser();
      setPasswordData({
        current_password: '',
        new_password: '',
        confirm_new_password: ''
      });
      setFeedback({ type: 'success', text: 'Configurações salvas com sucesso.' });
    } catch (error: any) {
      setFeedback({ type: 'error', text: error?.message || 'Erro ao salvar configurações.' });
    } finally {
      setIsSaving(false);
    }
  };

  if (!isTaskdunner) {
    return (
      <div className="p-8">
        <div className="bg-taskdun-darker border border-gray-800 rounded-lg p-6 max-w-2xl">
          <div className="flex items-center gap-3 mb-3">
            <ShieldAlert className="text-taskdun-cyan" />
            <h2 className="text-2xl font-modular text-white">Configurações</h2>
          </div>
          <p className="text-gray-300 text-sm">
            Esta área está disponível para contas Taskdunner (N2).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h2 className="text-4xl font-modular text-white">Configurações</h2>
        <p className="text-gray-400 mt-2">
          Atualize seus dados de cadastro. CPF/CNPJ fica bloqueado por segurança e LGPD.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
        <div className="bg-taskdun-darker border border-gray-800 rounded-lg p-6 space-y-4">
          <h3 className="text-lg font-semibold text-white">Dados da conta</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Nome"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
              required
            />
            <input
              value={formData.company_name}
              onChange={(e) => setFormData((prev) => ({ ...prev, company_name: e.target.value }))}
              placeholder="Nome da agência"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
              placeholder="Email"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
              required
            />
            <input
              type="tel"
              value={formData.phone}
              onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
              placeholder="WhatsApp"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
            />
          </div>

          <div>
            <input
              value={formData.cpf_cnpj}
              disabled
              placeholder="CPF/CNPJ"
              className="w-full bg-gray-900/60 border border-gray-800 rounded p-3 text-gray-500 cursor-not-allowed"
            />
            <p className="text-xs text-gray-500 mt-2">
              CPF/CNPJ não pode ser alterado por esta tela.
            </p>
          </div>
        </div>

        <div className="bg-taskdun-darker border border-gray-800 rounded-lg p-6 space-y-4">
          <h3 className="text-lg font-semibold text-white">Trocar senha (opcional)</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="password"
              value={passwordData.current_password}
              onChange={(e) => setPasswordData((prev) => ({ ...prev, current_password: e.target.value }))}
              placeholder="Senha atual"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
            />
            <input
              type="password"
              value={passwordData.new_password}
              onChange={(e) => setPasswordData((prev) => ({ ...prev, new_password: e.target.value }))}
              placeholder="Nova senha"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
            />
            <input
              type="password"
              value={passwordData.confirm_new_password}
              onChange={(e) => setPasswordData((prev) => ({ ...prev, confirm_new_password: e.target.value }))}
              placeholder="Confirmar nova senha"
              className="w-full bg-black/50 border border-gray-700 rounded p-3 text-white"
            />
          </div>
        </div>

        {feedback && (
          <div className={`border rounded p-3 text-sm ${feedback.type === 'success'
            ? 'border-green-700 bg-green-900/20 text-green-300'
            : 'border-red-700 bg-red-900/20 text-red-300'
            }`}>
            {feedback.text}
          </div>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="bg-taskdun-cyan text-black font-bold py-3 px-6 rounded flex items-center gap-2"
        >
          {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
          SALVAR CONFIGURAÇÕES
        </button>
      </form>
    </div>
  );
};

export default Settings;
