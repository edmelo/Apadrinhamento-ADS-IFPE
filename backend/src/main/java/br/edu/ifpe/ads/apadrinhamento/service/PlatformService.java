package br.edu.ifpe.ads.apadrinhamento.service;

import br.edu.ifpe.ads.apadrinhamento.domain.*;
import br.edu.ifpe.ads.apadrinhamento.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Regras de negócio da plataforma. Cada regra está identificada com o código usado em
 * docs/revisao-orientador/02-glossario-e-regras-de-negocio.md (ex.: RN01).
 */
@Service @Transactional
public class PlatformService {
    /** RN02 - quantidade máxima de afilhados ativos por padrinho. */
    public static final int MAX_GODCHILDREN_PER_MENTOR=3;
    public static final List<String> FORUM_CATEGORIES=List.of("Lógica e programação","Disciplinas e provas","Rotina acadêmica","Estágio e carreira","Vida no campus");
    public static final List<String> FAQ_CATEGORIES=List.of("Apadrinhamento","Encontros e mensagens","Conta e perfil","Vida acadêmica");

    private final UserRepository users;
    private final MentorshipRepository mentorships;
    private final MeetingRepository meetings;
    private final QuestionRepository questions;
    private final AnswerRepository answers;
    private final QuestionVoteRepository questionVotes;
    private final AnswerVoteRepository answerVotes;
    private final FaqItemRepository faq;
    private final ReviewRepository reviews;
    private final ChatMessageRepository messages;

    public PlatformService(UserRepository users,MentorshipRepository mentorships,MeetingRepository meetings,QuestionRepository questions,AnswerRepository answers,
                           QuestionVoteRepository questionVotes,AnswerVoteRepository answerVotes,FaqItemRepository faq,ReviewRepository reviews,ChatMessageRepository messages){
        this.users=users;this.mentorships=mentorships;this.meetings=meetings;this.questions=questions;this.answers=answers;
        this.questionVotes=questionVotes;this.answerVotes=answerVotes;this.faq=faq;this.reviews=reviews;this.messages=messages;
    }

    // ---------------------------------------------------------------- Usuário e perfil

    public UserAccount user(String email){return users.findByEmailIgnoreCase(email).orElseThrow(()->new IllegalArgumentException("Usuário não encontrado"));}

    public UserAccount updateProfile(String email,String name,String period,String interests,String availability,String availabilitySlots,String bio,String avatarUrl){
        var u=user(email);
        if(name!=null&&!name.isBlank())u.setName(name.trim());
        u.setPeriod(period);
        u.setInterests(interests);
        if(availabilitySlots!=null)u.setAvailabilitySlots(availabilitySlots);
        if(availability!=null)u.setAvailability(availability);
        u.setBio(bio);
        if(avatarUrl!=null)u.setAvatarUrl(avatarUrl.isBlank()?null:avatarUrl);
        return users.save(u);
    }

    public UserAccount updatePhoto(String email,String avatarUrl){
        var u=user(email);
        u.setAvatarUrl(avatarUrl==null||avatarUrl.isBlank()?null:avatarUrl.trim());
        return users.save(u);
    }

    public UserAccount updateSteps(String email,List<String> completedSteps){
        var u=user(email);
        u.setCompletedSteps(joinCsv(splitCsv(""),completedSteps));
        return users.save(u);
    }

    public UserAccount markNotificationsRead(String email,List<String> ids){
        var u=user(email);
        u.setReadNotifications(joinCsv(splitCsv(u.getReadNotifications()),ids));
        return users.save(u);
    }

    public UserAccount archiveNotifications(String email,List<String> ids){
        var u=user(email);
        u.setReadNotifications(joinCsv(splitCsv(u.getReadNotifications()),ids));
        u.setArchivedNotifications(joinCsv(splitCsv(u.getArchivedNotifications()),ids));
        return users.save(u);
    }

