package br.edu.ifpe.ads.apadrinhamento.repository;
import br.edu.ifpe.ads.apadrinhamento.domain.FaqItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface FaqItemRepository extends JpaRepository<FaqItem,Long>{
    List<FaqItem> findByVisibleTrueOrderByCategoryAscIdAsc();
}
