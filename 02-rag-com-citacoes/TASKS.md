# Plano de implementação — Agente RAG com citações

## Resultado esperado

Construir um agente eve que recupere documentos, selecione evidências e gere respostas em etapas separadas. Toda afirmação verificável deve apontar para trechos realmente recuperados, ou ser marcada como não suportada.

## Estrutura planejada

- `agent/tools/retrieve.ts`: busca filtrada e pontuada.
- `agent/tools/select_evidence.ts`: deduplicação e seleção de trechos.
- `agent/tools/verify_citations.ts`: cobertura e consistência das citações.
- `agent/lib/contracts.ts`: documentos, evidências, citações e resposta.
- `agent/lib/repository.ts`: interface com vector store e fonte externa opcional.
- `agent/hooks/audit.ts`: métricas de recuperação e cobertura.
- `evals/fixtures/`: corpus controlado para evals.

## Tasks

### RAG-01 — Inicializar o projeto e definir o corpus

**Dependências:** nenhuma.

- Inicializar eve, fixar versão e habilitar scripts de build, typecheck e eval.
- Definir formatos de documento, chunk, metadados, tenant, versão e URL de origem.
- Escolher um vector store substituível e um corpus pequeno reproduzível para desenvolvimento.
- Definir política de atualização, exclusão e reindexação.

**Critérios de aceite**

- Cada chunk possui `documentId`, `chunkId`, conteúdo, versão e origem rastreável.
- Consultas nunca atravessam tenant ou escopo de autorização.
- O corpus de teste pode ser recriado de forma determinística.

### RAG-02 — Construir ingestão e indexação verificáveis

**Dependências:** RAG-01.

- Normalizar documentos sem apagar marcações úteis para citação.
- Criar chunks com sobreposição limitada e posição no documento original.
- Gerar embeddings e persistir hash do conteúdo e versão do embedding.
- Tornar reprocessamento idempotente.

**Critérios de aceite**

- Reindexar o mesmo documento não duplica chunks.
- Uma citação pode ser resolvida até o trecho e documento de origem.
- Documento alterado invalida apenas os chunks afetados.

### RAG-03 — Implementar recuperação com score comparável

**Dependências:** RAG-02.

- Criar `retrieve` com schema de entrada e saída, filtros de autorização e limite `topK`.
- Normalizar ou calibrar o score usado pelo backend.
- Registrar consulta, filtros, latência e scores sem registrar conteúdo sensível desnecessário.
- Definir limiar mínimo de relevância configurável.

**Critérios de aceite**

- Resultados abaixo do limiar não entram no conjunto candidato.
- A ordenação é determinística para empates.
- O retorno informa score, origem e identificadores imutáveis do trecho.

### RAG-04 — Separar seleção de evidências da recuperação

**Dependências:** RAG-03.

- Deduplicar trechos sobrepostos e diversificar fontes quando isso melhorar cobertura.
- Classificar evidências por pergunta ou subquestão.
- Manter a transcrição exata usada como evidência.
- Limitar volume total enviado ao gerador por orçamento de tokens.

**Critérios de aceite**

- Evidência selecionada sempre pertence ao conjunto recuperado.
- Cada item informa qual subquestão suporta e seu score.
- A seleção não altera nem inventa o texto original.

### RAG-05 — Gerar resposta com citações estruturadas

**Dependências:** RAG-04.

- Definir schema com resposta, afirmações, `citationIds`, confiança e limitações.
- Instruir o modelo a citar cada afirmação factual relevante.
- Permitir síntese de múltiplos trechos sem transformar inferência em fato explícito.
- Exibir citações com fonte, trecho e localização legível.

**Critérios de aceite**

- Todo `citationId` referencia uma evidência selecionada existente.
- Afirmações factuais sem citação são sinalizadas pela validação.
- A resposta diferencia texto suportado, inferência e limitação.

### RAG-06 — Verificar cobertura, fidelidade e confiança

**Dependências:** RAG-05.

- Calcular cobertura como proporção ponderada de afirmações relevantes com evidência.
- Verificar lexical ou semanticamente se a citação sustenta a afirmação.
- Combinar relevância, cobertura e fidelidade em confiança calibrável.
- Rejeitar resposta abaixo dos limiares definidos.

**Critérios de aceite**

- Os componentes da confiança ficam disponíveis separadamente.
- Uma citação existente, mas contraditória, não conta como cobertura.
- A mesma entrada e o mesmo conjunto de evidências produzem decisão reproduzível dentro da tolerância definida.

### RAG-07 — Tratar insuficiência da base e fonte externa

**Dependências:** RAG-06.

- Definir quando declarar insuficiência e quando tentar fonte externa autorizada.
- Implementar fonte externa como ferramenta separada, com allowlist e rotulagem clara.
- Não misturar evidência interna e externa sem preservar a proveniência.
- Encerrar com limitação explícita se a confiança continuar baixa.

**Critérios de aceite**

- A busca externa nunca ocorre fora da política configurada.
- Respostas insuficientes não completam lacunas com conhecimento não citado.
- O usuário consegue distinguir fontes internas de externas.

### RAG-08 — Criar evals de recuperação e resposta

**Dependências:** RAG-03 a RAG-07.

- Criar conjunto ouro com perguntas, chunks esperados, afirmações e citações válidas.
- Medir Recall@K, precisão da seleção, cobertura, fidelidade e taxa de abstenção correta.
- Incluir ausência de resposta, evidência contraditória, documento desatualizado e tentativa de acesso entre tenants.
- Definir gates mínimos no `eve eval`.

**Critérios de aceite**

- O CI falha quando qualquer métrica gate fica abaixo do limiar aprovado.
- Há pelo menos um caso que exige abstenção e um que autoriza fonte externa.
- O relatório permite localizar regressões por etapa: recuperação, seleção ou geração.

## Definição de pronto

- Nenhuma afirmação relevante é publicada sem suporte verificável.
- Limiar e cálculo de confiança estão documentados e calibrados no conjunto ouro.
- Proveniência, autorização e deleção foram testadas.
- Build, typecheck e evals passam no CI.

