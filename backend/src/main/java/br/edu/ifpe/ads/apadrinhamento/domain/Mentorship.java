package br.edu.ifpe.ads.apadrinhamento.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Objects;

/** Apadrinhamento: relação entre um padrinho e um afilhado, criada a partir de um pedido do afilhado. */
@Entity
public class Mentorship {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(optional=false) private UserAccount mentor;
    @ManyToOne(optional=false) private UserAccount godchild;
    @Enumerated(EnumType.STRING) @Column(nullable=false) private MentorshipStatus status=MentorshipStatus.PENDENTE;
    /** Mensagem de apresentação escrita pelo afilhado ao enviar o pedido. */
    @Column(length=500) private String message;
    private Instant requestedAt=Instant.now();
    private Instant updatedAt=Instant.now();

    protected Mentorship() {}
    public Mentorship(UserAccount mentor,UserAccount godchild,String message){this.mentor=mentor;this.godchild=godchild;this.message=message;}

    public Long getId(){return id;}
    public UserAccount getMentor(){return mentor;}
    public UserAccount getGodchild(){return godchild;}
    public MentorshipStatus getStatus(){return status;}
    public void setStatus(MentorshipStatus v){status=v;updatedAt=Instant.now();}
    public String getMessage(){return message;}
    public Instant getRequestedAt(){return requestedAt;}
    public Instant getUpdatedAt(){return updatedAt;}
    public boolean isMentor(UserAccount u){return u!=null&&Objects.equals(mentor.getId(),u.getId());}
    public boolean isGodchild(UserAccount u){return u!=null&&Objects.equals(godchild.getId(),u.getId());}
    public boolean isParticipant(UserAccount u){return isMentor(u)||isGodchild(u);}
}
