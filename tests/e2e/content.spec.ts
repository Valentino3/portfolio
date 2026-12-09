import { expect, test, type Page } from '@playwright/test';
import { publishedProjects } from '@/content/projects';
import type { Slug } from '@/content/types';
import { findForbiddenTerms } from '../support/forbidden-terms';
import { diagramLabelsOutsideBoxes, expectNoAxeViolations, expectNoHorizontalScroll, hydrated, ledgerAtRest } from './helpers';

/**
 * Each case against the approved prototype: its title, the facts under the dek, outcomes, sections
 * in order, the decisions in each, and how many diagrams, clips and pictures it holds. The full text is compared
 * to the prototype by a throwaway script at review time; this keeps what would be missed first.
 * Only published cases run: unpublishing one takes its checks out with it.
 */
type Expected = {
  h1: string;
  /** Every fact the metadata sentences under the dek must carry, verbatim. */
  meta: string[];
  outcomes: string[];
  /** [id, title], in page order. */
  sections: [string, string][];
  /** Decision titles by section id. */
  cards: Record<string, string[]>;
  diagrams: number;
  clips: number;
  /** Pictures in the body, hero excluded, by section id. */
  pictures: Record<string, number>;
};

const expected: Record<Slug, Expected> = {
  'stock-tienda': {
    h1: 'Stock Tienda',
    meta: [
      'Own product, 2026 – now.',
      'Product, design, code and operations.',
      'Next.js, TypeScript, Tailwind CSS 4, shadcn/Radix, PostgreSQL (Neon), Drizzle, Vitest, Playwright, fast-check.',
      'Repository (public)',
      'Screens come from a test store with demo data.',
    ],
    outcomes: ['Three stores pay for it', 'It keeps selling offline', 'Electronic invoicing with ARCA'],
    sections: [
      ['context', 'Context'],
      ['role', 'My role'],
      ['design', 'Design decisions'],
      ['engineering', 'Engineering decisions'],
    ],
    cards: {
      design: [
        'Every figure in tabular mono',
        'Color only when there’s something to look at',
        'Borders, not shadows',
        'Two kinds of empty',
      ],
      engineering: [
        'Offline sales: record first, flag later',
        'Permissions checked on the server, always',
        'Property-based tests for the money math',
        'A test store in production',
      ],
    },
    diagrams: 1,
    clips: 1,
    pictures: { design: 2 },
  },
  conosur: {
    h1: 'Conosur',
    meta: [
      'Client work, 2025 – now.',
      'React, TypeScript, Vite, Tailwind, Framer Motion, i18next, Nginx.',
      'Live at conosur.tv',
    ],
    outcomes: ['Live since July 2025', 'Music that keeps playing when Spotify fails', 'Two languages'],
    sections: [
      ['context', 'Context'],
      ['decisions', 'Decisions'],
      ['interface', 'Interface'],
    ],
    cards: {
      decisions: [
        'Spotify first, YouTube as a fallback',
        'Motion that follows the visitor',
        'A store, decided with the client',
      ],
    },
    diagrams: 1,
    clips: 1,
    pictures: { interface: 3 },
  },
  dsp2: {
    h1: 'DSP2 + Reset GUI',
    meta: [
      'Reset Digital, 2024 – now. UI Developer, promoted to Lead in 2025. Product UI, authorization, Reset GUI.',
      'Next.js 14 (App Router), TypeScript, MUI, TanStack Table, Prisma, MySQL, next-auth, Storybook.',
      'Private codebase. Screens are Reset GUI components in Storybook, with mock data.',
    ],
    outcomes: [
      'The first outside client, onboarded safely',
      'Tables you can scan without hovering',
      'Tested over real logins',
    ],
    // The interface comes before the security decisions and the architecture that explains them.
    sections: [
      ['context', 'Context'],
      ['role', 'My role'],
      ['interface', 'Interface'],
      ['decisions', 'Security decisions'],
      ['architecture', 'Architecture'],
    ],
    cards: {
      decisions: [
        'Ship the hardening in two batches, by risk',
        'No database migrations in the first batch',
        'Authorization in one layer, not per route',
      ],
    },
    diagrams: 2,
    clips: 1,
    // Four before/after pairs (eight pictures), then the gallery's three.
    pictures: { interface: 11 },
  },
  analyzer: {
    h1: 'Analyzer',
    meta: [
      'Reset Digital, 2025 – now.',
      'Authentication, access model, LLM evaluation, campaign reporting pipeline, client UI.',
      'React 19, Vite, MUI, oidc-client-ts, Python API (FastAPI, SQLAlchemy), MySQL, Keycloak, Nginx, Docker Compose.',
      'Private codebase. Screens are Reset GUI components in Storybook, with mock data.',
    ],
    outcomes: [
      'From no authentication to Keycloak',
      'A 500-domain study that changed the roadmap',
      'Better campaigns for clients',
    ],
    sections: [
      ['context', 'Context'],
      ['role', 'My role'],
      ['study', 'Measuring the scores'],
      ['reporting', 'Campaign reports and emotions'],
      ['decisions', 'Decisions'],
      ['architecture', 'Architecture'],
      ['interface', 'Interface'],
    ],
    cards: {
      decisions: [
        'OIDC with PKCE through Keycloak',
        'Roles by attribute, per entity',
        'A measuring harness outside the product',
        'A row key, so a re-upload overwrites',
      ],
    },
    diagrams: 2,
    clips: 0,
    pictures: { interface: 2 },
  },
  'bakery-concept': {
    h1: 'Bakery concept',
    meta: [
      'Personal concept, 2026.',
      'Design and build: art direction, scroll scenes, content model, image pipeline.',
      'React, TypeScript, Vite, GSAP ScrollTrigger, sharp.',
    ],
    outcomes: ['Three art directions, one codebase', 'Nothing unconfirmed gets published', 'Photos made usable locally'],
    sections: [
      ['directions', 'Three directions'],
      ['decisions', 'Decisions'],
      ['interface', 'Interface'],
    ],
    cards: {
      decisions: ['All content in one file', 'Buttons that don’t pretend', 'Verification by screenshots'],
    },
    diagrams: 1,
    clips: 1,
    pictures: { directions: 4, interface: 1 },
  },
};

