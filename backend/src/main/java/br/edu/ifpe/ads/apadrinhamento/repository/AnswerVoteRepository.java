package br.edu.ifpe.ads.apadrinhamento.repository;
import br.edu.ifpe.ads.apadrinhamento.domain.AnswerVote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface AnswerVoteRepository extends JpaRepository<AnswerVote,Long>{
    long countByAnswerId(Long answerId);
    Optional<AnswerVote> findByAnswerIdAndVoterId(Long answerId,Long voterId);
}
