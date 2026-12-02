package br.edu.ifpe.ads.apadrinhamento.config;

import br.edu.ifpe.ads.apadrinhamento.domain.*;
import br.edu.ifpe.ads.apadrinhamento.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.time.LocalDateTime;

/**
 * Dados de demonstração. Cada perfil tem algo para testar ao entrar:
 * - Ana (afilhada): padrinho ativo (João), uma proposta de encontro para responder e um encontro realizado (pode avaliar).
 * - João (padrinho): dois afilhados ativos e um pedido pendente da Beatriz para aceitar ou recusar.
 * - Beatriz (afilhada): pedido pendente enviado ao João (pode cancelar).
 * - Admin: indicadores, pedidos pendentes e manutenção da FAQ.
 */
@Configuration
public class DataSeeder {
    @Bean CommandLineRunner seed(UserRepository users,MentorshipRepository mentorships,MeetingRepository meetings,QuestionRepository questions,AnswerRepository answers,
                                 QuestionVoteRepository questionVotes,AnswerVoteRepository answerVotes,FaqItemRepository faq,ChatMessageRepository messages,PasswordEncoder encoder){return args->{
        if(faq.count()==0)seedFaq(faq);
        if(users.count()>0)return;

        var ana=student(users,encoder,"Ana Souza","ana@ifpe.edu.br","1º período","Lógica, front-end e organização","Segunda-feira|14:00|16:00;Quarta-feira|14:00|16:00","Quero conhecer melhor o curso e organizar meus estudos.");
        var lucas=student(users,encoder,"Lucas Oliveira","lucas@discente.ifpe.edu.br","1º período","Java, projetos e carreira","Quarta-feira|15:00|17:00","Busco orientação sobre projetos iniciais e estágio.");
        var beatriz=student(users,encoder,"Beatriz Lima","beatriz@discente.ifpe.edu.br","1º período","Java e rotina acadêmica","Terça-feira|14:00|16:00","Quero ajuda para organizar a rotina do primeiro período.");

        var joao=mentor(users,encoder,"João Mendes","joao@ifpe.edu.br","5º período","Java, projetos e rotina acadêmica","Segunda-feira|14:00|16:00;Quarta-feira|15:00|17:00");
        var camila=mentor(users,encoder,"Camila Torres","camila@ifpe.edu.br","6º período","Lógica, Java e projetos","Terça-feira|10:00|12:00;Quinta-feira|14:00|16:00");
        var rafael=mentor(users,encoder,"Rafael Nunes","rafael@ifpe.edu.br","4º período","Mobile, carreira e rotina acadêmica","Quarta-feira|18:30|20:30;Sexta-feira|14:00|16:00");
        var larissa=mentor(users,encoder,"Larissa Melo","larissa@ifpe.edu.br","3º período","Python, dados, lógica e estágio","Segunda-feira|09:00|11:00;Sexta-feira|15:00|17:00");
        users.save(new UserAccount("Administração ADS","admin@ifpe.edu.br",encoder.encode("admin123"),Role.ADMIN));

        // Ana <-> João: ativo, 1 encontro realizado, 1 proposta do padrinho aguardando resposta da Ana
        var anaJoao=new Mentorship(joao,ana,"Oi João! Vi que você gosta de Java e rotina acadêmica. Queria ajuda para organizar meus estudos no 1º período.");
        anaJoao.setStatus(MentorshipStatus.ATIVO);
        mentorships.save(anaJoao);
        var realizado=new Meeting(anaJoao,"Boas-vindas e apresentação",at(-2,14),30,"Videochamada",Role.PADRINHO);
        realizado.setStatus(MeetingStatus.CONCLUIDO);
        meetings.save(realizado);
        meetings.save(new Meeting(anaJoao,"Organização dos estudos de Lógica",at(3,14),45,"Videochamada",Role.PADRINHO));
        messages.save(new ChatMessage(anaJoao,joao,"Olá Ana! Seja bem-vinda. Propus um encontro para quinta, veja na Agenda se o horário serve."));
        messages.save(new ChatMessage(anaJoao,ana,"Obrigada, João! Vou confirmar por lá."));

        // Lucas <-> João: ativo, encontro confirmado (proposto pelo afilhado)
        var lucasJoao=new Mentorship(joao,lucas,"Olá! Estou começando em Java e gostaria de dicas para projetos e estágio.");
        lucasJoao.setStatus(MentorshipStatus.ATIVO);
        mentorships.save(lucasJoao);
        var confirmado=new Meeting(lucasJoao,"Primeiros passos em Java",at(5,15),45,"Presencial",Role.AFILHADO);
        confirmado.setStatus(MeetingStatus.CONFIRMADO);
        meetings.save(confirmado);
        messages.save(new ChatMessage(lucasJoao,joao,"Oi Lucas! Encontro confirmado. Traga suas dúvidas de Java."));

        // Beatriz -> João: pedido pendente (para o padrinho testar aceitar/recusar)
        mentorships.save(new Mentorship(joao,beatriz,"Oi João, também tenho interesse em Java e preciso de ajuda com a rotina do curso. Você poderia ser meu padrinho?"));

        // Fórum: votos individuais e uma resposta aceita
        var q1=questions.save(new Question(ana,"Que material usar para começar em Lógica de Programação?","Alguém indica vídeos, livros ou listas de exercícios para acompanhar a disciplina no 1º período?","Lógica e programação"));
        var a1=answers.save(new Answer(q1,camila,"Pratique todo dia com exercícios curtos (VisualG ou Python) e faça teste de mesa no papel. Dois exercícios por dia rendem mais do que estudar só na véspera."));
        var a2=answers.save(new Answer(q1,joao,"Use também as listas dos laboratórios do IFPE. Elas seguem a ordem dos assuntos da disciplina."));
        q1.setAcceptedAnswerId(a1.getId());
        questions.save(q1);
        vote(questionVotes,q1,lucas,camila,joao,larissa);
        answerVotes.save(new AnswerVote(a1,ana));answerVotes.save(new AnswerVote(a1,lucas));answerVotes.save(new AnswerVote(a2,ana));

        var q2=questions.save(new Question(ana,"Como é calculada a média final das disciplinas?","Os professores usam pesos diferentes para provas e trabalhos? Onde consigo acompanhar minhas notas?","Disciplinas e provas"));
        answers.save(new Answer(q2,rafael,"Cada professor apresenta os critérios no plano de ensino, no primeiro dia de aula. As notas ficam no Q-Acadêmico."));
        vote(questionVotes,q2,lucas,beatriz);

        var q3=questions.save(new Question(larissa,"A partir de qual período vale procurar estágio?","Vocês recomendam procurar estágio já no 2º período? O que é bom ter no GitHub antes?","Estágio e carreira"));
        answers.save(new Answer(q3,camila,"A partir do 3º período já dá. Antes disso, monte um GitHub com os projetos das disciplinas e READMEs bem escritos."));
        vote(questionVotes,q3,ana,joao,rafael);

        questions.save(new Question(lucas,"Os laboratórios ficam abertos fora do horário de aula?","Queria usar os computadores do campus para estudar à tarde. Precisa de agendamento?","Vida no campus"));
    };}

