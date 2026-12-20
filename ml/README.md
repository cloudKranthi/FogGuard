# FogGuard ML

Private FastAPI service for Spring Boot. Estimates P(observed visibility < 200 m) from weather at ETA. See [field mapping](CONTRACT.md) and [training data, benchmark and limitations](MODEL_CARD.md). Provider visibility determines all risk bands. Keep this service off the public internet.

## PowerShell quick start

From the repository root, with Python 3.11 or 3.13 installed, use the included model. On machines where python is a Store alias, use the full interpreter path for the first command.

~~~powershell
cd ml
python -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install -r requirements-training.txt
& $py -m pytest -q
& $py -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

In a second PowerShell window in ml, run these requests.

~~~powershell
Invoke-RestMethod http://localhost:8000/health
Invoke-RestMethod http://localhost:8000/predict -Method Post -ContentType application/json -InFile .\tests\request.json | ConvertTo-Json -Depth 5
~~~

Actual local responses for the included model and fixture follow.

~~~json
{"status":"UP","version":"1.0.0","modelReady":true,"modelVersion":"fogguard-200m-v1","mode":"MODEL"}
~~~
~~~json
{"modelVersion":"fogguard-200m-v1","mode":"MODEL","predictions":[{"sampleId":"segment-0","lowVisibilityProbability":0.45639351523513694},{"sampleId":"segment-1","lowVisibilityProbability":0.0}]}
~~~

POST /predict accepts 1–30 samples. See tests/request.json and /docs. No input imputation. Invalid batches return 422. The process loads one trusted Joblib pipeline at startup and checks metadata, hash, target, feature order, classes and a probe. Trust both files together, as a checksum alone cannot authenticate them. Replace them together and restart. Never load untrusted Joblib files.

Set process variables from .env.example explicitly or pass --env-file to Docker. Missing or corrupt files produce STUB health with modelReady false and POST 503. ALLOW_STUB=true enables a constant 0.5 development fixture only if the model failed to load. Java ignores it. Health checks indicate process availability. Monitor modelReady separately. PORT controls the container, use --port for local Uvicorn.

## Reproduce training

~~~powershell
& $py -m training.prepare_data
& $py -m training.train
& $py -m pytest -q
~~~

The first command caches annual NOAA files in data and writes severe.csv. The second compares candidates chronologically, refits and overwrites models/fogguard_model.joblib and models/metadata.json. Review the metrics before deploying a new pair. No download or training occurs at service startup.

## Java integration

Set ML_BASE_URL=http://localhost:8000 locally or http://ml:8000 on the shared Compose network. React calls Spring only. Run this optional check from ml while the model service runs. Requires Java 21 and Maven dependencies available through the sibling backend wrapper.

~~~powershell
$src = "..\backend\src\main\java\com\example\fogguard"
$out = New-Item -ItemType Directory -Force "$env:TEMP\fogguard-contract"
& ..\backend\mvnw.cmd -f ..\backend\pom.xml dependency:build-classpath "-Dmdep.outputFile=$out\cp.txt"
$cp = Get-Content "$out\cp.txt" -Raw
javac -cp "$cp" -d "$out" "$src\dto\ml\*.java" "$src\dto\weather\WeatherDto.java" "$src\service\MLService.java" "$src\config\RestClientConfig.java" tests\ContractCheck.java
java -cp "$out;$cp" ContractCheck http://127.0.0.1:8000
~~~

Verified locally with Python 3.13, Java 21 and cached Spring 7.1.0 jars. All 24 pytest cases passed. The Java harness exercised live health and prediction plus controlled reversed IDs, STUB, wrong ID, invalid probability, HTTP 503, timeout and offline cases. Local 30-item HTTP round trips were 6.4 and 28.9 ms in two warm runs. Full Spring application startup and route assessment were outside the harness.

## Docker

~~~powershell
docker build -t fogguard-ml .
docker run --rm --name fogguard-ml --env-file .env.example -p 127.0.0.1:8000:8000 fogguard-ml
~~~

Python 3.11 slim, non-root, one worker. For Compose name the service ml and omit host port publishing. Only runtime requirements are installed. Docker Desktop's Linux engine was unavailable during verification, so the image and private network remain untested.
