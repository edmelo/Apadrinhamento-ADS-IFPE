package br.edu.ifpe.ads.apadrinhamento;

import br.edu.ifpe.ads.apadrinhamento.domain.*;
import br.edu.ifpe.ads.apadrinhamento.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cada teste segue um fluxo descrito em docs/revisao-orientador/03-uml-fluxos.md. */
@SpringBootTest @Transactional
class PlatformIntegrationTest {
    private static final String MSG="Olá! Gostaria de ser seu afilhado neste semestre.";
    @Autowired AuthService auth;
    @Autowired PlatformService platform;

    private UserAccount newChild(String id){return auth.register("Afilhado "+id,"afilhado."+id+"@discente.ifpe.edu.br","senha123",Role.AFILHADO);}
    private UserAccount newMentor(String id){return auth.register("Padrinho "+id,"padrinho."+id+"@ifpe.edu.br","senha123",Role.PADRINHO);}
    private Mentorship activeMentorship(UserAccount mentor,UserAccount child){
        return platform.acceptMentorship(mentor.getEmail(),platform.requestMentorship(child.getEmail(),mentor.getId(),MSG).getId());
    }
    private static LocalDateTime inDays(int days,int hour){return LocalDateTime.now().plusDays(days).withHour(hour).withMinute(0).withSecond(0).withNano(0);}

    @Test
    void mentorshipRequestFlow() {
        var child=newChild("fluxo");
        var mentor=newMentor("fluxo");
        var other=newMentor("outro");

        // Mensagem de apresentação é obrigatória
        assertThatThrownBy(()->platform.requestMentorship(child.getEmail(),mentor.getId(),"oi")).hasMessageContaining("10 caracteres");

        var request=platform.requestMentorship(child.getEmail(),mentor.getId(),MSG);
        assertThat(request.getStatus()).isEqualTo(MentorshipStatus.PENDENTE);
        assertThat(request.getMessage()).isEqualTo(MSG);

        // RN01 - não pode ter dois pedidos ao mesmo tempo
        assertThatThrownBy(()->platform.requestMentorship(child.getEmail(),other.getId(),MSG)).hasMessageContaining("pedido pendente");

        // Afilhado não aceita o próprio pedido; padrinho não cancela pedido do afilhado
        assertThatThrownBy(()->platform.acceptMentorship(child.getEmail(),request.getId())).hasMessageContaining("padrinho");
        assertThatThrownBy(()->platform.cancelMentorshipRequest(mentor.getEmail(),request.getId())).hasMessageContaining("afilhado");

        // Cancelar mantém o histórico (não apaga) e libera novo pedido
        assertThat(platform.cancelMentorshipRequest(child.getEmail(),request.getId()).getStatus()).isEqualTo(MentorshipStatus.CANCELADO);
        assertThatThrownBy(()->platform.acceptMentorship(mentor.getEmail(),request.getId())).hasMessageContaining("pendentes");

        // Recusa libera novo pedido para outro padrinho
        var second=platform.requestMentorship(child.getEmail(),mentor.getId(),MSG);
        assertThat(platform.refuseMentorship(mentor.getEmail(),second.getId()).getStatus()).isEqualTo(MentorshipStatus.RECUSADO);
        var third=platform.requestMentorship(child.getEmail(),other.getId(),MSG);
        assertThat(platform.acceptMentorship(other.getEmail(),third.getId()).getStatus()).isEqualTo(MentorshipStatus.ATIVO);

        // RN01 - com padrinho ativo, não pode pedir outro
        assertThatThrownBy(()->platform.requestMentorship(child.getEmail(),mentor.getId(),MSG)).hasMessageContaining("padrinho ativo");

        // RN10 - mensagens liberadas assim que o pedido é aceito (sem depender de encontro)
        platform.sendMessage(child.getEmail(),third.getId(),"Obrigado por aceitar!");
        assertThat(platform.chatContacts(other.getEmail())).singleElement().satisfies(c->{
            assertThat(c.canSend()).isTrue();
            assertThat(c.lastMessage()).isEqualTo("Obrigado por aceitar!");
        });

        // RN05 - encerrar cancela encontros futuros e bloqueia novas mensagens
        var meeting=platform.proposeMeeting(other.getEmail(),third.getId(),"Conversa",inDays(2,10),45,"Videochamada");
        platform.endMentorship(child.getEmail(),third.getId());
        assertThat(platform.myMeetings(child.getEmail())).filteredOn(m->m.getId().equals(meeting.getId())).singleElement().extracting(Meeting::getStatus).isEqualTo(MeetingStatus.CANCELADO);
        assertThatThrownBy(()->platform.sendMessage(child.getEmail(),third.getId(),"Oi?")).hasMessageContaining("ativo");
        assertThat(platform.chatContacts(child.getEmail())).singleElement().satisfies(c->assertThat(c.canSend()).isFalse());
    }

