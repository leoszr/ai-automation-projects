# Plano de implementação — Agente com saída estruturada

## Resultado esperado

Construir um agente eve que receba uma entrada tipada, produza uma saída estruturada validada e nunca entregue ao consumidor um payload fora do contrato. A geração, a validação e a correção devem permanecer separadas e observáveis.

## Estrutura planejada

- `agent/agent.ts`: modelo, `outputSchema` e limites da sessão.
- `agent/instructions.md`: regras de geração e de correção.
- `agent/tools/validate_output.ts`: validação explícita e diagnóstico objetivo.
- `agent/lib/contracts.ts`: schemas de entrada, saída, erros e fallback.
- `agent/lib/retry-policy.ts`: contagem de tentativas e decisão terminal.
- `agent/hooks/audit.ts`: registro de tentativas e resultados.
- `evals/`: casos válidos, inválidos e de esgotamento.

## Tasks

### SE-01 — Inicializar e fixar a base técnica

**Dependências:** nenhuma.

- Criar o projeto com `npx eve@latest init .`.
- Fixar a versão de `eve` e registrar a versão validada no `package.json`.
- Manter TypeScript em modo estrito e adicionar scripts para `eve info`, build, typecheck e evals.
- Documentar variáveis de ambiente sem incluir segredos reais.

**Critérios de aceite**

- `eve info`, typecheck e build terminam sem erro.
- O projeto contém apenas dependências necessárias ao caso de uso.
- A versão usada não depende implicitamente de uma API flutuante do eve, que está em beta.

### SE-02 — Definir contratos rígidos de entrada, sucesso e falha

**Dependências:** SE-01.

- Criar schemas Zod ou Standard Schema para a requisição, a resposta de sucesso, o diagnóstico de validação e a saída segura.
- Rejeitar propriedades desconhecidas quando elas puderem mascarar erro de contrato.
- Definir limites de tamanho, enumerações, formatos e invariantes entre campos.
- Versionar o contrato com um campo explícito e uma política de compatibilidade.

**Critérios de aceite**

- Todos os campos obrigatórios, opcionais e proibidos estão representados no schema.
- Entradas ausentes, extras, malformadas e fora dos limites falham com código e caminho do campo.
- Sucesso e fallback formam uma união discriminada que o consumidor consegue tratar exaustivamente.

### SE-03 — Implementar geração separada da validação

**Dependências:** SE-02.

- Configurar `outputSchema` para execuções em task mode e schema por turno no cliente quando necessário.
- Isolar a primeira geração da etapa que valida o payload final.
- Impedir que texto livre seja confundido com a resposta estruturada.
- Preservar a resposta bruta apenas no log protegido de diagnóstico.

**Critérios de aceite**

- Um payload só é publicado depois de passar pelo mesmo contrato usado pelo consumidor.
- A validação é determinística e não depende de julgamento do modelo.
- O caminho feliz produz um evento `result.completed` tipado.

### SE-04 — Implementar correção orientada por erros

**Dependências:** SE-03.

- Converter falhas do schema em uma lista objetiva com código, caminho, valor esperado e mensagem sanitizada.
- Reenviar ao modelo somente o payload inválido e os erros necessários para correção.
- Proibir mudança de requisitos durante a correção.
- Contabilizar cada regeneração em estado durável com `defineState`.

**Critérios de aceite**

- A segunda tentativa recebe erros específicos, e não apenas “JSON inválido”.
- Cada tentativa é validada do zero.
- Dados sensíveis e stack traces não entram no prompt de correção.
- Uma tentativa corrigida com sucesso registra a quantidade total de tentativas.

### SE-05 — Limitar tentativas e emitir fallback seguro

**Dependências:** SE-04.

- Definir `maxAttempts` configurável, com padrão conservador.
- Parar imediatamente em erro não corrigível.
- Ao esgotar o limite, retornar a união discriminada de falha segura sem inventar dados.
- Manter código de correlação para suporte e auditoria.

**Critérios de aceite**

- O número de chamadas nunca excede `maxAttempts`.
- O fallback contém status, código estável, mensagem segura e `correlationId`.
- Nenhum payload parcialmente válido é exposto como sucesso.

### SE-06 — Adicionar auditoria sem vazamento de dados

**Dependências:** SE-03, SE-05.

- Criar hook para registrar início, rejeição, correção, sucesso e esgotamento.
- Incluir versão do contrato, modelo, latência, tentativa e códigos de erro.
- Aplicar redaction e retenção definida aos payloads brutos.
- Usar `event.meta.id` para ingestão idempotente do stream.

**Critérios de aceite**

- É possível reconstruir a sequência de tentativas por `correlationId`.
- Logs não contêm segredos nem campos marcados como sensíveis.
- Falha no destino de auditoria tem comportamento explícito e testado.

### SE-07 — Criar evals de contrato e regressão

**Dependências:** SE-05, SE-06.

- Cobrir entrada válida, campo ausente, campo extra, tipo incorreto, enum inválida e payload grande.
- Simular primeira resposta inválida seguida de correção válida.
- Simular todas as respostas inválidas até o fallback.
- Verificar que erro não corrigível não gera retentativa.

**Critérios de aceite**

- Os evals falham se um payload inválido chegar ao consumidor.
- Os testes verificam contagem de tentativas e conteúdo mínimo do diagnóstico.
- `eve eval` e typecheck passam de forma reproduzível.

## Definição de pronto

- Todas as tasks anteriores foram concluídas.
- Contratos possuem versão e exemplos válidos/inválidos.
- Fallback e limites foram validados com modelo simulado e com o modelo alvo.
- Build, typecheck e evals passam no CI.

