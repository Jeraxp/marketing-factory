/**
 * DUNNER RAG (compat layer)
 *
 * Mantém o contrato antigo de import sem depender de integrações Azure.
 * A implementação ativa usa a base local/simple para garantir estabilidade no MVP.
 */

import { queryDunnerRAG, checkDunnerRAG } from './dunnerRAG-simple.js';

export { queryDunnerRAG, checkDunnerRAG };

export default { queryDunnerRAG, checkDunnerRAG };