    // ---------------------------------------------------------------- Padrinhos

    public List<MentorInfo> mentors(){
        return users.findByRoleAndActiveTrue(Role.PADRINHO).stream()
            .map(u->new MentorInfo(u,mentorships.countByMentorIdAndStatus(u.getId(),MentorshipStatus.ATIVO),MAX_GODCHILDREN_PER_MENTOR))
            .toList();
    }

    // ---------------------------------------------------------------- Pedido de apadrinhamento

    /** UC: Enviar pedido de apadrinhamento (afilhado). */
    public Mentorship requestMentorship(String email,Long mentorId,String message){
        var child=user(email);
        if(child.getRole()!=Role.AFILHADO)throw new IllegalArgumentException("Somente afilhados podem enviar pedidos de apadrinhamento");
        String text=message==null?"":message.trim();
        if(text.length()<10)throw new IllegalArgumentException("Escreva uma mensagem de apresentação com pelo menos 10 caracteres");
        if(text.length()>500)throw new IllegalArgumentException("A mensagem de apresentação deve ter no máximo 500 caracteres");
        // RN01 - o afilhado tem no máximo um pedido pendente OU um apadrinhamento ativo
        if(mentorships.existsByGodchildIdAndStatusIn(child.getId(),List.of(MentorshipStatus.PENDENTE,MentorshipStatus.ATIVO)))
            throw new IllegalArgumentException("Você já tem um pedido pendente ou um padrinho ativo. Cancele o pedido ou encerre o apadrinhamento antes de enviar outro.");
        var mentor=users.findById(mentorId).filter(u->u.getRole()==Role.PADRINHO&&u.isActive()).orElseThrow(()->new IllegalArgumentException("Padrinho não encontrado"));
        ensureMentorHasCapacity(mentor);
        return mentorships.save(new Mentorship(mentor,child,text));
    }

    /** UC: Responder pedido -> aceitar (padrinho). */
    public Mentorship acceptMentorship(String email,Long id){
        var actor=user(email);
        var m=mentorship(id);
        if(!m.isMentor(actor))throw new IllegalArgumentException("Somente o padrinho que recebeu o pedido pode aceitá-lo");
        requireStatus(m,MentorshipStatus.PENDENTE,"Somente pedidos pendentes podem ser aceitos");
        ensureMentorHasCapacity(m.getMentor());
        m.setStatus(MentorshipStatus.ATIVO);
        return mentorships.save(m);
    }

    /** UC: Responder pedido -> recusar (padrinho). */
    public Mentorship refuseMentorship(String email,Long id){
        var actor=user(email);
        var m=mentorship(id);
        if(!m.isMentor(actor))throw new IllegalArgumentException("Somente o padrinho que recebeu o pedido pode recusá-lo");
        requireStatus(m,MentorshipStatus.PENDENTE,"Somente pedidos pendentes podem ser recusados");
        m.setStatus(MentorshipStatus.RECUSADO);
        return mentorships.save(m);
    }

    /** UC: Cancelar pedido (afilhado), antes da resposta do padrinho. O registro é mantido para histórico. */
    public Mentorship cancelMentorshipRequest(String email,Long id){
        var actor=user(email);
        var m=mentorship(id);
        if(!m.isGodchild(actor))throw new IllegalArgumentException("Somente o afilhado que enviou o pedido pode cancelá-lo");
        requireStatus(m,MentorshipStatus.PENDENTE,"Somente pedidos pendentes podem ser cancelados");
        m.setStatus(MentorshipStatus.CANCELADO);
        return mentorships.save(m);
    }

