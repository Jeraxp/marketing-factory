import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';

// Configuração JWT (Em produção, usar variáveis de ambiente!)
const JWT_SECRET = process.env.JWT_SECRET || 'taskdun_secret_key_change_me_in_production_simbiose_sia_h';
const JWT_EXPIRES_IN = '24h';
const TERMS_VERSION = process.env.TASKDUN_TERMS_VERSION || '2026-02-14';
const MIN_PASSWORD_LENGTH = 8;
const AUTH_PROVIDER = String(process.env.AUTH_PROVIDER || 'local').trim().toLowerCase();
const AUTH0_ISSUER_BASE_URL = String(process.env.AUTH0_ISSUER_BASE_URL || '').trim().replace(/\/+$/, '');
const AUTH0_AUDIENCE = String(process.env.AUTH0_AUDIENCE || '').trim();
const AUTH0_CLAIMS_NAMESPACE = String(process.env.AUTH0_CLAIMS_NAMESPACE || 'https://taskdun.com.br').trim().replace(/\/+$/, '');
const AUTH0_REQUIRE_EMAIL_VERIFIED = String(process.env.AUTH0_REQUIRE_EMAIL_VERIFIED || 'false').trim().toLowerCase() === 'true';

const USERS_DIR = path.join(process.cwd(), 'data', 'users');
let auth0Jwks = null;

// Garantir que diretório existe
if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
}

/**
 * Normaliza role para evitar inconsistências (admin vs ADMIN etc.)
 */
function normalizeRole(role) {
    const raw = String(role || '').trim();
    const lower = raw.toLowerCase();

    if (!lower) return 'taskdunner';

    // aliases
    if (lower === 'superadmin') return 'admin';
    if (lower === 'taskmaster') return 'admin';
    if (lower === 'n1') return 'admin';
    if (lower === 'n2') return 'taskdunner';
    if (lower === 'n3') return 'client';

    // roles reconhecidos
    if (['admin', 'taskdunner', 'colaborador', 'client'].includes(lower)) return lower;

    // fallback seguro
    return 'taskdunner';
}

function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
}

function normalizeCpfCnpj(cpfCnpj) {
    return String(cpfCnpj || '').replace(/\D/g, '');
}

function normalizeCompanyName(companyName) {
    return String(companyName || '').trim().toLowerCase();
}

function validateCPF(cpf) {
    const cleaned = String(cpf || '').replace(/\D/g, '');
    if (cleaned.length !== 11) return false;
    if (/^(\d)\1{10}$/.test(cleaned)) return false;

    let sum = 0;
    for (let i = 0; i < 9; i += 1) {
        sum += Number(cleaned[i]) * (10 - i);
    }
    let checkDigit = (sum * 10) % 11;
    if (checkDigit === 10) checkDigit = 0;
    if (checkDigit !== Number(cleaned[9])) return false;

    sum = 0;
    for (let i = 0; i < 10; i += 1) {
        sum += Number(cleaned[i]) * (11 - i);
    }
    checkDigit = (sum * 10) % 11;
    if (checkDigit === 10) checkDigit = 0;

    return checkDigit === Number(cleaned[10]);
}

function validateCNPJ(cnpj) {
    const cleaned = String(cnpj || '').replace(/\D/g, '');
    if (cleaned.length !== 14) return false;
    if (/^(\d)\1{13}$/.test(cleaned)) return false;

    const weight1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const weight2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    let sum = 0;
    for (let i = 0; i < 12; i += 1) {
        sum += Number(cleaned[i]) * weight1[i];
    }
    let remainder = sum % 11;
    const digit1 = remainder < 2 ? 0 : 11 - remainder;
    if (digit1 !== Number(cleaned[12])) return false;

    sum = 0;
    for (let i = 0; i < 13; i += 1) {
        sum += Number(cleaned[i]) * weight2[i];
    }
    remainder = sum % 11;
    const digit2 = remainder < 2 ? 0 : 11 - remainder;

    return digit2 === Number(cleaned[13]);
}

