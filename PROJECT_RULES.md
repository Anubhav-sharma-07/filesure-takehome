# FileSure Take-Home — Project Rules

Follow these rules for the whole project.

## PROJECT
A take-home for FileSure (`filesure.in`), which holds official records of Indian companies and LLPs. Build a single page that turns one made-up company's filings (`src/data/filings.json`) into a story a business owner understands in one minute.

**Users:** business owners, CAs, lawyers. Design it as if it goes live on `filesure.in` tomorrow.

## MUST DO
- Show what happened, year by year
- Show how revenue and profit changed
- Find problems hidden in the data and tell the reader how each was handled
- Work equally well on a phone and a laptop
- Behave well when input is empty, wrong or very long
- Be clear on first use, with no instructions

## JUDGED ON
- AI steering: 35
- System architecture: 20
- Functionality: 20
- Presentation: 15
- Design: 10

Automated checks and AI also assess the submission.

## STACK
React + Vite, plain JavaScript, plain CSS with variables, Recharts, Vitest. No backend, no database, no AI calls in the app. Deploy on Vercel.

## RULES
- Never invent, estimate or silently change a number
- Every number on screen must trace back to a filing ID
- Keep data logic in pure functions, separate from React
- No hardcoding of this company's years, IDs or values in the logic
- Use simple English on screen. Explain any finance term
- Small files, clear names
- Before each step, give a short plan. After it, explain in simple words what you built, why, and what could break
- Ask me when something is ambiguous. Do not assume
- Do only the step I ask for
