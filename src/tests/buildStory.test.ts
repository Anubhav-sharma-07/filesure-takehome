import { describe, it, expect } from 'vitest';
import sampleData from '../data/filings.json' with { type: 'json' };
import { buildStory } from '../lib/buildStory.ts';

describe('buildStory.ts', () => {
  it('builds a complete story model for the sample dataset without mutating source JSON', () => {
    const snapshot = JSON.stringify(sampleData);
    const story = buildStory(sampleData);

    expect(story.ok).toBe(true);
    expect(story.company.name).toBe('Tarangini Packaging Private Limited');
    expect(story.years).toHaveLength(9);
    expect(story.summary.firstYear).toBe('2016-17');
    expect(story.summary.latestYear).toBe('2024-25');
    expect(story.summary.lossYearsCount).toBe(2);
    expect(story.summary.missingYearsCount).toBe(1);
    expect(story.issues.some((i) => i.code === 'UNIT_INCONSISTENCY')).toBe(true);
    expect(story.summary.verdict).toContain('1 financial year is missing');
    expect(story.summary.verdict).toContain('FY 2023-24 has an unverified suspected unit issue');
    const fy2425 = story.years.find((y) => y.financialYear === '2024-25')!;
    expect(fy2425.sentence).toBe(
      "In FY 2024-25, reported revenue was ₹11.25 Cr with a profit of ₹1.02 Cr. Year-on-year comparison is unavailable because the previous year's reported figures have an unresolved unit issue.",
    );
    expect(JSON.stringify(sampleData)).toBe(snapshot);
  });

  it('qualifies the verdict instead of showing a misleading headline when an endpoint year has a suspected unit error', () => {
    const story = buildStory({
      company: 'Endpoint Suspect Ltd',
      filings: [
        { id: 'E1', form: 'Accounts', filed: '2022-10-15', financial_year: '2021-22', unit: 'crores', revenue: 10, profit: 1 },
        { id: 'E2', form: 'Accounts', filed: '2023-10-15', financial_year: '2022-23', unit: 'lakhs', revenue: 12, profit: 1.2 },
      ],
    });
    expect(story.summary.verdict).toContain('suspected unit issue');
    expect(story.summary.verdict).not.toContain('moved from');
  });

  it('handles one-year datasets cleanly', () => {
    const story = buildStory({
      company: 'Solo Year Ltd',
      filings: [
        { id: 'Y1', form: 'Accounts', filed: '2024-10-15', financial_year: '2023-24', unit: 'lakhs', revenue: 45, profit: 3 },
      ],
    });
    expect(story.ok).toBe(true);
    expect(story.years).toHaveLength(1);
    expect(story.summary.verdict).toContain('Single year reported');
  });

  it('handles no accounts filings at all', () => {
    const story = buildStory({
      company: 'Early Stage Ltd',
      filings: [
        { id: 'I1', form: 'Incorporation', filed: '2024-06-01', directors: ['A'], capital_inr: 100000 },
        { id: 'D1', form: 'Director joined', filed: '2024-09-01', name: 'B' },
      ],
    });
    expect(story.ok).toBe(true);
    expect(story.years).toHaveLength(0);
    expect(story.events).toHaveLength(2);
    expect(story.summary.verdict).toContain('No financial accounts');
  });

  it('handles all-loss datasets', () => {
    const story = buildStory({
      company: 'Loss Maker Ltd',
      filings: [
        { id: 'L1', form: 'Accounts', filed: '2022-10-15', financial_year: '2021-22', unit: 'lakhs', revenue: 20, profit: -5 },
        { id: 'L2', form: 'Accounts', filed: '2023-10-15', financial_year: '2022-23', unit: 'lakhs', revenue: 25, profit: -2 },
      ],
    });
    expect(story.ok).toBe(true);
    expect(story.summary.lossYearsCount).toBe(2);
    expect(story.years[1].yoy?.profitLabel).toBe('loss narrowed');
    expect(story.summary.verdict).toContain('2 loss years');
  });

  it('handles 500+ filing records quickly and accurately', () => {
    const filings = [];
    for (let i = 0; i < 520; i += 1) {
      const year = 2000 + (i % 20);
      const nextShort = String((year + 1) % 100).padStart(2, '0');
      filings.push({
        id: `B${String(i + 1).padStart(4, '0')}`,
        form: 'Director joined',
        filed: `${year}-05-${String((i % 28) + 1).padStart(2, '0')}`,
        name: `Director ${i + 1}`,
      });
      if (i % 26 === 0) {
        filings.push({
          id: `A${String(i + 1).padStart(4, '0')}`,
          form: 'Accounts',
          filed: `${year + 1}-10-15`,
          financial_year: `${year}-${nextShort}`,
          unit: 'lakhs',
          revenue: 100 + i,
          profit: 10,
        });
      }
    }
    const story = buildStory({ company: 'Scale 500+ Ltd', filings });
    expect(story.ok).toBe(true);
    expect(story.summary.totalFilingsRead).toBe(filings.length);
    expect(story.events.length).toBeGreaterThanOrEqual(520);
  });
});
