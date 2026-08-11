# Evals de trajetória

As trajetórias determinísticas ficam cobertas em `tests/react.test.ts`: conclusão com
evidência, bloqueio por transição inválida, timeout/erro, estagnação e orçamento.
`eve eval` depende de um provedor de modelo configurado; os testes de domínio não
dependem de credenciais e são executados no CI.