    /** UC: Encerrar apadrinhamento (padrinho ou afilhado). RN05 - encontros futuros são cancelados. */
    public Mentorship endMentorship(String email,Long id){
        var actor=user(email);
        var m=mentorship(id);
        if(!m.isParticipant(actor))throw new IllegalArgumentException("Você não participa deste apadrinhamento");
        requireStatus(m,MentorshipStatus.ATIVO,"Somente apadrinhamentos ativos podem ser encerrados");
        m.setStatus(MentorshipStatus.ENCERRADO);
        meetingsOf(m).stream().filter(Meeting::occupiesSchedule).forEach(me->{me.setStatus(MeetingStatus.CANCELADO);meetings.save(me);});
        return mentorships.save(m);
    }

    public List<Mentorship> myMentorships(String email){
        var u=user(email);
        return mentorships.findByMentorIdOrGodchildIdOrderByRequestedAtDesc(u.getId(),u.getId());
    }

    public boolean isReviewed(Long mentorshipId){
        return mentorshipId!=null&&reviews.existsByMentorshipId(mentorshipId);
    }

    private void ensureMentorHasCapacity(UserAccount mentor){
        if(mentorships.countByMentorIdAndStatus(mentor.getId(),MentorshipStatus.ATIVO)>=MAX_GODCHILDREN_PER_MENTOR)
            throw new IllegalArgumentException("Este padrinho já acompanha "+MAX_GODCHILDREN_PER_MENTOR+" afilhados e não tem vagas no momento");
    }

    // ---------------------------------------------------------------- Encontros

    public List<Meeting> myMeetings(String email){return meetings.findForUser(user(email).getId());}

    /** UC: Propor encontro. Padrinho e afilhado usam a mesma ação; o outro participante responde. */
    public Meeting proposeMeeting(String email,Long mentorshipId,String title,LocalDateTime startsAt,int duration,String format){
        var actor=user(email);
        var m=mentorship(mentorshipId);
        if(!m.isParticipant(actor))throw new IllegalArgumentException("Você não participa deste apadrinhamento");
        // RN06 - encontros só existem dentro de um apadrinhamento ativo
        requireStatus(m,MentorshipStatus.ATIVO,"Só é possível propor encontros em um apadrinhamento ativo");
        if(startsAt==null||!startsAt.isAfter(LocalDateTime.now()))throw new IllegalArgumentException("Escolha uma data e horário no futuro");
        var start=startsAt.withSecond(0).withNano(0);
        int dur=duration>0?duration:45;
        validateNoConflict(m,start,dur,null);
        return meetings.save(new Meeting(m,title.trim(),start,dur,format,m.isMentor(actor)?Role.PADRINHO:Role.AFILHADO));
    }

    /** UC: Responder proposta -> aceitar. RN07 - somente quem NÃO propôs pode aceitar. */
    public Meeting acceptMeeting(String email,Long id){
        var meeting=meeting(id);
        var actor=user(email);
        ensureIsResponder(actor,meeting);
        requireMeetingStatus(meeting,MeetingStatus.PROPOSTO,"Somente propostas pendentes podem ser aceitas");
        if(!meeting.getStartsAt().isAfter(LocalDateTime.now()))throw new IllegalArgumentException("Esta proposta já passou do horário e não pode ser aceita");
        validateNoConflict(meeting.getMentorship(),meeting.getStartsAt(),meeting.getDurationMinutes(),meeting.getId());
        meeting.setStatus(MeetingStatus.CONFIRMADO);
        return meetings.save(meeting);
    }

    /** UC: Responder proposta -> recusar. RN07 - somente quem NÃO propôs pode recusar. */
    public Meeting refuseMeeting(String email,Long id){
        var meeting=meeting(id);
        ensureIsResponder(user(email),meeting);
        requireMeetingStatus(meeting,MeetingStatus.PROPOSTO,"Somente propostas pendentes podem ser recusadas");
        meeting.setStatus(MeetingStatus.RECUSADO);
        return meetings.save(meeting);
    }

