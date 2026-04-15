import React, { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Clients from './pages/Clients';
import Taskmedia from './pages/Taskmedia';
import Team from './pages/Team';
import Admin from './pages/Admin';
import TaskTalk from './pages/TaskTalk';
import TaskCoins from './pages/TaskCoins';
import Taila from './pages/Taila';
import Chat from './pages/Chat';
import TaskDigital from './pages/TaskDigital';
import Settings from './pages/Settings';
import Support from './pages/Support';
import { Page } from './types';
import { useAuth } from './context/AuthContext';
import { Loader2 } from 'lucide-react';

function normalizeRole(role: string | undefined | null) {
  return String(role || '').toLowerCase();
}

const App: React.FC = () => {
  const { user, isLoading, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('clients');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  // Auth pages state
  const [isRegistering, setIsRegistering] = useState(false);

  useEffect(() => {
    if (user) {
      const role = normalizeRole(user.role);
      if (role === 'client' && (user as any).client_id) {
        // N3: Redireciona direto para Taskmedia
        setCurrentPage('taskmedia');
        setSelectedClientId((user as any).client_id);
      } else {
        // N1/N2/Admin: Vai para Campanhas
        setCurrentPage('clients');
      }
    }
  }, [user]);

  const handleNavigate = (page: Page, clientId?: string) => {
    setCurrentPage(page);
    if (clientId) {
      setSelectedClientId(clientId);
    }
  };

  const renderPage = () => {
    const role = normalizeRole(user?.role);
    const isArquiteto = role === 'admin';
    const isTaskdunner = role === 'taskdunner';
    switch (currentPage) {
      case 'clients':
        return <Clients onNavigate={(page, id) => handleNavigate(page, id)} />;
      case 'chat':
        return <Chat onNavigate={(page, id) => handleNavigate(page as Page, id)} />;
      case 'team':
        return isArquiteto ? <Team /> : <Clients onNavigate={(page, id) => handleNavigate(page, id)} />;
      case 'admin':
        return isArquiteto ? <Admin onNavigate={(page, id) => handleNavigate(page, id)} /> : <Clients onNavigate={(page, id) => handleNavigate(page, id)} />;
      case 'tasksales':
        return (isArquiteto || isTaskdunner)
          ? <Admin onNavigate={(page, id) => handleNavigate(page, id)} initialView="leads" />
          : <Clients onNavigate={(page, id) => handleNavigate(page, id)} />;
      case 'tasktalk':
        return <TaskTalk />;
      case 'taskdigital':
        return <TaskDigital />;
      case 'taila':
        return <Taila />;
      case 'checkout':
        return <TaskCoins />;
      case 'settings':
        return <Settings />;
      case 'support':
        return <Support />;
      default:
        return <Clients onNavigate={(page, id) => handleNavigate(page, id)} />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-taskdun-cyan animate-spin" />
      </div>
    );
  }

  if (!user) {
    if (isRegistering) {
      return <Register onNavigateToLogin={() => setIsRegistering(false)} />;
    }
    return <Login onNavigateToRegister={() => setIsRegistering(true)} />;
  }

  // Pure Cinema Mode: Taskmedia renders full screen without Sidebar
  if (currentPage === 'taskmedia') {
    return <Taskmedia onBack={() => setCurrentPage('clients')} selectedClientId={selectedClientId} />;
  }

  return (
    <Layout currentPage={currentPage} onNavigate={setCurrentPage} onLogout={logout}>
      {renderPage()}
    </Layout>
  );
};

export default App;
