package br.edu.ifpe.ads.apadrinhamento.domain;

import jakarta.persistence.*;
import java.time.Instant;

/** Pergunta do fórum. Os votos ficam em QuestionVote; a resposta aceita é escolhida pelo autor da pergunta. */
@Entity
public class Question {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(optional=false) private UserAccount author;
    @Column(nullable=false) private String title;
    @Column(nullable=false,length=3000) private String content;
    @Column(nullable=false) private String category;
    /** Id da resposta marcada como aceita pelo autor da pergunta (nulo enquanto nenhuma foi aceita). */
    private Long acceptedAnswerId;
    private Instant createdAt=Instant.now();
    private boolean visible=true;

    protected Question() {}
    public Question(UserAccount author,String title,String content,String category){this.author=author;this.title=title;this.content=content;this.category=category;}

    public Long getId(){return id;}
    public UserAccount getAuthor(){return author;}
    public String getTitle(){return title;}
    public String getContent(){return content;}
    public String getCategory(){return category;}
    public Long getAcceptedAnswerId(){return acceptedAnswerId;}
    public void setAcceptedAnswerId(Long v){acceptedAnswerId=v;}
    public Instant getCreatedAt(){return createdAt;}
    public boolean isVisible(){return visible;}
    public void setVisible(boolean v){visible=v;}
}
