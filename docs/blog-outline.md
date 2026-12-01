# Blog outline: building Sexton for the Kiroween 2026 hackathon
Headings and bullets only. Not published.

## Why a churchyard
- The question: was each retired geostationary satellite raised out of the protected zone?
- The interface is the data model: stone height is perigee, moss is launched before the rule date, a lantern is one of the 36.

## What the data can and cannot say
- Verdicts rest on stated assumptions and data of a stated age.
- The register only sees objects still near GEO; there are no retirement dates.
- The IADC guidelines are voluntary; the FCC rule covers only satellites it authorizes.

## How far to trust it
- The ESA comparison and why the method was not tuned.
- The EchoStar-7 spot check, and why it is not a calibration.

## Building with Kiro
- Spec first: the ESA range stayed hidden until the report was opened.
- Steering as a test: `language.md` and `scripts/check-language.ts`.
- A custom agent that may only cite opened sources.
- Hooks, and the honest note that their output does not return to the agent.
- MCP server and a power.
- Property tests: what fast-check found, and what it did not.
- Kiro CLI headless in CI.

## What surprised us
- Hooks fire on the agent's file writes, not on a hand save.
- A test that wrote the real register until it was moved to a copy.

## Try it
- Live site, repository, method page, the CSV export.