function validateCpfCnpj(value) {
    const cleaned = normalizeCpfCnpj(value);
    if (!cleaned) return true;
    if (cleaned.length === 11) return validateCPF(cleaned);
    if (cleaned.length === 14) return validateCNPJ(cleaned);
    return false;
}

function generateLeadsWebhookToken() {
    return randomBytes(24).toString('hex');
}

export function isSuperAdmin(user) {
    return normalizeRole(user?.role) === 'admin';
}

/**
 * Salva usuário no disco
 */
function saveUser(userData) {
    const filePath = path.join(USERS_DIR, `user_${userData.id}.json`);
    fs.writeFileSync(filePath, JSON.stringify(userData, null, 2));
    return userData;
}

/**
 * Atualiza usuário por ID (persistência em arquivo)
 * @param {string} id
 * @param {Object} patch - campos a mesclar (não aceita alterar id)
 */
export function updateUserById(id, patch = {}) {
    const existing = findUserById(id);
    if (!existing) return null;

    const safePatch = { ...(patch || {}) };
    delete safePatch.id;

    const updated = {
        ...existing,
        ...safePatch,
        role: safePatch.role ? normalizeRole(safePatch.role) : existing.role,
        updated_at: new Date().toISOString()
    };

    return saveUser(updated);
}

/**
 * Busca usuário por Email
 */
export function findUserByEmail(email) {
    const normalized = normalizeEmail(email);
    const files = fs.readdirSync(USERS_DIR);
    for (const file of files) {
        if (file.endsWith('.json')) {
            const data = fs.readFileSync(path.join(USERS_DIR, file), 'utf-8');
            const user = JSON.parse(data);
            if (normalizeEmail(user.email) === normalized) {
                return user;
            }
        }
    }
    return null;
}

function findUserByCpfCnpj(cpfCnpj) {
    const normalized = normalizeCpfCnpj(cpfCnpj);
    if (!normalized) return null;

    const files = fs.readdirSync(USERS_DIR);
    for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const data = fs.readFileSync(path.join(USERS_DIR, file), 'utf-8');
        const user = JSON.parse(data);
        if (normalizeCpfCnpj(user.cpf_cnpj) === normalized) {
            return user;
        }
    }
    return null;
}

function shouldTryLocalToken() {
    return AUTH_PROVIDER === 'local' || AUTH_PROVIDER === 'hybrid';
}

function shouldTryAuth0Token() {
    return AUTH_PROVIDER === 'auth0' || AUTH_PROVIDER === 'hybrid';
}

function getAuth0Issuer() {
    if (!AUTH0_ISSUER_BASE_URL) return null;
    return `${AUTH0_ISSUER_BASE_URL}/`;
}

function getAuth0Jwks() {
    const issuer = getAuth0Issuer();
    if (!issuer) return null;
    if (!auth0Jwks) {
        auth0Jwks = createRemoteJWKSet(new URL(`${issuer}.well-known/jwks.json`));
    }
    return auth0Jwks;
}

function extractRoleFromAuth0Payload(payload) {
    const directRole = payload?.[`${AUTH0_CLAIMS_NAMESPACE}/role`];
    if (typeof directRole === 'string' && directRole.trim()) {
        return normalizeRole(directRole);
    }

    const roleList = payload?.[`${AUTH0_CLAIMS_NAMESPACE}/roles`];
    if (Array.isArray(roleList) && roleList.length > 0) {
        return normalizeRole(roleList[0]);
    }

    if (typeof payload?.role === 'string' && payload.role.trim()) {
        return normalizeRole(payload.role);
    }

    return 'taskdunner';
}

function mapAuth0PayloadToUserClaims(payload) {
    const normalizedEmail = normalizeEmail(payload?.email || payload?.[`${AUTH0_CLAIMS_NAMESPACE}/email`] || '');
    const localUser = normalizedEmail ? findUserByEmail(normalizedEmail) : null;

    if (localUser) {
        return {
            id: localUser.id,
            email: localUser.email,
            role: normalizeRole(localUser.role),
            company_name: localUser.company_name || null,
            auth_provider: 'auth0',
            sub: payload?.sub || null,
            name: payload?.name || localUser.name || null
        };
    }

    return {
        id: String(payload?.sub || ''),
        email: normalizedEmail || null,
        role: extractRoleFromAuth0Payload(payload),
        company_name: payload?.[`${AUTH0_CLAIMS_NAMESPACE}/company_name`] || null,
        auth_provider: 'auth0',
        sub: payload?.sub || null,
        name: payload?.name || null
    };
}

