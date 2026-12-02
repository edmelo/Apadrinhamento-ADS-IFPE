package br.edu.ifpe.ads.apadrinhamento;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import java.net.URI;
import java.net.http.*;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
class ApiSecurityIntegrationTest {
    @LocalServerPort int port;
    private final HttpClient http=HttpClient.newHttpClient();

    @Test void protectsApiAndAuthorizesByRole() throws Exception {
        assertThat(get("/api/mentors",null).statusCode()).isEqualTo(401);

        var ana=login("ana@ifpe.edu.br","senha123");
        var mentors=get("/api/mentors",ana);
        assertThat(mentors.statusCode()).isEqualTo(200);
        assertThat(mentors.body()).contains("hasVacancy").doesNotContain("joao@ifpe.edu.br"); // e-mail de terceiros não é exposto
        assertThat(get("/api/admin/indicators",ana).statusCode()).isEqualTo(403);
        assertThat(post("/api/faq",ana,"{\"question\":\"P?\",\"answer\":\"R.\",\"category\":\"Apadrinhamento\"}").statusCode()).isEqualTo(403);
        assertThat(get("/api/faq",ana).body()).contains("Apadrinhamento");
        assertThat(get("/api/chat/contacts",ana).body()).contains("João Mendes");
        assertThat(get("/api/mentorships",ana).body()).contains("\"reviewed\":false");

        // Afilhado não pode aceitar pedidos (ação exclusiva do padrinho)
        assertThat(post("/api/mentorships/1/accept",ana,"").statusCode()).isEqualTo(403);

        var joao=login("joao@ifpe.edu.br","senha123");
        assertThat(get("/api/chat/contacts",joao).body()).contains("Ana Souza").contains("Lucas Oliveira");
        assertThat(get("/api/mentorships",joao).body()).contains("PENDENTE").contains("Beatriz Lima");
        // Padrinho não envia pedidos de apadrinhamento
        assertThat(post("/api/mentorships",joao,"{\"mentorId\":1,\"message\":\"mensagem de teste\"}").statusCode()).isEqualTo(403);

        var admin=login("admin@ifpe.edu.br","admin123");
        assertThat(get("/api/admin/indicators",admin).body()).contains("pedidosPendentes");
        assertThat(post("/api/faq",admin,"{\"question\":\"Nova pergunta?\",\"answer\":\"Resposta curta.\",\"category\":\"Vida acadêmica\"}").statusCode()).isEqualTo(200);
    }

    private String login(String email,String password) throws Exception{
        var r=post("/api/auth/login",null,"{\"email\":\""+email+"\",\"password\":\""+password+"\"}");
        assertThat(r.statusCode()).isEqualTo(200);
        return r.body().replaceFirst(".*\\\"token\\\":\\\"([^\\\"]+)\\\".*","$1");
    }
    private HttpResponse<String> get(String path,String token) throws Exception{
        var b=HttpRequest.newBuilder(uri(path)).GET();
        if(token!=null)b.header("Authorization","Bearer "+token);
        return http.send(b.build(),HttpResponse.BodyHandlers.ofString());
    }
    private HttpResponse<String> post(String path,String token,String json) throws Exception{
        var b=HttpRequest.newBuilder(uri(path)).header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString(json));
        if(token!=null)b.header("Authorization","Bearer "+token);
        return http.send(b.build(),HttpResponse.BodyHandlers.ofString());
    }
    private URI uri(String path){return URI.create("http://localhost:"+port+path);}
}
