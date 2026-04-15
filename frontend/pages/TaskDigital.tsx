import React, { useState } from 'react';
import { BarChart, Construction, MousePointer2, Share2, ArrowRight } from 'lucide-react';
import Modal from '../components/Modal';

const TaskDigital: React.FC = () => {
  const [isDevModalOpen, setIsDevModalOpen] = useState(false);
  const [devModuleName, setDevModuleName] = useState('');

  const handleOpenDev = (moduleName: string) => {
    setDevModuleName(moduleName);
    setIsDevModalOpen(true);
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 p-10 relative overflow-hidden">
      {/* Background Effects */}
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-red-900/10 via-gray-900 to-black pointer-events-none"></div>

      <h2 className="text-4xl font-modular text-white mb-2 z-10">TASK DIGITAL</h2>
      <p className="text-gray-400 max-w-lg mb-12 text-center z-10">
        Arsenal de alta performance para dominação digital. (Prévia — em desenvolvimento)
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 z-10 w-full max-w-5xl">
        <button
          onClick={() => handleOpenDev('TASK SOCIAL MEDIA')}
          className="group bg-gray-800/50 border border-gray-700 hover:border-white p-8 rounded-xl flex flex-col items-center text-center transition-all duration-300 hover:bg-gray-800 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)] hover:-translate-y-2"
          title="Task Social Media (em breve)"
        >
          <Share2 className="w-16 h-16 text-gray-500 group-hover:text-white mb-6 transition-colors" />
          <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-wider">Task Social Media</h3>
          <p className="text-sm text-gray-500 group-hover:text-gray-300">
            Agendamento e gestão de posts em todas as redes.
          </p>
        </button>

        <button
          onClick={() => handleOpenDev('TASK TRAFFIC ANALYST')}
          className="group bg-gray-800/50 border border-gray-700 hover:border-white p-8 rounded-xl flex flex-col items-center text-center transition-all duration-300 hover:bg-gray-800 hover:shadow-[0_0_30px_rgba(255,255,255,0.1)] hover:-translate-y-2"
          title="Task Traffic Analyst (em breve)"
        >
          <BarChart className="w-16 h-16 text-gray-500 group-hover:text-white mb-6 transition-colors" />
          <h3 className="text-xl font-bold text-white mb-2 uppercase tracking-wider">Task Traffic Analyst</h3>
          <p className="text-sm text-gray-500 group-hover:text-gray-300">
            Otimização de tráfego pago com inteligência preditiva.
          </p>
        </button>
      </div>

      {isDevModalOpen && (
        <Modal
          isOpen={isDevModalOpen}
          onClose={() => setIsDevModalOpen(false)}
          title="Em desenvolvimento"
          maxWidth="max-w-md"
        >
          <div className="p-8 bg-taskdun-darker text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-grid-pattern opacity-10 pointer-events-none"></div>

            <div className="w-20 h-20 bg-taskdun-orange/20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-neon-orange relative">
              <Construction className="w-10 h-10 text-taskdun-orange" />
              <div className="absolute inset-0 border-2 border-taskdun-orange rounded-full animate-ping opacity-20"></div>
            </div>

            <h2 className="text-2xl font-modular text-white uppercase tracking-widest mb-2">EM FORJA</h2>
            <p className="text-gray-400 text-sm mb-6">
              O módulo <span className="text-taskdun-cyan font-bold">{devModuleName}</span> está sendo forjado.
            </p>

            <div className="w-full bg-gray-800 rounded-full h-2 mb-2 overflow-hidden">
              <div className="bg-taskdun-cyan h-2 rounded-full w-2/3 shadow-[0_0_10px_#03bffe]"></div>
            </div>
            <div className="w-full flex justify-between text-[10px] text-gray-500 mb-8 font-mono">
              <span>COMPILANDO...</span>
              <span>65%</span>
            </div>

            <div className="flex items-center justify-center gap-2 text-[10px] text-gray-500 mb-8">
              <MousePointer2 className="w-4 h-4" />
              <span>Prévia para antecipação (MVP)</span>
            </div>

            <button
              onClick={() => setIsDevModalOpen(false)}
              className="bg-white hover:bg-gray-200 text-black font-bold py-3 px-8 rounded-full flex items-center justify-center gap-2 transition-transform hover:scale-105 w-full"
              title="Fechar"
            >
              ENTENDIDO <ArrowRight size={16} />
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default TaskDigital;