function verifyLocalToken(token) {
    return new Promise((resolve, reject) => {
        jwt.verify(token, JWT_SECRET, (err, user) => {
            if (err) return reject(err);
            resolve({ ...user, auth_provider: 'local' });
        });
    });
}

async function verifyAuth0Token(token) {
    const issuer = getAuth0Issuer();
    const jwks = getAuth0Jwks();

    if (!issuer || !jwks || !AUTH0_AUDIENCE) {
        throw new Error('Auth0 não configurado no backend');
    }

    const { payload } = await jwtVerify(token, jwks, {
        issuer,
        audience: AUTH0_AUDIENCE
    });

    if (AUTH0_REQUIRE_EMAIL_VERIFIED) {
        const hasEmail = typeof payload?.email === 'string' && payload.email.trim().length > 0;
        if (hasEmail && payload?.email_verified !== true) {
            const error = new Error('auth0_email_not_verified');
            error.code = 'AUTH0_EMAIL_NOT_VERIFIED';
            throw error;
        }
    }

    return mapAuth0PayloadToUserClaims(payload);
}

function listUsersRaw() {
    try {
        const files = fs.readdirSync(USERS_DIR);
        const users = [];
        for (const file of files) {
            if (!file.endsWith('.json')) continue;
            const data = fs.readFileSync(path.join(USERS_DIR, file), 'utf-8');
            users.push(JSON.parse(data));
        }
        return users;
    } catch (error) {
        console.error('Erro ao listar usuários (raw):', error);
        return [];
    }
}

