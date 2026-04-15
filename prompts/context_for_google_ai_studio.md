# Contexto para Google AI Studio - Frontend Refactor

Este arquivo contém o código atual dos componentes de visualização, a lógica de transformação de dados e os modelos JSON esperados. Use este contexto para solicitar a refatoração ou criação de uma "Factory" de transformação que mapeie perfeitamente os novos JSONs para os componentes React.

## 1. Modelos de Dados Esperados (JSON)

### PENSE-USER.json (Output do Dunner)

```json
{
    "success": true,
    "cliente": {
        "nome_empresa": "Tech Solutions",
        "segmento": "Ricardo Alves"
    },
    "pense": {
        "data": {
            "parte_i_carta_magna": {
                "manifesto_marca": "...",
                "elemento_disruptivo": "...",
                "analise_mercado": {
                    "oceano_vermelho": "...",
                    "oceano_azul": "..."
                }
            },
            "parte_ii_kit_execucao": {
                "roteiro_video": {
                    "titulo": "...",
                    "duracao": "...",
                    "dialogos": ["..."]
                }
            }
        }
    }
}
```

### TVID-USER.json (Output do Taskelangelo)

```json
{
    "tvid": {
        "data": {
            "parte_i_filosofia_visual": {
                "conceito_central": "...",
                "metafora_visual": "...",
                "arquetipo_visual": "...",
                "emocao_chave": "..."
            },
            "parte_ii_pilares_identidade": {
                "paleta_cores": {
                    "base": { "hex": "#...", "nome": "...", "uso": "..." },
                    "informacao": { "hex": "#...", "nome": "...", "uso": "..." },
                    "hierarquia": { "hex": "#...", "nome": "...", "uso": "..." },
                    "acao": { "hex": "#...", "nome": "...", "uso": "..." },
                    "alerta": { "hex": "#...", "nome": "...", "uso": "..." }
                },
                "tipografia": {
                    "fonte_principal": {
                        "familia": "...",
                        "pesos": ["..."],
                        "uso_titulos": "...",
                        "uso_corpo": "..."
                    },
                    "hierarquia_poder": "..."
                }
            },
            "parte_iii_arquitetura_experiencia": {
                "principios_layout": { ... },
                "componentes": { ... }
            }
        }
    }
}
```

## 2. Código Frontend Atual

### frontend/components/PenseEmbedding.tsx

(Componente que exibe o P.E.N.S.E.)

```tsx
import React from 'react';
import { BlueprintData } from '../types/blueprint';

interface PenseEmbeddingProps {
    data: BlueprintData;
}

const PenseEmbedding: React.FC<PenseEmbeddingProps> = ({ data }) => {
    const { header, sessionTitle, sections, sessaoComo } = data;

    return (
        <div className="w-full h-full bg-slate-900 border border-slate-700 relative overflow-hidden flex flex-col items-center shadow-2xl rounded-lg">
            {/* ... rest of the component code ... */}
            {/* Note: This component expects data in 'BlueprintData' format defined in types/blueprint.ts */}
        </div>
    );
};
```

### frontend/components/TVIDViewer.tsx

(Componente que exibe o TVID)

```tsx
import React, { useState } from 'react';
import { TvidData, TvidColor, TvidFont } from '../types/blueprint';
// ... imports

interface TVIDViewerProps {
    data: TvidData;
    fallbackCards?: any[];
}

const TVIDViewer: React.FC<TVIDViewerProps> = ({ data, fallbackCards }) => {
    // ... component logic ...
    // Note: This component expects data in 'TvidData' format.
    // It specifically looks for 'paletaCores.primarias' (array) unlike the new JSON which has 'base', 'informacao' objects.
};
```

### frontend/utils/transformers.ts

(Lógica de transformação atual - Precisa ser substituída ou melhorada)

```typescript
export const transformRawDataToTvid = (rawData: any): TvidData => {
    // ... existing messy transformation logic ...
    // ATENÇÃO: Esta é a parte que precisa de refatoração para mapear LIMPA e CORRETAMENTE 
    // do JSON novo (Seção 1) para as interfaces TvidData e BlueprintData.
};
```

## 3. Objetivo

Desenvolver uma função `TransformerFactory` ou refatorar `transformers.ts` para que receba os JSONs descritos em (1) e retorne os objetos tipados (`BlueprintData` e `TvidData`) que os componentes em (2) exigem, sem "gambiarras" ou falhas de mapeamento.
