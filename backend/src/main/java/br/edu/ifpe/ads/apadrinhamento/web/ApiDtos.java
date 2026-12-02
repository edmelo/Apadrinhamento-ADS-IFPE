package br.edu.ifpe.ads.apadrinhamento.web;

import br.edu.ifpe.ads.apadrinhamento.domain.*;
import br.edu.ifpe.ads.apadrinhamento.service.PlatformService.*;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;

final class ApiDtos {
    private ApiDtos(){}
    static List<String> splitCsv(String raw){
        if(raw==null||raw.isBlank())return List.of();
        return Arrays.stream(raw.split(",")).map(String::trim).filter(s->!s.isEmpty()).distinct().toList();
    }

    // Autenticação e usuário
    record LoginRequest(@Email String email,@NotBlank String password){}
    record RegisterRequest(String name,String email,String password,Role role){}
    record AuthResponse(String token,UserView user){}
    record ProfileRequest(@NotBlank String name,String period,String interests,String availability,String availabilitySlots,String bio,String avatarUrl){}
    record PhotoRequest(String avatarUrl){}
    record StepsRequest(List<String> completedSteps){}
    record NotificationActionRequest(List<String> ids){}
    record UserView(Long id,String name,String email,Role role,String period,String interests,String availability,String availabilitySlots,String bio,String avatarUrl,List<String> completedSteps,List<String> readNotifications,List<String> archivedNotifications){
        static UserView of(UserAccount u){
            return new UserView(u.getId(),u.getName(),u.getEmail(),u.getRole(),u.getPeriod(),u.getInterests(),u.getAvailability(),u.getAvailabilitySlots(),
                u.getBio(),u.getAvatarUrl(),splitCsv(u.getCompletedSteps()),splitCsv(u.getReadNotifications()),splitCsv(u.getArchivedNotifications()));
        }
    }
    /** Dados públicos de outro usuário (sem e-mail e sem estado de notificações). */
    record PersonView(Long id,String name,Role role,String period,String interests,String availability,String availabilitySlots,String bio,String avatarUrl){
        static PersonView of(UserAccount u){return new PersonView(u.getId(),u.getName(),u.getRole(),u.getPeriod(),u.getInterests(),u.getAvailability(),u.getAvailabilitySlots(),u.getBio(),u.getAvatarUrl());}
    }
    record MentorView(PersonView mentor,long activeGodchildren,int capacity,boolean hasVacancy){
        static MentorView of(MentorInfo i){return new MentorView(PersonView.of(i.mentor()),i.activeGodchildren(),i.capacity(),i.activeGodchildren()<i.capacity());}
    }

    // Apadrinhamento
    record MentorshipRequest(@NotNull Long mentorId,@NotBlank @Size(min=10,max=500) String message){}
    record MentorshipView(Long id,PersonView mentor,PersonView godchild,MentorshipStatus status,String message,Instant requestedAt,Instant updatedAt,boolean reviewed){
        static MentorshipView of(Mentorship m){return of(m,false);}
        static MentorshipView of(Mentorship m,boolean reviewed){return new MentorshipView(m.getId(),PersonView.of(m.getMentor()),PersonView.of(m.getGodchild()),m.getStatus(),m.getMessage(),m.getRequestedAt(),m.getUpdatedAt(),reviewed);}
    }

    // Encontros
    record MeetingRequest(@NotNull Long mentorshipId,@NotBlank @Size(max=120) String title,@NotNull LocalDateTime startsAt,@Min(15)@Max(240)int durationMinutes,String format){}
    record MeetingView(Long id,Long mentorshipId,String title,LocalDateTime startsAt,int durationMinutes,String format,MeetingStatus status,Role proposedBy){
        static MeetingView of(Meeting m){return new MeetingView(m.getId(),m.getMentorship().getId(),m.getTitle(),m.getStartsAt(),m.getDurationMinutes(),m.getFormat(),m.getStatus(),m.getProposedBy());}
    }

    // Mensagens
    record ChatMessageRequest(@NotBlank @Size(max=2000) String content){}
    record ChatMessageView(Long id,Long mentorshipId,PersonView sender,String content,Instant createdAt){
        static ChatMessageView of(ChatMessage c){return new ChatMessageView(c.getId(),c.getMentorship().getId(),PersonView.of(c.getSender()),c.getContent(),c.getCreatedAt());}
    }
    record ChatContactView(Long mentorshipId,PersonView contact,MentorshipStatus mentorshipStatus,boolean canSend,String lastMessage,Instant lastMessageAt,String lastMessageSenderName,LocalDateTime nextMeetingAt){
        static ChatContactView of(ChatContactInfo c){return new ChatContactView(c.mentorshipId(),PersonView.of(c.contact()),c.mentorshipStatus(),c.canSend(),c.lastMessage(),c.lastMessageAt(),c.lastMessageSenderName(),c.nextMeetingAt());}
    }

    // Fórum
    record QuestionRequest(@NotBlank @Size(min=10,max=150) String title,@NotBlank @Size(max=3000) String content,@NotBlank String category){}
    record QuestionView(Long id,PersonView author,String title,String content,String category,Instant createdAt,long votes,long answerCount,boolean votedByMe,Long acceptedAnswerId){
        static QuestionView of(QuestionSummary s){var q=s.question();return new QuestionView(q.getId(),PersonView.of(q.getAuthor()),q.getTitle(),q.getContent(),q.getCategory(),q.getCreatedAt(),s.votes(),s.answerCount(),s.votedByMe(),q.getAcceptedAnswerId());}
    }
    record AnswerRequest(@NotBlank @Size(max=3000) String content){}
    record AnswerView(Long id,PersonView author,String content,Instant createdAt,long votes,boolean votedByMe,boolean accepted){
        static AnswerView of(AnswerInfo i){var a=i.answer();return new AnswerView(a.getId(),PersonView.of(a.getAuthor()),a.getContent(),a.getCreatedAt(),i.votes(),i.votedByMe(),i.accepted());}
    }
    record ForumMetaView(List<String> categories){}

    // FAQ
    record FaqRequest(@NotBlank @Size(max=120) String question,@NotBlank @Size(max=400) String answer,@NotBlank String category){}
    record FaqView(Long id,String question,String answer,String category,Instant updatedAt){
        static FaqView of(FaqItem f){return new FaqView(f.getId(),f.getQuestion(),f.getAnswer(),f.getCategory(),f.getUpdatedAt());}
    }

    // Avaliação
    record ReviewRequest(@NotNull Long mentorshipId,@Min(1)@Max(5)int rating,@Size(max=1500) String comment){}
    record ReviewView(Long id,Long mentorshipId,int rating,String comment,Instant createdAt){
        static ReviewView of(Review r){return new ReviewView(r.getId(),r.getMentorship().getId(),r.getRating(),r.getComment(),r.getCreatedAt());}
    }
}