/** Lowercase words, punctuation and dashes dropped. */
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) ?? [];

/** Every run of `n` consecutive words that appears in both texts. */
function sharedRuns(a: string, b: string, n: number): string[] {
  const runs = (text: string) => {
    const w = words(text);
    return new Set(w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')));
  };
  const inA = runs(a);
  return [...runs(b)].filter((run) => inA.has(run));
}

/**
 * Hydrated and settled: each diagram has been measured, and only one that overflows keeps its tab
 * stop (a scroll region axe wants to be reachable by keyboard).
 */
async function settled(page: Page) {
  await hydrated(page);
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.diagram')].every(
          (d) => d.scrollWidth <= d.clientWidth + 1 || d.getAttribute('tabindex') === '0',
        ),
      ),
    )
    .toBe(true);
}

/**
 * Hashes of terms that must never be published, found in the served page (markup, inline data and
 * the rendered text, where inline elements no longer split a phrase).
 */
async function unpublishedTerms(page: Page): Promise<string[]> {
  const [html, text] = [await page.content(), await page.locator('body').innerText()];
  return findForbiddenTerms(`${html}\n${text}`);
}

test('the home, the CV and the not-found page publish no unpublished terms', async ({ page }) => {
  for (const path of ['/', '/cv', '/work/not-a-project']) {
    await page.goto(path);
    expect(await unpublishedTerms(page), path).toEqual([]);
  }
});

