/**
 * Adiciona Task Coins manualmente para testes locais.
 * 
 * Uso: node scripts/add-tc.js [amount] [email]
 *   - amount default: 200
 *   - email default: admin@taskdun.com.br
 * 
 * Exemplo: node scripts/add-tc.js
 * Exemplo: node scripts/add-tc.js 500 jeronimo@taskdun.com.br
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USERS_DIR = path.join(__dirname, '..', 'data', 'users');

const amount = parseInt(process.argv[2] || '200', 10);
const targetEmail = (process.argv[3] || 'admin@taskdun.com.br').toLowerCase();

// Encontrar usuário pelo email
const files = fs.readdirSync(USERS_DIR).filter(f => f.endsWith('.json'));
let found = null;
let foundFile = null;

for (const f of files) {
    const data = JSON.parse(fs.readFileSync(path.join(USERS_DIR, f), 'utf-8'));
    if (data.email?.toLowerCase() === targetEmail) {
        found = data;
        foundFile = path.join(USERS_DIR, f);
        break;
    }
}

if (!found) {
    console.error(`❌ Usuário com email "${targetEmail}" não encontrado.`);
    console.log(`   Usuários disponíveis:`);
    files.forEach(f => {
        const data = JSON.parse(fs.readFileSync(path.join(USERS_DIR, f), 'utf-8'));
        console.log(`   - ${data.email} (${data.name}) | TCs: ${data.task_coins || 0}`);
    });
    process.exit(1);
}

const before = Number(found.task_coins || 0);
const after = before + amount;

found.task_coins = after;
fs.writeFileSync(foundFile, JSON.stringify(found, null, 2));

console.log(`\n💰 Task Coins creditadas com sucesso!`);
console.log(`   Usuário: ${found.name} (${found.email})`);
console.log(`   Saldo ANTES: ${before} TC`);
console.log(`   Creditado:   +${amount} TC`);
console.log(`   Saldo DEPOIS: ${after} TC`);
console.log(`   P.E.N.S.E.s disponíveis: ${Math.floor(after / 100)}`);