export function issueTokenForUser(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: normalizeRole(user.role),
            company_name: user.company_name || null
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

/**
 * Busca usuário por ID
 */
export function findUserById(id) {
    const filePath = path.join(USERS_DIR, `user_${id}.json`);
    if (fs.existsSync(filePath)) {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    }
    return null;
}

/**
 * Lista todos os usuários
 */
export function listUsers() {
    return listUsersRaw().map((user) => {
        const { password, leads_webhook_token, ...userSafe } = user;
        return userSafe;
    });
}

export function findTaskdunnerByCompanyName(companyName) {
    const wanted = normalizeCompanyName(companyName);
    if (!wanted) return null;

    const users = listUsersRaw();
    return users.find((u) =>
        normalizeRole(u?.role) === 'taskdunner' &&
        normalizeCompanyName(u?.company_name) === wanted
    ) || null;
}

export function findUserByLeadsWebhookToken(token) {
    const wanted = String(token || '').trim();
    if (!wanted) return null;

    const users = listUsersRaw();
    return users.find((u) => String(u?.leads_webhook_token || '').trim() === wanted) || null;
}

export function ensureLeadsWebhookTokenForUser(userId) {
    const existing = findUserById(userId);
    if (!existing) return { success: false, error: 'Usuário não encontrado' };

    if (normalizeRole(existing.role) !== 'taskdunner') {
        return { success: false, error: 'Token de leads disponível apenas para taskdunner' };
    }

    if (existing.leads_webhook_token) {
        return { success: true, token: existing.leads_webhook_token, user: existing };
    }

    const token = generateLeadsWebhookToken();
    const updated = updateUserById(userId, { leads_webhook_token: token });
    if (!updated) return { success: false, error: 'Falha ao persistir token de leads' };

    return { success: true, token, user: updated };
}

/**
 * Registro de Usuário (N2 - Taskdunner)
 */
export async function registerUser({
    name,
    email,
    password,
    cpf_cnpj,
    company_name,
    phone,
    role = 'taskdunner',
    terms_accepted = false,
    terms_version = TERMS_VERSION,
    terms_accepted_ip = null,
    terms_accepted_user_agent = null
}) {
    const normalizedEmail = normalizeEmail(email);
    const normalizedCpfCnpj = normalizeCpfCnpj(cpf_cnpj);
    const normalizedRole = normalizeRole(role);
    const safeName = String(name || '').trim();
    const safeCompanyName = String(company_name || '').trim();
    const safePhone = phone ? String(phone).trim() : null;
    const safePassword = String(password || '');
    const termsAccepted = terms_accepted === true;
    const termsVersion = String(terms_version || '').trim() || TERMS_VERSION;
    const termsAcceptedIp = terms_accepted_ip ? String(terms_accepted_ip).trim() : null;
    const termsAcceptedUserAgent = terms_accepted_user_agent ? String(terms_accepted_user_agent).trim() : null;

    if (!safeName || !safeCompanyName || !normalizedEmail) {
        return { success: false, error: 'Campos obrigatórios inválidos' };
    }
    if (safePassword.length < MIN_PASSWORD_LENGTH) {
        return { success: false, error: `Senha deve ter no mínimo ${MIN_PASSWORD_LENGTH} caracteres` };
    }
    if (normalizedCpfCnpj && !validateCpfCnpj(normalizedCpfCnpj)) {
        return { success: false, error: 'CPF/CNPJ inválido' };
    }

    // 1. Validar duplicidade
    if (findUserByEmail(normalizedEmail)) {
        return { success: false, error: 'Email já cadastrado' };
    }
    if (normalizedCpfCnpj && findUserByCpfCnpj(normalizedCpfCnpj)) {
        return { success: false, error: 'CPF/CNPJ já cadastrado' };
    }

    // 2. Hash da senha
    const hashedPassword = await bcrypt.hash(safePassword, 10);

    // 3. Criar objeto do usuário
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const newUser = {
        id: userId,
        role: normalizedRole, // admin, taskdunner, colaborador, client
        email: normalizedEmail,
        password: hashedPassword, // Nunca retornar isso
        name: safeName,
        cpf_cnpj: normalizedCpfCnpj || null,
        phone: safePhone,
        company_name: safeCompanyName, // Nome da agência/negócio
        leads_webhook_token: normalizedRole === 'taskdunner' ? generateLeadsWebhookToken() : null,
        terms_accepted: termsAccepted,
        terms_version: termsAccepted ? termsVersion : null,
        terms_accepted_at: termsAccepted ? new Date().toISOString() : null,
        terms_accepted_ip: termsAccepted ? termsAcceptedIp : null,
        terms_accepted_user_agent: termsAccepted ? termsAcceptedUserAgent : null,
        plan: 'FREE', // Padrão
        task_coins: 0,
        clients_limit: 3,
        tasktalk_enabled: false,
        tasktalk_status: 'none',
        tasktalk_account_id: null,
        tasktalk_notes: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };

    // 4. Salvar
    saveUser(newUser);

    // 5. Retornar sem senha
    const { password: _, leads_webhook_token: __, ...userWithoutPassword } = newUser;
    return { success: true, user: userWithoutPassword };
}

/**
 * Login de Usuário
 */
export async function loginUser(email, password) {
    const normalizedEmail = normalizeEmail(email);

    // 1. Buscar usuário
    const user = findUserByEmail(normalizedEmail);
    if (!user) {
        return { success: false, error: 'Credenciais inválidas' };
    }

    // 2. Verificar senha
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        return { success: false, error: 'Credenciais inválidas' };
    }

    // 3. Gerar Token
    const token = issueTokenForUser(user);

    // 4. Retornar dados
    const { password: _, leads_webhook_token: __, ...userWithoutPassword } = user;
    return { success: true, user: userWithoutPassword, token };
}

/**
 * Cria Acesso para Cliente Final (N3)
 * Chamado pelo N2 (Agência)
 */
