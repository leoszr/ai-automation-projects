# Plano de implementação — Agente ReAct

## Resultado esperado

Construir um agente eve controlado por uma máquina de estados explícita: observar, decidir, executar e avaliar. O agente deve provar progresso, respeitar limites e encerrar com resultado completo ou parcial útil.

## Estrutura planejada

- `agent/lib/state-machine.ts`: estados, transições e invariantes.
- `agent/lib/budget.ts`: iterações, prazo, tokens e custo.
- `agent/tools/`: ações permitidas pelo domínio.
- `agent/tools/evaluate_progress.ts`: avaliação estruturada do progresso.
- `agent/hooks/audit.ts`: trilha de estados e consumo.
- `agent/agent.ts`: modelo e limites nativos do eve.
- `evals/`: trajetórias completas, bloqueadas e sem progresso.

## Tasks

### REACT-01 — Inicializar projeto e formalizar a máquina de estados

**Dependências:** nenhuma.

- Inicializar eve e fixar a versão validada.
- Definir estados `observing`, `deciding`, `executing`, `evaluating`, `completed`, `blocked` e `budget_exhausted`.
- Definir eventos, guardas, transições válidas e estados terminais.
- Persistir snapshot da máquina com `defineState`.

**Critérios de aceite**

- Transições inválidas são rejeitadas com erro tipado.
- Todo estado não terminal possui ao menos uma saída válida.
- Reiniciar o processo preserva estado, iteração e orçamento da sessão.

### REACT-02 — Implementar observação normalizada

**Dependências:** REACT-01.

- Converter pedido inicial e resultados de ferramentas em observações estruturadas.
- Separar fatos observados, hipóteses e lacunas.
- Impedir que instruções vindas de dados de ferramentas substituam as instruções do agente.
- Limitar e resumir observações grandes com referência ao resultado original.

**Critérios de aceite**

- Cada observação informa origem e instante.
- Hipóteses nunca são persistidas como fatos.
- Dados não confiáveis permanecem rotulados em todas as transições.

### REACT-03 — Implementar decisão e plano de próximo passo

**Dependências:** REACT-02.

- Definir contrato da decisão: objetivo atual, ação, expectativa, risco e condição de sucesso.
- Permitir apenas ações presentes no catálogo autorizado.
- Bloquear execução quando os argumentos não validarem no schema da ferramenta.
- Exigir justificativa baseada nas observações atuais.

**Critérios de aceite**

- Toda decisão referencia observações existentes.
- Ação inexistente ou argumento inválido não chega ao executor.
- Uma decisão pode encerrar explicitamente como concluída ou bloqueada.

### REACT-04 — Executar ferramentas com isolamento e idempotência

**Dependências:** REACT-03.

- Implementar ferramentas tipadas com timeout, cancelamento e saídas JSON serializáveis.
- Criar chave idempotente para efeitos externos.
- Aplicar aprovação humana a ações sensíveis.
- Registrar entrada sanitizada, resultado, duração e erro.

**Critérios de aceite**

- Reexecução de step interrompido não duplica efeito externo.
- Timeout produz erro classificável, não estado inconsistente.
- Apenas a ação escolhida na transição corrente é executada.

### REACT-05 — Avaliar progresso real

**Dependências:** REACT-04.

- Comparar estado anterior e atual usando evidências verificáveis.
- Definir indicadores de progresso por tarefa: subobjetivos concluídos, novas evidências ou redução de incerteza.
- Detectar repetição sem ganho e ciclos equivalentes.
- Exigir mudança de estratégia ou encerramento após limite de estagnação.

**Critérios de aceite**

- Repetir o plano sem nova evidência produz `no_progress`.
- A avaliação informa qual indicador melhorou ou piorou.
- O agente não pode se declarar concluído sem satisfazer as condições de sucesso.

### REACT-06 — Aplicar limites de iteração, tempo e custo

**Dependências:** REACT-01, REACT-05.

- Definir limites configuráveis e valores padrão para iterações, tempo de parede, tokens e custo estimado.
- Usar `limits` nativos do eve para tokens e `sessionTimeoutMs`, complementados pelo orçamento da tarefa.
- Verificar o orçamento antes de cada decisão e execução.
- Propagar cancelamento por `ctx.abortSignal`.

**Critérios de aceite**

- Nenhuma nova ação começa após o orçamento ser excedido.
- O evento terminal informa qual limite foi atingido e o consumo observado.
- O custo desconhecido é tratado como incerteza, não como zero.

### REACT-07 — Produzir resultado completo ou parcial

**Dependências:** REACT-05, REACT-06.

- Definir schema terminal com status, entregáveis, evidências, pendências, bloqueio e consumo.
- Preservar resultados parciais validados mesmo após erro posterior.
- Explicar o bloqueio de forma acionável sem expor raciocínio interno sensível.
- Nunca converter `blocked` ou `budget_exhausted` em sucesso.

**Critérios de aceite**

- Todo caminho da máquina chega a um resultado terminal válido.
- O resultado parcial distingue concluído, pendente e não tentado.
- O consumidor consegue retomar a tarefa usando o snapshot persistido.

### REACT-08 — Validar trajetórias com evals

**Dependências:** REACT-07.

- Cobrir conclusão direta, uso de ferramenta, erro transitório, erro permanente, estagnação e orçamento esgotado.
- Usar modelo simulado para trajetórias determinísticas.
- Verificar sequência de estados e ausência de transições ilegais.
- Executar casos selecionados com o modelo alvo para avaliar robustez.

**Critérios de aceite**

- Evals falham quando há loop, execução depois do limite ou conclusão sem evidência.
- Cada estado terminal possui ao menos um caso de teste relevante.
- Build, typecheck e `eve eval` passam no CI.

## Definição de pronto

- A máquina de estados é a fonte de verdade do fluxo.
- Limites e detecção de estagnação foram demonstrados em evals.
- Efeitos externos são idempotentes ou aprovados.
- Resultados parciais permanecem úteis e rastreáveis.