    @Test
    void mentorCapacityIsLimited() {
        var mentor=newMentor("lotado");
        for(int i=0;i<PlatformService.MAX_GODCHILDREN_PER_MENTOR;i++)activeMentorship(mentor,newChild("vaga"+i));
        var late=newChild("atrasado");
        assertThatThrownBy(()->platform.requestMentorship(late.getEmail(),mentor.getId(),MSG)).hasMessageContaining("não tem vagas");
        assertThat(platform.mentors()).filteredOn(i->i.mentor().getId().equals(mentor.getId())).singleElement()
            .satisfies(i->assertThat(i.activeGodchildren()).isEqualTo(PlatformService.MAX_GODCHILDREN_PER_MENTOR));
    }

    @Test
    void meetingProposalFlow() {
        var mentor=newMentor("agenda");
        var child=newChild("agenda");
        var m=activeMentorship(mentor,child);
        String everyDay=String.join(";",List.of("Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado").stream().map(d->d+"|14:00|16:00").toList());
        platform.updateProfile(mentor.getEmail(),mentor.getName(),"5º período","Java",null,everyDay,null,null);
        var byChildAccepted=platform.proposeMeeting(child.getEmail(),m.getId(),"Encontro no horário livre",inDays(6,14),45,"Videochamada");
        platform.acceptMeeting(mentor.getEmail(),byChildAccepted.getId());

        // Padrinho propõe -> só o afilhado responde
        var byMentor=platform.proposeMeeting(mentor.getEmail(),m.getId(),"Primeiro encontro",inDays(1,14),45,"Videochamada");
        assertThat(byMentor.getProposedBy()).isEqualTo(Role.PADRINHO);
        assertThatThrownBy(()->platform.acceptMeeting(mentor.getEmail(),byMentor.getId())).hasMessageContaining("própria proposta");
        assertThat(platform.acceptMeeting(child.getEmail(),byMentor.getId()).getStatus()).isEqualTo(MeetingStatus.CONFIRMADO);

        // RN09 - conflito de horário
        assertThatThrownBy(()->platform.proposeMeeting(child.getEmail(),m.getId(),"Conflitante",inDays(1,14).plusMinutes(15),45,"Presencial")).hasMessageContaining("Conflito");

        // Afilhado propõe -> só o padrinho responde; recusar é diferente de cancelar
        var byChild=platform.proposeMeeting(child.getEmail(),m.getId(),"Dúvidas de Java",inDays(3,16),45,"Presencial");
        assertThat(byChild.getProposedBy()).isEqualTo(Role.AFILHADO);
        assertThatThrownBy(()->platform.cancelMeeting(mentor.getEmail(),byChild.getId())).hasMessageContaining("Recusar");
        assertThat(platform.refuseMeeting(mentor.getEmail(),byChild.getId()).getStatus()).isEqualTo(MeetingStatus.RECUSADO);

        // Quem propôs pode cancelar a própria proposta
        var another=platform.proposeMeeting(child.getEmail(),m.getId(),"Outro horário",inDays(4,16),45,"Presencial");
        assertThat(platform.cancelMeeting(child.getEmail(),another.getId()).getStatus()).isEqualTo(MeetingStatus.CANCELADO);

        // RN08 - não pode marcar como realizado antes de acontecer
        assertThatThrownBy(()->platform.completeMeeting(mentor.getEmail(),byMentor.getId())).hasMessageContaining("ainda não aconteceu");
        // Encontro confirmado pode ser cancelado por qualquer participante antes do início
        assertThat(platform.cancelMeeting(mentor.getEmail(),byMentor.getId()).getStatus()).isEqualTo(MeetingStatus.CANCELADO);

        // Datas no passado não são aceitas
        assertThatThrownBy(()->platform.proposeMeeting(child.getEmail(),m.getId(),"Passado",LocalDateTime.now().minusHours(1),45,"Presencial")).hasMessageContaining("futuro");

        // Disponibilidade é só referência: aceitar encontro NÃO altera os horários do perfil
        // (antes, aceitar um encontro de 14:00 apagava o horário semanal 14:00-16:00 para sempre)
        assertThat(platform.user(mentor.getEmail()).getAvailabilitySlots()).isEqualTo(everyDay);

        // RN14 - avaliação só depois de um encontro realizado
        assertThatThrownBy(()->platform.createReview(child.getEmail(),m.getId(),5,"Ótimo")).hasMessageContaining("realizado");
    }

