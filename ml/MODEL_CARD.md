# fogguard-200m-v1

Supplementary estimate of observed horizontal visibility below 200 metres. At exactly 200 m the label is zero. No accident prediction or travel advice.

## Data and processing

NOAA National Centers for Environmental Information, [Integrated Surface Database](https://www.ncei.noaa.gov/products/land-based-station/integrated-surface-database), Delhi station 421810-99999 (28.567 N, 77.117 E). Annual fixed-width gzip files for [2022](https://www.ncei.noaa.gov/pub/data/noaa/2022/421810-99999-2022.gz), [2023](https://www.ncei.noaa.gov/pub/data/noaa/2023/421810-99999-2023.gz) and [2024](https://www.ncei.noaa.gov/pub/data/noaa/2024/421810-99999-2024.gz).

Keep quality codes 0, 1, 4, 5 for wind, visibility, temperature and dew point. Exclude missing sentinels, malformed records, dew point above temperature and implausible temperatures. First valid record per timestamp wins. UTC plus 05:30 gives local time, clipped before 2025. Convert tenths °C by dividing by 10 and tenths m/s by multiplying by 0.36. Derive humidity as 100 exp(f(dew) − f(temp)) with f(t) = 17.625t/(243.04+t). Visibility in metres supplies only the label. The pipeline uses the six API numbers in app/features.py order without additional transformations.

| Local year | Class 0 | Class 1 | Total |
|---|---:|---:|---:|
| 2022 initial fit | 16,924 | 140 | 17,064 |
| 2023 selection | 16,875 | 218 | 17,093 |
| 2022–23 final fit | 33,799 | 358 | 34,157 |
| 2024 test | 16,493 | 250 | 16,743 |

50,900 unique observations. Seed 42. To account for rarity, select by positive-class average precision and keep natural prevalence when fitting probabilities. Random forest scored 0.4460 versus histogram gradient boosting 0.4263 on 2023. At 0.5 the forest found zero validation positives. The API returns continuous scores. No alert threshold is recommended.

## 2024 results

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | Average precision | Brier |
|---|---:|---:|---:|---:|---:|---:|---:|
| Forest, 60 trees, depth ≤12 | 98.56% | 54.55% | 21.60% | 0.3095 | 0.9593 | 0.3886 | 0.01155 |
| Standardized logistic regression | 98.51% | 50.00% | 5.60% | 0.1007 | 0.9762 | 0.3549 | 0.01140 |

Confusion matrices at 0.5, rows actual 0/1 and columns predicted 0/1. Forest [[16448,45],[196,54]]. Logistic [[16479,14],[236,14]]. The forest improved average precision and recall. Logistic regression had better ROC-AUC and slightly lower Brier loss. Accuracy is dominated by negatives.

The forest missed 196 of 250 severe reports. Adjacent observations are correlated. One airport and historical observations cannot establish highway or regional performance. Open-Meteo forecasts supply compatible physical quantities but differ in measurement height, humidity derivation, resolution and lead time. No paired forecast validation, geographic holdout or probability calibration guarantee. Use only as experimental supplementary evidence. Validate against matched forecasts before operational decisions.
