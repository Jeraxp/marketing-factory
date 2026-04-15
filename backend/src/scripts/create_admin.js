import { registerUser } from '../services/auth.service.js';

async function createSuperAdmin() {
    console.log('🚀 Criando Super Admin...');

    // Configurações do Admin
    const adminData = {
        name: 'Taskdun CEO',
        email: 'admin@taskdun.com.br',
        password: '01051982@Sucesso',
        cpf_cnpj: '00000000000',
        company_name: 'Taskdun HQ',
        role: 'admin' // Role de Super Usuário
    };

    try {
        const result = await registerUser(adminData);

        if (result.success) {
            console.log('✅ Super Admin Criado com Sucesso!');
            console.log(`📧 Email: ${adminData.email}`);
            console.log(`🔑 Senha: ${adminData.password}`);
            console.log(`🆔 ID: ${result.user.id}`);
        } else {
            console.log('⚠️ Aviso:', result.error);
        }

    } catch (error) {
        console.error('❌ Erro Fatal:', error);
    }
}

createSuperAdmin();
