package br.edu.ifpe.ads.apadrinhamento.domain;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Item da FAQ (pergunta frequente). É conteúdo oficial e curto, mantido pela administração.
 * Dúvidas da comunidade vão para o fórum (Question/Answer).
 */
@Entity
public class FaqItem {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false,length=200) private String question;
    @Column(nullable=false,length=1000) private String answer;
    @Column(nullable=false) private String category;
    private boolean visible=true;
    private Instant updatedAt=Instant.now();

    protected FaqItem() {}
    public FaqItem(String question,String answer,String category){this.question=question;this.answer=answer;this.category=category;}

    public Long getId(){return id;}
    public String getQuestion(){return question;}
    public String getAnswer(){return answer;}
    public String getCategory(){return category;}
    public boolean isVisible(){return visible;}
    public Instant getUpdatedAt(){return updatedAt;}
    public void update(String question,String answer,String category){this.question=question;this.answer=answer;this.category=category;updatedAt=Instant.now();}
    public void hide(){visible=false;updatedAt=Instant.now();}
}
