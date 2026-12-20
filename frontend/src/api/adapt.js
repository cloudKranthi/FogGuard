// Backend DTO -> UI view model. The backend stays the source of truth for bands, coverage
// and the recommended window; these functions only rename fields and add derived display
// values (cumulative km, offsets). Shapes: backend/src/main/java/com/example/fogguard/dto.

const worstOf = (o) => {
  if (o.estimatedHighExposureKm > 0) return 'HIGH';
  if (o.moderateExposureKm > 0) return 'MODERATE';
  if (o.unknownKm > 0) return 'UNKNOWN'; // unknown never means low
  return 'LOWER';
};

const sameInstant = (a, b) => a != null && b != null && new Date(a).getTime() === new Date(b).getTime();

/** AssessmentResponse -> assessment view model */
export function adaptAssessment(r) {
  if (!r) return null;
  let km = 0;
  const segments = [...(r.segments || [])]
    .sort((a, b) => (a.segmentIndex ?? 0) - (b.segmentIndex ?? 0))
    .map((s) => {
      const seg = { ...s, startKm: km };
      km += s.lengthKm || 0;
      return seg;
    });
  const dep = new Date(r.departureAt).getTime();
  const comparisonOptions = (r.comparisonOptions || []).map((o) => ({
    ...o,
    offsetMin: Math.round((new Date(o.departureAt).getTime() - dep) / 60000),
    worstBand: worstOf(o),
    recommended: !!r.comparisonRankable && sameInstant(o.departureAt, r.recommendedDepartureAt),
  }));
  return {
    originName: r.origin?.name,
    destinationName: r.destination?.name,
    departureAt: r.departureAt,
    generatedAt: r.generatedAt,
    routeGeometry: r.geometry,
    distanceKm: r.distanceKm,
    durationMin: r.durationMin,
    segments,
    summary: r.summary,
    comparisonOptions,
    comparisonRanked: !!r.comparisonRankable,
    recommendedDepartureAt: r.recommendedDepartureAt,
    mode: r.assessmentMode,
    simulated: r.dataMode === 'MOCK',
  };
}

/** JourneyResponse -> trip view model. source/destination are the place names the user typed. */
export function adaptJourney(j) {
  return {
    journeyId: j.journeyId,
    originName: j.source,
    destinationName: j.destination,
    departureAt: j.departureAt,
    estimatedCompletionAt: j.estimatedCompletionAt,
    status: j.status,
    monitoringEnabled: j.monitoringEnabled,
    emailAlertsEnabled: j.emailAlertsEnabled,
    lastCheckedAt: j.lastCheckedAt,
    summary: { worstBand: j.worstBand, coveragePct: j.coveragePct },
    simulated: j.dataMode === 'MOCK',
  };
}

/** JourneyDetailResponse -> trip view model with its assessment */
export function adaptJourneyDetail(d) {
  return { ...adaptJourney(d.journey), assessment: adaptAssessment(d.assessment) };
}

/** AlertResponse -> alert view model */
export function adaptAlert(a, journey) {
  return {
    ...a,
    isNew: a.status === 'UNREAD',
    simulated: a.dataMode === 'MOCK',
    replay: a.replay === true, // mock-only field
    originName: journey?.originName,
    destinationName: journey?.destinationName,
  };
}
