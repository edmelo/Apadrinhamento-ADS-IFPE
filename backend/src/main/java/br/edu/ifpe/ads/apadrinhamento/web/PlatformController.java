package br.edu.ifpe.ads.apadrinhamento.web;

import br.edu.ifpe.ads.apadrinhamento.service.PlatformService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;
import static br.edu.ifpe.ads.apadrinhamento.web.ApiDtos.*;

/**
 * API REST. As mudanças de estado usam rotas de AÇÃO (accept, refuse, cancel, end, complete)
 * para que cada caso de uso do UML tenha um endpoint com nome claro.
 */
@RestController @RequestMapping("/api")
public class PlatformController {
    private final PlatformService service;
    public PlatformController(PlatformService service){this.service=service;}

    // Usuário
    @GetMapping("/users/me") UserView me(Principal p){return UserView.of(service.user(p.getName()));}
    @PutMapping("/users/me") UserView profile(Principal p,@Valid @RequestBody ProfileRequest r){return UserView.of(service.updateProfile(p.getName(),r.name(),r.period(),r.interests(),r.availability(),r.availabilitySlots(),r.bio(),r.avatarUrl()));}
    @PostMapping("/users/me/photo") UserView photo(Principal p,@RequestBody PhotoRequest r){return UserView.of(service.updatePhoto(p.getName(),r.avatarUrl()));}
    @PutMapping("/users/me/steps") UserView steps(Principal p,@RequestBody StepsRequest r){return UserView.of(service.updateSteps(p.getName(),r.completedSteps()));}
    @PostMapping("/notifications/read") UserView markNotificationsRead(Principal p,@RequestBody NotificationActionRequest r){return UserView.of(service.markNotificationsRead(p.getName(),r.ids()));}
    @PostMapping("/notifications/archive") UserView archiveNotifications(Principal p,@RequestBody NotificationActionRequest r){return UserView.of(service.archiveNotifications(p.getName(),r.ids()));}

    // Padrinhos e pedidos de apadrinhamento
    @GetMapping("/mentors") List<MentorView> mentors(){return service.mentors().stream().map(MentorView::of).toList();}
    @GetMapping("/mentorships") List<MentorshipView> mentorships(Principal p){return service.myMentorships(p.getName()).stream().map(m->MentorshipView.of(m,service.isReviewed(m.getId()))).toList();}
    @PostMapping("/mentorships") @PreAuthorize("hasRole('AFILHADO')") MentorshipView request(Principal p,@Valid @RequestBody MentorshipRequest r){return MentorshipView.of(service.requestMentorship(p.getName(),r.mentorId(),r.message()));}
    @PostMapping("/mentorships/{id}/accept") @PreAuthorize("hasRole('PADRINHO')") MentorshipView accept(Principal p,@PathVariable Long id){return MentorshipView.of(service.acceptMentorship(p.getName(),id));}
    @PostMapping("/mentorships/{id}/refuse") @PreAuthorize("hasRole('PADRINHO')") MentorshipView refuse(Principal p,@PathVariable Long id){return MentorshipView.of(service.refuseMentorship(p.getName(),id));}
    @PostMapping("/mentorships/{id}/cancel") @PreAuthorize("hasRole('AFILHADO')") MentorshipView cancelRequest(Principal p,@PathVariable Long id){return MentorshipView.of(service.cancelMentorshipRequest(p.getName(),id));}
    @PostMapping("/mentorships/{id}/end") MentorshipView end(Principal p,@PathVariable Long id){return MentorshipView.of(service.endMentorship(p.getName(),id));}

    // Mensagens
    @GetMapping("/chat/contacts") List<ChatContactView> chatContacts(Principal p){return service.chatContacts(p.getName()).stream().map(ChatContactView::of).toList();}
    @GetMapping("/mentorships/{id}/messages") List<ChatMessageView> messages(Principal p,@PathVariable Long id){return service.messages(p.getName(),id).stream().map(ChatMessageView::of).toList();}
    @PostMapping("/mentorships/{id}/messages") ChatMessageView sendMessage(Principal p,@PathVariable Long id,@Valid @RequestBody ChatMessageRequest r){return ChatMessageView.of(service.sendMessage(p.getName(),id,r.content()));}