    private void seedFaq(FaqItemRepository faq){
        // Apadrinhamento
        faq.save(new FaqItem("O que é o apadrinhamento?","Um estudante veterano (padrinho) acompanha um ingressante (afilhado) no início do curso, tirando dúvidas e dando orientações.","Apadrinhamento"));
        faq.save(new FaqItem("Como escolho um padrinho?","Em Padrinhos, use os filtros, escolha um perfil e clique em Pedir apadrinhamento. Escreva uma mensagem curta se apresentando.","Apadrinhamento"));
        faq.save(new FaqItem("Posso pedir mais de um padrinho ao mesmo tempo?","Não. Você pode ter um pedido pendente ou um padrinho ativo por vez. Se o pedido for recusado ou cancelado, escolha outro padrinho.","Apadrinhamento"));
        faq.save(new FaqItem("Quantos afilhados um padrinho pode ter?","Até 3 ao mesmo tempo. Padrinhos sem vagas aparecem como \"Sem vagas\" e não recebem novos pedidos.","Apadrinhamento"));
        faq.save(new FaqItem("Como encerro um apadrinhamento?","Na tela Meu padrinho (afilhado) ou Afilhados (padrinho), clique em Encerrar. Os encontros futuros são cancelados.","Apadrinhamento"));
        // Encontros e mensagens
        faq.save(new FaqItem("Qual a diferença entre pedido de apadrinhamento e proposta de encontro?","O pedido cria o apadrinhamento e é feito uma vez. A proposta de encontro é feita depois, para marcar um dia e horário de conversa.","Encontros e mensagens"));
        faq.save(new FaqItem("Como marco um encontro?","Na Agenda, clique em Propor encontro e escolha data, horário e formato. O encontro só é confirmado quando a outra pessoa aceita.","Encontros e mensagens"));
        faq.save(new FaqItem("Quando posso enviar mensagens?","Assim que o padrinho aceitar o pedido. Use as mensagens para combinar os encontros.","Encontros e mensagens"));
        faq.save(new FaqItem("Posso desmarcar um encontro?","Sim, antes do horário. Uma proposta ainda sem resposta só pode ser cancelada por quem a enviou.","Encontros e mensagens"));
        // Conta e perfil
        faq.save(new FaqItem("Quem pode criar uma conta?","Estudantes de ADS com e-mail institucional terminado em ifpe.edu.br.","Conta e perfil"));
        faq.save(new FaqItem("Para que serve a disponibilidade no perfil?","Mostra os dias e horários da semana em que você costuma estar livre. É só uma referência: não reserva horários.","Conta e perfil"));
        // Vida acadêmica (confirmar com a coordenação antes da entrega)
        faq.save(new FaqItem("Onde vejo notas, faltas e horários?","No Q-Acadêmico, com seu login institucional.","Vida acadêmica"));
        faq.save(new FaqItem("Qual a frequência mínima nas disciplinas?","75% das aulas de cada disciplina.","Vida acadêmica"));
    }

