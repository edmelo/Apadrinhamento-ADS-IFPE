package br.edu.ifpe.ads.apadrinhamento.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** Voto "útil" de um usuário em uma pergunta. Cada usuário vota no máximo uma vez por pergunta. */
@Entity
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"question_id","voter_id"}))
public class QuestionVote {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(optional=false) private Question question;
    @ManyToOne(optional=false) private UserAccount voter;
    private Instant createdAt=Instant.now();
    protected QuestionVote() {}
    public QuestionVote(Question question,UserAccount voter){this.question=question;this.voter=voter;}
    public Long getId(){return id;}
}
