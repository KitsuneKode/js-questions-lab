import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SiteJsonLd } from '@/components/seo/site-json-ld';

describe('SiteJsonLd', () => {
  it('includes product keywords and knowsAbout terms for brand/product discovery', () => {
    const { container } = render(<SiteJsonLd />);
    const scripts = Array.from(container.querySelectorAll('script[type="application/ld+json"]'));
    const schemas = scripts.map((script) => JSON.parse(script.textContent ?? '{}'));
    const website = schemas.find((schema) => schema['@type'] === 'WebSite');
    const organization = schemas.find((schema) => schema['@type'] === 'EducationalOrganization');
    const course = schemas.find((schema) => schema['@type'] === 'Course');

    expect(website.keywords).toContain('JavaScript interview practice');
    expect(website.keywords).toContain('JavaScript practice');
    expect(organization.knowsAbout).toEqual(
      expect.arrayContaining([
        'JavaScript interview practice',
        'JavaScript interview questions',
        'JavaScript practice',
      ]),
    );
    expect(course.keywords).toContain('JavaScript interview questions');
    expect(course.isAccessibleForFree).toBe(true);
  });
});