    private void vote(QuestionVoteRepository votes,Question q,UserAccount... voters){for(var v:voters)votes.save(new QuestionVote(q,v));}
    private static LocalDateTime at(int daysFromToday,int hour){return LocalDateTime.now().plusDays(daysFromToday).withHour(hour).withMinute(0).withSecond(0).withNano(0);}

    private UserAccount student(UserRepository users,PasswordEncoder encoder,String name,String email,String period,String interests,String slots,String bio){
        var u=new UserAccount(name,email,encoder.encode("senha123"),Role.AFILHADO);
        u.setPeriod(period);u.setInterests(interests);u.setAvailabilitySlots(slots);u.setAvailability(human(slots));u.setBio(bio);
        return users.save(u);
    }

    private UserAccount mentor(UserRepository users,PasswordEncoder encoder,String name,String email,String period,String interests,String slots){
        var u=new UserAccount(name,email,encoder.encode("senha123"),Role.PADRINHO);
        u.setPeriod(period);u.setInterests(interests);u.setAvailabilitySlots(slots);u.setAvailability(human(slots));
        u.setBio("Posso ajudar com dúvidas sobre disciplinas, organização de estudos e rotina do curso.");
        return users.save(u);
    }

    /** Converte "Dia|HH:mm|HH:mm;..." em "Dia HH:mm às HH:mm, ...". */
    private static String human(String slots){
        return java.util.Arrays.stream(slots.split(";")).map(s->{var p=s.split("\\|");return p[0]+" "+p[1]+" às "+p[2];}).collect(java.util.stream.Collectors.joining(", "));
    }
}
