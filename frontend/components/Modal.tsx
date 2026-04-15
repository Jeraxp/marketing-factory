import React from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, maxWidth = 'max-w-4xl' }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className={`bg-taskdun-darker border border-gray-700 w-full ${maxWidth} rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}>
        <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-taskdun-dark">
          <h2 className="text-xl font-modular text-white tracking-wide">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white hover:bg-red-500/20 p-2 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-0">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Modal;