    @Test
    void forumVotesAndAcceptedAnswer() {
        var asker=newChild("forum");
        var helper=newMentor("forum");
        var reader=newChild("leitor");
        var q=platform.createQuestion(asker.getEmail(),"Como estudar para a prova de Lógica?","Quais exercícios praticar?","Disciplinas e provas");
        assertThatThrownBy(()->platform.createQuestion(asker.getEmail(),"Categoria errada aqui","x","Qualquer")).hasMessageContaining("Categoria");

        // RN11 - um voto por pessoa, clicar de novo desfaz, não vota no próprio conteúdo
        assertThatThrownBy(()->platform.toggleQuestionVote(asker.getEmail(),q.getId())).hasMessageContaining("própria");
        assertThat(platform.toggleQuestionVote(reader.getEmail(),q.getId()).votes()).isEqualTo(1);
        assertThat(platform.toggleQuestionVote(reader.getEmail(),q.getId()).votes()).isZero();
        platform.toggleQuestionVote(reader.getEmail(),q.getId());
        assertThat(platform.toggleQuestionVote(helper.getEmail(),q.getId()).votes()).isEqualTo(2);

        var first=platform.createAnswer(reader.getEmail(),q.getId(),"Refaça as listas.");
        var best=platform.createAnswer(helper.getEmail(),q.getId(),"Faça teste de mesa e refaça as listas.");
        platform.toggleAnswerVote(reader.getEmail(),best.getId());

        // RN12 - só o autor aceita; aceita aparece primeiro
        assertThatThrownBy(()->platform.acceptAnswer(helper.getEmail(),q.getId(),best.getId())).hasMessageContaining("autor");
        assertThat(platform.acceptAnswer(asker.getEmail(),q.getId(),first.getId()).question().getAcceptedAnswerId()).isEqualTo(first.getId());
        var ordered=platform.answers(asker.getEmail(),q.getId());
        assertThat(ordered.get(0).answer().getId()).isEqualTo(first.getId());
        assertThat(ordered.get(0).accepted()).isTrue();
        assertThat(ordered.get(1).votes()).isEqualTo(1);
        // Clicar de novo desfaz o aceite; então a mais votada vem primeiro
        platform.acceptAnswer(asker.getEmail(),q.getId(),first.getId());
        assertThat(platform.answers(asker.getEmail(),q.getId()).get(0).answer().getId()).isEqualTo(best.getId());
    }

    @Test
    void faqIsMaintainedOnlyByAdministration() {
        var child=newChild("faq");
        assertThat(platform.faq()).isNotEmpty();
        assertThatThrownBy(()->platform.createFaq(child.getEmail(),"Pergunta?","Resposta.","Apadrinhamento")).hasMessageContaining("administração");
        var item=platform.createFaq("admin@ifpe.edu.br","Onde fica a coordenação?","No bloco administrativo.","Vida acadêmica");
        assertThatThrownBy(()->platform.createFaq("admin@ifpe.edu.br","Longa?","x".repeat(401),"Vida acadêmica")).hasMessageContaining("400");
        platform.updateFaq("admin@ifpe.edu.br",item.getId(),"Onde fica a coordenação de ADS?","No bloco administrativo, sala 10.","Vida acadêmica");
        assertThat(platform.faq()).anySatisfy(f->assertThat(f.getQuestion()).isEqualTo("Onde fica a coordenação de ADS?"));
        platform.deleteFaq("admin@ifpe.edu.br",item.getId());
        assertThat(platform.faq()).noneMatch(f->f.getId().equals(item.getId()));
    }

    @Test
    void profileStepsAndNotificationsArePersisted() {
        var child=newChild("perfil");
        assertThat(platform.updateSteps(child.getEmail(),List.of("conhecer_padrinho","guia_campus")).getCompletedSteps()).contains("conhecer_padrinho","guia_campus");
        assertThat(platform.markNotificationsRead(child.getEmail(),List.of("n1","n2")).getReadNotifications()).contains("n1","n2");
        assertThat(platform.archiveNotifications(child.getEmail(),List.of("n1")).getArchivedNotifications()).contains("n1");
        assertThat(platform.updatePhoto(child.getEmail(),"data:image/png;base64,AAAA").getAvatarUrl()).startsWith("data:image/png");
    }

    @Test
    void acceptsOnlyInstitutionalEmailAndStrongPassword() {
        assertThat(auth.register("Aluna Discente","aluna@discente.ifpe.edu.br","senha123",Role.AFILHADO).getId()).isNotNull();
        assertThatThrownBy(()->auth.register("Aluno Gmail","aluno@gmail.com","senha123",Role.AFILHADO)).hasMessageContaining("institucional");
        assertThatThrownBy(()->auth.register("Aluno Falso","aluno@ifpe.edu.br.com","senha123",Role.AFILHADO)).hasMessageContaining("institucional");
        assertThatThrownBy(()->auth.register("Aluno Curto","curto@ifpe.edu.br","abc12",Role.AFILHADO)).hasMessageContaining("8 a 64");
        assertThatThrownBy(()->auth.register("Aluno Letras","letras@ifpe.edu.br","somenteletras",Role.AFILHADO)).hasMessageContaining("número");
        assertThatThrownBy(()->auth.register("Admin Falso","adm@ifpe.edu.br","senha123",Role.ADMIN)).hasMessageContaining("Administrador");
    }
}