export async function createClientAccess(ownerId, { clientId, clientName, email, password }) {
    const normalizedEmail = normalizeEmail(email);

    // 1. Validar duplicidade de email
    if (findUserByEmail(normalizedEmail)) {
        return { success: false, error: 'Este email já possui acesso ao Taskdun.' };
    }

    // 2. Hash senha
    const hashedPassword = await bcrypt.hash(password, 10);

    // 3. Criar usuário N3
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const newClientUser = {
        id: userId,
        role: 'client', // N3
        email: normalizedEmail,
        password: hashedPassword,
        name: clientName,
        owner_id: ownerId, // N2 que criou
        client_id: clientId, // Vinculo com o card do cliente
        created_at: new Date().toISOString()
    };

    saveUser(newClientUser);

    return { success: true, message: 'Acesso criado com sucesso' };
}

function generateTemporaryPassword(length = 12) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*';
    let out = '';
    for (let i = 0; i < length; i++) {
        out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
}

/**
 * Atualiza dados de usuário via painel N1 (Super Admin)
 */
export function adminUpdateUser(userId, patch = {}) {
    const existing = findUserById(userId);
    if (!existing) return { success: false, error: 'Usuário não encontrado' };

    const nextEmail = patch.email !== undefined ? normalizeEmail(patch.email) : existing.email;
    const nextCpfCnpj = patch.cpf_cnpj !== undefined ? normalizeCpfCnpj(patch.cpf_cnpj) : normalizeCpfCnpj(existing.cpf_cnpj);

    // Validar email duplicado
    if (nextEmail) {
        const emailOwner = findUserByEmail(nextEmail);
        if (emailOwner && emailOwner.id !== existing.id) {
            return { success: false, error: 'Email já cadastrado por outro usuário' };
        }
    }

    // Validar CPF/CNPJ duplicado
    if (nextCpfCnpj) {
        const docOwner = findUserByCpfCnpj(nextCpfCnpj);
        if (docOwner && docOwner.id !== existing.id) {
            return { success: false, error: 'CPF/CNPJ já cadastrado por outro usuário' };
        }
    }

    const updated = updateUserById(userId, {
        name: patch.name !== undefined ? patch.name : existing.name,
        email: nextEmail,
        phone: patch.phone !== undefined ? patch.phone : existing.phone,
        company_name: patch.company_name !== undefined ? patch.company_name : existing.company_name,
        cpf_cnpj: nextCpfCnpj || null
    });

    if (!updated) return { success: false, error: 'Falha ao atualizar usuário' };

    const { password: _, leads_webhook_token: __, ...safe } = updated;
    return { success: true, user: safe };
}

/**
 * Reset de senha por N1 (Super Admin)
 */
export async function adminResetUserPassword(userId, newPassword = null) {
    const existing = findUserById(userId);
    if (!existing) return { success: false, error: 'Usuário não encontrado' };

    const temporaryPassword = String(newPassword || '').trim() || generateTemporaryPassword(12);
    const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
    const updated = updateUserById(userId, { password: hashedPassword });
    if (!updated) return { success: false, error: 'Falha ao resetar senha' };

    return {
        success: true,
        userId,
        temporaryPassword
    };
}

/**
 * Exclusão de usuário por N1 (Super Admin).
 * Mantém backup em data/users/deleted para recuperação manual.
 */
