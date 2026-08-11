# Agente Eve com saída estruturada

Projeto baseado em `eve@0.31.3` (preview). A saída pública é validada por `resultSchema` antes
de ser considerada concluída. A correção recebe somente o candidato sanitizado e diagnósticos de
schema. O contador de tentativas usa `defineState`, portanto sobrevive às fronteiras duráveis do
Eve.

## Comandos

```bash
npm run info
npm run typecheck
npm run build
npm run evals
npm run eve-eval
```

`eve-eval` executa um smoke real quando `AI_GATEWAY_API_KEY` está configurada; sem a credencial,
o caso é explicitamente ignorado. Os evals de contrato (`npm run evals`) são determinísticos.

## Configuração

Copie `.env.example` para `.env` e configure a credencial do AI Gateway em ambiente seguro.
Não inclua segredos no repositório. O modelo e a API do Eve estão em beta; a versão está fixada
no `package-lock.json`.

O endpoint opcional de orquestração usa `STRUCTURED_OUTPUT_GENERATOR_URL` e envia o token
`STRUCTURED_OUTPUT_GENERATOR_TOKEN` como `Authorization: Bearer`, sem registrá-lo.
