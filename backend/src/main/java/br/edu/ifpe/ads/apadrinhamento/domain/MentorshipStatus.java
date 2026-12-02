package br.edu.ifpe.ads.apadrinhamento.domain;

/**
 * Ciclo de vida de um apadrinhamento (ver docs/revisao-orientador/03-uml-fluxos.md).
 * PENDENTE  - pedido enviado pelo afilhado, aguardando resposta do padrinho
 * ATIVO     - padrinho aceitou o pedido
 * RECUSADO  - padrinho recusou o pedido
 * CANCELADO - afilhado desistiu do pedido antes da resposta
 * ENCERRADO - apadrinhamento que estava ativo foi finalizado por um dos dois
 */
public enum MentorshipStatus { PENDENTE, ATIVO, RECUSADO, CANCELADO, ENCERRADO }