    /** UC: Cancelar encontro. Proposta: só quem propôs. Encontro confirmado: qualquer participante, antes do início. */
    public Meeting cancelMeeting(String email,Long id){
        var meeting=meeting(id);
        var actor=user(email);
        ensureParticipant(actor,meeting.getMentorship());
        if(meeting.getStatus()==MeetingStatus.PROPOSTO){
            if(!isProposer(actor,meeting))throw new IllegalArgumentException("Você não propôs este encontro. Use a opção Recusar.");
        }else if(meeting.getStatus()==MeetingStatus.CONFIRMADO){
            if(!meeting.getStartsAt().isAfter(LocalDateTime.now()))throw new IllegalArgumentException("Encontros que já começaram não podem ser cancelados");
        }else{
            throw new IllegalArgumentException("Este encontro não pode mais ser cancelado");
        }
        meeting.setStatus(MeetingStatus.CANCELADO);
        return meetings.save(meeting);
    }

    /** UC: Marcar encontro como realizado. RN08 - só depois do horário de início de um encontro confirmado. */
    public Meeting completeMeeting(String email,Long id){
        var meeting=meeting(id);
        ensureParticipant(user(email),meeting.getMentorship());
        requireMeetingStatus(meeting,MeetingStatus.CONFIRMADO,"Somente encontros confirmados podem ser marcados como realizados");
        if(meeting.getStartsAt().isAfter(LocalDateTime.now()))throw new IllegalArgumentException("O encontro ainda não aconteceu");
        meeting.setStatus(MeetingStatus.CONCLUIDO);
        return meetings.save(meeting);
    }

    /** RN09 - padrinho e afilhado não podem ter dois encontros ativos no mesmo horário. */
    private void validateNoConflict(Mentorship m,LocalDateTime startsAt,int durationMinutes,Long ignoreMeetingId){
        LocalDateTime endsAt=startsAt.plusMinutes(durationMinutes);
        Set<Meeting> related=new LinkedHashSet<>();
        related.addAll(meetings.findForUser(m.getMentor().getId()));
        related.addAll(meetings.findForUser(m.getGodchild().getId()));
        for(Meeting existing:related){
            if(Objects.equals(existing.getId(),ignoreMeetingId)||!existing.occupiesSchedule())continue;
            if(existing.getStartsAt().isBefore(endsAt)&&startsAt.isBefore(existing.getEndsAt()))
                throw new IllegalArgumentException("Conflito de horário: já existe um encontro proposto ou confirmado nesse período");
        }
    }

    private boolean isProposer(UserAccount actor,Meeting meeting){
        var m=meeting.getMentorship();
        return meeting.getProposedBy()==Role.PADRINHO?m.isMentor(actor):m.isGodchild(actor);
    }

    private void ensureIsResponder(UserAccount actor,Meeting meeting){
        ensureParticipant(actor,meeting.getMentorship());
        if(isProposer(actor,meeting))throw new IllegalArgumentException("Quem propôs o encontro não pode responder à própria proposta");
    }

    // ---------------------------------------------------------------- Mensagens

    /** Lista de conversas: apadrinhamentos ativos e encerrados que tenham histórico. */
    public List<ChatContactInfo> chatContacts(String email){
        var actor=user(email);
        var now=LocalDateTime.now();
        List<ChatContactInfo> list=new ArrayList<>();
        for(Mentorship m:myMentorships(email)){
            long count=messages.countByMentorshipId(m.getId());
            boolean visible=m.getStatus()==MentorshipStatus.ATIVO||(m.getStatus()==MentorshipStatus.ENCERRADO&&count>0);
            if(!visible)continue;
            var last=messages.findTopByMentorshipIdOrderByCreatedAtDesc(m.getId()).orElse(null);
            var next=meetingsOf(m).stream().filter(me->me.occupiesSchedule()&&me.getStartsAt().isAfter(now)).map(Meeting::getStartsAt).min(LocalDateTime::compareTo).orElse(null);
            Instant sortKey=last!=null&&last.getCreatedAt()!=null?last.getCreatedAt():(m.getUpdatedAt()!=null?m.getUpdatedAt():(m.getRequestedAt()!=null?m.getRequestedAt():Instant.EPOCH));
            list.add(new ChatContactInfo(m.getId(),m.isMentor(actor)?m.getGodchild():m.getMentor(),m.getStatus(),
                m.getStatus()==MentorshipStatus.ATIVO,
                last==null?null:last.getContent(),last==null?null:last.getCreatedAt(),last==null?null:last.getSender().getName(),
                next,sortKey));
        }
        list.sort(Comparator.comparing(ChatContactInfo::canSend).reversed().thenComparing(ChatContactInfo::sortKey,Comparator.nullsLast(Comparator.reverseOrder())));
        return list;
    }

