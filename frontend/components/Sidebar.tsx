import { MessageSquare, Clock, Settings, LogOut, Sparkles, MousePointer2, Coins, FileText, Megaphone } from 'lucide-react';
import { Page } from '../types';
import { useAuth } from '../context/AuthContext';
import logoHorizontal from '../assets/logo-horizontal.svg';

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  onLogout: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentPage, onNavigate, onLogout }) => {
  const { user } = useAuth();

  const role = String(user?.role || '').toLowerCase();
  const isArquiteto = role === 'admin';
  const isTaskdunner = role === 'taskdunner';
  const canAccessTaskSales = isArquiteto || isTaskdunner;

  const menuItems = [
    { id: 'clients', label: 'Campanhas', icon: Megaphone },
    { id: 'checkout', label: 'Task Coins', icon: Coins },
    { id: 'tasktalk', label: 'Task Talk', icon: MessageSquare },
    { id: 'taskdigital', label: 'Task Digital', icon: MousePointer2 },
    ...(canAccessTaskSales ? [{ id: 'tasksales', label: 'Task Sales', icon: FileText }] : []),
    ...(isTaskdunner ? [{ id: 'settings', label: 'Configurações', icon: Settings }] : []),
    ...(isArquiteto ? [{ id: 'team', label: 'Time (Taskdun)', icon: Clock }] : []),
    ...(isArquiteto ? [{ id: 'admin', label: 'Painel Arquiteto', icon: Settings }] : []),
  ];

  return (
    <aside className="w-64 h-dvh bg-taskdun-darker border-r border-gray-800 flex flex-col fixed left-0 top-0 z-50 overflow-y-auto overscroll-contain">
      {/* Logo Area */}
      <div className="p-4 flex flex-col items-center justify-center border-b border-gray-800 shrink-0">
        <img src={logoHorizontal} alt="Taskdun Logo" className="h-9 w-auto drop-shadow-[0_0_10px_rgba(3,191,254,0.3)]" />
      </div>

      {/* Navigation */}
      <nav className="flex-1 min-h-0 px-3 py-4 space-y-1.5 pb-32">
        {menuItems.map((item) => {
          const isActive = currentPage === item.id || (item.id === 'clients' && currentPage === 'taskmedia');
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id as Page)}
              className={`w-full flex items-center space-x-3 px-3 py-2 rounded-md transition-all duration-300 group text-sm
                ${isActive
                  ? 'bg-gradient-to-r from-taskdun-cyan/20 to-transparent border-l-4 border-taskdun-cyan text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
            >
              <item.icon className={`w-4 h-4 ${isActive ? 'text-taskdun-cyan' : 'group-hover:text-taskdun-cyan'}`} />
              <span className="font-sans font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Footer Actions */}
      <div className="sticky bottom-0 p-3 border-t border-gray-800 space-y-2 bg-taskdun-darker/95 backdrop-blur-sm">

        {/* User Profile */}
        {user && (
          <div className="mb-3 p-2.5 bg-white/5 rounded-lg border border-gray-800/50 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center text-white font-bold text-sm shadow-inner">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-white truncate">{user.name}</p>
              <p className="text-[11px] text-gray-400 truncate">
                {isArquiteto ? 'Arquiteto (Taskdun)' : (user.company_name || 'Taskdunner')}
              </p>
            </div>
          </div>
        )}

        {/* Taila Call to Action */}
        <div className="flex flex-col items-center mb-3">
          <span className="text-[11px] text-gray-400 mb-1 font-light">Precisa de ajuda?</span>
          <button
            onClick={() => onNavigate(isTaskdunner ? 'support' : 'taila')}
            className="w-full py-2.5 px-2 bg-gradient-to-r from-taskdun-cyan to-blue-500 hover:to-blue-400 text-black font-bold font-modular tracking-wide rounded shadow-neon-cyan transition-all flex items-center justify-center space-x-2 relative overflow-hidden group"
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
            <Sparkles className="w-4 h-4 relative z-10" />
            <span className="relative z-10">ACIONE O SUPORTE</span>
          </button>
        </div>

        <button
          onClick={onLogout}
          className="w-full py-2 px-3 text-gray-500 hover:text-white hover:bg-white/5 rounded flex items-center justify-center space-x-2 transition-colors mt-1 text-sm"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair do Sistema</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
