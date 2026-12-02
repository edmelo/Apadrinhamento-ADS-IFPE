package br.edu.ifpe.ads.apadrinhamento.repository;
import br.edu.ifpe.ads.apadrinhamento.domain.QuestionVote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface QuestionVoteRepository extends JpaRepository<QuestionVote,Long>{
    long countByQuestionId(Long questionId);
    Optional<QuestionVote> findByQuestionIdAndVoterId(Long questionId,Long voterId);
}