    public List<ChatMessage> messages(String email,Long mentorshipId){
        var m=mentorship(mentorshipId);
        ensureParticipant(user(email),m);
        return messages.findByMentorshipIdOrderByCreatedAtAsc(mentorshipId);
    }

    /** RN10 - mensagens podem ser enviadas enquanto o apadrinhamento estiver ativo. */
    public ChatMessage sendMessage(String email,Long mentorshipId,String content){
        var actor=user(email);
        var m=mentorship(mentorshipId);
        ensureParticipant(actor,m);
        requireStatus(m,MentorshipStatus.ATIVO,"As mensagens só podem ser enviadas enquanto o apadrinhamento estiver ativo");
        String text=content==null?"":content.trim();
        if(text.isEmpty())throw new IllegalArgumentException("Digite uma mensagem");
        return messages.save(new ChatMessage(m,actor,text));
    }

    // ---------------------------------------------------------------- Fórum

    public List<QuestionSummary> questions(String email){
        var me=user(email);
        return questions.findByVisibleTrueOrderByCreatedAtDesc().stream().map(q->summary(q,me)).toList();
    }

    public QuestionSummary question(String email,Long id){return summary(visibleQuestion(id),user(email));}

    public Question createQuestion(String email,String title,String content,String category){
        if(!FORUM_CATEGORIES.contains(category))throw new IllegalArgumentException("Categoria inválida");
        return questions.save(new Question(user(email),title.trim(),content.trim(),category));
    }

    /** Respostas ordenadas como no Stack Overflow: aceita primeiro, depois mais votadas, depois mais antigas. */
    public List<AnswerInfo> answers(String email,Long questionId){
        var me=user(email);
        var q=visibleQuestion(questionId);
        return answers.findByQuestionIdAndVisibleTrueOrderByCreatedAt(questionId).stream()
            .map(a->new AnswerInfo(a,answerVotes.countByAnswerId(a.getId()),answerVotes.findByAnswerIdAndVoterId(a.getId(),me.getId()).isPresent(),Objects.equals(q.getAcceptedAnswerId(),a.getId())))
            .sorted(Comparator.comparing(AnswerInfo::accepted).reversed().thenComparing(AnswerInfo::votes,Comparator.reverseOrder()).thenComparing(i->i.answer().getCreatedAt()))
            .toList();
    }

    public Answer createAnswer(String email,Long questionId,String content){
        return answers.save(new Answer(visibleQuestion(questionId),user(email),content.trim()));
    }

    /** RN11 - um voto por usuário; clicar de novo remove o voto; não é possível votar no próprio conteúdo. */
    public QuestionSummary toggleQuestionVote(String email,Long questionId){
        var me=user(email);
        var q=visibleQuestion(questionId);
        if(Objects.equals(q.getAuthor().getId(),me.getId()))throw new IllegalArgumentException("Você não pode votar na sua própria pergunta");
        questionVotes.findByQuestionIdAndVoterId(q.getId(),me.getId()).ifPresentOrElse(questionVotes::delete,()->questionVotes.save(new QuestionVote(q,me)));
        return summary(q,me);
    }

