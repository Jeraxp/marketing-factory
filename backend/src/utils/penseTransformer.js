/**
 * Transforma o JSON do Dunner (formato interno) para o formato esperado pelo componente de embedding
 * 
 * @param {Object} dunnerOutput - Output do Dunner (formato: { success, cliente, pense })
 * @returns {Object} - Formato BlueprintData para o componente de embedding
 */
export function transformDunnerToPenseEmbed(dunnerOutput) {
    const { cliente, pense } = dunnerOutput;

    if (!cliente?.nome_empresa || !pense?.data?.parte_i_carta_magna) {
        throw new Error('JSON inválido: faltando campos obrigatórios');
    }

    const cartaMagna = pense.data.parte_i_carta_magna;
    const kitExecucao = pense.data.parte_ii_kit_execucao;

    // Estrutura base do P.E.N.S.E. para embedding
    const blueprintData = {
        header: {
            mainTitle: 'P.E.N.S.E.',
            subTitle: 'Planejamento Estratégico de Neuromarketing Sistêmico e Exclusivo',
            developedFor: {
                name: cliente.nome_empresa
            }
        },
        sessionTitle: 'SESSÃO I - O POR QUÊ:',
        sections: [
            {
                type: 'cartaMagna',
                title: 'Carta Magna',
                content: cartaMagna.manifesto_marca
            },
            {
                type: 'elementoDisruptivo',
                title: 'Elemento Disruptivo (E.D.)',
                content: cartaMagna.elemento_disruptivo
            },
            {
                type: 'matrizEstrategica',
                title: 'Matriz Estratégica de Posicionamento',
                oceanoVermelho: {
                    title: 'O Oceano Vermelho',
                    subTitle: 'Onde os tubarões disputam o velho mercado.',
                    content: cartaMagna.analise_mercado.oceano_vermelho
                },
                oceanoAzul: {
                    title: 'O Oceano Azul',
                    subTitle: 'O lugar exato que vamos pescar pra você.',
                    content: cartaMagna.analise_mercado.oceano_azul
                }
            }
        ]
    };

    // Adiciona Sessão II (Como) se existir roteiro de vídeo
    if (kitExecucao?.roteiro_video) {
        const roteiro = kitExecucao.roteiro_video;

        blueprintData.sessaoComo = {
            sessionTitle: 'SESSÃO II - O COMO:',
            mainTitle: 'Marketing de Elite em Movimento',
            subTitle: 'Gravação de Vídeo Profissional',
            roteiro: {
                titulo: roteiro.titulo,
                dialogos: roteiro.dialogos || []
            }
        };
    }

    return blueprintData;
}

/**
 * Valida se o JSON do Dunner tem a estrutura correta
 * 
 * @param {Object} dunnerOutput - Output do Dunner
 * @returns {Object} - { valid: boolean, errors: string[] }
 */
export function validateDunnerOutput(dunnerOutput) {
    const errors = [];

    if (!dunnerOutput.cliente) {
        errors.push('Campo "cliente" ausente');
    } else {
        if (!dunnerOutput.cliente.nome_empresa) {
            errors.push('Campo "cliente.nome_empresa" ausente');
        }
    }

    if (!dunnerOutput.pense) {
        errors.push('Campo "pense" ausente');
    } else if (!dunnerOutput.pense.data) {
        errors.push('Campo "pense.data" ausente');
    } else {
        const cartaMagna = dunnerOutput.pense.data.parte_i_carta_magna;

        if (!cartaMagna) {
            errors.push('Campo "pense.data.parte_i_carta_magna" ausente');
        } else {
            if (!cartaMagna.manifesto_marca) {
                errors.push('Campo "manifesto_marca" ausente');
            }
            if (!cartaMagna.elemento_disruptivo) {
                errors.push('Campo "elemento_disruptivo" ausente');
            }
            if (!cartaMagna.analise_mercado) {
                errors.push('Campo "analise_mercado" ausente');
            } else {
                if (!cartaMagna.analise_mercado.oceano_vermelho) {
                    errors.push('Campo "oceano_vermelho" ausente');
                }
                if (!cartaMagna.analise_mercado.oceano_azul) {
                    errors.push('Campo "oceano_azul" ausente');
                }
            }
        }
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

/**
 * Exemplo de uso:
 * 
 * const dunnerOutput = require('./user-pense.json');
 * const validation = validateDunnerOutput(dunnerOutput);
 * 
 * if (validation.valid) {
 *   const blueprintData = transformDunnerToPenseEmbed(dunnerOutput);
 *   // Passa blueprintData para o componente PenseEmbedding
 * } else {
 *   console.error('JSON inválido:', validation.errors);
 * }
 */
