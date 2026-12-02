package br.edu.ifpe.ads.apadrinhamento.domain;

/**
 * Ciclo de vida de um encontro (ver docs/revisao-orientador/03-uml-fluxos.md).
 * PROPOSTO   - um participante propôs data/horário; o outro precisa responder
 * CONFIRMADO - o outro participante aceitou a proposta
 * RECUSADO   - o outro participante recusou a proposta
 * CANCELADO  - quem propôs desistiu, ou um encontro confirmado foi desmarcado
 * CONCLUIDO  - o encontro aconteceu (só pode ser marcado depois do horário de início)
 */
public enum MeetingStatus { PROPOSTO, CONFIRMADO, RECUSADO, CANCELADO, CONCLUIDO }