    public AnswerInfo toggleAnswerVote(String email,Long answerId){
        var me=user(email);
        var a=answers.findById(answerId).filter(Answer::isVisible).orElseThrow(()->new IllegalArgumentException("Resposta não encontrada"));
        if(Objects.equals(a.getAuthor().getId(),me.getId()))throw new IllegalArgumentException("Você não pode votar na sua própria resposta");
        answerVotes.findByAnswerIdAndVoterId(a.getId(),me.getId()).ifPresentOrElse(answerVotes::delete,()->answerVotes.save(new AnswerVote(a,me)));
        return new AnswerInfo(a,answerVotes.countByAnswerId(a.getId()),answerVotes.findByAnswerIdAndVoterId(a.getId(),me.getId()).isPresent(),Objects.equals(a.getQuestion().getAcceptedAnswerId(),a.getId()));
    }

    /** RN12 - somente o autor da pergunta aceita uma resposta; clicar de novo desfaz o aceite. */
    public QuestionSummary acceptAnswer(String email,Long questionId,Long answerId){
        var me=user(email);
        var q=visibleQuestion(questionId);
        if(!Objects.equals(q.getAuthor().getId(),me.getId()))throw new IllegalArgumentException("Somente o autor da pergunta pode aceitar uma resposta");
        var a=answers.findById(answerId).filter(x->x.isVisible()&&Objects.equals(x.getQuestion().getId(),q.getId())).orElseThrow(()->new IllegalArgumentException("Resposta não encontrada nesta pergunta"));
        q.setAcceptedAnswerId(Objects.equals(q.getAcceptedAnswerId(),a.getId())?null:a.getId());
        questions.save(q);
        return summary(q,me);
    }

    private QuestionSummary summary(Question q,UserAccount me){
        return new QuestionSummary(q,questionVotes.countByQuestionId(q.getId()),answers.countByQuestionIdAndVisibleTrue(q.getId()),
            questionVotes.findByQuestionIdAndVoterId(q.getId(),me.getId()).isPresent());
    }

    private Question visibleQuestion(Long id){return questions.findById(id).filter(Question::isVisible).orElseThrow(()->new IllegalArgumentException("Pergunta não encontrada"));}

    // ---------------------------------------------------------------- FAQ (conteúdo oficial)

    public List<FaqItem> faq(){return faq.findByVisibleTrueOrderByCategoryAscIdAsc();}

    public FaqItem createFaq(String email,String question,String answer,String category){
        requireAdmin(email);
        validateFaq(question,answer,category);
        return faq.save(new FaqItem(question.trim(),answer.trim(),category));
    }

    public FaqItem updateFaq(String email,Long id,String question,String answer,String category){
        requireAdmin(email);
        validateFaq(question,answer,category);
        var item=faq.findById(id).filter(FaqItem::isVisible).orElseThrow(()->new IllegalArgumentException("Item da FAQ não encontrado"));
        item.update(question.trim(),answer.trim(),category);
        return faq.save(item);
    }

    public void deleteFaq(String email,Long id){
        requireAdmin(email);
        var item=faq.findById(id).orElseThrow(()->new IllegalArgumentException("Item da FAQ não encontrado"));
        item.hide();
        faq.save(item);
    }

    /** RN13 - respostas da FAQ são curtas (até 400 caracteres); detalhes vão para o fórum. */
    private void validateFaq(String question,String answer,String category){
        if(!FAQ_CATEGORIES.contains(category))throw new IllegalArgumentException("Categoria inválida");
        if(question==null||question.isBlank()||question.length()>120)throw new IllegalArgumentException("A pergunta deve ter entre 1 e 120 caracteres");
        if(answer==null||answer.isBlank()||answer.length()>400)throw new IllegalArgumentException("A resposta deve ter entre 1 e 400 caracteres");
    }

    // ---------------------------------------------------------------- Avaliação e administração

