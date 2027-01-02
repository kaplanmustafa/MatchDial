# Match Center 2.0

Match details use the existing ESPN soccer scoreboard to match the exact competition, ordered teams and kickoff, then request the public event summary. The endpoint is not a contracted data feed and coverage may be incomplete. No new API key, paid service or client-side request is introduced.

The existing scheduled updater fetches at most 12 summaries per run, for known fixtures from 60 minutes before kickoff to four hours after kickoff. It accepts only paired numeric statistics, recognized explicitly reported events, and full starting elevens. The match summary has its own observation timestamp; old live data is labeled stale. The final score remains independent from the details. Missing values are not replaced with zeros. A full fixture refresh preserves details only for matching fixture identity.

Form comparison uses the last five available verified results before the selected fixture, displays the sample size, and does not estimate probabilities. Available history is limited by the existing fixture and team-context snapshots. The existing head-to-head view remains available.

Tests use synthetic fixtures to verify normalization, identity mismatch rejection, incomplete starting XI, missing/zero values and stale state. Actual provider coverage and iPhone layout need validation on a supported real match.
