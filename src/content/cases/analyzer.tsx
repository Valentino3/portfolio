import { Decision, Decisions, Result } from '@/components/case/decisions';
import { Diagram } from '@/components/case/diagram';
import { Figure } from '@/components/case/figure';
import { GALLERY_SIZES, Gallery } from '@/components/case/gallery';
import type { CaseStudy } from '../case-types';
import { projectSummary } from '../projects';
import type { Media } from '../types';

const radar: Media = {
  src: '/img/analyzer-radar.webp',
  width: 1600,
  height: 923,
  alt: 'Emotion radar chart for one website',
};
const propensity: Media = {
  src: '/img/analyzer-propensity.webp',
  width: 2400,
  height: 578,
  alt: 'Propensity score filter: a threshold slider with high, medium and low bands',
};

export const analyzer: CaseStudy = {
  slug: 'analyzer',
  dek: 'An AI service that scores websites by the emotions their pages evoke, so ads can be placed where the mood fits. I’m its main contributor.',
  meta: [
    'Authentication, access model, LLM evaluation, campaign reporting pipeline, client UI.',
    'React 19, Vite, MUI, oidc-client-ts, Python API (FastAPI, SQLAlchemy), MySQL, Keycloak, Nginx, Docker Compose. Private codebase. Screens are Reset GUI components in Storybook, with mock data.',
  ],
  hero: {
    image: projectSummary('analyzer').image,
    caption: 'Websites ranked by propensity score, with their emotional profile',
    note: 'Storybook, mock data',
  },
  outcomes: [
    {
      title: 'From no authentication to Keycloak',
      body: 'OIDC with PKCE, rolled out from staging to production.',
    },
    {
      title: 'A 500-domain study that changed the roadmap',
      body: 'It showed the scores weren’t reliable enough as they were, and set the baseline the team measures against.',
    },
    {
      title: 'Better campaigns for clients',
      body: 'Once ads were matched to sites by emotional fit, client campaigns performed better.',
    },
  ],
  sections: [
    {
      id: 'context',
      title: 'Context',
      body: (
        <p>
          Analyzer uses an LLM to give each website an emotional profile and a propensity score. DSP2 reads those
          scores when advertisers pick sites. When I started, the app had no authentication and there was no baseline
          for how reliable its scores were.
        </p>
      ),
    },
    {
      id: 'role',
      title: 'My role',
      body: (
        <p>
          I’m the main contributor, and I did all of the authentication work. I designed the access model, ran the
          rollout, and designed and ran the scoring study. I also built the reporting pipeline that loads campaign
          reports and ties their results to the emotion scores.
        </p>
      ),
    },
    {
      id: 'study',
      title: 'Measuring the scores',
      body: (
        <>
          <p>
            Before changing the pipeline, I measured it. The study used a random sample of 500 domains, drawn with a
            fixed seed from a real client site list, and touched nothing in production.
          </p>
          <ul>
            <li>Reruns of the same pipeline, to check whether scores were reproducible.</li>
            <li>Controls to check whether the scores depended on the page content or on something else.</li>
            <li>The cost and coverage of each way to fetch real page content.</li>
          </ul>
          <p>
            The whole study cost about USD 15 in model calls, plus scraping credits. It showed the scores weren’t
            reliable enough as they were and gave the team a baseline to measure every later change against. The
            specific figures are internal to Reset Digital.
          </p>
        </>
      ),
    },
    {
      id: 'reporting',
      title: 'Campaign reports and emotions',
      body: (
        <>
          <p>
            Analyzer says which sites suit a campaign emotionally; campaign reports say how the ads did on those sites.
            I built the pipeline that brings the two together.
          </p>
          <p>
            Reports arrive as CSV or XLSX files, one row per campaign, creative, domain and day: millions of rows a
            month for each campaign concept.
          </p>
          <ul>
            <li>
              The parser detects the delimiter, maps header aliases, reads decimals in either locale and counts written
              in scientific notation, and accepts several date formats. A row with no creative or date is skipped with
              a warning instead of failing the file.
            </li>
            <li>
              The client’s creative IDs are resolved to internal ones on load, and the campaign comes from the concept
              the file is uploaded to. A creative ID that doesn’t resolve is still stored, and the upload names it.
            </li>
            <li>Rows are inserted a thousand at a time, and a file commits all its rows or none.</li>
          </ul>
          <Diagram
            label="Diagram: a CSV or XLSX report is parsed and validated, its creative IDs resolved to internal ones, and its rows stored without duplicates in MySQL; an analytics service joins those rows with each site’s emotion scores and feeds DSP2’s charts of CTR by emotion and uplift by creative."
            rows={[
              [
                { l1: 'Report file', l2: 'CSV or XLSX' },
                { l1: 'Parser', l2: 'clean + validate' },
                { l1: 'ID resolution', l2: 'creative IDs' },
                { l1: 'MySQL', l2: 'one row per key', dark: true },
              ],
              [
                { l1: 'MySQL' },
                { l1: 'Analytics service', l2: 'joins emotion scores', dark: true },
                { l1: 'DSP2 charts', l2: 'CTR by emotion, uplift by creative' },
              ],
            ]}
          />
          <p>
            A service I wrote joins those rows with each site’s emotion scores. Per emotion it returns impressions,
            clicks, CTR and how many impressions landed on emotionally aligned sites, and per creative the CTR uplift.
            DSP2’s analytics charts read from it, behind the same ownership checks as the rest of DSP2’s API. I also
            analyzed the reports by hand, to see which emotions went with better campaign results; those figures are
            also internal to Reset Digital.
          </p>
        </>
      ),
    },
    {
      id: 'decisions',
      title: 'Decisions',
      body: (
        <Decisions>
          <Decision title="OIDC with PKCE through Keycloak">
            <p>The client is a browser app, which can’t keep a secret; PKCE is the flow for that case.</p>
            <Result>Rolled out from staging to production.</Result>
          </Decision>
          <Decision title="Roles by attribute, per entity">
            <p>Accounts sit in a four-level hierarchy.</p>
            <Result>An attribute-based access model behind per-entity roles.</Result>
          </Decision>
          <Decision title="A measuring harness outside the product">
            <p>
              To measure the pipeline without changing it, the harness runs the production prompt extracted byte for
              byte. If the prompt differs even in whitespace, every comparison is suspect.
            </p>
            <Result>Production stayed untouched while it was measured.</Result>
          </Decision>
          <Decision title="A row key, so a re-upload overwrites">
            <p>
              A report can be uploaded again, corrected or extended. Each row’s key is a hash of its campaign,
              creative, date and domain, trimmed and lowercased, with a unique index on it. Existing duplicates were
              cleaned once, keeping the newest.
            </p>
            <Result>A re-upload updates rows in place and touches only the columns the file carries.</Result>
          </Decision>
        </Decisions>
      ),
    },
    {
      id: 'architecture',
      title: 'Architecture',
      body: (
        <>
          <p>How a request is authenticated. Simplified.</p>
          <Diagram
            label="Diagram: the React client signs in with Keycloak using OIDC and PKCE; then it calls the Python API through Nginx, which verifies the token and checks attribute-based access before reading MySQL."
            rows={[
              [
                { l1: 'React client', l2: 'oidc-client-ts', edge: 'sign in' },
                { l1: 'Keycloak', l2: 'OIDC + PKCE', dark: true },
              ],
              [
                { l1: 'React client' },
                { l1: 'Nginx' },
                { l1: 'Python API', l2: 'verifies the token' },
                { l1: 'Access check', l2: 'attributes per entity', dark: true },
                { l1: 'MySQL' },
              ],
            ]}
          />
        </>
      ),
    },
    {
      id: 'interface',
      title: 'Interface',
      body: (
        <Gallery>
          <Figure
            image={radar}
            caption="Emotional profile of a site"
            sizes={GALLERY_SIZES.half}
            zoom
          />
          <Figure
            image={propensity}
            caption="Propensity threshold filter"
            sizes={GALLERY_SIZES.half}
            zoom
          />
        </Gallery>
      ),
    },
  ],
  seo: {
    description:
      'Reset Digital’s AI site-scoring service: an authentication rollout, a study of its LLM scores, and a pipeline that ties campaign reports to them.',
  },
};