export function adminDeleteUser(userId, requesterId) {
    const existing = findUserById(userId);
    if (!existing) return { success: false, error: 'Usuário não encontrado' };

    if (String(existing.id) === String(requesterId)) {
        return { success: false, error: 'Você não pode excluir o próprio usuário' };
    }

    const allUsers = listUsersRaw();
    const adminCount = allUsers.filter((u) => normalizeRole(u?.role) === 'admin').length;
    if (normalizeRole(existing.role) === 'admin' && adminCount <= 1) {
        return { success: false, error: 'Não é permitido excluir o último usuário admin' };
    }

    const filePath = path.join(USERS_DIR, `user_${existing.id}.json`);
    if (!fs.existsSync(filePath)) {
        return { success: false, error: 'Usuário não encontrado' };
    }

    const deletedDir = path.join(USERS_DIR, 'deleted');
    if (!fs.existsSync(deletedDir)) {
        fs.mkdirSync(deletedDir, { recursive: true });
    }

    const deletedRecord = {
        ...existing,
        deleted_at: new Date().toISOString(),
        deleted_by: requesterId
    };
    const backupPath = path.join(deletedDir, `user_${existing.id}_${Date.now()}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(deletedRecord, null, 2));

    fs.unlinkSync(filePath);

    return {
        success: true,
        userId: existing.id
    };
}

/**
 * Atualiza o próprio perfil (Taskdunner/N2).
 * Regras:
 * - NÃO permite alterar CPF/CNPJ por este fluxo.
 * - Permite alterar senha (exige senha atual).
 */
export async function updateOwnProfile(userId, patch = {}) {
    const existing = findUserById(userId);
    if (!existing) return { success: false, error: 'Usuário não encontrado' };

    const nextName = patch.name !== undefined ? String(patch.name || '').trim() : String(existing.name || '').trim();
    const nextEmail = patch.email !== undefined ? normalizeEmail(patch.email) : normalizeEmail(existing.email);
    const nextPhone = patch.phone !== undefined ? (String(patch.phone || '').trim() || null) : (existing.phone || null);
    const nextCompanyName = patch.company_name !== undefined
        ? String(patch.company_name || '').trim()
        : String(existing.company_name || '').trim();

    if (!nextName || !nextEmail || !nextCompanyName) {
        return { success: false, error: 'Campos obrigatórios: name, email e company_name' };
    }

    // Validar email duplicado
    const emailOwner = findUserByEmail(nextEmail);
    if (emailOwner && emailOwner.id !== existing.id) {
        return { success: false, error: 'Email já cadastrado por outro usuário' };
    }

    const nextPatch = {
        name: nextName,
        email: nextEmail,
        phone: nextPhone,
        company_name: nextCompanyName
    };

    // Troca de senha opcional com validação da senha atual
    const wantsChangePassword = patch.new_password !== undefined && String(patch.new_password || '').trim() !== '';
    if (wantsChangePassword) {
        const currentPassword = String(patch.current_password || '');
        const newPassword = String(patch.new_password || '').trim();

        if (!currentPassword) {
            return { success: false, error: 'Senha atual é obrigatória para alterar senha' };
        }

        const isCurrentValid = await bcrypt.compare(currentPassword, existing.password || '');
        if (!isCurrentValid) {
            return { success: false, error: 'Senha atual inválida' };
        }

        if (newPassword.length < 8) {
            return { success: false, error: 'Nova senha deve ter ao menos 8 caracteres' };
        }

        nextPatch.password = await bcrypt.hash(newPassword, 10);
    }

    const updated = updateUserById(userId, nextPatch);
    if (!updated) return { success: false, error: 'Falha ao atualizar perfil' };

    const { password: _, leads_webhook_token: __, ...safe } = updated;
    return { success: true, user: safe };
}

/**
 * Middleware para Validar Token
 */
export async function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({ success: false, error: 'Acesso negado: Token não fornecido' });
    }

    const errors = [];

    if (shouldTryLocalToken()) {
        try {
            req.user = await verifyLocalToken(token);
            return next();
        } catch (error) {
            errors.push(`local:${error?.message || 'invalid'}`);
        }
    }

    if (shouldTryAuth0Token()) {
        try {
            req.user = await verifyAuth0Token(token);
            return next();
        } catch (error) {
            if (error?.code === 'AUTH0_EMAIL_NOT_VERIFIED') {
                return res.status(403).json({
                    success: false,
                    error: 'Acesso negado: email não verificado no Auth0',
                    code: 'AUTH0_EMAIL_NOT_VERIFIED'
                });
            }
            errors.push(`auth0:${error?.message || 'invalid'}`);
        }
    }

    const isProduction = process.env.NODE_ENV === 'production';
    return res.status(403).json({
        success: false,
        error: 'Acesso negado: Token inválido',
        ...(isProduction ? {} : { details: errors, auth_provider_mode: AUTH_PROVIDER })
    });
}
