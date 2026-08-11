# Agente RAG com citações

Pipeline determinístico e substituível para ingestão, recuperação, seleção, geração/verificação de citações e evals. O backend padrão é `InMemoryVectorRepository` (score lexical `lexical-v1`), adequado ao corpus reproduzível; substitua `VectorRepository` por um vector store real sem alterar o pipeline.

## Política

- Isolamento obrigatório por tenant e escopo autorizado.
- Chunks são identificados por documento, versão, posição e hash.
- Reindexação remove todas as versões anteriores do documento e faz upsert idempotente.
- Score mínimo padrão: `0.15`; cobertura mínima: `0.80`; fidelidade lexical mínima: `0.55`.
- Fonte externa é opt-in e precisa de allowlist; nunca é misturada sem `sourceKind`.

## Comandos

```bash
npm run typecheck
npm run build
npm run eval
```

O corpus está em `evals/fixtures/corpus.json`.
