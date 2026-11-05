import { describe, expect, it } from 'vitest';
import type { ShowPromoRules } from '../api/types';
import {
  confirmLabel, isShowPromoCategory, patternSponsorLabel, rejectLabel, showPromoSpanProblems,
} from './segmentCategory';

describe('confirmLabel', () => {
  it('calls a sponsor or uncategorized marker an ad', () => {
    expect(confirmLabel('sponsor')).toBe('Confirm');
    expect(confirmLabel(undefined)).toBe('Confirm');
    expect(confirmLabel(null)).toBe('Confirm');
    expect(confirmLabel('')).toBe('Confirm');
  });

  it('names any other category instead of calling it an ad', () => {
    expect(confirmLabel('interaction')).toBe('Confirm interaction');
    expect(confirmLabel('self_promo')).toBe('Confirm self-promo');
    expect(confirmLabel('cross_promo')).toBe('Confirm cross-promo');
    expect(confirmLabel('intro')).toBe('Confirm intro');
  });

  it('falls back to ad for a category the frontend does not know', () => {
    expect(confirmLabel('something_new')).toBe('Confirm');
  });
});

describe('rejectLabel', () => {
  it('reads Not ad for sponsor and uncategorized markers', () => {
    expect(rejectLabel('sponsor')).toBe('Not ad');
    expect(rejectLabel(undefined)).toBe('Not ad');
    expect(rejectLabel(null)).toBe('Not ad');
    expect(rejectLabel('')).toBe('Not ad');
  });

  it('reads Keep for any other known category', () => {
    expect(rejectLabel('interaction')).toBe('Keep');
    expect(rejectLabel('self_promo')).toBe('Keep');
    expect(rejectLabel('intro')).toBe('Keep');
  });

  it('falls back to Not ad for a category the frontend does not know', () => {
    expect(rejectLabel('something_new')).toBe('Not ad');
  });
});

const RULES: ShowPromoRules = {
  floors: {
    interaction: { seconds: 20, chars: 150 },
    self_promo: { seconds: 20, chars: 150 },
    cross_promo: { seconds: 30, chars: 225 },
  },
  maxSeconds: 120,
};

describe('show patterns', () => {
  it('names the sponsor, else the show for a server-flagged show pattern, else Unknown', () => {
    expect(patternSponsorLabel({ sponsor: 'Acme', is_show_promo: false })).toBe('Acme');
    expect(patternSponsorLabel({ sponsor: null, is_show_promo: true, podcast_name: 'Example Show' }))
      .toBe('Example Show');
    expect(patternSponsorLabel({ sponsor: null, is_show_promo: true })).toBe('This show');
    expect(patternSponsorLabel({ sponsor: null, is_show_promo: false })).toBe('(Unknown)');
    expect(patternSponsorLabel({ sponsor: null })).toBe('(Unknown)');
  });

  it('knows which categories qualify only from the server rules', () => {
    expect(isShowPromoCategory(RULES, 'interaction')).toBe(true);
    expect(isShowPromoCategory(RULES, 'sponsor')).toBe(false);
    expect(isShowPromoCategory(RULES, null)).toBe(false);
    expect(isShowPromoCategory(undefined, 'interaction')).toBe(false);
    const custom: ShowPromoRules = { floors: { recap: { seconds: 5, chars: 10 } }, maxSeconds: 60 };
    expect(isShowPromoCategory(custom, 'recap')).toBe(true);
  });

  it('judges a span with the rules it was given', () => {
    expect(showPromoSpanProblems(RULES, 'interaction', 20, 150)).toEqual([]);
    expect(showPromoSpanProblems(RULES, 'self_promo', 19, 200).join(' ')).toMatch(/at least 20 seconds/);
    expect(showPromoSpanProblems(RULES, 'interaction', 30, 149).join(' ')).toMatch(/at least 150 characters/);
    expect(showPromoSpanProblems(RULES, 'cross_promo', 29, 300).join(' ')).toMatch(/at least 30 seconds/);
    expect(showPromoSpanProblems(RULES, 'cross_promo', 31, 224).join(' ')).toMatch(/at least 225 characters/);
    expect(showPromoSpanProblems(RULES, 'interaction', 300, 200).join(' ')).toMatch(/at most 120 seconds/);
    expect(showPromoSpanProblems(RULES, 'sponsor', 1, 1)).toEqual([]);
    expect(showPromoSpanProblems(RULES, 'interaction', 19, 200))
      .toEqual(['An interaction read must run at least 20 seconds to be learned for this show.']);
    expect(showPromoSpanProblems(RULES, 'interaction', 10, 92)).toEqual([
      'An interaction read must run at least 20 seconds to be learned for this show.',
      'An interaction read needs at least 150 characters of text to be learned for this show.',
    ]);
    expect(showPromoSpanProblems(RULES, 'self_promo', 19, 200).join(' ')).toMatch(/^A self-promo read /);
    expect(showPromoSpanProblems(RULES, 'cross_promo', 300, 300).join(' ')).toMatch(/^A cross-promo read /);
    expect(showPromoSpanProblems(RULES, 'interaction', 30, 149).join(' ')).toMatch(/^An interaction read /);
    // a raised minimum from the server is honoured; no rules means no pre-check
    const raised = { ...RULES, floors: { interaction: { seconds: 40, chars: 150 } } };
    expect(showPromoSpanProblems(raised, 'interaction', 30, 200).join(' ')).toMatch(/at least 40 seconds/);
    expect(showPromoSpanProblems(undefined, 'interaction', 1, 1)).toEqual([]);
  });
});
