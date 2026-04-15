import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, Lock, Mail, ArrowRight, Loader2, User, Building, FileText } from 'lucide-react';
import { validateCPFOrCNPJ } from '../utils/cpfCnpjValidator';

const TERMS_VERSION = ((import.meta as any)?.env?.VITE_TERMS_VERSION as string | undefined) || '2026-02-14';
const TERMS_OF_USE_URL = '/legal/termos-de-uso-taskdun-v1.txt';
const PRIVACY_POLICY_URL = '/legal/politica-de-privacidade-taskdun-v1.txt';

interface RegisterProps {
    onNavigateToLogin: () => void;
}

export default function Register({ onNavigateToLogin }: RegisterProps) {
    const { register, authMode } = useAuth();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        company_name: '',
        cpf_cnpj: '',
        terms_accepted: false,
        terms_version: TERMS_VERSION
    });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const validateForm = () => {
        if (!formData.name || !formData.email || !formData.password || !formData.company_name) {
            setError('Preencha todos os campos obrigatórios');
            return false;
        }
        if (formData.cpf_cnpj && !validateCPFOrCNPJ(formData.cpf_cnpj)) {
            setError('CPF/CNPJ inválido');
            return false;
        }
        if (formData.password.length < 8) {
            setError('A senha deve ter no mínimo 8 caracteres');
            return false;
        }
        if (!formData.terms_accepted) {
            setError('Você precisa aceitar os Termos de Uso e a Política de Privacidade');
            return false;
        }
        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) return;

        setIsLoading(true);
        setError('');

        const resultError = await register(formData);

        if (resultError) {
            setError(resultError);
            setIsLoading(false);
        } else {
            // Sucesso: Redireciona para login
            onNavigateToLogin();
        }
    };

    const handleAuth0Signup = async () => {
        setIsLoading(true);
        setError('');
        const resultError = await register();
        if (resultError) {
            setError(resultError);
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 font-sans relative overflow-hidden">

            {/* Background Elements */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />
                <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-taskdun-cyan/10 rounded-full blur-[120px]" />
            </div>

            <div className="w-full max-w-lg bg-[#0b0e14]/80 backdrop-blur-md border border-gray-800 rounded-2xl shadow-2xl overflow-hidden relative z-10">
                <div className="h-1 w-full bg-gradient-to-r from-purple-600 to-taskdun-cyan" />

                <div className="p-8">
                    <div className="text-center mb-8">
                        <h2 className="text-3xl font-bold text-white mb-2 tracking-tight">
                            Junte-se à Simbiose SIAH
                            <span className="align-super text-[10px] ml-1 text-gray-400 font-semibold tracking-normal">TM</span>
                        </h2>
                        <p className="text-gray-400 text-sm">Crie sua conta agora</p>
                    </div>

                    {authMode === 'auth0' ? (
                        <div className="space-y-4">
                            {error && (
                                <div className="bg-red-500/10 border border-red-500/50 text-red-500 text-sm p-3 rounded text-center">
                                    {error}
                                </div>
                            )}
                            <div className="bg-[#050505] border border-gray-800 rounded-lg p-4 text-sm text-gray-300 leading-relaxed">
                                O cadastro será feito via Auth0 (Taskdun ID), com fluxo seguro e verificações centralizadas.
                            </div>
                            <button
                                type="button"
                                onClick={handleAuth0Signup}
                                disabled={isLoading}
                                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 rounded-lg shadow-[0_0_15px_rgba(147,51,234,0.3)] transition-all transform hover:scale-[1.02] flex items-center justify-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed mt-4"
                            >
                                {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <span>CRIAR CONTA SEGURA</span>}
                                {!isLoading && <ArrowRight className="w-5 h-5" />}
                            </button>
                        </div>
                    ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="bg-red-500/10 border border-red-500/50 text-red-500 text-sm p-3 rounded text-center">
                                {error}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Nome</label>
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                <input
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full bg-[#050505] border border-gray-800 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 transition-colors text-sm"
                                    placeholder="Seu Nome"
                                    required
                                />
                            </div>
                        </div>
                            <div>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Iniciais da Agência</label>
                                <div className="relative">
                                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                <input
                                    value={formData.company_name}
                                    onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                                    className="w-full bg-[#050505] border border-gray-800 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 transition-colors text-sm"
                                    placeholder="Nome da Agência"
                                    required
                                />
                            </div>
                        </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">CPF / CNPJ (Taskdunner)</label>
                            <div className="relative">
                                <FileText className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                <input
                                    value={formData.cpf_cnpj}
                                    onChange={(e) => setFormData({ ...formData, cpf_cnpj: e.target.value.replace(/\D/g, '').slice(0, 14) })}
                                    className="w-full bg-[#050505] border border-gray-800 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 transition-colors text-sm font-mono"
                                    placeholder="Seu CPF ou CNPJ"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Email de Login</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full bg-[#050505] border border-gray-800 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 transition-colors text-sm"
                                    placeholder="seu@agencia.com"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Senha</label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                                <input
                                    type="password"
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full bg-[#050505] border border-gray-800 rounded-lg py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 transition-colors text-sm"
                                    placeholder="Mínimo 8 caracteres"
                                    required
                                />
                            </div>
                        </div>

                        <div className="bg-[#050505] border border-gray-800 rounded-lg p-3">
                            <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={formData.terms_accepted}
                                    onChange={(e) => setFormData({ ...formData, terms_accepted: e.target.checked })}
                                    className="mt-0.5 h-4 w-4 accent-purple-500"
                                />
                                <span className="text-xs text-gray-300 leading-relaxed">
                                    Li e aceito os{' '}
                                    <a
                                        href={TERMS_OF_USE_URL}
                                        download
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-taskdun-cyan hover:underline font-semibold"
                                    >
                                        Termos de Uso
                                    </a>{' '}
                                    e a{' '}
                                    <a
                                        href={PRIVACY_POLICY_URL}
                                        download
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-taskdun-cyan hover:underline font-semibold"
                                    >
                                        Política de Privacidade
                                    </a>
                                    {` (v${TERMS_VERSION}).`}
                                </span>
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3.5 rounded-lg shadow-[0_0_15px_rgba(147,51,234,0.3)] transition-all transform hover:scale-[1.02] flex items-center justify-center space-x-2 disabled:opacity-70 disabled:cursor-not-allowed mt-4"
                        >
                            {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <span>CRIAR CONTA</span>}
                            {!isLoading && <ArrowRight className="w-5 h-5" />}
                        </button>
                    </form>
                    )}

                    <div className="mt-6 text-center">
                        <p className="text-gray-500 text-sm">
                            Já tem conta?{' '}
                            <button
                                onClick={onNavigateToLogin}
                                className="text-purple-500 hover:text-purple-400 font-bold hover:underline transition-colors"
                            >
                                Fazer login
                            </button>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
