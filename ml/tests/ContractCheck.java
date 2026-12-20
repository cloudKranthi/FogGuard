import com.example.fogguard.config.RestClientConfig;
import com.example.fogguard.dto.ml.MlSample;
import com.example.fogguard.service.MLService;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.util.List;

public class ContractCheck {
    static final List<MlSample> samples = List.of(
        new MlSample("segment-0",12.5,11.8,96,3.5,6,12),
        new MlSample("segment-1",24,12,48,15,14,12));

    static MLService client(String url) {
        return new MLService(new RestClientConfig().mlClient(url));
    }

    public static void main(String[] args) throws Exception {
        var live = client(args[0]);
        var health = live.getHealth().orElseThrow();
        var result = live.predict(samples).orElseThrow();
        if (!health.modelReady() || !"MODEL".equals(health.mode())
                || !health.modelVersion().equals(result.modelVersion())
                || !result.probabilities().keySet().equals(java.util.Set.of("segment-0","segment-1")))
            throw new AssertionError(result);
        System.out.println(result);
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var base = "http://127.0.0.1:" + server.getAddress().getPort();
        server.createContext("/", exchange -> {
            try (exchange) {
                exchange.getRequestBody().readAllBytes();
                String path = exchange.getRequestURI().getPath();
                if (path.startsWith("/timeout")) {
                    try { Thread.sleep(3800); } catch (InterruptedException e) { return; }
                }
                String body = """
                    {"modelVersion":"test","mode":"MODEL","predictions":[
                    {"sampleId":"segment-1","lowVisibilityProbability":0.1},
                    {"sampleId":"segment-0","lowVisibilityProbability":0.9}]}
                    """;
                if (path.startsWith("/stub")) body = body.replace("MODEL","STUB");
                if (path.startsWith("/wrong")) body = body.replace("segment-0","wrong");
                if (path.startsWith("/invalid")) body = body.replace("0.9","1.2");
                byte[] bytes = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type","application/json");
                exchange.sendResponseHeaders(path.startsWith("/missing") ? 503 : 200, bytes.length);
                exchange.getResponseBody().write(bytes);
            }
        });
        server.start();
        try {
            if (client(base).predict(samples).orElseThrow().probabilities().get("segment-0") != 0.9)
                throw new AssertionError("ID mapping");
            for (String test : List.of("stub","wrong","invalid","missing","timeout")) {
                if (client(base+"/"+test).predict(samples).isPresent()) throw new AssertionError(test);
                System.out.println("Rejected " + test);
            }
        } finally {
            server.stop(0);
        }
        if (client(base).predict(samples).isPresent()) throw new AssertionError("offline");
        System.out.println("Offline fallback passed");
    }
}