for (const { slug } of publishedProjects()) {
  const e = expected[slug];
  test.describe(slug, () => {
    test('title, outcomes, and no unpublished terms', async ({ page }) => {
      await page.goto(`/work/${slug}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(e.h1);
      for (const o of e.outcomes) await expect(page.getByText(o, { exact: true })).toBeVisible();
      expect(await unpublishedTerms(page)).toEqual([]);
    });

    test('the metadata sentences carry the case facts and repeat nothing from the dek', async ({ page }) => {
      await page.goto(`/work/${slug}`);
      const meta = page.locator('[data-case-meta]');
      for (const fact of e.meta) await expect(meta).toContainText(fact);
      // No label-over-value: the facts are paragraphs, not a term list.
      await expect(meta.locator('dl, dt, dd')).toHaveCount(0);
      // Repeating the dek means sharing a run of four or more words with it, whatever the case or punctuation.
      const shared = sharedRuns(await page.locator('h1 + p').innerText(), await meta.innerText(), 4);
      expect(shared).toEqual([]);
    });

    test('sections in prototype order, with no numbers, each with its decisions', async ({ page }) => {
      await page.goto(`/work/${slug}`);
      const ids = await page.locator('main .prose > section').evaluateAll((s) => s.map((x) => x.id));
      expect(ids).toEqual(e.sections.map(([id]) => id));
      for (const [id, title] of e.sections) {
        const section = page.locator(`main #${id}`);
        await expect(section.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
        await expect(section.locator('article h3')).toHaveText(e.cards[id] ?? []);
      }
      await expect(page.locator('nav[aria-label="On this page"] a')).toHaveText(e.sections.map(([, t]) => t));
    });

    test('diagrams, clips and pictures', async ({ page }) => {
      await page.goto(`/work/${slug}`);
      await expect(page.getByRole('img', { name: /^Diagram: / })).toHaveCount(e.diagrams);
      await expect(page.locator('main video[data-clip]')).toHaveCount(e.clips);
      for (const [id] of e.sections) {
        const pictures = e.pictures[id] ?? 0;
        const clips = await page.locator(`#${id} video[data-clip]`).count();
        // The cash-closing ledger (stock-tienda, design decisions) is a figure with a caption and no picture.
        const ledgers = await page.locator(`#${id} figure:has([data-ledger])`).count();
        // A clip's poster is an img too, but not a picture: no zoom, no size to check against a file.
        await expect(page.locator(`#${id} img:not([data-clip-poster])`)).toHaveCount(pictures);
        // Every picture can be enlarged, and every picture and clip has a caption.
        await expect(page.locator(`#${id} figure a[href^="/img/"]`)).toHaveCount(pictures);
        await expect(page.locator(`#${id} figure figcaption`)).toHaveCount(pictures + clips + ledgers);
      }
    });

    test('every picture loads, and declares the size of its file', async ({ page }) => {
      await page.goto(`/work/${slug}`);
      for (const image of await page.locator('main figure img:not([data-clip-poster])').all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
        // A wrong width or height in the content would reserve the wrong space and shift the layout.
        // The file the picture shows is the truth. Read it from the optimizer URL, not the zoom
        // link: a close-up's zoom link opens the whole screenshot, a different file.
        const { declared, file } = await image.evaluate(async (img: HTMLImageElement) => {
          const shown = new URL(img.getAttribute('src')!, location.href);
          const original = new Image();
          original.src = shown.searchParams.get('url') ?? shown.pathname;
          await original.decode();
          return {
            declared: [Number(img.getAttribute('width')), Number(img.getAttribute('height'))],
            file: [original.naturalWidth, original.naturalHeight],
          };
        });
        expect(declared).toEqual(file);
      }
    });

    test('no axe violations, no horizontal scroll, diagram labels inside their boxes', async ({ page }) => {
      await page.goto(`/work/${slug}`);
      await settled(page);
      await ledgerAtRest(page);
      await expectNoAxeViolations(page);
      await expectNoHorizontalScroll(page);
      for (const font of ['Chivo Mono', 'ui-monospace, Consolas, monospace'])
        expect(await diagramLabelsOutsideBoxes(page, font)).toEqual([]);
    });
  });
}

test('stock tienda: the metadata does not repeat the users and months the dek already gives', async ({ page }) => {
  await page.goto('/work/stock-tienda');
  // The dek is short now; the three months are outcome 1's, and only there.
  await expect(page.locator('h1 + p')).not.toContainText('three months');
  await expect(page.getByRole('list', { name: 'Outcomes' }).locator('li').first()).toContainText('about three months');
  await expect(page.locator('[data-case-meta]')).not.toContainText('three months');
  await expect(page.locator('[data-case-meta]')).not.toContainText('paying stores');
});

test('stock tienda shows design decisions before engineering decisions', async ({ page }) => {
  await page.goto('/work/stock-tienda');
  const ids = await page.locator('main section[id]').evaluateAll((s) => s.map((x) => x.id));
  expect(ids.indexOf('design')).toBeGreaterThan(-1);
  expect(ids.indexOf('design')).toBeLessThan(ids.indexOf('engineering'));
});

test('dsp2 dek says what the owner designed and built, and the security work that let a client in', async ({ page }) => {
  await page.goto('/work/dsp2');
  await expect(page.getByRole('main')).toContainText(
    'Software that buys and sells ad space automatically, and its design system. I designed and built the screens shown here and led the security hardening.',
  );
});

test('dsp2 opens its decisions with the rollout, and has no hardening section', async ({ page }) => {
  await page.goto('/work/dsp2');
  const decisions = page.locator('#decisions');
  await expect(decisions.locator('> p').first()).toHaveText('The hardening went out in two batches, around the launch.');
  // The rollout diagram comes before the first decision card.
  const rollout = decisions.getByRole('img', { name: /^Diagram: a written review split into five areas/ });
  await expect(rollout).toBeVisible();
  const [diagram, card] = await Promise.all([rollout.boundingBox(), decisions.locator('article').first().boundingBox()]);
  expect(diagram!.y).toBeLessThan(card!.y);
});

test('dsp2 copy: "promoted" once on the page, and no decision opens with "Instead of"', async ({ page }) => {
  await page.goto('/work/dsp2');
  const text = await page.locator('main').innerText();
  expect(text.match(/promoted/gi)).toHaveLength(1);
  expect(text).not.toMatch(/instead of/i);
  // The facts the old phrasing carried are still there.
  const decisions = page.locator('#decisions');
  await expect(decisions).toContainText('neither bundled everything into one release nor moved the launch');
  await expect(decisions).toContainText('whichever route a request hits, the checks are the same');
  // The component-library decision is prose in the interface now, not a card among the security decisions.
  await expect(decisions).not.toContainText('neither app keeps its own');
  await expect(page.locator('#interface')).toContainText('neither app keeps its own');
});

test('dsp2 says "no incidents, no rollbacks" once, in its first outcome, and has an interface outcome', async ({
  page,
}) => {
  await page.goto('/work/dsp2');
  const outcomes = page.getByRole('list', { name: 'Outcomes' }).locator('li');
  await expect(outcomes.first()).toContainText('no security incidents and no rollbacks');
  await expect(outcomes.nth(1)).toContainText('print the score only a hover tooltip showed');
  // Diagram labels are SVG text, which innerText leaves out: read the whole text content.
  const text = (await page.locator('main').textContent()) ?? '';
  expect(text.match(/incidents/gi)).toHaveLength(1);
  expect(text.match(/no rollbacks|rollback was never needed/gi)).toHaveLength(1);
});

test('dsp2 interface: the shared library, who designed what, then three changes, each with its before and after, then the clip', async ({
  page,
}) => {
  await page.goto('/work/dsp2');
  const section = page.locator('#interface');
  await expect(section.locator('> p').first()).toContainText('one component library for two apps');
  await expect(section.locator('> p').nth(1)).toHaveText('The color and type theme of the screens below is the team’s.');
  const headings = ['The score, printed on the badge', 'Sorting by two columns, made visible', 'Color that carries data'];
  await expect(section.locator('h3')).toHaveText(headings);
  // Each heading has prose after it, then its pairs; the third has two.
  const pairs = section.locator('[data-before-after]');
  await expect(pairs).toHaveCount(4);
  await expect(pairs.locator('figure')).toHaveCount(8);
  await expect(pairs.locator('figcaption')).toHaveText([
    'Before: color only',
    'After: the score on the badge',
    'Before: no sign of a second sort column',
    'After: rank beside each arrow',
    'Before: flat blue',
    'After: tone by CTR. Anxious is shorter than Angry but darker: its CTR is higher.',
    'Before: flat blue',
    'After: bands by strength',
  ]);
  const order = await section.evaluate((s) =>
    [...s.children].map((el) =>
      el.matches('[data-before-after]')
        ? 'pair'
        : el.querySelector('video[data-clip]')
          ? 'clip'
          : el.tagName.toLowerCase(),
    ),
  );
  expect(order.slice(0, 14)).toEqual(['h2', 'p', 'p', 'h3', 'p', 'pair', 'h3', 'p', 'pair', 'h3', 'p', 'pair', 'pair', 'clip']);
  // What the section held before follows: the server-side tables sentence and the three-figure gallery.
  expect(order.slice(14)).toEqual(['p', 'div']);
  await expect(section.locator('figure:has(video[data-clip]) figcaption')).toHaveText(
    'Scoring weights: the sentence and the formula rewrite themselves as the sliders move.',
  );
  await expect(section.locator('video[data-clip]')).toHaveAttribute(
    'aria-label',
    /^Screen recording of the Scoring Weights control: the cursor drags the Alpha \(Quality\) slider from 75% to 40%/,
  );
  // The provenance is said once, on the hero.
  for (const caption of await section.locator('figcaption').allInnerTexts())
    expect(caption).not.toMatch(/Storybook|mock data/);
});

test('conosur: the releases clip is captioned for what it shows', async ({ page }) => {
  await page.goto('/work/conosur');
  const figure = page.locator('figure:has(video[data-clip])');
  await expect(figure.locator('figcaption')).toHaveText(
    'Releases: picking a release swaps the cover, the title and the Spotify player in place.',
  );
  await expect(figure.locator('video')).toHaveAttribute('aria-label', /picks ‘ICGE & A LOVE STORY’ and then ‘VISIONS’/);
  await expect(page.locator('main')).not.toContainText('scrolling into releases');
});
