import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Loader2 } from 'lucide-react';
import bgLogin from '../assets/bg-login.png';
import logoHorizontal from '../assets/logo-horizontal.svg';

interface LoginProps {
    onNavigateToRegister: () => void;
}

export default function Login({ onNavigateToRegister }: LoginProps) {
    const { login, authMode } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');

        const resultError = await login(email, password);

        if (resultError) {
            setError(resultError);
            setIsLoading(false);
        }
    };

    const handleAuth0Login = async () => {
        setIsLoading(true);
        setError('');
        const resultError = await login();
        if (resultError) {
            setError(resultError);
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#050505] font-sans relative overflow-hidden flex">

            {/* Background Image - Full Cover */}
            <div
                className="absolute inset-0 z-0 bg-cover bg-no-repeat transition-transform duration-1000 ease-out"
                style={{
                    backgroundImage: `url(${bgLogin})`,
                    backgroundPosition: '75% center',
                    // Evita "zoom" excessivo em 100% no Chrome/Edge
                    transform: 'scale(1.0)'
                }}
            >
                {/* Gradients to ensure readability */}
                <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-black/60 lg:to-transparent"></div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/40"></div>
            </div>

            {/* Content Container */}
            <div className="relative z-10 w-full flex flex-col lg:flex-row h-screen">

                {/* Left Column: Brand & Hero Info */}
                <div className="hidden lg:flex flex-col justify-between w-1/2 p-12 lg:p-16">
                    {/* Logo Area */}
                    <div className="flex items-center space-x-4">
                        <img src={logoHorizontal} alt="Taskdun Logo" className="h-16 w-auto drop-shadow-[0_0_15px_rgba(3,191,254,0.5)]" />
                    </div>

                    {/* Hero Text: TAILA CCM 1.0 */}
                    <div className="max-w-xl mb-8">
                        <h2 className="text-4xl font-bold text-white mb-2 tracking-wide font-modular">
                            TAILA CCM <span className="text-taskdun-cyan">1.0</span>
                        </h2>
                        <div className="h-1 w-20 bg-taskdun-cyan mb-6 rounded-full shadow-[0_0_10px_rgba(3,191,254,0.8)]"></div>

                        <p className="text-gray-300 text-sm leading-relaxed font-light text-justify border-l-2 border-taskdun-cyan/30 pl-4">
                            A primeira I.A. Concierge de Mentes Criativas. Uma especialista em marketing em todos os níveis já validados de campanhas. Uma mentora expert em copywriting, análise de campanhas e, é claro, em simbioses entre inteligências artificiais e humanas.
                        </p>
                    </div>
                </div>

                {/* Right Column: Login Form */}
                <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-6 lg:p-12 relative">

                    {/* Badge Marketing PRO */}
                    <div className="flex items-center space-x-0 mb-8 self-center lg:self-end lg:mr-20">
                        <div className="border border-white/30 rounded-l px-4 py-2 bg-black/40 backdrop-blur-sm">
                            <span className="text-white tracking-[0.2em] uppercase font-light text-sm">MARKETING</span>
                        </div>
                        <div className="bg-white rounded-r px-3 py-2 text-black font-bold tracking-wider text-sm">
                            PRO
                        </div>
                    </div>

                    {/* Login Card */}
                    <div className="w-full max-w-md bg-[#0b0e14]/90 backdrop-blur-xl border border-blue-900/30 rounded-2xl shadow-2xl p-8 lg:p-10 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-600 to-transparent opacity-50"></div>

                        <h3 className="text-2xl font-bold text-white text-center mb-8">Acessar Plataforma</h3>

                        {authMode === 'auth0' ? (
                            <div className="space-y-6">
                                {error && (
                                    <div className="bg-red-500/10 border border-red-500/50 text-red-500 text-xs p-3 rounded text-center">
                                        {error}
                                    </div>
                                )}
                                <div className="bg-[#1a1d24] border border-gray-700 rounded-md p-4 text-sm text-gray-300 leading-relaxed">
                                    O acesso está protegido pelo Auth0 com login centralizado. Clique abaixo para continuar.
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAuth0Login}
                                    disabled={isLoading}
                                    className="w-full bg-taskdun-cyan hover:bg-cyan-400 text-black font-bold py-3.5 rounded shadow-neon-cyan transition-all transform hover:scale-[1.01] flex items-center justify-center uppercase tracking-wide text-sm mt-2 disabled:opacity-70 disabled:cursor-not-allowed"
                                >
                                    {isLoading ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : 'ENTRAR COM TASKDUN ID'}
                                </button>
                            </div>
                        ) : (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            {error && (
                                <div className="bg-red-500/10 border border-red-500/50 text-red-500 text-xs p-3 rounded text-center">
                                    {error}
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-xs text-gray-400">E-mail</label>
                                <div className="relative group">
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full bg-[#1a1d24] border border-gray-700 text-white px-4 py-3 rounded-md focus:outline-none focus:border-taskdun-cyan focus:ring-1 focus:ring-taskdun-cyan transition-all placeholder-gray-600"
                                        placeholder="seu@email.com"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-xs text-gray-400">Senha</label>
                                <div className="relative group">
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full bg-[#1a1d24] border border-gray-700 text-white px-4 py-3 rounded-md focus:outline-none focus:border-taskdun-cyan focus:ring-1 focus:ring-taskdun-cyan transition-all placeholder-gray-600 tracking-widest"
                                        placeholder="••••••••"
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="w-full bg-taskdun-cyan hover:bg-cyan-400 text-black font-bold py-3.5 rounded shadow-neon-cyan transition-all transform hover:scale-[1.01] flex items-center justify-center uppercase tracking-wide text-sm mt-4 disabled:opacity-70 disabled:cursor-not-allowed"
                            >
                                {isLoading ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : 'ENTRAR'}
                            </button>
                        </form>
                        )}

                        <div className="mt-8 text-center space-y-4">
                            <button className="text-xs text-gray-500 hover:text-white transition-colors" type="button">
                                Esqueci minha senha
                            </button>

                            <div className="pt-4 border-t border-gray-800">
                                <button
                                    onClick={onNavigateToRegister}
                                    className="text-taskdun-cyan text-xs font-bold hover:underline"
                                >
                                    Não tem conta? Crie agora
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Footer Copyright */}
                    <div className="absolute bottom-6 right-8 text-xs text-gray-500">
                        Taskdun © Todos os direitos reservados.
                    </div>

                </div>
            </div>
        </div>
    );
}
