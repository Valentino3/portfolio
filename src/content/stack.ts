/** What I work with, by group, in the order the home and the CV list them. */
export type StackGroup = { group: string; items: string };

export const STACK: StackGroup[] = [
  { group: 'Frontend', items: 'TypeScript, React, Next.js, Tailwind, MUI, shadcn/Radix' },
  { group: 'Backend', items: 'Node.js, Python (FastAPI), Go, Prisma, Drizzle, SQLAlchemy, Keycloak (OIDC)' },
  { group: 'Data', items: 'MySQL, PostgreSQL, ETL' },
  { group: 'Quality & ops', items: 'Jest, Vitest, Playwright, Docker, GitHub Actions' },
];
