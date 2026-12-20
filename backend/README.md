# FogGuard backend

Use Java 21 and PostgreSQL. Set DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET and ORS_API_KEY in the runtime environment before running ./mvnw spring-boot:run. Keep credentials out of Git. Geocoding and routing return HTTP 503 if ORS_API_KEY is absent.

On the demo EC2 host, provision ORS_API_KEY in the root-only /etc/fogguard.env file after initial bootstrap and before testing routes. Restart the fogguard service after updating it. Re-provision the key if the instance is replaced.

GET /health checks PostgreSQL, the ML model and recent Open-Meteo visibility for Delhi. The weather result is cached for five minutes on success and one minute on failure. A degraded weather check does not describe fog conditions or guarantee coverage of any specific route.
