import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EMAIL = String(process.env.RESET_USER_EMAIL || 'admin@taskdun.com.br').trim().toLowerCase();
const PASSWORD = String(process.env.RESET_USER_PASSWORD || '01051982@Sucesso');
const BACKEND_BASE_URL = String(process.env.RESET_BACKEND_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
const USERS_DIR = path.join(__dirname, 'data', 'users');

console.log('=== RESET DE SENHA ADMIN ===');
console.log('Email alvo:', EMAIL);
console.log('Diretorio de usuarios:', USERS_DIR);

// 1. Encontrar o usuario
const files = fs.readdirSync(USERS_DIR);
let targetFile = null;
let userData = null;

for (const file of files) {
    if (!file.endsWith('.json')) continue;
    const filePath = path.join(USERS_DIR, file);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    if (data.email === EMAIL) {
        targetFile = filePath;
        userData = data;
        console.log('Usuario encontrado:', file);
        console.log('  ID:', data.id);
        console.log('  Email:', data.email);
        console.log('  Role:', data.role);
        break;
    }
}

if (!userData) {
    console.error('ERRO: Usuario', EMAIL, 'nao encontrado em', USERS_DIR);
    process.exit(1);
}

// 2. Gerar nova hash
console.log('\nGerando hash para:', PASSWORD);
const hash = await bcrypt.hash(PASSWORD, 10);
console.log('Hash gerado:', hash.substring(0, 20) + '...');

// 3. Verificar hash
const check = await bcrypt.compare(PASSWORD, hash);
console.log('Verificacao bcrypt.compare:', check ? 'OK' : 'FALHOU');

if (!check) {
    console.error('ERRO CRITICO: bcrypt.compare falhou!');
    process.exit(1);
}

// 4. Salvar
userData.password = hash;
userData.updated_at = new Date().toISOString();
fs.writeFileSync(targetFile, JSON.stringify(userData, null, 2));
console.log('Arquivo salvo:', targetFile);

// 5. Reler e confirmar
const saved = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
const recheck = await bcrypt.compare(PASSWORD, saved.password);
console.log('Re-leitura do arquivo + compare:', recheck ? 'OK' : 'FALHOU');

// 6. Testar login via endpoint
console.log('\n=== TESTANDO LOGIN NO ENDPOINT ===');
try {
    const res = await fetch(`${BACKEND_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: EMAIL, password: PASSWORD })
    });
    const data = await res.json();
    console.log('Status HTTP:', res.status);
    console.log('Resposta:', JSON.stringify(data, null, 2).substring(0, 500));
    
    if (data.success) {
        console.log('\n✅ LOGIN FUNCIONANDO! Token gerado com sucesso.');
    } else {
        console.log('\n❌ LOGIN FALHOU:', data.error);
        console.log('\nDEBUG: Verificando se o backend le o mesmo arquivo...');
        console.log('CWD do script:', process.cwd());
        console.log('Arquivo atualizado:', targetFile);
        console.log('Hash no arquivo:', saved.password.substring(0, 20) + '...');
    }
} catch (e) {
    console.log('Erro ao conectar no backend:', e.message);
    console.log(`O backend esta rodando em ${BACKEND_BASE_URL}?`);
}

console.log('\n=== FIM ===');