    // Encontros
    @GetMapping("/meetings") List<MeetingView> meetings(Principal p){return service.myMeetings(p.getName()).stream().map(MeetingView::of).toList();}
    @PostMapping("/meetings") MeetingView propose(Principal p,@Valid @RequestBody MeetingRequest r){return MeetingView.of(service.proposeMeeting(p.getName(),r.mentorshipId(),r.title(),r.startsAt(),r.durationMinutes(),r.format()));}
    @PostMapping("/meetings/{id}/accept") MeetingView acceptMeeting(Principal p,@PathVariable Long id){return MeetingView.of(service.acceptMeeting(p.getName(),id));}
    @PostMapping("/meetings/{id}/refuse") MeetingView refuseMeeting(Principal p,@PathVariable Long id){return MeetingView.of(service.refuseMeeting(p.getName(),id));}
    @PostMapping("/meetings/{id}/cancel") MeetingView cancelMeeting(Principal p,@PathVariable Long id){return MeetingView.of(service.cancelMeeting(p.getName(),id));}
    @PostMapping("/meetings/{id}/complete") MeetingView completeMeeting(Principal p,@PathVariable Long id){return MeetingView.of(service.completeMeeting(p.getName(),id));}

    // Fórum
    @GetMapping("/forum/meta") ForumMetaView forumMeta(){return new ForumMetaView(PlatformService.FORUM_CATEGORIES);}
    @GetMapping("/questions") List<QuestionView> questions(Principal p){return service.questions(p.getName()).stream().map(QuestionView::of).toList();}
    @GetMapping("/questions/{id}") QuestionView question(Principal p,@PathVariable Long id){return QuestionView.of(service.question(p.getName(),id));}
    @PostMapping("/questions") QuestionView createQuestion(Principal p,@Valid @RequestBody QuestionRequest r){var q=service.createQuestion(p.getName(),r.title(),r.content(),r.category());return QuestionView.of(service.question(p.getName(),q.getId()));}
    @PostMapping("/questions/{id}/vote") QuestionView voteQuestion(Principal p,@PathVariable Long id){return QuestionView.of(service.toggleQuestionVote(p.getName(),id));}
    @GetMapping("/questions/{id}/answers") List<AnswerView> answers(Principal p,@PathVariable Long id){return service.answers(p.getName(),id).stream().map(AnswerView::of).toList();}
    @PostMapping("/questions/{id}/answers") ResponseEntity<Void> answer(Principal p,@PathVariable Long id,@Valid @RequestBody AnswerRequest r){service.createAnswer(p.getName(),id,r.content());return ResponseEntity.noContent().build();}
    @PostMapping("/questions/{id}/accept/{answerId}") QuestionView acceptAnswer(Principal p,@PathVariable Long id,@PathVariable Long answerId){return QuestionView.of(service.acceptAnswer(p.getName(),id,answerId));}
    @PostMapping("/answers/{id}/vote") AnswerView voteAnswer(Principal p,@PathVariable Long id){return AnswerView.of(service.toggleAnswerVote(p.getName(),id));}

    // FAQ
    @GetMapping("/faq") List<FaqView> faq(){return service.faq().stream().map(FaqView::of).toList();}
    @PostMapping("/faq") @PreAuthorize("hasRole('ADMIN')") FaqView createFaq(Principal p,@Valid @RequestBody FaqRequest r){return FaqView.of(service.createFaq(p.getName(),r.question(),r.answer(),r.category()));}
    @PutMapping("/faq/{id}") @PreAuthorize("hasRole('ADMIN')") FaqView updateFaq(Principal p,@PathVariable Long id,@Valid @RequestBody FaqRequest r){return FaqView.of(service.updateFaq(p.getName(),id,r.question(),r.answer(),r.category()));}
    @DeleteMapping("/faq/{id}") @PreAuthorize("hasRole('ADMIN')") ResponseEntity<Void> deleteFaq(Principal p,@PathVariable Long id){service.deleteFaq(p.getName(),id);return ResponseEntity.noContent().build();}

    // Avaliação e administração
    @PostMapping("/reviews") @PreAuthorize("hasRole('AFILHADO')") ReviewView review(Principal p,@Valid @RequestBody ReviewRequest r){return ReviewView.of(service.createReview(p.getName(),r.mentorshipId(),r.rating(),r.comment()));}
    @GetMapping("/admin/indicators") @PreAuthorize("hasRole('ADMIN')") Map<String,Long> indicators(){return service.indicators();}
    @GetMapping("/admin/pending") @PreAuthorize("hasRole('ADMIN')") List<MentorshipView> pending(){return service.pending().stream().map(MentorshipView::of).toList();}
}
