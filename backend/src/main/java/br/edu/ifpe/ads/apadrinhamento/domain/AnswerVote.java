package br.edu.ifpe.ads.apadrinhamento.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** Voto "útil" de um usuário em uma resposta. Cada usuário vota no máximo uma vez por resposta. */
@Entity
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"answer_id","voter_id"}))
public class AnswerVote {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(optional=false) private Answer answer;
    @ManyToOne(optional=false) private UserAccount voter;
    private Instant createdAt=Instant.now();
    protected AnswerVote() {}
    public AnswerVote(Answer answer,UserAccount voter){this.answer=answer;this.voter=voter;}
    public Long getId(){return id;}
}
