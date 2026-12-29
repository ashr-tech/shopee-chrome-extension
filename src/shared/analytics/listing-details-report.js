import { analyzeDescription, contactCount } from './description-report.js';
import { assessListing } from './listing-quality.js';
import { mean, percentOf } from './stats.js';

export const ScoreBand = Object.freeze({
  STRONG: 'strong',
  FAIR: 'fair',
  WEAK: 'weak',
});

const SCORE_BANDS = Object.freeze([
  { key: ScoreBand.STRONG, min: 80 },
  { key: ScoreBand.FAIR, min: 60 },
  { key: ScoreBand.WEAK, min: -Infinity },
]);

export function buildListingDetailsReport(items) {
  const scored = items
    .filter((item) => item.detailedAt != null)
    .map((item) => {
      const description = analyzeDescription(item.description, { title: item.name });

      return { item, description, score: assessListing(item, { description }).score };
    });

  if (scored.length === 0) {
    return null;
  }

  const share = (test) => percentOf(scored.filter(test).length, scored.length);

  return {
    count: scored.length,
    averageScore: mean(scored.map((entry) => entry.score)),
    averagePhotos: mean(scored.map((entry) => entry.item.imageCount)),
    averageVariations: mean(scored.map((entry) => entry.item.models?.length ?? null)),
    averageDescriptionLength: mean(scored.map((entry) => entry.description?.characters ?? null)),
    videoShare: share((entry) => entry.item.hasVideo),
    hashtagShare: share((entry) => entry.description?.hashtags.length > 0),
    contactShare: share((entry) => entry.description !== null && contactCount(entry.description) > 0),
    scoreBands: SCORE_BANDS.map((band, index) => {
      const members = scored.filter((entry) => entry.score != null && entry.score >= band.min && (index === 0 || entry.score < SCORE_BANDS[index - 1].min));

      return { key: band.key, products: members.length, averageMonthlySold: mean(members.map((entry) => entry.item.monthlySold)) };
    }),
  };
}
