/**
 * SALES RAG v2 (compat layer)
 *
 * Mantém o caminho legado sem dependência de Azure.
 * Usa a base local/simple do MVP.
 */

import { querySalesRAG } from './salesRAG-simple.js';

export { querySalesRAG };

export default { querySalesRAG };
