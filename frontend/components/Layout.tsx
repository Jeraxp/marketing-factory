import React from 'react';
import Sidebar from './Sidebar';
import { Page } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  currentPage: Page;
  onNavigate: (page: Page) => void;
  onLogout: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, currentPage, onNavigate, onLogout }) => {
  return (
    <div className="flex min-h-screen bg-taskdun-dark font-sans text-white">
      <Sidebar currentPage={currentPage} onNavigate={onNavigate} onLogout={onLogout} />
      <main className="flex-1 ml-64 min-h-screen relative overflow-x-hidden">
        {/* Subtle background grid pattern for tech feel */}
        <div className="absolute inset-0 z-0 pointer-events-none opacity-5" 
            style={{ 
                backgroundImage: 'linear-gradient(#03bffe 1px, transparent 1px), linear-gradient(90deg, #03bffe 1px, transparent 1px)', 
                backgroundSize: '40px 40px' 
            }}>
        </div>
        <div className="relative z-10 h-full">
            {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;