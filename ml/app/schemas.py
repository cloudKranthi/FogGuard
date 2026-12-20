from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

Mode = Literal["MODEL", "STUB"]


class DTO(BaseModel):
    model_config = ConfigDict(strict=True, allow_inf_nan=False, extra="forbid")


class PredictionSample(DTO):
    sampleId: str = Field(pattern=r"\S")
    tempC: float
    dewPointC: float
    humidityPct: float = Field(ge=0, le=100)
    windKmh: float = Field(ge=0)
    hour: int = Field(ge=0, le=23)
    month: int = Field(ge=1, le=12)


class PredictionRequest(DTO):
    samples: list[PredictionSample] = Field(min_length=1, max_length=30)

    @field_validator("samples")
    @classmethod
    def unique(cls, samples):
        if len({s.sampleId for s in samples}) != len(samples):
            raise ValueError("Duplicate sampleId")
        return samples


class SegmentPrediction(DTO):
    sampleId: str
    lowVisibilityProbability: float = Field(ge=0, le=1)


class PredictionResponse(DTO):
    modelVersion: str
    mode: Mode
    predictions: list[SegmentPrediction]


class HealthResponse(DTO):
    status: str
    version: str
    modelReady: bool
    modelVersion: str
    mode: Mode
