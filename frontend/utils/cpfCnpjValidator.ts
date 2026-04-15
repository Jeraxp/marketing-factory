/**
 * Validação de CPF e CNPJ (Algoritmo Brasileiro - Módulo 11)
 */

/**
 * Valida CPF (11 dígitos)
 */
export function validateCPF(cpf: string): boolean {
    const cleaned = cpf.replace(/\D/g, '');

    if (cleaned.length !== 11) return false;

    // Rejeita CPFs com todos os dígitos iguais (ex: 111.111.111-11)
    if (/^(\d)\1+$/.test(cleaned)) return false;

    // Calcula primeiro dígito verificador
    let sum = 0;
    for (let i = 0; i < 9; i++) {
        sum += parseInt(cleaned[i]) * (10 - i);
    }
    let remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cleaned[9])) return false;

    // Calcula segundo dígito verificador
    sum = 0;
    for (let i = 0; i < 10; i++) {
        sum += parseInt(cleaned[i]) * (11 - i);
    }
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cleaned[10])) return false;

    return true;
}

/**
 * Valida CNPJ (14 dígitos)
 */
export function validateCNPJ(cnpj: string): boolean {
    const cleaned = cnpj.replace(/\D/g, '');

    if (cleaned.length !== 14) return false;

    // Rejeita CNPJs com todos os dígitos iguais
    if (/^(\d)\1+$/.test(cleaned)) return false;

    // Pesos para cálculo
    const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    // Calcula primeiro dígito verificador
    let sum = 0;
    for (let i = 0; i < 12; i++) {
        sum += parseInt(cleaned[i]) * weights1[i];
    }
    let remainder = sum % 11;
    const digit1 = remainder < 2 ? 0 : 11 - remainder;
    if (digit1 !== parseInt(cleaned[12])) return false;

    // Calcula segundo dígito verificador
    sum = 0;
    for (let i = 0; i < 13; i++) {
        sum += parseInt(cleaned[i]) * weights2[i];
    }
    remainder = sum % 11;
    const digit2 = remainder < 2 ? 0 : 11 - remainder;
    if (digit2 !== parseInt(cleaned[13])) return false;

    return true;
}

/**
 * Valida CPF ou CNPJ automaticamente baseado no tamanho
 */
// ...
export function validateCPFOrCNPJ(value: string): boolean {
    const check = validateCpfCnpj(value);
    return check.valid;
}
// Manter a original para compatibilidade interna se necessário, ou apenas redirecionar
function validateCpfCnpj(value: string): { valid: boolean; type: 'CPF' | 'CNPJ' | null; message: string } {
    // ...
    const cleaned = value.replace(/\D/g, '');

    if (cleaned.length === 0) {
        return { valid: true, type: null, message: '' }; // Campo vazio é permitido
    }

    if (cleaned.length === 11) {
        const isValid = validateCPF(cleaned);
        return {
            valid: isValid,
            type: 'CPF',
            message: isValid ? '✓ CPF válido' : '✗ CPF inválido'
        };
    }

    if (cleaned.length === 14) {
        const isValid = validateCNPJ(cleaned);
        return {
            valid: isValid,
            type: 'CNPJ',
            message: isValid ? '✓ CNPJ válido' : '✗ CNPJ inválido'
        };
    }

    if (cleaned.length < 11) {
        return { valid: false, type: null, message: `Faltam ${11 - cleaned.length} dígitos para CPF` };
    }

    if (cleaned.length < 14) {
        return { valid: false, type: 'CNPJ', message: `Faltam ${14 - cleaned.length} dígitos para CNPJ` };
    }

    return { valid: false, type: null, message: 'Número inválido' };
}

/**
 * Formata CPF ou CNPJ para exibição
 */
export function formatCPFOrCNPJ(value: string): string {
    const cleaned = value.replace(/\D/g, '');

    if (cleaned.length <= 11) {
        // Formato CPF: 000.000.000-00
        return cleaned
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    } else {
        // Formato CNPJ: 00.000.000/0000-00
        return cleaned
            .replace(/(\d{2})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1/$2')
            .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
    }
}
