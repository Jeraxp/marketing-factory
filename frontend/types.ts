export type Page = 'login' | 'register' | 'clients' | 'chat' | 'taskmedia' | 'tasktalk' | 'taskdigital' | 'team' | 'admin' | 'tasksales' | 'checkout' | 'taila' | 'settings' | 'support';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  company_name?: string;
  cpf_cnpj?: string;
  phone?: string;
  task_coins: number;
  plan: string;
  avatar?: string;
  tasktalk_enabled?: boolean;
  tasktalk_status?: 'none' | 'requested' | 'pending' | 'active' | 'blocked';
  tasktalk_account_id?: string | null;
  tasktalk_notes?: string | null;
}

export interface Client {
  id: string;
  name: string;
  manager: string;
  phone: string;
  startDate: string;
  statusPENSE: 'Rascunho' | 'Revisão' | 'Aprovada' | 'Lançada' | 'Pronto' | 'Em Andamento' | 'Pendente';
  onboardingStatus: 'Agendado' | 'Concluído' | 'Pendente';
  plan: string;
  created_at?: string;
  updated_at?: string;
  has_task_mapping?: boolean;
  has_pense?: boolean;
  has_tvid?: boolean;
  has_chatbot?: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  taskname: string;
  email: string;
  phone: string;
  type: 'Master' | 'User' | 'Agent';
}

export interface Metric {
  label: string;
  value: number;
  color: 'cyan' | 'orange' | 'white';
}
