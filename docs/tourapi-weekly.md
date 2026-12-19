# Weekly official tourism refresh

GitHub Actions `tourapi-weekly.yml` runs every Monday at 06:17 Korea time
(Sunday 21:17 UTC), and can also be started manually. The computer need not be
running. GitHub may delay scheduled jobs; public repositories' schedules can be
disabled after 60 days without repository activity and must then be re-enabled.

Repository Actions secrets (never frontend variables):

- `TOURAPI_SERVICE_KEY`: existing data.go.kr decoding key
- `SUPABASE_URL`: production project URL
- `SUPABASE_SERVICE_ROLE_KEY`: production server key

`node scripts/refresh-tourapi-weekly.mjs` collects up to 200 recent sources from
all 17 regions, reserving up to 40 slots for running/upcoming festivals. Region
queries use `lDongRegnCd`, with new codes mapped back to stable application region
names. Source classification uses `lclsSystm*`; legacy `cat*` is fallback only.
Festival discovery looks back 120 days to include events already in progress.

The usual run uses roughly 720–730 API calls, with a hard stop at 900 including
retries (default development allowance is 1,000/day). Existing daily festival
sync is separate, so avoid repeated full manual refreshes on the same day.
This is a bounded refresh of newest records, not a complete mirror of the
30,000+ official records. Incomplete list discovery or failed detail enrichment
aborts the weekly import, preserving good stored descriptions and dates. Empty
results never clear existing data. Ad-hoc non-strict collection instead marks
incomplete enrichment for review and never auto-publishes it.

Imports upsert by source ID and keep quest UUIDs, links, proof settings and
publication dates. Weekly mode preserves existing quest titles, descriptions,
missions and editor decisions; source place descriptions, dates, images and
location are refreshed. Paused/archived quests and resolved reviews are skipped.
Nothing is deleted. Review candidates stay pending, not automatically published.
Refresh JSON is available as a GitHub Actions artifact for 14 days. Failed runs
appear in Actions with their error; the tool never logs service keys.

## Seasonal Trending

Home and `/quests?view=trending` use the same selector. Only published quests are
eligible. Active, correctly dated events (maximum 120 days) rank first. Other
places need original TourAPI text identifying a seasonal theme such as camellias,
cherry blossoms, hydrangeas, autumn foliage or snow activities. Each theme has a
month window; the badge describes the theme, not guaranteed weather or bloom.
Generated quest copy is never treated as evidence. There is no sample or
year-round fallback, and this selection makes no claim about traveler popularity.
Korea time controls month boundaries and event expiry. Open pages reevaluate
every minute and on focus; published data refreshes every five minutes.

## Checks

```
node --test scripts/tourapi-pipeline.test.mjs
npm test -- --run
npm run build
```
