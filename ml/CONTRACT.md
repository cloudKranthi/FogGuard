# Spring Boot contract

Java records under backend/src/main/java/com/example/fogguard/dto/ml define the wire format. Both handoff PDFs agree on the fields. The Java records do not encode the target. The owner confirmed the PDFs' strict 200 m threshold, superseding the earlier 1,000 m proposal. The latter remains a provider risk boundary. The example version and probabilities in the PDFs are illustrative.

| Java record.field | Python schema.field | Java → Python | Meaning |
|---|---|---|---|
| MlRequest.samples | PredictionRequest.samples | List<MlSample> → list[PredictionSample] | 1–30 unique IDs |
| MlSample.sampleId | PredictionSample.sampleId | String → str | Nonblank, exact case and spaces preserved |
| MlSample.tempC | PredictionSample.tempC | double → float | finite °C |
| MlSample.dewPointC | PredictionSample.dewPointC | double → float | finite °C |
| MlSample.humidityPct | PredictionSample.humidityPct | double → float | finite 0–100 % |
| MlSample.windKmh | PredictionSample.windKmh | double → float | finite ≥0 km/h |
| MlSample.hour | PredictionSample.hour | int → int | 0–23 IST |
| MlSample.month | PredictionSample.month | int → int | 1–12 IST |
| MlResponse.modelVersion | PredictionResponse.modelVersion | String → str | nonblank artifact version |
| MlResponse.mode | PredictionResponse.mode | String → Literal | MODEL or STUB |
| MlResponse.predictions | PredictionResponse.predictions | List<MlPrediction> → list[SegmentPrediction] | exactly one per input in original order |
| MlPrediction.sampleId | SegmentPrediction.sampleId | String → str | original ID |
| MlPrediction.lowVisibilityProbability | SegmentPrediction.lowVisibilityProbability | Double → float | finite [0,1], class 1 below 200 m |
| MlHealthResponse.status | HealthResponse.status | String → str | UP |
| MlHealthResponse.version | HealthResponse.version | String → str | 1.0.0 |
| MlHealthResponse.modelReady | HealthResponse.modelReady | boolean → bool | true only with loaded model |
| MlHealthResponse.modelVersion | HealthResponse.modelVersion | String → str | artifact version or stub-v1 |
| MlHealthResponse.mode | HealthResponse.mode | String → Literal | MODEL or STUB |
| MlResult.modelVersion | internal only | String | copied from accepted response |
| MlResult.probabilities | internal only | Map<String,Double> | Java joins predictions by ID |

WeatherService selects the closest UTC Unix forecast within 1,800 seconds, rejecting weather older than one hour. OpenMeteoResponse.Hourly fields temperature_2m, dew_point_2m, relative_humidity_2m and wind_speed_10m become WeatherDto tempC, dewPointC, humidityPct and windKmh. MLService.createSample uses ETA in Asia/Kolkata for hour and month. It skips missing or invalid features. Visibility, forecastValidAt, retrievedAt and source stay in Java.

RestClientConfig uses separate 3,000 ms connect and read timeouts. POST /predict accepts application/json. Invalid requests return 422. Failures return 503. GET /health returns 200 even in STUB. Java discards the whole batch on HTTP failures, timeout, non-MODEL mode, blank version, incomplete or mismatched IDs, duplicates or invalid probabilities. MLService returns Optional.empty() for provider fallback. RiskAssessmentService uses visibility in metres alone, HIGH below 200, MODERATE from 200 to below 1,000, LOWER from 1,000 and UNKNOWN for missing, nonfinite or negative values.

application.yaml maps app.ml.base-url to ML_BASE_URL. The file also repeats app.aws, which may prevent full application startup with strict YAML parsing. No backend edits were made.