    /** RN14 - o afilhado avalia uma única vez, depois de ao menos um encontro realizado. */
    public Review createReview(String email,Long mentorshipId,int rating,String comment){
        var actor=user(email);
        var m=mentorship(mentorshipId);
        if(!m.isGodchild(actor))throw new IllegalArgumentException("Somente o afilhado do apadrinhamento pode avaliar");
        if(meetingsOf(m).stream().noneMatch(me->me.getStatus()==MeetingStatus.CONCLUIDO))throw new IllegalArgumentException("A avaliação fica disponível depois do primeiro encontro realizado");
        if(reviews.existsByMentorshipId(mentorshipId))throw new IllegalArgumentException("Você já avaliou este apadrinhamento");
        return reviews.save(new Review(m,actor,rating,comment));
    }

    public Map<String,Long> indicators(){
        long unanswered=questions.findByVisibleTrueOrderByCreatedAtDesc().stream().filter(q->answers.countByQuestionIdAndVisibleTrue(q.getId())==0).count();
        var map=new LinkedHashMap<String,Long>();
        map.put("afilhados",users.countByRole(Role.AFILHADO));
        map.put("padrinhos",users.countByRole(Role.PADRINHO));
        map.put("apadrinhamentosAtivos",mentorships.countByStatus(MentorshipStatus.ATIVO));
        map.put("pedidosPendentes",mentorships.countByStatus(MentorshipStatus.PENDENTE));
        map.put("perguntasSemResposta",unanswered);
        return map;
    }

    public List<Mentorship> pending(){return mentorships.findByStatusOrderByRequestedAtAsc(MentorshipStatus.PENDENTE);}

    // ---------------------------------------------------------------- Auxiliares

    private Mentorship mentorship(Long id){return mentorships.findById(id).orElseThrow(()->new IllegalArgumentException("Apadrinhamento não encontrado"));}
    private Meeting meeting(Long id){return meetings.findById(id).orElseThrow(()->new IllegalArgumentException("Encontro não encontrado"));}
    private List<Meeting> meetingsOf(Mentorship m){return meetings.findForUser(m.getGodchild().getId()).stream().filter(me->Objects.equals(me.getMentorship().getId(),m.getId())).toList();}
    private void ensureParticipant(UserAccount u,Mentorship m){if(!m.isParticipant(u))throw new IllegalArgumentException("Você não participa deste apadrinhamento");}
    private void requireStatus(Mentorship m,MentorshipStatus expected,String message){if(m.getStatus()!=expected)throw new IllegalArgumentException(message);}
    private void requireMeetingStatus(Meeting m,MeetingStatus expected,String message){if(m.getStatus()!=expected)throw new IllegalArgumentException(message);}
    private void requireAdmin(String email){if(user(email).getRole()!=Role.ADMIN)throw new IllegalArgumentException("Somente a administração pode alterar a FAQ");}

    private static List<String> splitCsv(String raw){
        if(raw==null||raw.isBlank())return List.of();
        return Arrays.stream(raw.split(",")).map(String::trim).filter(s->!s.isEmpty()).toList();
    }
    private static String joinCsv(List<String> current,List<String> added){
        var set=new LinkedHashSet<>(current);
        if(added!=null)added.stream().filter(Objects::nonNull).map(String::trim).filter(s->!s.isEmpty()).forEach(set::add);
        return set.stream().collect(Collectors.joining(","));
    }

    // ---------------------------------------------------------------- Projeções de leitura

    public record MentorInfo(UserAccount mentor,long activeGodchildren,int capacity){}
    public record QuestionSummary(Question question,long votes,long answerCount,boolean votedByMe){}
    public record AnswerInfo(Answer answer,long votes,boolean votedByMe,boolean accepted){}
    public record ChatContactInfo(Long mentorshipId,UserAccount contact,MentorshipStatus mentorshipStatus,boolean canSend,
                                  String lastMessage,Instant lastMessageAt,String lastMessageSenderName,LocalDateTime nextMeetingAt,Instant sortKey){}
}
