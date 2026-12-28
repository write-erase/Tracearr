# Tracearr Fork Information

## December 28, 2026 — Release v3.5.0-r1

Built on Connor's 3.5.0, released today, which #117 merged. Since 3.4.0-r1:

- A restore loads the backup beside the live data and swaps it in once it is complete. A restore
  that fails leaves the live data as it was. The fork's own migration records come along (#117).
- With four or more servers, the dashboard and library pages list them by name in a table.
  Dispatcharr and Channels DVR are in it, with the machine's CPU or RAM where they report none of
  their own (#117), and a note above the live stats names those servers (#119).
- The image ships a smaller world map. Existing installs download the full one, about 540 MB, once
  after the update, unless the standard map is picked in Settings → General → Behavior (#117).
- Library pages show only the servers you selected, and session details include the channel and the
  Dispatcharr playback type (#117).
- Backups show the fork's version, such as `3.4.0-r1` instead of `3.4.0` (#118).
- The README says that Channels DVR streams can be stopped on TV devices, and not in the Channels
  app on an iPhone or a Mac (#119).

There are no new database migrations since 3.4.0-r1. The full test suite passed, with the restore
tests on the oldest and newest supported databases. The dashboard, live stats, library pages,
backups and stopping Dispatcharr and Channels DVR streams were checked on a dev image. The README's
pinned example is `3.5.0-r1`.

## December 28, 2026 — Connor's 3.5.0 merged

This brings in Connor's 3.5.0 (`59f2db01`), 82 commits after 3.4.0. There are no database
migrations. Connor's notes list the changes, which include a new restore, one live stats request for
all servers, a table for four or more servers on the dashboard and library pages, and new server
colors.

A restore now loads the backup into a database beside the live one and swaps it in once it is
whole. The fork's migration ledger lives in its own `tracearr_fork` schema, which the backup holds
and the restored database brings along. The restore counts that schema as Tracearr's own, so it
does not keep the old database only because of it. After the swap the restore runs both the
upstream and the fork migrations, and backups still record the fork's migration count.

The live stats on the dashboard moved into their own section. A Dispatcharr server still shows the
section from the start while it waits for its metrics plugin, and its bandwidth chart or column
waits for the plugin's first sample. With several servers selected, Dispatcharr and Channels DVR
draw the machine's CPU or RAM when they report none of their own, as before. The line, the list
below it and the server table then use the machine's figure, and the line and the list say
"(System)" after the name.

Connor's note above the live stats says CPU and RAM are the program's, not the machine's. The fork
adds which servers that is not true for, such as "Channels DVR (CPU)". Opening a server's row in
the table draws its own charts from what it reported, so the machine's CPU stays labeled System.

The live charts keep the fork's 11px legend, and its names flow on and wrap. Connor now hides the
legend when several servers are selected, since the list below the chart names them.

Connor's library sync can now compare counts with the media server and look up single items by id.
Channels DVR and Dispatcharr answer that they need neither. A Channels DVR sync is still a full scan
every time, which also notices deleted recordings.

Library pages still leave out servers that have no media library. They now also list only the
servers you selected, where the fork used to hand them every library server. The Dispatcharr and
Channels DVR cards keep their row on the dashboard.

The session details request now also returns the channel and the Dispatcharr playback kind, as the
History list does.

Backups show the version that made them the way the fork numbers it, such as `3.4.0-r1` instead of
`3.4.0`. Backups from release images made before this get it from the image tag they recorded. The
check that a backup is not too new still compares Connor's versions.

The fork's workflow for basemap releases is removed, as the fork has no basemap releases of its own.
The Docker images take Connor's description, which names tofa and Silo, with the fork's vendor
label.

## December 23, 2026 — Release v3.4.0-r1

Built on Connor's 3.4.0, released today, which #114 merged. Since 3.3.3-r1:

- Activity gets an Hours Over Time chart, and Bandwidth shows the peak combined bitrate and the
  hours spent at each bitrate. The fork's Live TV keeps its own series in Activity (#114).
- Automations gain a played for trigger, a media added trigger that waits and sends one message per
  season, and a template that stops streams left playing. Violation and automation webhooks carry
  the stream in `data.session` (#114).
- The supervised image pins PostgreSQL 15.20 next to TimescaleDB 2.28.5, so scheduled jobs keep
  working (#114).
- On the dashboard, Channels DVR's CPU average shows its host CPU, and the live chart legends wrap
  instead of giving each server its own row (#114).
- tofa live channels show their logo on the Now Playing card (#113).
- Dev images carry their own version, such as `3.4.0-d1`, and tell dev installs about newer dev
  builds (#110, #111, #112, #114).

There are no new database migrations since 3.3.3-r1, so going back to it needs no restore. The full
test suite passed, integration tests included. The charts, legends and automation rule builder were
checked in a local build, and a fresh supervised image started cleanly. The README's pinned example
is `3.4.0-r1`.

## December 23, 2026 — Dev images move to an upstream version before the fork releases it

Dev images were numbered after the newest fork release, so a dev build with Connor's 3.4.0 merged
would still have been a 3.3.3 dev version until the fork released 3.4.0-r1. The dev workflow now
also reads the newest file in `release-notes/`, which Connor adds with the first work on a version.
A dev image takes whichever of the two is newer, so this merge's first dev image is `3.4.0-d1`.

Installs on a 3.3.3 dev version are told about it, because a newer upstream version counts as newer
whatever the build number. Releasing 3.4.0-r1 later doesn't restart the count.

## December 23, 2026 — Connor's 3.4.0 merged: charts and automations

This brings in Connor's 3.4.0 (`4f872ca0`), thirty-three commits after the December 19 merge. Most
of it reworks the charts or adds to automations. The rest are Crowdin translations, refreshed
lockfiles and dependency updates, and there are no database migrations.

The supervised image pins PostgreSQL 15.20 next to TimescaleDB 2.28.5, the first TimescaleDB that
keeps scheduled jobs working on that PostgreSQL. The fork's loader pin and npm removal stay as they
were. Node moves to 26.15.1, pnpm to 12.30.1, Redis to 8.12.2 and Tailscale to 1.106.6. A fresh
supervised image built from this merge started cleanly, with PostgreSQL, Redis and Tracearr up.

Activity gets an Hours Over Time chart next to Plays Over Time, linked on hover, and Plays Over Time
can size its buckets to the range. Bandwidth shows the peak combined bitrate and the hours spent at
each bitrate. Concurrent streams and peak bitrate now count every stream running through a bucket,
not only the ones that start in it.

The live stat cards on the dashboard share one card layout, which keeps the averages inside the
card. That is the same problem this fork had fixed on its own, so Connor's version replaces the
fork's. The fork keeps its 11px legend on the bandwidth and server resource charts, and lets the
names flow on and wrap. Connor's legend gives each name a column as wide as the longest one, so on
the CPU card "Channels DVR (System)" put every server on its own row.

Connor's new averages row read each server's process CPU, so Channels DVR, which reports none,
showed a dash. It now shows the host CPU that its line draws.

The fork's Live TV stays in Activity. Concurrent streams count Live TV and music sessions, as they
did before, where Connor's leave music out. The plays filter still accepts `live` and `track` along
with Connor's `movie` and `episode`. Plays split by media type still draw Live TV as its own series.

The media added trigger now waits a few minutes, two by default and up to five, and sends one
message per season instead of one per episode. Its wait is a setting on the trigger, like the
fork's DVR disk alerts carry a free space percentage. Both kinds of trigger now sit side by side in
the automation schema, the rule builder and the rule descriptions. Templates find each trigger by
its type, as Connor's new code does, instead of by the fork's fixed order.

A new played for trigger fires once someone has played for a set number of minutes without a break,
with an option for whether a pause resets the count. It joins the fork's disk alerts in the list of
triggers that carry settings. A new template stops streams left playing, and violation and
automation webhooks now carry the stream in `data.session`.

Connor moved the columns a violation reads from its related sessions into one shared list. The
fork adds its Dispatcharr device id on top, so violation details still name Dispatcharr devices.

## December 21, 2026 — tofa: live channel logos on the Now Playing card

A tofa live channel showed "No image" on its Now Playing card, though tofa names a logo for it.
tofa keeps the logos of channels from a playlist source, such as Dispatcharr, under
`/cache/images/live-sources/<source id>/`. The image proxy only fetched tofa cache images one folder
deep, from folders named with letters only, so it refused them.

The proxy now also fetches those logos, with the server's key, and only a file directly under a
source's id. The card shows the channel's logo, with the programme tofa reports as its title. A
live tofa card still has no progress bar. tofa lists a programme's start and end only in its guide,
which an API key can't read.

## December 19, 2026 — Dev images get their own version and update notices

Images built from `dev` had no version of their own: Tracearr showed them as just "dev", and they
were never told about anything newer. They now carry a version numbered after the fork release they
build on. `3.3.3-d4` is the fourth dev image published since 3.3.3. The sidebar shows that version
instead of "dev".

The number goes up by one for each dev image published, not for each push or pull request. Before
building, the dev workflow reads the version label of the image `dev` points at now and adds one. It
starts again at 1 when a release moves to a new upstream version, for example from 3.3.3 to 3.3.4.
A fork-only release such as 3.3.3-r2 doesn't restart it, because 3.3.3-d1 would look older than the
3.3.3-d4 dev installs already run. A build that fails publishes nothing, so the next one reuses its
number. The version goes into the build, the image's version label, and two new image tags,
`3.3.3-d4` and `supervised-3.3.3-d4`, next to the old timestamp tags.

A dev install no longer reads GitHub releases. Every few hours it reads the labels of the image its
own tag (`dev` or `supervised-dev`) points at, from GHCR, which serves public images without a
login. When that image carries a higher dev version, Tracearr shows the update, sends the Tracearr
update automation, and links to a GitHub comparison of the two builds. The update dialog suggests
pulling the same tag again. A dev version and a release version are never compared, so dev installs
aren't told about releases and release installs aren't told about dev builds.

Images built before this change have no dev version, so they still won't be told about the first
build that has one. Every dev build after that will be. This was confirmed on live builds: an
install on `3.3.3-d1` was told about `3.3.3-d2`.

## December 19, 2026 — Connor's latest main merged: Redis signing key and updates

This brings in Connor's latest `main` (up to `86df7c49c`), eleven commits after 3.3.3. The one that
matters most is in the supervised image: Redis moved the key that signs its package repository, so
the image now downloads it from the new address. Without it, building the supervised image would
fail once the old address stops working.

The rest are small. Crowdin updates the Portuguese (Portugal) text, and the PostgreSQL 18 Compose
example now pins Redis to an exact image build instead of the moving `redis:8-alpine` tag. A
database integration test retries when TimescaleDB has already compressed the data it wants to
compress. Dependency updates bring better-auth 1.7.30, tiptap 3.35.2, jsdom 31.3.0 for the web
tests, and a refreshed lockfile.

The merge had no conflicts, and there are no database migrations. A local build of the supervised
image got past the Redis key step and installed Redis 8.12.1, still without npm and with both
TimescaleDB packages at 2.28.3. The refreshed lockfile moves the linter to oxlint 1.98, which flags
34 more warnings, all in Connor's code (mostly the older `message` option in zod schemas), so lint
now reports 315 warnings and still no errors.

## December 15, 2026 — Release v3.3.3-r1

Built on Connor's 3.3.3, released today, which #106 merged. It carries the December 15 entry below
that came after r1:

- Jellystat imports no longer date plays decades ahead when a play time is negative. Tautulli, Silo
  and Playback Reporting imports read negative play and pause times as none (#106).
- On a user's Plays Over Time chart, the server average line is gray (#106).
- JSON webhooks for streams, server status and violations name the server, and stream webhooks
  carry the session id. Automation sends that aren't violations now use the event
  `automation_triggered` instead of `violation_detected` (#106).

The fork's Channels DVR and Dispatcharr alerts keep sending their own `dvr_alert` event. There are
no new database migrations since 3.3.2-r1, so going back to it needs no restore. The full test
suite passed. The images were not rebuilt locally, because nothing in this release changes them.
The README's pinned example is `3.3.3-r1`.

## December 15, 2026 — Connor's 3.3.3 merged

This brings in Connor's 3.3.3 (up to `615ff237c`). Jellystat imports no longer date plays decades
ahead when a play has a negative play time. Tautulli, Silo and Playback Reporting imports now read
negative play and pause times as none. On a user's Plays Over Time chart, the server average line
is now gray, so it no longer looks like the user's own plays.

JSON webhooks for streams, server status and violations now name the server, and stream webhooks
carry the session id. A JSON webhook sent by an automation that isn't a violation, such as paused
too long, now uses the event `automation_triggered` instead of `violation_detected`. Anyone whose
webhook receiver filters on the event name may need to add it. The webhook test now puts its text
under `automation.message`, where real sends put it.

The fork's Channels DVR and Dispatcharr alerts are not affected. They send their own `dvr_alert`
event, which doesn't go through the path Connor changed. That event and his new one were added on
the same line of the event list, which was the one conflict, and both are kept. His Helm chart
change stays deleted. There are no database migrations.

## December 15, 2026 — Release v3.3.2-r1

Built on Connor's 3.3.2, released today. His `v3.3.2` tag adds only a Helm chart version bump on
top of `9b8d9511f`, which #103 already merged, and the fork has no Helm chart. It carries the
December 14 entry below that came after r1:

- tofa and Silo titles with a missing or pre-2015 added date no longer create decades of empty
  library history. After upgrading, a one-time cleanup removes library history dated before 2015
  (#103).
- Codec and resolution totals no longer count a title twice (#103).
- Connor now pins the TimescaleDB loader too, the same fix this fork shipped in 3.3.0-r2 (#92). A
  supervised install that failed its first start on 3.3.1 now finishes setup on its next start
  (#103).
- The images are smaller: pnpm and web source maps are no longer included (#103). npm was already
  removed from both images in r1.

There are no new database migrations since r1, so going back to r1 needs no restore. The cleanup of
pre-2015 library history deletes those rows, though, and going back doesn't bring them back. Both
images were built locally: the supervised image started cleanly on an empty database, and the
standard image ran on our server. The README's pinned example is `3.3.2-r1`.

## December 14, 2026 — Connor's latest main merged: 3.3.2 beta 1

This brings in Connor's latest `main` (up to `9b8d9511f`), which he has tagged as 3.3.2 beta 1.
tofa titles with a missing or pre-2015 added date no longer create decades of empty library
history. After upgrading, a one-time cleanup removes library history dated before 2015 on its own.
Codec and resolution totals no longer count a title twice when it has versions in two of them.

Connor now pins the TimescaleDB loader too, the same fix the fork made in #92. Git saw the same line
on both sides, so each Dockerfile still has it once. His version goes further: a supervised install
whose first start failed on 3.3.1 now creates the extension on its next start, and the failed
extension update is no longer logged on every start.

His images are also smaller. pnpm now runs only in a separate build stage, so neither image
installs it, and web source maps are no longer shipped. That reworked the step the fork had changed
to remove npm from the supervised image, which was the one conflict. His standard image still
deletes npm, but the supervised image would have kept the copy that comes with Node, so the fork
keeps one line that deletes it there.

His Helm chart change conflicted as usual and stays deleted. There are no database migrations.
A local build of the supervised image had neither npm nor pnpm, and both TimescaleDB packages were
still at 2.28.3. Started with an empty database, it brought up PostgreSQL, Redis and Tracearr, and
logged no warning about the TimescaleDB extension. The standard image also built locally with the
new layout and ran on our server.

## December 14, 2026 — Release v3.3.1-r1

Built on Connor's 3.3.1, released today. His `v3.3.1` tag adds only a Helm chart version bump on
top of `715023f68`, which #100 already merged, and the fork has no Helm chart. It carries the two
December 8 and 14 entries below that came after r2:

- History: a long IP address, such as an IPv6 one, no longer spills out of the IP column (#99).
- Plays-over-time charts drop to zero on days without plays (#99).
- Newsletters show album art square and uncropped (#99).
- Dates keep their month and day names in the language Tracearr is set to (#100).
- New Crowdin translations for Korean, Polish and Chinese (#100).
- The Docker images move to Node 26.15, and neither the standard nor the supervised image ships
  npm anymore (#100).

There are no new database migrations since r2, so going back to r2 needs no restore. The
supervised image was built locally without npm and with both TimescaleDB packages at 2.28.3. The
README's pinned example is `3.3.1-r1`.

## December 14, 2026 — Connor's latest main merged: 3.3.1 betas

This brings in Connor's latest `main` (up to `715023f68`), which he has tagged as 3.3.1 beta 2.
Dates now keep their month and day names in the language Tracearr is set to, for every date format.
New translations from Crowdin, the service his volunteer translators use, cover Korean, Polish and
Chinese.

The Docker images move to Node 26.15 for its security fixes. The standard image also no longer
ships npm, which was only used to install pnpm while building. This removes the old copies of tar,
glob and minimatch that security scanners flagged. Connor made this change only in the standard
image, so the fork makes the same change in the supervised image. Nothing in either image runs npm.
The rest are dependency updates, including jsdom 31.1 for the web tests.

His three workflow files and Helm chart values conflicted again and stay deleted. Two Korean
translation files also conflicted, because his translators filled in text right next to entries
the fork added with no translation yet. Both are kept: his Korean text and the fork's five
entries. There are no database migrations.

A local build of the supervised image finished without npm. pnpm 12.26.0 still worked, and both
TimescaleDB packages were still at 2.28.3.

## December 8, 2026 — Connor's latest main merged: three 3.3.1 fixes

This brings in Connor's latest `main` (up to `6fa3067ab`), three fixes he lists for 3.3.1. In
History, a long IP address such as an IPv6 one no longer spills out of the IP column; it's cut off,
with the full address on hover. Plays-over-time charts now drop to zero on days without plays,
instead of drawing a line straight across them.

Newsletters show album art square and uncropped, instead of cut to a movie poster shape. That
setting is stored with each newsletter's saved posters, so it needs no database migration. He
hasn't published 3.3.1 yet.

The merge had no conflicts. The fork has its own changes in the stats query, the History table and
the newsletter code, but in other parts of those files.

## December 8, 2026 — Release v3.3.0-r2

Still on upstream 3.3.0, with Connor's later dependency updates. It carries every entry from
December 3 to 7 below that came after r1:

- The supervised image works on new installs again. It had paired TimescaleDB 2.28.3 with a newer
  2.28.5 loader, so PostgreSQL couldn't create the extension (#92).
- Channels DVR: the dashboard card shows straight away with a large imported library (#93). File
  sizes are read again (#94), and imported movies and shows get their TMDB posters (#96).
- Channels DVR: HDHomeRun signal readings no longer create a new user every few seconds (#91).
  Users already created this way are not merged or removed.
- Dispatcharr: any media server can name the Dispatcharr users it streams through, so those streams
  aren't shown twice (#90). The account pill shows shared connections (#86), and anonymous
  viewers are named from their app (#87). Lookups no longer fail on channels without a uuid (#84).
- New alerts for Channels DVR tuner conflicts and full Dispatcharr M3U accounts (#85).
- Connor's main through `676283985`: the music library null byte fix (#88) and dependency updates,
  including Node 26.14 and @fastify/static 11 (#95).

There are no new database migrations since r1, so going back to r1 needs no restore. Each change
is covered by unit tests, and the Channels DVR changes from December 7 were also checked on a local
build against our own server. The HDHomeRun fix was not tried on a running server, because this
setup has no HDHomeRun. The README's pinned example is `3.3.0-r2`.

## December 7, 2026 — Channels DVR: posters for imported movies and shows

Movies and shows imported into Channels DVR showed "No Image" in Tracearr, even though Channels DVR
showed their posters. For imported files, Channels DVR takes the poster from the file's metadata,
which points at TMDB's image server. Tracearr only accepted posters from Channels DVR itself or its
guide artwork, so it rejected these and used a frame from the video file instead.

An imported file is often only a small link to a stream, a `.strm` file, with no video to take a
frame from. Channels DVR answers those requests with a redirect, so no picture came back. Scrolling
through thousands of these also ran into Tracearr's limit on image requests.

Tracearr now accepts TMDB posters for Channels DVR, using the same narrow rule the fork already uses
for Dispatcharr's VOD posters. Only `https://image.tmdb.org` is allowed, only with TMDB's usual image
paths, and the request carries no login details. Posters appear after the next library sync.

This is covered by unit tests, including addresses made to look like TMDB's, which are still
refused. On a local build, imported movies on our Channels DVR server showed their posters after a
library sync.

## December 7, 2026 — Connor's latest main merged: dependency updates

This brings in Connor's latest `main` (up to `676283985`). It has no new features or bug fixes,
only updates from his automatic dependency bot. Node goes to 26.14 and pnpm to 12.26, and
better-auth, tiptap, Tailscale and Redis move to newer versions. The pinned base Docker images and
the Redis and Mailpit images used in testing are also updated.

Two of the updates are new major versions. The first is @fastify/static 11, which sends the web
app's files. Its only breaking change is that files whose names start with a dot now return "not
found", and the web app has no such files. The second is jest-dom 8, which is only used in web tests.

The only conflicts were in files this fork deleted: three of Connor's GitHub workflows and the Helm
chart values. They stay deleted. The fork's TimescaleDB loader pin is kept in both Dockerfiles,
alongside Connor's newer Redis and Tailscale versions.

## December 7, 2026 — Channels DVR: library file sizes read again with a large library

Tracearr gets the size of each Channels DVR movie and episode from Channels DVR's full file list,
because the library lists don't include sizes. That full list includes every imported file, and
after a large import on our server it reached about 600 MB. That is more than Node can read as one
piece of text, so the library sync most likely stopped getting any sizes.

The sync didn't fail when this happened. It kept going without sizes, so Channels DVR movies and
episodes would have shown no size, and Channels DVR storage would have looked empty or too small.
The failed download also cost about 6 seconds on every sync.

Tracearr now reads the full file list in pieces as it downloads. It cuts out one file's entry at a
time, keeps only that file's id and size, and drops the rest, so memory use stays small however long
the list gets. A sync that asks for sizes several times shares one download.

This is covered by unit tests, including text split at every possible point. On a local build
against our Channels DVR server, it read sizes for 15,150 files in under 10 seconds. After a sync, a
recording Channels DVR made showed 1.1 GB, matching its file. Imported movies that are `.strm` links
correctly show close to nothing, because the link file is only about 95 bytes.

## December 7, 2026 — Channels DVR card: shows straight away again with a large library

After a large movie import, the Channels DVR card on the dashboard took 7 to 8 seconds to appear,
while the Dispatcharr card appeared at once. The card waited for its Recently Recorded list, which
was built from Channels DVR's full file list. That list includes every imported file, and after the
import it was about 600 MB and took about 6 seconds to download.

That is also larger than the biggest piece of text Node can read at once, so Tracearr most likely
could not read the list at all. The card waited the full 6 seconds on every load and then showed
Recently Recorded empty. A failed read was not saved, so the next load tried again.

Recently Recorded now starts from Channels DVR's recordings-only lists of episodes and movies, which
leave out imported files and stay small. Each recording from about the last day and a half is then
read on its own, which takes milliseconds and gives exactly the details the row showed before. The
rows look the same, including "3 min of 30 min" on a recording that stopped early.

The card also no longer waits for this list. It shows the last list it had and refreshes it in the
background once it's a minute old. If Channels DVR doesn't answer, the last list stays and Tracearr
waits two minutes before asking again. The library page's file sizes still come from the full file
list and are not changed here.

This is covered by unit tests. On the affected server, a single file was read in 13 ms and the
recordings-only episode list was about 1 KB, against about 600 MB for the full file list.

## December 7, 2026 — TimescaleDB loader pinned in the database images

Someone using the supervised image reported that TimescaleDB would not load. The error said the
image could install version 2.28.3, but PostgreSQL was asking for 2.28.5. The supervised image
and the separate TimescaleDB image both pin TimescaleDB to 2.28.3, the last line that supports
PostgreSQL 15.

TimescaleDB comes in two packages: the extension itself and a small "loader" that tells
PostgreSQL which version to use. The Dockerfiles pinned only the extension, and the extension asks
for a loader of at least its own version, so every new build installed the newest loader instead.
Once Timescale published a newer 2.28 loader, a freshly built image paired it with the 2.28.3
extension files. On a new install, PostgreSQL then could not create the extension at all.

Both Dockerfiles now pin the loader to the same version as the extension, so the two always match.
They share one version setting, so a future bump moves both together. This is a bug in Connor's
Dockerfiles as well; the fork fixes it in its own images without waiting for him.

The published `supervised-3.3.0-r1` image was checked and has loader 2.28.5 with extension 2.28.3,
which matches the report. A local build of the TimescaleDB image with this change installed both
packages at 2.28.3. The supervised image installs the same two packages the same way, but it was not
built locally.

## December 6, 2026 — Channels DVR: HDHomeRun signal stats no longer create new users

When someone watched live TV from an HDHomeRun tuner through Channels DVR, Tracearr created a new
user every few seconds. One person reported about 1,800 users this way (issue #89). Channels DVR
reports each viewer as a line such as "Watching ch4.1 from Living Room TV", and Tracearr uses the
device name at the end, "Living Room TV", as that viewer's user.

Channels DVR also adds the stream's statistics to the end of that line. Tracearr already removed
them, but only when they started with "buf=", which is how they start for M3U sources such as
Dispatcharr. For an HDHomeRun they start with the signal readings instead, for example "strength=61%
quality=100% symbol=100% rate=6.8Mb/sec buf=0% drop=0%". Those readings stayed attached to the
device name, and because they change constantly, every change looked like a new device.

Tracearr now removes the statistics however they start, so the device keeps one name while the
signal changes. The same fix applies to recordings, the Streaming Now card and the Channels DVR
alerts, because they read these lines the same way. Users that were already created this way are
not merged or removed; new viewing goes to the one correctly named user.

This is covered by unit tests that use real HDHomeRun lines. It has not been tried on a running
server, because this setup has no HDHomeRun.

## December 6, 2026 — Every media server can name its Dispatcharr users

A server that gets channels or VOD from Dispatcharr shows each viewer twice: once as its own
session, and again as a Dispatcharr stream under the Dispatcharr user it signs in as. Channels DVR
servers already had a "Dispatcharr user" setting to hide that second copy. Plex, Jellyfin, Emby,
tofa and Silo servers now have it too (every server type but Dispatcharr itself), and every server can name several users, for one that signs in as more
than one (live TV and VOD under different logins, say).

The users are hidden from Now Playing and history, so watch stats count each viewer once. For
Channels DVR, only streams with Channels DVR's own user agent are hidden, as before. For the other
types, every stream from those users is hidden whatever its user agent, since Emby
sends VLC's for live TV, FFmpeg's when transcoding and none for direct VOD. So the setting's hint
asks for users only that server uses; the Dispatcharr card still shows their streams, since they
still use provider connections.

The setting is stored as before, in the server's `dispatcharr_user` column, now holding the names
comma-separated (Dispatcharr sign-in names can't contain a comma). No migration: a saved single
name reads as a list of one. In the edit dialog, picking a user adds it, picking it again removes
it, and None clears them all. Asked for by bruor, who runs Emby servers behind Dispatcharr through
Fencerr with one Dispatcharr user per Emby server.

Covered by unit and component tests; not yet seen on a running server.

Also fixed: a shared-package test still expected 29 automation triggers. The tuner conflict and M3U
account full alerts (December 4) made it 31, and that test wasn't run then because CI doesn't run
the shared package's tests.

## December 5, 2026 — Connor's latest main merged: music library null byte fix

This brings in Connor's latest `main` (up to `33379680`). His one code change fixes music library
syncing: a sync used to fail when an artist or album name contained a hidden "null" character,
and that character is now stripped before the item is saved. The rest is six automatic updates to
the lockfile, which move some dependencies to newer patch versions. He has written release notes
for 3.3.1 but hasn't published that release yet.

The merge had no conflicts. The dependency update included a newer version of the linter, which
added a check that flagged one spot in our Dispatcharr code. That code was waiting on the login
headers in the middle of starting several requests at once; it now gets the headers first, then
starts the requests. It behaves the same, and lint is back to its usual 281 warnings.

## December 4, 2026 — Dispatcharr card: Anonymous viewers named from their user agent

A Streaming Now viewer chip shows "Anonymous" only as the last resort. A client with no
Dispatcharr user is named from its user agent: "Channels DVR" or "Dispatcharr DVR" as before,
else the app the agent names, its first word: "AerioTV" (its whole user agent), "VLC" from
"VLC/3.0.20 LibVLC/3.0.20", "TiviMate" from "TiviMate/5.1.6 (Android 12)". A browser's agent ("Mozilla/5.0 …") shows as "Web browser" and FFmpeg's
(`Lavf/…`) as "FFmpeg". Only a client with no user agent, or one naming nothing ("Unknown"),
shows as Anonymous. Real users keep their names, and a user Dispatcharr no longer lists still
shows by IP address. Now Playing and history are unchanged.

Covered by unit tests. AerioTV's user agent is the one it sends (just "AerioTV"); the others
are their apps' usual formats, not read from a running server.

## December 4, 2026 — Dispatcharr card: shared connections on the account pill

The Dispatcharr card's connections pill adds the shared channels while there are any, the way the
Channels DVR tuner pill does: "Primary: 3 of 5 connections · 2 shared". Dispatcharr serves every
viewer of a live channel from the one provider connection it already has open, so a shared channel
is a live Streaming Now row with more than one viewer chip (Channels DVR, Anonymous and the
Dispatcharr DVR included) from that M3U account. VOD rows are one per viewer and catch-up one per
stream, so neither counts. The hover text adds that everyone on the same channel shares one
connection. With the connections unknown, no shared count shows. Rows are matched to their
account by name (`providerName`), the same name the pill shows.

Covered by component tests, and seen working on a running server on December 4.

## December 4, 2026 — Tuner conflict and M3U account full alerts

Two new automation triggers, with a built-in template each, off until someone makes an
automation from it. Both send the `dvr_alert` notification type, with kinds `tuner_conflict` and
`provider_full`, so every destination already renders them.

**`dvr.tuner_conflict`** (Channels DVR). The same check as Coming Up's amber "Tuner conflict" tag
(`findTunerConflicts`), now also as an alert. `jobs/channelsDvrAlerts.ts` checks every 5 minutes,
only while an automation listens (`serverListens`), using `GET /api/v1/jobs` and the 5-minute
cached `GET /devices`. A source is reported when a recording that hasn't started yet joins a
conflict on it, listing every recording in conflict there, soonest first: "HDHomeRun on Den DVR
has 2 tuners, and 3 recordings overlap: News 9 at 6 (ch 2, Fri, Dec 4, 6:00 PM CST), …". Times
use the server's `TZ` and name the zone. The ids reported are kept in Redis
(`CHANNELS_DVR_CONFLICTS`), so a restart doesn't repeat them; a conflict that clears and comes back
is reported again. With no automation listening the record is dropped, so an alert turned on later
reports conflicts already there. Live viewers also take tuners but can't be known ahead, so only
recordings count. Variables: `conflict.summary|sources|recordings`. Template
`channels-dvr-tuner-conflict`.

**`dispatcharr.provider_full`** (Dispatcharr). A new monitor, `jobs/dispatcharrAlerts.ts`, checks
every minute on the leader while an automation listens. `getProviderUsage()` counts connections
the way the dashboard card does (accounts, live, VOD and catch-up streams); without the live
streams it throws rather than read low. An account is full when its connections in use reach its
limit; accounts with no limit are left out. It's reported again only after it has had a free
connection and 30 minutes have passed, so a stream stopping and starting at the limit doesn't send
alert after alert. State is in memory: a restart while an account is full reports it once more.
Variables: `provider.name|inUse|limit`. Template `dispatcharr-provider-full`.

Both triggers are marked as introduced in 3.3.0. Unit tests cover the conflict grouping, which
conflicts are new, the full/free/repeat rules, the client count matching the card's, and the
wording. Not yet run on a running server.

## December 3, 2026 — E2E seed waits for library_stats_daily to exist

Shard 3 of the E2E run failed on "relation library_stats_daily does not exist". The server
creates that aggregate on start, after it begins listening, and Playwright seeds the database as
soon as the port answers, so the seed can get there first. The seed's refresh now also waits
when the aggregate doesn't exist yet, as it already did for a concurrent refresh (#79), and waits
up to a minute rather than ten seconds. The other two shards passed in the same run.

## December 3, 2026 — Dispatcharr: only channel uuids sent to channel lookups

Reported upstream as d4rk-4lchemy/Tracearr#24. A single stream previewed in Dispatcharr reports a
64-character stream hash as its `channel_id`, where channels report a uuid. Tracearr sent those
ids on to `by-uuids` and `current-programs`, which reject the whole request when any id is not a
uuid, so while a preview played every live channel lost its logo and programme title. The
fork-only lookup for Streaming Now's channel names and logos had the same gap.

All three now send only uuids, so a previewed stream shows without a logo or title and the
channels around it keep theirs. A lookup that fails is now logged once per server until it works
again, where before it failed silently. Unit tests cover a uuid sent beside a stream hash; it has
not been reproduced on a running server.

## November 28, 2026 — Release v3.3.0-r1

On upstream 3.3.0 (`68e71568`), Connor's release. It carries every entry from November 26 to 28
below that came after r3:

- Upstream 3.3.0 (#78, #79, #81): profiles, the imported Plex history repair, Silo as a fifth
  upstream server type, fewer disk writes, and server colours from each logo. Dispatcharr and
  Channels DVR keep theirs, and their error codes are now `EXT_901` and `EXT_902`.
- Channels DVR card: Streaming Now, one row per shared stream with a chip for each client, and
  "· 1 shared" on the tuner pill (#80)
- Dispatcharr and Channels DVR shown in the mobile app again, now that Connor's app no longer stops
  on server types it doesn't know (#78)
- The E2E seed waits out a concurrent refresh of `library_stats_daily` (#79), and a FORK_INFO
  correction (#77)

Migrations 0133–0137 run on start, so back up before updating; going back to r3 needs that backup.
Everything here was seen on a running server with Plex, Dispatcharr and Channels DVR; the mobile app
was checked on iPhone only, and Silo is untested here. The README's pinned example is `3.3.0-r1`.

## November 28, 2026 — Upstream v3.3.0 (68e71568)

Merges Connor's `main` from `494051d1d` (merged in #79) through `68e71568`, his `v3.3.0` release:
four commits, none of them Tracearr's own code. The 3.3.0 release notes are dated the 28th,
@types/react goes from 19.3.1 to 19.3.3, and the lockfile is refreshed with it (Connor's,
unchanged). His helm chart sync to 3.3.0 is the only conflict; this fork removed the chart, and it
stays removed.

## November 28, 2026 — Channels DVR card: Streaming Now

The Channels DVR card gets a Streaming Now list above Recording Now, like the Dispatcharr card's.
Channels shares one stream from a channel's source between every client watching that channel,
so each row is one stream: the channel's logo and name (its number when it has none), then
"source · 2 viewers · 35 min", and a chip for each client connected to it. A recording on the
same channel shares the stream too, and its row is tagged Recording. Beside the Dispatcharr card,
where the Channels DVR card is half width, the detail line wraps rather than lose the time; at full
width it's cut off.

The tuner pill adds the shared streams while there are any: "1 of 5 tuners in use · 1 shared". A
shared stream is a channel with more than one client, or a client and a recording, on one tuner.

Channels lists one activity line per client (`GET /dvr`), keyed by the channel and, for a client
on the network, the source: `6-stream-M3U-DispatcharrMPEGTS-4-192.168.30.2` or
`7-ch1009-dM3U-Alabama-ip172.17.0.1`. A client away from home names no source
(`7-ch4-dANY-26688a6db1d2`), so lines are grouped by channel, as the tuner pill counts, and the
source comes from whichever line names it, shown by its name in Channels (`GET /devices`).

The channel's name is the one in the activity line, else the guide's. Each client is named, and the
stream timed, from Tracearr's own session for that line, so proxy and Tailscale device names
(#63) carry over; a client Tracearr hasn't picked up yet shows the name in the line, else its IP.
Playback of recordings uses no stream from a source and stays out of the list.

Built from a real read of a shared stream and run on a server with it: an Apple TV at home and a
remote Apple TV on channel 4 show as one row with a chip for each, and the source by its name.

## November 28, 2026 — Upstream main through 494051d1d (3.3.0 release notes)

Merges Connor's `main` from `82a0cd1c` (3.3.0-beta.4, merged in #78) through `494051d1d`: six
commits, none of them Tracearr's own code.

- 3.3.0 notes for the stable release: a headline, four highlights (profiles, the imported Plex
  history repair, Silo, fewer disk writes) and a few more change lines. There is no `v3.3.0` tag
  yet; the newest is still `v3.3.0-beta.4`.
- better-auth 1.7.25 → 1.7.27 (server and web), @types/react 19.3.0 → 19.3.1, and the lockfile
  refreshed with them. The merged lockfile is Connor's, unchanged.
- Updated GeoLite2 City and ASN databases.
- A change to the renovate workflow, which this fork removed; it stays removed. That was the only
  conflict.

Also in this PR: the E2E seed's refresh of `library_stats_daily` (this fork's, from #64) failed
one CI shard with "could not refresh continuous aggregate ... due to a concurrent refresh", when
another refresh of it was already running. It now waits half a second and tries again, up to 20
times, and still fails on any other error.

## November 27, 2026 — Dispatcharr and Channels DVR shown in the mobile app again

Connor's app no longer stops working on a server type it doesn't have in its tables (Mobile-App
`6fce3c7`, November 24: "unknown server types no longer crash the picker, dashboard and session
screens"). It shows the type's raw name in the server picker, skips the type-specific details on
a session, and leaves the server off the dashboard's CPU and memory charts.

So `MOBILE_APP_SERVER_TYPES` (`apps/server/src/lib/mobileAppServers.ts`) now includes
`dispatcharr` and `channels_dvr`, undoing the hiding from November 24 for those two. The app gets
their servers, Now Playing, history, stats, users, alerts and push notifications like any other.
The filtering itself stays, for a server id it can't find, and so a type can be hidden again in
one line.

Tested with the store app on two iPhones: a Dispatcharr stream shows on its card, and no CPU and
memory charts appear for it, as above. An app that hasn't picked up Connor's fix would still stop
on these servers. The Android app has not been tested.

## November 26, 2026 — Upstream main through 3.3.0-beta.4 (82a0cd1c), with Silo

Merges Connor's `main` from `6c9da518` (November 22, merged in #66) through `82a0cd1c`, his
3.3.0-beta.4: 39 commits. Upstream is a 3.3.0 beta from here on, so this waits for 3.3.0 before a
release.

What it brings: Silo as a fifth upstream server type (added by a code an admin approves in Silo,
its own events socket, resources, requests, watch history and profiles); per-user profiles on a
server (a `server_profiles` table, a Profile column in History); repair jobs that relink imported
plays to the right library item; server colours taken from each logo. Migrations 0133–0137 run on
start: back up first.

Conflicts (61 files) and how each was settled:

- Files this fork removed and upstream edited (the vouch, labeler and renovate workflows,
  `SECURITY.md`, the helm chart) stay removed.
- Server types: `plex, jellyfin, emby, tofa, silo, dispatcharr, channels_dvr`. Every switch,
  profile, schema and test lists all seven. Dispatcharr and Channels DVR take upstream's new
  profile fields: `reusesItemKeys: false`, `hasProfiles: false`, `versionKind: 'release'`, and
  `builtInRequests: false` (now a boolean).
- Error codes: upstream gave tofa `EXT_005` and Silo `EXT_006`, the codes this fork had given
  Dispatcharr and Channels DVR. Upstream's types keep upstream's codes; Dispatcharr is now
  `EXT_901` and Channels DVR `EXT_902`, numbered apart so upstream's next codes can't collide.
  Nothing matched on the old codes but one test.
- Brand colours: upstream's types take upstream's colours from their logos; Dispatcharr
  (`#14B8A6`) and Channels DVR (`#0EA5E9`) keep theirs.
- Editing a server: upstream moved the checks into `services/serverChange.ts`. This fork's
  Dispatcharr sign-in (token or username and password) and its skipped identity check (Dispatcharr
  reports none) moved there with it.
- Update checks: Silo reports a build hash and has no release feed, so it gets no latest version,
  as upstream has it; the six-hour sweep and the minute watch for Channels DVR and Dispatcharr are
  unchanged.
- CPU and RAM charts: a server that reports nothing gets no line (upstream), and Silo, which has
  no process CPU, is left off the CPU chart (upstream). Dispatcharr and Channels DVR are still
  drawn from their host figure as "Name (System)" where their process reports none (this fork, a
  `hostFallback` flag on the series). The single-server process line is named by the server's display name, "Plex" rather than
  "Plex Media Server" (upstream).
- History table: upstream's column widths (`historyColumns.ts`) replace this fork's, which did the
  same job; the catch-up badge, no watched-tier badge on live TV, and title truncation stay. The
  fork's three tests of its own widths are gone; its six live TV and catch-up tests run against
  upstream's table.
- Image proxy: upstream resolves a Silo image to its signed URL first; Channels DVR channel logos
  and Plex outside art keep their own paths.
- Newsletters: Dispatcharr and Channels DVR still get no item links.
- Request services: upstream renamed the built-in type `tofa` to `server`; Seerr matching for
  Dispatcharr and Channels DVR keeps what it had.
- Mobile app: Connor's app now builds against 3.3.0-beta.4 and knows Silo, so Silo servers are no
  longer hidden from it; Dispatcharr and Channels DVR still are. An app older than 3.3.0 stops on a
  Silo server, as it would with upstream's Tracearr.
- README: Silo added where it lists Tracearr's server types.
- Dispatcharr and Channels DVR clients answer upstream's three new client calls (account
  profiles, requests, request posters) with "not needed", as Plex does. Silo is in the media
  library capability list, so its library syncs and history import run.
- Tests: the fork's image proxy test stubbed all of `utils/http.js`, which also stubbed Silo's
  catalog reads; only the Channels DVR guide read is stubbed now. Silo's poll trigger expects the
  `{ immediateStops: false }` the fork passes, as the tofa test already did.

Typecheck, lint, the server build and every test suite pass. Run on a server with Plex,
Dispatcharr and Channels DVR: editing a server (the Dispatcharr sign-in included), the CPU and RAM
charts, History, images and live sessions all work as before. Silo itself is upstream's and
untested here: this fork has no Silo server to try it on.

## November 26, 2026 — Release v3.2.1-r3

Still on upstream 3.2.1, plus Connor's `main` up to `6c9da518` (November 22, merged in #66), which
is before his 3.3.0 betas; Silo support is not in it. It carries every entry from November 21 to 24
below that came after r2:

- Channels DVR: device names for viewers behind a proxy (#63); live TV shown as paused when it's
  paused on a Channels app on the local network (#64); clearing a Recently Recorded alert (#74)
- Dashboard: the Avg chips under the CPU, RAM and bandwidth charts stay inside the card, and the
  legend text is back to 11px (#65)
- Upstream `main` through November 22 (#66): the rebuilt logo and icons, better-auth 1.7.25
- Dispatcharr card on the dashboard beside Channels DVR's (#71), with Recording Now and Coming Up,
  Stop and Cancel (#72)
- Dispatcharr dev images get their updates from Docker Hub's dev tag; every server type is checked
  for updates every six hours (Channels DVR was hourly), and Channels DVR and Dispatcharr every
  minute while an update waits (#74)
- The mobile app no longer gets Dispatcharr or Channels DVR servers, so it opens again (#73)
- README rewritten for the fork, and upstream repo files this fork doesn't use removed (#68, #69)

No new migrations, so updating from r2 needs no backup beyond the usual and r2 can be rolled back to
without one. Everything in it has been seen on a running server; the mobile app was checked on
iPhone only. The README's pinned example is
`3.2.1-r3`.

## November 24, 2026 — Dispatcharr dev images: updates from Docker Hub's dev tag

A Dispatcharr dev image showed "Up to date" while a newer dev build was out. Dev images keep the
release's version (`version.py` says 0.34.1 on both) and add their build time, which
`/api/core/version/` reports as `timestamp` (`null` on a release image). Tracearr only compared the
version with the latest GitHub release, so a dev image always matched.

- A Dispatcharr server that reports a build time is stored as `0.34.1-dev.<build time, UTC>`.
- Its latest is when the `dev` tag on Docker Hub was last pushed
  (`hub.docker.com/v2/repositories/dispatcharr/dispatcharr/tags/dev`, `last_updated`), counted as
  an update only when it's more than 10 minutes after the running build. That is Dispatcharr's
  own check for dev images (`core/tasks.py` `check_for_version_update`, read from its `dev`
  branch on November 24), so the two agree.
- The version pill links to Dispatcharr's Docker Hub tags for a dev image, and to the GitHub
  releases for a release image as before. The update alert links the same way.
- A release image is unchanged. A dev image is never compared with GitHub releases, as in
  Dispatcharr's check.
- Every server type is now checked every six hours. Channels DVR's separate hourly check is gone,
  so it matches Settings → General → Update checks, which already said "every six hours".
  Dispatcharr's own check runs daily.
- A Dispatcharr server with an update waiting is now asked what it runs every minute, as a Channels
  DVR server already was, so "Update available" turns to "Up to date" within a minute of pulling
  the new image (dev or release).
- The Update checks card lists Dispatcharr among the media servers checked ("Plex, Jellyfin, Emby,
  tofa, Channels DVR and Dispatcharr"). English only; other languages keep their text.

Covered by unit tests (reading the build time, the 10-minute margin, the six-hourly sweep and the
minute watch, the pill). Checked on a local build on November 24: a Dispatcharr dev image behind
the latest push showed "Update available" linking to Docker Hub, and turned to "Up to date" within a
minute of pulling the new image.

## November 24, 2026 — Clear a Channels DVR recording's alert

On the Channels DVR card, a recording in Recently Recorded that went wrong (interrupted, stopped
early, started late) kept its badge and its place in "N had problems" for the full 24 hours it's
listed. An owner or admin can now clear it:

- An X beside a recording's badge clears that recording; "Clear all" beside the count (shown when
  two or more are flagged) clears every flagged one, including any past the first five shown.
- Clearing removes the badges and drops the recording from the count. The recording stays in
  Recently Recorded, with its length ("17 min of 30 min") as before.
- It's cleared for everyone: `POST /sessions/recordings/clear-issues` (body
  `{ serverId, fileIds }`, the same permission as stopping a recording) adds the Channels DVR file
  ids to a Redis set per server, kept two days, past the one-day list. `GET /sessions/recordings`
  marks those recordings `issuesCleared`. If Redis can't be read the card still loads, with
  nothing cleared.

Covered by route and card tests. Checked on a local build on November 24: clearing a "Stopped
early" recording removed its badge and the "had problems" pill, the recording stayed listed, and it
stayed cleared after a refresh and in another browser.

## November 24, 2026 — Dispatcharr and Channels DVR servers hidden from the mobile app

Tracearr's mobile app (Tracearr/Mobile-App, built on `@tracearr/shared` 3.2.1) looks each
server's type up in its own tables (`SERVER_PROFILES[type].displayName` for the server picker,
`SERVER_PROFILES[session.server.type]` on a session) and stops working on a type it doesn't have,
which is every Dispatcharr and Channels DVR server. Tracearr now leaves those servers out of what
the app gets; the poll (#67) stays open for the final decision. The web app is unchanged.

A request from the app is told apart by the `x-tracearr-client: mobile/<version>` header the app
sends on every API call (`apps/server/src/lib/mobileAppServers.ts`). For those requests:

- `GET /servers`, `GET /servers/health` and the `servers` in `GET /sessions/filter-options`
  leave out every server whose type isn't Plex, Jellyfin, Emby or tofa.
- The lists and stats the app asks for (Now Playing, history and its totals, filter options,
  users, alerts and their count, and the dashboard, plays, platforms, quality and concurrent
  stats) are narrowed to the servers it can show. "All servers" (no filter) becomes every server
  it can show; a filter naming a hidden server drops it; a filter naming only hidden servers
  matches nothing. A filter naming only servers it can show is left as it is.
- Acknowledge-all on alerts acknowledges only alerts on the servers it can show.
- `GET /sessions/<id>` for a session on a hidden server, and `GET /servers/<id>/...` for a hidden
  server, answer 404 (the server routes don't run).
- Pairing answers with the first server the app can show, rather than simply the first server.
- No push notification goes out for a hidden server: violations, stream started and stopped,
  server down and up, new device and trust score changes.
- Socket server down/up alerts for a hidden server skip the app's sockets (every app socket now
  joins a `mobile-app` room); the web still gets them.

The server types are cached for 30 seconds and the cache is cleared whenever servers change. A
server missing from the cache is looked up again before a push or a 404 decides on it, so one
added a moment ago isn't treated as hidden; one that still isn't found (deleted) is. The
`pushPayloadIdentityFields` integration test caught the first version, which treated a server
added after the cache was filled as hidden for up to 30 seconds.

Covered by unit tests (the filter on a stand-in app at the real paths, the pushes, the socket
alerts). Checked with the iPhone app on a running server on November 24, with Dispatcharr and
Channels DVR servers added: the app opens, the server picker lists only the other servers, Now
Playing, History, the dashboard and a session's page load, and nothing from the hidden servers
shows or pushes. The Android app has not been tested.

## November 23, 2026 — Dispatcharr card: Recording Now and Coming Up, with Stop and Cancel

The Dispatcharr card gets the DVR half of the Channels DVR card, below Streaming Now. Read from
Dispatcharr's own code (0.34.1):

- Recording Now: recordings in progress from `GET /api/channels/recordings/` (status `recording`,
  or no status yet with its start passed: series rules leave it unset until it starts), each with
  its picture, programme title, season and episode, channel, times, a progress bar and minutes
  left. When idle it says what the Channels DVR card does, "Nothing, absolutely nothing." The
  list also holds every finished recording; anything completed, interrupted, failed or stopped is
  dropped.
- Coming Up: recordings starting in the next 24 hours, soonest first, five shown then "+N more".
  Hidden when there are none, as on the Channels DVR card.
- Channel name, number and logo come from `GET /api/channels/channels/<id>/` for each recording
  shown (the recording list carries only the channel's id), with its overrides (`effective_*`).
  A manual recording with no programme is titled with its channel's name.
- The picture, in the same box as the Channels DVR card's, is the programme art Dispatcharr
  picked for the recording (`custom_properties.poster_logo_id`, from the guide, VOD, TMDB and so
  on; Dispatcharr fills it for upcoming recordings too), served as
  `/api/channels/logos/<id>/cache/`, which is what Dispatcharr's own DVR page shows. Without one,
  the channel's logo; without that, an icon. On a running server, a KOCO recording where
  Dispatcharr found no art (and saved the channel's logo as the poster) showed the channel logo,
  and on November 24 a recording with programme art showed that art.
- Stop (in progress): `POST /api/channels/recordings/<id>/stop/`; Dispatcharr keeps what was
  recorded. Cancel (coming up): `DELETE /api/channels/recordings/<id>/`, which is what
  Dispatcharr's own Cancel does. Dispatcharr has no per-episode skip like a Channels DVR series
  pass. Both are owner/admin buttons with a confirmation, behind the same permission as stopping a
  stream, through `POST /sessions/dispatcharr-recordings/stop` and `/cancel`.
- In Streaming Now, an Anonymous viewer whose user agent is `Dispatcharr-DVR` (Dispatcharr's DVR
  recording the channel) shows as "Dispatcharr DVR", as `channels-dvr` already shows as "Channels
  DVR".
- The gap between the Channels DVR and Dispatcharr cards is the dashboard's usual one between
  cards side by side (`gap-4`, as Now Playing and Server Resources use), not `gap-6`.
- Live TV pause for Channels DVR (November 22 entry) is now checked on a running server.

Covered by unit tests (splitting the list, channel lookups, the client calls, the card and both
buttons). Checked on a running server on November 23: Stop keeps the partial recording, Cancel
removes the scheduled one, and the "Dispatcharr DVR" and "Channels DVR" names show in Streaming
Now. Programme art was seen on November 24 (above).

## November 23, 2026 — Dispatcharr card on the dashboard, beside Channels DVR's

A Dispatcharr card joins the dashboard whenever a Dispatcharr server is selected. When a Channels
DVR server is selected too, the two cards share the row half and half on wide screens and stack on
narrow ones; either alone takes the full width, so a setup without Dispatcharr looks as before.
In the shared row the Channels DVR card shows at most two recordings side by side instead of three.
Read from Dispatcharr's own code (0.34.1, November 17):

- Pills throughout, like the Channels DVR card. In the header, one per active M3U account with its
  provider connections, "Primary: 1 of 5 connections", amber once every one is taken, like the
  Channels DVR tuner pill. The limit is the sum of the account's active profiles' `max_streams`; a
  0 there is unlimited ("no limit"). Dispatcharr keeps the live count in Redis
  (`profile_connections:<profile id>`) with no endpoint for it, so Tracearr counts it from the
  streams Dispatcharr reports: one per live channel (`/proxy/ts/status`, `m3u_profile_id`), one per
  VOD client (`/proxy/vod/stats/`), one per catch-up stream (`/proxy/stats/`). Without the live
  streams the count shows as unknown rather than low.
- Below the header, only failed refreshes: a red pill per active M3U account
  (`GET /api/m3u/accounts/`) or guide source (`GET /api/epg/sources/`) whose last refresh failed,
  "M3U Primary: refresh failed" or "EPG XMLTV: refresh failed", with Dispatcharr's message on hover.
  Guide sources are their own list in Dispatcharr (provider EPG, XMLTV, Schedules Direct), not tied
  to any M3U account. With none failing, no refresh pills show. Custom dummy guides are left out,
  and so is Dispatcharr's locked built-in "custom" M3U account (streams added by hand), which its
  own M3U page hides as well.
- Streaming Now: one row per provider connection, the same ones the pills count. A live channel
  is one row however many share it, with a chip per viewer ("ESPN · Primary · 3 viewers · 1 h 5
  min", Joe, Mom, Channels DVR): Dispatcharr serves later viewers of a channel from the stream it
  already has open. VOD is one row per viewer, catch-up one per stream. Viewers are Dispatcharr
  user names (`/api/accounts/users/`), Anonymous for a client without a user, or the IP address
  for a user Dispatcharr no longer lists. An Anonymous client whose user agent names Channels DVR
  (`channels-dvr`, `Channels DVR`) shows as "Channels DVR". Anonymous viewers show here whatever the server's
  "ignore Anonymous streams" setting: they share the provider connection all the same, and the
  setting only keeps them out of Now Playing and history. Channel names and logos come from `POST /api/channels/channels/by-uuids/`, the logo as
  `/api/channels/logos/<id>/cache/` through the image proxy. "Nothing streaming." when idle.
- Version: `DispatcharrClient.getSoftwareVersion()` reads `GET /api/core/version/` (no login), and
  the update checker reads the newest release from Dispatcharr's GitHub (`v0.34.1` tags, compared
  without the `v`). Owners and admins see "Update available" or "Up to date", linking to the
  releases page. As with every other server type, a newer release also fires the server update
  trigger, so a "Server update" automation now covers Dispatcharr.
- Both card titles show the server's own logo (`MediaServerIcon`, as in the server list) instead of
  a line icon; the Channels DVR card's record dot is gone.
- The data comes from a new `GET /sessions/dispatcharr-overview` beside `/sessions/recordings`,
  polled every 30 seconds while a Dispatcharr server is selected. A server that doesn't answer is
  left out; with none answering, the card says so.
- Recordings (Dispatcharr's DVR) are left for later.

Covered by unit tests (parsing, counting, Streaming Now, the client calls, the version feed, the
card and the dashboard layout). Checked on a running server: the connections pills, the version
pill, Streaming Now with two viewers sharing one channel and connection, Anonymous listed while
"ignore Anonymous streams" is on, and the shared row beside Channels DVR. The "Channels DVR" chip
was seen on November 23 (Recording Now entry), the logos in the card titles by November 26, and a
failed-refresh pill on November 26.

## November 23, 2026 — Dev images skip pushes that don't change the image

`fork-ghcr-branch.yml` built the `dev` and `supervised-dev` images on every push to `dev`, including
README and FORK_INFO edits. It now has `paths-ignore`, so a push that only touches files the image
never contains doesn't build: Markdown, `docs/`, `LICENSE`, issue and discussion templates,
`renovate.json`, the `ci` and `release-ghcr` workflows, editor and service config (`.vscode/`,
`.editorconfig`, `.coderabbit.yaml`, `codecov.yml`, `crowdin.yml`), and tests (`apps/e2e/`,
`apps/server/test/`, `__tests__/`, `*.test.ts(x)`), which `.dockerignore` already leaves out.

- A push that touches any other file still builds, and Run workflow still builds by hand.
- `release-notes/*.json` still builds: the web app bundles it for What's New.
- Seen on GitHub on November 24: a docs-only push to `dev` started no image build.

## November 23, 2026 — Removed upstream repo files this fork doesn't use

Files that described upstream's repository or served upstream's own processes. Nothing left in this
fork references them.

- `.github/FUNDING.yml`: the repo's Sponsor button pointed at upstream's GitHub Sponsors and Ko-fi.
- `SECURITY.md`: upstream's security policy, written for reports that reach upstream's maintainer.
  Reports through this fork's Security tab come to this fork.
- `.github/ISSUE_TEMPLATE/mobile-bug-report.yml`: a bug form for the mobile app, which is upstream's
  and which this fork can't change. The README's Mobile App section covers the known problem.
- `.github/CODEOWNERS`: assigned every file to upstream's maintainer.
- `.github/pr-unvouched-message`, `.github/DISCUSSION_TEMPLATE/vouch-requests.yml` and
  `.github/advanced-issue-labeler.yml`: used only by upstream's Vouch and issue-labeler workflows,
  which this fork removed earlier.
- `.github/workflows/cut-release.yml` and `.github/scripts/render-release-notes.mjs`: upstream's
  release process (helm chart bump, tag, Discord and Reddit announcement), which needs a
  `RELEASE_PAT` secret and pushes to `main`. This fork releases by publishing a GitHub release, which
  runs `release-ghcr.yml`; neither used them.
- `docker/helm/`: upstream's Kubernetes chart, pointing at upstream's image. Upstream merges already
  skipped its changes, and the README doesn't offer it.
- `channels-dvr.patch`: the diff from the first Channels DVR commit (November 1), left at the repo
  root. Its changes are in the code.

`release-notes/` stays: upstream adds a file per release, and keeping it avoids conflicts.

If upstream edits any of these, an upstream merge shows a modify/delete conflict; keep them deleted.

## November 23, 2026 — README rewritten for this fork

The README was d4rk-4lchemy's fork notes followed by a full copy of upstream's README, so half of it
described upstream's images (`supervised`, `next`), issue tracker, contribution process and a Proxmox
LXC install this fork doesn't have. It now describes this fork only:

- Intro: an unofficial fork of Tracearr by Connor Gallopo, with Dispatcharr support from
  d4rk-4lchemy's fork credited; problems go to this fork's issues. The warning keeps "back up first"
  in plain wording.
- What Tracearr Does: a short summary (Plex, Jellyfin, Emby and tofa, the server types upstream supports since 3.2.0) linking to upstream's README, tracearr.com and
  docs.tracearr.com instead of the copied feature tour, comparison table, stack, roadmap, badges and
  star history.
- Dispatcharr and Channels DVR sections: the existing feature lists, connection notes and limitations,
  unchanged in wording.
- Mobile App: the iPhone app stops working on open while a Dispatcharr or Channels DVR server is added
  and works again once they are removed (seen on an iPhone; Android untested), with a link to
  a Discussions poll (#67) to vote on hiding those servers from the app or showing them as a type it knows.
- Installing: this fork's tags (`latest`, `supervised-latest`, `3.2.1-r2`, `supervised-3.2.1-r2`,
  `dev`, `supervised-dev`), a Quick Start that downloads this fork's compose file and swaps in
  `ghcr.io/write-erase/tracearr:latest` with `sed`, switching back to the official image (the purge
  scripts) and viewing logs.
- Building and Development: the build example now uses 3.2.1-r2 instead of 3.1.7-r2.
- Reporting Problems and License (AGPL-3.0, MaxMind GeoLite2 attribution).

The Docker Compose examples still name upstream's image, as the README says. The README now passes
Prettier.

## November 23, 2026 — Upstream main after 3.2.1 (through 6c9da518c)

Merges connor's `main` from the 3.2.1 helm sync (`a0037ccf6`) through `6c9da518c`. Upstream is
still on 3.2.1; nothing here touches Dispatcharr, Channels DVR or the dashboard charts.

- Taken: the rebuilt logo, favicon and app icons (`apps/web/public/`, `assets/logo.png`) and the
  better-auth bump from 1.7.20 to 1.7.25 (`better-auth` and `@better-auth/core` in the server and
  web `package.json`, with upstream's lockfile refreshes). The fork never changed those icon files,
  so they merged without conflict.
- Not taken: the helm chart change (`docker/helm/tracearr/Chart.yaml`) and the GitHub Actions
  version bumps in the `renovate` and `vouch-*` workflows, which this fork removed.

Checked on a local deploy: signing in with Plex works. The log's repeated `Cookie cache payload failed
schema validation` warnings are not from this bump: r2 on 1.7.20 logs them too. better-auth's cookie
cache requires a user `name` and `email`, which Tracearr's `users` table allows to be empty, so the
cache is skipped and the session is read from the database.

## November 22, 2026 — Dashboard resource charts: chips stay inside the card, legend wraps again

With enough servers, the "● Avg N%" chips under the CPU, RAM and Bandwidth charts wrap to a second
row, which landed below the card's bottom edge. The chart's container was styled `height: 100%`; in
the dashboard's grid row the cards are stretched to one height, and that 100% resolved against the
card's whole content area, chips included, so the chart box grew by the chips' height and pushed them
out. Upstream has the same setting.

- The chart container keeps `width: 100%` and drops the height (`ServerResourceCharts.tsx`,
  `BandwidthChart.tsx`). The charts set their own 180px height, so they draw the same and the card
  grows to fit the chips.
- Legend text is back to 11px, and 10px on narrow screens, as it was before 3.2.1. Upstream's Tofa
  Alpha (#1457) raised it to 12px and dropped the narrow-screen size. At 12px the CPU legend's names
  (servers without process CPU carry "(System)") needed a third row, and Highcharts pages a top
  legend ("1/3" with arrows) once it passes about half the chart's height. Axis labels and tooltips
  stay at upstream's 12px. With enough servers the legend can still reach a third row and page.

## November 22, 2026 — Channels DVR: pause for live TV on local devices

Pause detection asked the Channels app on local devices (`GET http://<device>:57000/api/status`) only
for recordings; live TV was always shown playing, since the activity line has no position for it.
For a live channel the app reports the channel it is tuned to and whether it is paused, e.g.
`{"status":"paused","channel":{"number":"49","name":"CMT"},…}` from an Apple TV, but no
`playback_time`.

- Live sessions on local devices are asked too. The answer is used only when the device's
  `channel.number` matches the session's channel, and only its playing/paused state is taken: the
  session keeps its airing-based position.
- The recording path is not changed (matched by what is playing, with the device's position); its
  existing tests still pass, plus one showing a recording is not matched by channel.
- Web player and remote sessions are still skipped before any request. Other local live sessions are
  now asked: a device that doesn't answer (the Channels Mac app, which resets port 57000; a proxy's
  Docker gateway) gets no state, so it should stay playing, and is not asked again for 60 s.
- Covered by unit tests built from an Apple TV's real answer. Checked on a running server on
  November 23: live TV pause shows as paused.

## November 21, 2026 — Channels DVR: device names for viewers behind a proxy

Each Channels DVR session is matched to a device in `/dvr/clients/info` for its name, device id,
platform and app version: by address first, then by the name in the activity line. Behind a proxy
into a bridged container (Tailscale Services in Docker bridge mode) every remote device arrives from
the Docker gateway (`172.17.0.1`), so an onn Android TV was shown as whichever device at that address
sorted first (an iPhone), with that device's id and platform. Based on a patch by justinglock40.

- When a session's address is a Docker gateway (`172.17.0.1`–`172.31.0.1`), the activity's device name
  is matched first; same-named devices prefer the connected one, then the one at that address. The
  address alone is used only when the activity names no device.
- Every other address (LAN, host network mode) is matched exactly as before: address first, then
  name, including addresses several registered devices share.
- Sessions recorded under the wrong device while this happened may sit under that device's user;
  merge the two users if so.

## November 21, 2026 — Release v3.2.1-r2

Still on upstream 3.2.1. It carries every entry from November 20 to 21 below that came after r1:

- Plex Live TV art: posters through Plex's photo transcoder (#55); M3U tuner logos and Gracenote's
  `ebyl.tmsimg.com` host (#56); art for just-started streams and Dispatcharr-hosted logos (#57)
- Channels DVR guide logos listed on a Docker address (#54)
- Channels DVR live streams from clients behind a proxy, and `ch5.1` subchannels (#58)
- Channels DVR stops for viewers behind a proxy refused with a clear message (#59)
- README: Channels DVR streams through Tailscale Services into a bridged container can't be stopped (#60)

No new migrations, so updating from r1 needs no backup beyond the usual and r1 can be rolled back to
without one. Coming from r4 or earlier, back up first: upstream's migrations 0126–0132 run (see the
r1 entry). #59 also lets Tracearr try to stop a viewer on a Tailscale address; that path is untested
and left out of the release notes. The README's pinned example is `3.2.1-r2`.

## November 21, 2026 — README: stopping Channels DVR streams behind a proxy

The README's Channels DVR section now states only what has been seen and tested. Streams reaching
Channels DVR through Tailscale Services into a bridged Docker container cannot be stopped: Channels DVR
sees the Docker gateway (`172.17.0.1`), not the device. In that setup Channels DVR labelled an iPhone's
Channels app stream as its web player ("Watching ch1026 from Web Player"), so it shows as
"Web Browser"; its per-address `client` field can't tell streams apart either, since every stream
behind the proxy shares one address. The features line and the general stop limitation are back to
the local network only: stopping over Tailscale (allowed since the proxied/Tailscale stop change) has
not been tested, so the README doesn't claim it. No code changes.

## November 21, 2026 — Channels DVR stops for proxied and Tailscale viewers

Channels DVR has no stop command, so Tracearr stops a stream by calling the Channels app on the
viewer's device at the address Channels DVR reports (`http://<address>:57000/api/stop`). Two cases now
behave as they should, in the server's termination check and on the dashboard card alike (shared
helpers in `packages/shared/src/channelsDvrStop.ts`):

- **Behind a proxy:** a viewer that reaches Channels DVR through a proxy into its container (such as
  Tailscale Services) shows up as the Docker gateway (`172.17.0.1`, or `172.18.0.1` and up for Compose
  networks). The stop is now refused up front with "This device reaches Channels DVR through a proxy,
  so Tracearr can't reach it to stop the stream." instead of failing to connect. Only the `.0.1`
  gateway addresses count, since some home networks use `172.16-31.x.x` for real devices.
- **Tailscale:** a viewer on a Tailscale address (`100.64.0.0/10`) was refused as remote. The stop is
  now attempted at that address: a Tracearr server on the same tailnet reaches the device, and the
  existing reachability probe fails fast when it can't. Whether the session counts as local is
  unchanged.

The README's Channels DVR limitations say the same.

## November 21, 2026 — Channels DVR live keys from proxied clients and the web player

A client reaching Channels DVR through a proxy (an Android TV over Tailscale into a Docker container)
shows up in the activity feed with a key like `7-ch1009-dM3U-Alabama-ip172.17.0.1`: the device is the
source it tuned and the key ends in the proxy's `-ip<address>`. Only `<n>-ch<channel>-dANY-<session>`
(cellular HLS) was read as live, so these streams had no channel: no guide entry, channel name,
program, art or progress, just the title `ch1009`.

- Any `<n>-ch<channel>-d<device>-...` key is now live TV on that channel, keeping the
  `-ip<address>` ending as the stream's address when there is one. Subchannels (`ch5.1`) now parse
  here too. The tuner count reads the same keys.
- `-dANY-ip<address>` is the Channels web player: it keeps its address and is marked as the web
  player ("Web Browser (address)", product Channels Web), so its stop is refused as for web-player
  recordings instead of being sent to the Channels app at a browser's address.
- A proxied client's address is the proxy's (`172.17.0.1` above), as it already was.

## November 21, 2026 — Plex outside art: streams that just started, and Dispatcharr logos

The outside-art check from the entry below only looked at active sessions. A new play is held as a
pending session for its first stretch, and the dashboard already shows it, so its first poster
request was refused and the card showed "No Image" until a later request after the play became
active. Pending sessions on the same Plex server now count too, matched the same way (exact art URL).

Plex Live TV fed from Dispatcharr's M3U lists channel logos on Dispatcharr's own logo endpoint,
usually a local http address (`http://<dispatcharr>:9191/api/channels/logos/<id>/cache/`), which the
public-host checks refuse. When that address is a Dispatcharr configured in Tracearr and the path is
exactly its channel-logo endpoint (no query, credentials or fragment), the logo is fetched from that
Dispatcharr, as Channels DVR's guide logos already are. It still has to be the art of a playing or
pending session on that Plex server.

## November 20, 2026 — Plex Live TV art from M3U tuners and Gracenote

A Plex server whose Live TV comes from an M3U/IPTV tuner names each channel's art by full URL on
the playlist's logo host (for example `https://cdn.iptvboss.pro/logos/USA/ABCKOCO.us.png`), not as a
`/library/metadata/...` path. The image proxy only took Plex art from Plex itself or Plex's guide
host (`plex.tmsimg.com`), so those cards showed "No Image". Upstream does the same.

- Plex art on another outside host is now fetched from that host directly, without the Plex token,
  and only while a session playing on that Plex server names that exact URL. The proxy route needs
  no sign-in, so this keeps it from becoming a relay for any URL; the fetched image is cached like
  any other poster, so history keeps it.
- The host must pass the same checks as Channels DVR's outside logos, now shared in
  `utils/publicHttpsUrl.ts`: https only, no credentials, a real hostname that resolves only to
  public addresses. A redirect is not followed.
- Plex's guide hosts now include `ebyl.tmsimg.com` beside `plex.tmsimg.com`: Plex's guide links
  Gracenote show art from both (seen as a live episode's show art), and only `plex.tmsimg.com` was
  allowed. Same https-only, no-port, no-credentials checks. Avatars on that host may also go
  through the proxy, as for `plex.tmsimg.com`.
- Unchanged: `/library/metadata/...` art goes through Plex's photo transcoder (#55).

## November 20, 2026 — Plex Live TV posters

Plex Live TV posters always showed the placeholder in this fork. The fork's uncropped posters
(`preserveAspectRatio`, September 10) fetched a Plex poster's direct thumb path instead of Plex's
photo transcoder. For a Live TV item that path answers with a redirect to the guide provider, which
the image proxy refuses because following it would carry the Plex token, so both attempts (resized,
then original) failed. Upstream always uses the transcoder, which follows the redirect inside Plex.

- Uncropped Plex posters now go through the photo transcoder without `minSize=1`, so Plex fits the
  image inside the box instead of filling and cropping it. Other Plex resizes keep `minSize=1`.
- Live TV posters load, and every Plex poster now arrives resized by Plex instead of as the full
  original. The direct original is still the fallback when the transcoder fails.

## November 20, 2026 — Channels DVR logos behind Docker

A Channels DVR running in Docker (bridge or a Compose network) lists some guide logos on a Docker
address instead of the host's: the bridge gateway (`172.17.0.1`), a Compose network's gateway
(`172.18.0.1` and up), the container's own address, or `host.docker.internal`. A typical case is a
Dispatcharr published on the same host, whose logo cache the guide links as
`http://172.17.0.1:9191/api/channels/logos/<id>/cache/`. Those never matched the configured
Dispatcharr or the DVR's own address, failed the public-host check, and showed no logo. In host
mode the guide uses the host's real address, so it worked there.

- A logo URL on a Docker address (`172.16.0.0/12` or `host.docker.internal`) is now read as being
  on the host of the configured Channels DVR URL, keeping its port and path. Only the address
  changes: it still has to be one of the DVR's own logo paths (`/tmsimg/`, `/dvr/uploads/`) or a
  configured Dispatcharr's channel-logo endpoint, so nothing else on the host becomes reachable.
- A URL that already names the DVR or a configured Dispatcharr is left as it is, so setups where
  Tracearr reaches them over Docker addresses keep working.
- Dispatcharr logos are only matched when Dispatcharr is configured in Tracearr on the same host
  as the Channels DVR URL. Logos served by other apps on the host (another port) stay blocked.

## November 18, 2026 — Release v3.2.1-r1

The first release on upstream 3.2 (connor's stable `v3.2.0` and `v3.2.1`). It carries every entry
from November 17 to 18 below that came after r4:

- Upstream's server type cleanup, with Dispatcharr and Channels DVR ported into it
- tofa as a sixth server type, the guided first-run setup (Dispatcharr and Channels DVR can be
  added there too), single sign-on only, the refreshed theme and upstream's 3.2.0 fixes
- Merged people's pictures from their accounts, tofa growth backfill per server, the stop
  dialog without the `@`, and the 3.2.1 tofa session fix
- Kept for the fork: Live TV shows the channel first, program under it, on Jellyfin, Emby,
  Dispatcharr and Channels DVR; Channels DVR's stop dialog names the device and has no message
  field; neither fork type offers history import or member sign-in

**Back up your database before updating.** It runs upstream's migrations 0126–0132; 0127 changes
how request ids are stored, so going back to r4 needs that backup. People on r4 are told about
this release by the update check. The README's pinned example is `3.2.1-r1`.

## November 18, 2026 — Upstream 3.2.1

No new migrations, so no backup is needed beyond the usual. Run `pnpm install` after pulling:
dependencies changed.

Connor's `main` at `a0037ccf6` (8 commits after step 3): the stable `v3.2.0` and `v3.2.1`.

- tofa: a play stays one session when tofa briefly stops describing it, instead of turning into
  a second untitled one. Only tofa fills in its media later, and both fork types use composite
  session identity, so Dispatcharr and Channels DVR sessions are unchanged.
- Dependency bumps (better-auth 1.7.20, `@fastify/jwt`, bullmq, i18next, Scalar), with the unused
  `@fastify/swagger` and `@fastify/swagger-ui` dropped. The fork never used either.
- Public API docs: took connor's version of the base path line, which the fork had changed only
  to avoid a non-null assertion. Both versions do the same thing.
- Stable 3.2.0 and 3.2.1 release notes, and the Helm chart synced to 3.2.1.
- `cut-release` gains connor's announce switch. It only writes a line in the tag message for
  `release.yml`, which this fork removed.
- Not taken: upstream's `release` workflow changes.

## November 17, 2026 — Upstream 3.2.0, step 3: up to beta 3

**Back up your database before pulling this `:dev`.** It runs upstream's migration 0132
(backfill person picture), which sets every merged person's picture from their accounts, so going
back to an earlier `:dev` needs that backup. This fork still adds no migrations of its own.

Third of the 3.2.0 merges: connor's `main` at `a0f4ded67` (11 commits after step 2, through
`v3.2.0-beta.2` and `v3.2.0-beta.3`):

- Merged people take their picture from their accounts (a current account first, then the most
  recently active) and keep it current at each sync. Migration 0132 fills it in for existing
  people.
- tofa dates library items by when the file arrived. A server added after the others now gets
  its library growth history backfilled: the check runs per server instead of across all of them.
  Only servers with library items take part, so Dispatcharr (no library) is never checked;
  Channels DVR is checked like the others.
- The stop stream dialog drops the `@` in front of the name, and its prop is now `name` (was
  `username`). The fork keeps its Channels DVR wording ("Stop … on <device>?", key
  `stopMediaOnDevice` beside upstream's new `stopMediaFor`) and the hidden message field for
  Channels DVR.
- Crowdin translation syncs, plus connor's repair of the translations earlier syncs had wiped.
- Not taken: upstream's `release` workflow changes, since this fork removed that workflow.

## November 17, 2026 — Upstream 3.2.0, step 2: tofa and beta 1

**Back up your database before pulling this `:dev`.** It runs upstream's migrations 0126–0131, and
0127 changes how request ids are stored, so going back to r4 or an earlier `:dev` needs that
backup. This fork adds no migrations of its own, so the numbering doesn't clash.

Second of the 3.2.0 merges: connor's `v3.2.0-beta.1` (7 commits after step 1). That adds tofa as a
sixth server type, a new first-run setup (pick the server, create the owner, connect, import),
the refreshed theme, and the fixes in upstream's 3.2.0 release notes. The fork's types are ported
through all of it:

- Server types: `plex, jellyfin, emby, tofa, dispatcharr, channels_dvr`, the fork's types still
  last. Error codes: Dispatcharr keeps `EXT_005` and Channels DVR `EXT_006`; tofa, which upstream
  numbers `EXT_005`, is `EXT_007` here.
- Profiles gain upstream's new fields (`displayName`, `hostStatsIdleSeconds`,
  `serverHistoryImport`, `watchedThreshold`, `builtInRequests`, `guideImageHosts`, `itemLinks`).
  Both fork types answer the way they behaved: no history import, Tracearr's own watched
  setting, no built-in requests, links to the server's own address.
- `memberSignIn` for both fork types is now upstream's `unavailable` (replaces the fork's `none`
  from step 1). The server's PATCH now refuses turning member sign-in on for them, with upstream's
  message, and the login page counts only types that have a sign-in.
- Upstream's owner account linking (`ownerLinkProof`) gains a `none` proof for both fork types,
  so they stay out of it, as in r4.
- The fork's `syncsLibraryIncrementally` profile field from step 1 is gone. Upstream now picks
  where a sync starts per type (`storedSyncCursor`), and both fork types get no cursor, so
  Channels DVR still always runs a full scan that notices deleted episodes. The client interface
  changed with it: `getLibraryItemsSince` takes a cursor and returns a change feed (`NOT_NEEDED`
  from both fork clients), and both answer the new `getLibraryRevision` with `NOT_NEEDED`.
- Adding a server moved into `services/serverCreate.ts`. Ported into it: Dispatcharr's
  token-or-username+password sign-in, "Ignore anonymous streams", and the Dispatcharr auth mode
  in the response. Dispatcharr (no library) is no longer marked as owing a first library sync, and
  no library sync is queued for it.
- The add-server form is now upstream's `useAddServer` hook and `AddServerFields`, shared by
  Settings and first run. The Dispatcharr and Channels DVR fields moved into them, so both
  types can also be picked during first-run setup. In Settings the dialog skips its new import
  step for both, since neither has history to import.
- The server row is upstream's redesign. Its realtime badge covers Channels DVR ("Polling") and
  Dispatcharr (realtime, plugin issue and plugin update, as Jellyfin and Emby, with Dispatcharr
  wording).
- The update checker keeps Channels DVR's per-server stable/pre-release track and gains tofa's
  per-server update check.
- The image proxy is upstream's origin-based rewrite, with Dispatcharr's paths and TMDB art,
  Channels DVR's guide logos and the uncropped poster resize carried into it.
- Termination keeps the Channels DVR web player and remote-device refusals ahead of upstream's
  new `stopRefusal`.
- Live TV: upstream now names the program's show first with the channel under it (#1441). The
  fork keeps channel first, program under it, for Jellyfin, Emby, Dispatcharr and Channels DVR, as
  r4 shows it. Plex and tofa follow upstream.
- Kept through upstream's web changes: the Dashboard's Dispatcharr and Channels DVR sections, the
  Now Playing card's catch-up clocks, provider and speed labels, Channels DVR device logos and
  terminate rules, the stream panel's speed beside the bitrate, the Live TV media type in
  charts, and the sidebar's fork-update badge colors.
- Not taken: upstream's `insiders`, `release` and `renovate` workflows, which this fork removed.

## November 17, 2026 — Upstream 3.2.0, step 1: server type cleanup (#1439)

First of the 3.2.0 merges: connor's `main` through `f56409ebf` ("server type cleanup ahead of
new servers", plus the two commits before it). Upstream now defines server types once
(`packages/shared/src/serverTypes.ts`), describes each type's behavior in `SERVER_PROFILES`
(`serverProfiles.ts`), and branches with exhaustive `switch`es ending in `assertNever` instead of
"Plex, else Jellyfin/Emby". Dispatcharr and Channels DVR are ported into all three:

- `SERVER_TYPES` includes `dispatcharr` and `channels_dvr` (the old `ServerType` unions in
  `types.ts`, `schemas.ts`, `db/schema.ts` and test-utils are gone, as upstream did).
- Profiles: where upstream branched Plex against everything else, both fork types keep the
  "everything else" side they had (composite session keys, sessionKey termination, email from
  the username, player name counts toward the device). New profile values for what they do
  differently: `liveEvents` `dispatcharrRealtime` / `poller`, `hostStats` `dispatcharrPlugin` /
  `channelsSystem`, `addServerAuth` `dispatcharr` / `urlOnly`, `memberSignIn` `none`.
- New profile field `syncsLibraryIncrementally` (Channels DVR and Dispatcharr false): upstream now
  calls `getLibraryItemsSince` unconditionally, where Channels DVR used to opt out of incremental
  syncs by not having it.
- Two deliberate changes: `userIdsIdentifyInstall` is false for both (Dispatcharr ids are small
  integers and Channels viewers are device names, so a shared id proves nothing; it was true by
  being "not Plex"), and external service errors gain `CHANNELS_DVR_ERROR` (`EXT_006`).
- Every media server client must now answer every `IMediaServerClient` method. Dispatcharr and
  Channels DVR gain the ones they lacked: `NOT_NEEDED` for seasons, albums and file checks, empty
  answers for Dispatcharr's library methods (it has no library), and `getLibraryItemsSince` /
  `getLibraryLeavesSince` on Channels DVR that throw (never called, see above).
  `findExistingRatingKeys` on Channels DVR says nothing is still there, which is what its absence
  meant before: an item missing from a full listing is gone.
- `verifyServerAdmin` moved into `mediaServer/index.ts` with the Dispatcharr and Channels DVR
  checks from `routes/servers.ts`. Route tests mock it instead of each client.
- Kept fork behavior through upstream's rewrites: Dispatcharr's 5-minute kill cooldown, Channels
  DVR's immediate stops, its device-IP termination and Dispatcharr catch-up termination, the
  Dispatcharr metrics plugin dialog, plugin update checks and notification text, Dispatcharr's
  resource and bandwidth charts, Channels DVR `/system` sampling, Dispatcharr user sync, the
  image proxy's Dispatcharr/Channels requests and `preserveAspectRatio` resizing, and the
  Add/Edit server forms for both types.
- Places upstream now limits to Jellyfin/Emby that the fork had open to "not Plex" were checked
  one by one. Restored: the server row's connection status line (Channels DVR "Polling mode",
  Dispatcharr's realtime state) and Dispatcharr's plugin update check. Left as upstream: the
  newsletter readiness list and member sign-in, which never applied to the fork types.

## November 17, 2026 — Release v3.1.7-r4

The last release on upstream 3.1.7; the next merges upstream 3.2.0. It carries every entry from
November 12 to 16 below that came after r3:

- Channels DVR alerts: channel lineup changed, recording missed, recording started and finished
  (ready-made automations; nothing runs until one is created from them)
- Channels DVR "Check connection" on the server's settings
- Hiding a Channels DVR server's own Dispatcharr streams, with the "Dispatcharr user" picker
- The dashboard's "Up to date" / "Update available" pill, noticed within a minute of an update;
  any server's new version now reaches open dashboards without a reload
- Tuner conflicts in Coming Up, and Recently Recorded
- Dispatcharr's default port (9191) in the server URL example
- This fork's links, defaults and update check pointing at write-erase: the user menu's GitHub
  link and new-issue page open this fork, connor's Discord links are gone, and the update dialog
  shows this fork's `docker pull` command
- `baseline` renamed to `main` (README links and compose examples follow it)

r4 is the first release whose update check reads this fork's releases, so it's told about later
ones. People on r1–r3 need to update to r4 by hand. The README's pinned example is `3.1.7-r4`.

## November 16, 2026 — Channels DVR tuner conflicts and Recently Recorded

**Tuner conflicts in Coming Up.** A queued recording that, together with the others overlapping
it, needs more tuners than its source has gets an amber "Tuner conflict: 3 recordings, 2 tuners"
line (hover names the source and suggests skipping or cancelling one).

- Sources come from `GET /devices` (`parseTunerSources`): each enabled source with a `TunerCount`,
  and its channels' `GuideNumber`s. Virtual Channels and sources with no count (TV Everywhere)
  are left out. Read with the tuner total, on the same 5-minute cache (`getTuners`).
- `findTunerConflicts` sweeps each source's queued jobs (all of `GET /api/v1/jobs`, not just the
  ten listed, and including one already recording). A job's source is the first source carrying
  its first channel. Skipped and finished jobs don't count; one ending as another starts doesn't
  overlap it. Live viewers also take tuners but can't be known ahead, so only recordings count.
- `ChannelsDvrUpcomingEntry.conflict` (`{ source, tuners, overlapping }` or null).

**Recently Recorded.** A list under Coming Up of recordings that finished in the last 24 hours,
newest first (five shown, "+N more"), each with when it stopped, length, channel and a link to the
show's page in the Channels web UI. Badges say how it went: red **Interrupted** (`Corrupted`: the
stream dropped and Channels reconnected), amber **Stopped early** (`Cancelled`: by hand or a failed
stream) and **Started late** (`Delayed`). A short one shows "3 min of 30 min" (`Duration` against
`JobDuration`). The heading counts how many had problems.

- Read from `GET /dvr/files` (`channelsDvr/recent.ts`), at most once a minute per server (it lists
  the whole library). Recordings have a `JobID`; imports have an `ImportPath` and are left out, as
  are files still recording (`Completed: false`) and deleted ones. Date-numbered episodes
  (S2026 E1116, as news comes through) don't show a season and episode.
- Finished jobs leave `GET /dvr/jobs` straight away, so a recording that failed before writing a
  file can't be listed; the recording failed alert still covers that.
- `ChannelsDvrScheduleResponse.recent` (`ChannelsDvrRecentEntry[]`); a server whose file list
  can't be read just has none.

## November 16, 2026 — Channels DVR "Up to date" pill, and updates noticed within a minute

- The dashboard's Channels DVR version pill now always shows once both versions are known: green
  "Up to date" (hover: "Running …, the latest release"), or "Update available" as before. With
  several Channels servers selected each pill names its server. Owners and admins only, as before;
  no pill while a version is unknown (server not read yet, or server update checks turned off).
  `channelsUpdatesFor`/`ChannelsDvrUpdate` became `channelsVersionsFor`/`ChannelsDvrVersion`
  (with `updateAvailable`), and the card's `updates` prop became `versions`.
- Faster clearing: after installing an update the pill used to wait for the hourly check.
  `runChannelsUpdateWatch` now runs every minute (first at 45 s) on the leader, but only asks
  Channels DVR servers whose row has an update waiting (`latestVersion` newer than `version`),
  one `GET /status` each. When the version it reads differs from the stored one, the server gets
  a full check (feeds read again, since the track can follow the installed build). A server
  restarting mid-update answers nothing and is asked again the next minute. Skipped while a run is
  still going, and off with the server update check setting.
- Open dashboards now hear about it: whenever a check stores a different version or latest version
  (any server type, hourly, 6-hourly or the minute watch), it publishes `servers:changed` once per
  run, so the server list refetches. Before, a new version only showed after a page reload or the
  list's 5-minute stale time plus a refocus.

## November 15, 2026 — Pick the Channels DVR "Dispatcharr user" from a list

- The Channels DVR "Dispatcharr user" field is now a dropdown of Dispatcharr's XC users, read live
  from each Dispatcharr server's `GET /api/accounts/users/` (a user counts as XC when
  `custom_properties.xc_password` is set and not empty). Each shows as "Display Name (login)",
  grouped by Dispatcharr server when there's more than one. It's searchable: typing narrows the
  list by sign-in or display name, and a name the list doesn't have can be saved with
  "Use "…"" (a line under the list says so while the search box is empty). "None" clears it.
- What's saved is the XC sign-in name (`username`, the name in the M3U link). Tracearr shows a
  Dispatcharr user by first and last name when set, so a typed XC login didn't match before.
  `parseUser` now keeps `login` and `xcEnabled`, Dispatcharr sessions carry `user.login`, and the
  relay hiding matches either the login or the display name, so names saved earlier keep working.
- The field only shows when a Dispatcharr server is configured in Tracearr; without one there are
  no Dispatcharr streams to hide. When no Dispatcharr server answers, the list is empty but a
  name can still be typed and used. A saved name the list doesn't have is shown as-is.
- `GET /servers/dispatcharr-users` (`writeServers`): XC users of live Dispatcharr servers the user
  can access, sorted by server then login; a Dispatcharr server that doesn't answer is listed in
  `unavailable` rather than failing the request.

## November 14, 2026 — `baseline` renamed to `main`

- The release branch is now `main` (renamed from `baseline` on GitHub, which redirects old links).
  The stale `main` that predated it (last updated Nov 8, fully contained in `baseline`) was
  deleted first. `dev` is unchanged; releases are still tagged from what's merged into `main`.
- README: the release-image line and the Docker Compose examples link point at `main`, and the
  pinned example is `3.1.7-r3`.
- Corrected the "Fork update check reads this fork's releases" entry below: r3 still checked
  d4rk's releases (the fix landed after it), so people on r1–r3 update by hand once.

## November 13, 2026 — Hide a Channels DVR server's own Dispatcharr streams

- Asked for by justinglock40, who runs three Channels DVR servers on one Dispatcharr, each signed
  in with its own XC login. Every channel those DVRs play or record is also a Dispatcharr stream,
  so each viewer showed twice. With an M3U source the Dispatcharr stream is anonymous and "ignore
  anonymous streams" already hides it; an XC login carries a name, so it didn't.
- Channels DVR servers get an optional "Dispatcharr user" (edit server dialog; shown when a
  Dispatcharr server is connected, or one is already set). New column `servers.dispatcharr_user`
  (fork migration `0007_channels_dvr_dispatcharr_user`), `dispatcharrUser` on `PATCH /servers/:id`
  (Channels DVR only; empty clears it).
- `services/channelsDvrRelays.ts`: in `processServerSessions`, Dispatcharr sessions whose user
  matches a live Channels DVR server's Dispatcharr user (case-insensitive) and whose user agent is
  Channels DVR's own (`channels-dvr/…`) are dropped before processing, for both the poller and
  realtime snapshots. The same user in another player (TiviMate, a browser) still shows. The names
  are cached for 30 seconds and cleared when a server's Dispatcharr user changes; if they can't be
  read, nothing is hidden.
- Hidden streams aren't recorded in history either: they're the same viewing as the Channels DVR
  session. Channels cards no longer borrow channel art from the hidden Dispatcharr stream; they
  use Channels' own guide logos.

## November 13, 2026 — Channels DVR "Check connection"

- Edit server dialog, Channels DVR only: a "Check connection" button that reads each endpoint
  Tracearr uses and shows one row per part, with what it found or why it failed:
  - Server (`GET /status`): the Channels version
  - Activity (`GET /dvr`): recordings in progress
  - Disk space (same `GET /dvr`): free of total
  - Scheduled recordings (`GET /dvr/jobs`): upcoming, not skipped
  - Channel lineup (`GET /devices`): channels and sources, Virtual Channels left out
- One failing part doesn't stop the others. The check reads the saved address, so the button waits
  until a changed address is saved. Hidden for historical servers.
- `POST /servers/:id/check` (`writeServers`, Channels DVR only; 400 for other types, 409 for a
  historical server). The steps live in `channelsDvr/check.ts` (`runChannelsDvrCheck`, which takes
  a fetcher so it's tested without a server); `ChannelsDvrClient.runCheck()` feeds it.
- Shared types `ChannelsDvrCheck` / `ChannelsDvrCheckStep`.

## November 13, 2026 — Channels DVR recording started and finished alerts

- New triggers `dvr.recording_started` and `dvr.recording_completed` (server context, servers group,
  3.1.7), off unless someone makes an automation from them.
- Started: a job in the activity feed that wasn't at the last check. A failed job recording again
  is `dvr.recording_resumed`, not a start.
- Completed: a job recording at the last check that has stopped, within a minute of its airing's
  end or later (end padding). One that stops earlier was cancelled or is failing, and isn't
  reported; one newly flagged failed at the same check is the failed alert. Channels drops finished
  jobs from `/dvr/jobs`, so the alert job keeps each recording's last-seen job (`recordingNow`) to
  name it.
- Recordings already running on the first check after a start are learned silently.
- `dvr_alert` kinds `recording_started` ("Recording started") and `recording_completed`
  ("Recording finished"), severity low, same `recording.*` variables. The executor maps recording
  triggers to kinds through one table (`DVR_RECORDING_KINDS`).
- Built-in template `channels-dvr-recording-activity` with both triggers.

## November 13, 2026 — Channels DVR recording missed alert

- New trigger `dvr.recording_missed` (server context, servers group, 3.1.7): a scheduled recording
  that should be recording and isn't. Catches what the failed alert can't, such as no free tuner or
  a source that never answered, when Channels doesn't flag the job as failed.
- A job counts as missed when its airing started more than 2 minutes ago and hasn't ended, it isn't
  skipped or flagged failed, it has no file and it isn't in the activity feed. It must look missed
  on two checks in a row (a minute apart), so a recording that's slow to start, or one scheduled
  mid-airing, isn't reported. Each job is reported once.
- Jobs already missed on the first check after a start are learned silently, like failures.
- `parseDvrJobStatuses` now also reads `startsAt` (from `Time`) and `skipped` (from `Skipped`).
- `dvr_alert` kind `recording_missed`, severity high: "<title> on channel <n> should be recording on
  <server> but hasn't started". Same `recording.*` variables as the other recording alerts.
- Built-in template `channels-dvr-recording-missed`.

## November 13, 2026 — Channels DVR channel lineup alert

- New trigger `dvr.lineup_changed` (server context, servers group, 3.1.7): channels added, removed,
  renamed (same number, new name) or moved (same name, new number) in a Channels DVR source's
  lineup. Our own code, not mjitkop's Channels-DVR-Monitor-Channel-Lineups script.
- `channelsDvr/lineup.ts` parses `GET /devices` per source (keyed by `DeviceID`, named by
  `FriendlyName`, channels by `GuideNumber`/`GuideName`) and diffs two reads. Virtual Channels
  (`VIRTUAL`) are left out. A whole source appearing or going away is reported with its channel
  count, not channel by channel.
- `jobs/channelsDvrAlerts.ts` reads the lineup on the first check after a start and then every 30
  minutes. The last lineup is kept in Redis (`CHANNELS_DVR_LINEUP`), so restarts don't cause false
  alerts and a change made while Tracearr was down is still reported. The first read is stored
  silently; an empty read is ignored.
- One `dvr_alert` (kind `lineup_changed`, severity warning) per check per server, one line per
  source, lists capped at 5 names ("and N more"). Template variables: `lineup.summary|sources|
  added|removed|renamed|moved`.
- Built-in template `channels-dvr-lineup-changed`. Like the other templates, nothing runs until
  someone makes an automation from it.

## November 12, 2026 — Point this fork's links and defaults at write-erase

- User menu "GitHub" opens `write-erase/Tracearr` (was connor's repo). Sponsor still credits connor.
- Issue and discussion templates (`.github/ISSUE_TEMPLATE`, `DISCUSSION_TEMPLATE/feature-requests.yml`)
  link to this fork's issues and discussions instead of connor's, so fork bugs don't go to him.
- `buildInfo.ts` and both Dockerfiles default to `write-erase/Tracearr` and
  `ghcr.io/write-erase/tracearr` (were d4rk's), and the Dockerfile OCI labels name this fork.
  Released images already set these through `release-ghcr.yml`; this covers local builds.
- Removed links to connor's Discord from the user menu (and its unused icon), the new-issue page and
  CONTRIBUTING.md, so this fork's users don't go there for help. The two Discord links in the
  original-README part of README.md stay with the rest of connor's original README.
- Removed `.github/scripts/post-release-to-reddit.mjs`: connor's script for posting his releases,
  not used by any workflow here.
- Removed `.github/workflows/fork-ghcr-release.yml`: d4rk's release workflow, which only runs on
  `d4rk-4lchemy/Tracearr` (this fork releases with `release-ghcr.yml`).
- Left on purpose: What's New issue links (they number connor's issues in connor's release notes),
  the upstream version check, credits, and the SSE metrics plugin links (d4rk's plugin).

## November 12, 2026 — Fork update check reads this fork's releases

- `jobs/versionCheckQueue.ts` fetched fork releases from a hard-coded
  `https://api.github.com/repos/d4rk-4lchemy/Tracearr/releases`, ignoring `APP_FORK_REPO`, so this
  fork's images only ever saw d4rk's releases (newest `3.1.7-r1`) and never offered an update. The
  URLs are now built from `getBuildInfo().forkRepo` (`write-erase/Tracearr` in this fork's images).
- `UpdateDialog.tsx` showed `docker pull` commands for d4rk's `distracearr` images (GHCR and Docker
  Hub). It now shows one GHCR command for `current.imageRepo` (`APP_IMAGE_REPO`).
- Images released before this fix (r1–r3) still check d4rk's repo, so they won't be told about
  later releases; people on them need to update by hand once. Releases after r3 get update notices.

## November 12, 2026 — Channels DVR update check (stable or pre-release)

Upstream's server update checker (`jobs/serverUpdateChecker.ts`, every 6 h) had no feed for
Channels DVR (`latestVersionFor` returns null), so its version never got an "update available".

- Installed version: `ChannelsDvrClient.getSoftwareVersion` now reads `GET /status`. It read
  `GET /dvr`, which has no `version`, so Channels servers never had one stored (fixed here).
- Schedule: Channels DVR servers are checked every hour (it ships pre-releases often), on their
  own timer; the other server types stay on upstream's 6-hour sweep (`runServerUpdateCheck(scope)`).
- Feeds: Channels' own updater files, `https://channels-dvr.s3.amazonaws.com/latest.json` (stable)
  and `.../prerelease.json`, both `{"version":"2026.11.11.2228","host":...}`. Read once per run
  (`latestChannelsVersions`). Tracearr never calls the server's `PUT /updater/check/...`: on
  Channels that doesn't just check, it installs (it's how people move a server to pre-release).
- Track per server: new `servers.update_track` column (`auto` | `stable` | `prerelease`, default
  `auto`; fork migration 0006). `channelsTrackFor`: auto follows pre-release when the installed
  build is newer than the newest stable one, else stable. A pre-release build that stable has
  caught up with reads as stable, which is why the setting exists (Edit server > "Updates to watch
  for", Channels DVR servers only; `PATCH /servers/:id` `updateTrack`, refused for other types).
- `latestVersion` stores the newest on the server's track, so the server row's "update … available"
  line and the existing `server.update_available` automation trigger work unchanged. Its release
  link is the Channels releases page for stable and the pre-release notes thread for pre-release.
- No Channels-specific automation: the shared "Media server update" template and trigger cover it.
  Settings text and template keywords now name Channels DVR alongside Plex, Jellyfin and Emby.
- Dashboard: an "Update available" pill on the Channels DVR card (next to tuners and disk), shown
  only while one is waiting (`channelsUpdatesFor`, from the server list's versions; since Nov 16 it
  also shows "Up to date", see above), linking to the
  server's web UI where it's installed; owners and admins only, since that UI usually has no login of its own.

## November 12, 2026 — Skip a series-pass airing from Coming Up

Coming Up (dashboard Channels DVR card) offers **Skip** on airings a series pass scheduled and
**Cancel** on one-time recordings. Skipping keeps the pass; Channels records the rest.

- Channels' web UI skips with `PUT /dvr/jobs/<id>/skip` and undoes it with `PUT /dvr/jobs/<id>/unskip`
  (captured from DVR > Schedule; not in the published API docs). Both return the job.
- Which jobs came from a pass: `RuleID` in `GET /dvr/jobs` (empty for one-time recordings).
  `GET /api/v1/jobs`, which Coming Up reads, has no rule field, so `getSchedule` also reads
  `/dvr/jobs` (`getPassJobIds`) and matches by id; if that fails every row falls back to Cancel.
- `upcomingJobs` no longer drops skipped jobs: a skipped airing stays listed, dimmed and struck
  through, marked "Skipped", with an **Unskip** button. Channels drops it after its time passes.
- `POST /sessions/recordings/skip` `{ serverId, jobId, skipped }`, same permission as stop/cancel
  (`terminateSessions`), owner/admin only in the UI. No confirmation dialog: it's undone in place.
- Skip, unskip and stop clear the client's 15-second jobs cache so the card updates straight away.

## November 12, 2026 — Channels DVR alerts

Five automation triggers (server context, `servers` group, all notification-only), checked once a
minute on the leader by `jobs/channelsDvrAlerts.ts`:

- `dvr.recording_failed`: a job's `Failed` flag turns on in `GET /dvr/jobs`. Its `Error` is tidied
  for people (`tidyDvrError`): the stream URL is dropped and the last clause kept, e.g. "couldn't
  start the stream (connection refused)".
- `dvr.recording_resumed`: a job we reported as failed shows up recording again in the activity
  feed (Channels retries on its own). Channels leaves `Failed: true` on the job after it retries, so
  the flag isn't used for this; `resumedJobs` remembers the resume, and a resumed job that stops
  recording before its airing ends (`Time` + `Duration`) is reported as failed again.
- `dvr.recording_glitch`: a recording in progress is marked `Corrupted` in `/dvr/files/<FileID>`,
  which Channels does when the stream drops and it reconnects.
- `dvr.disk_low` / `dvr.disk_ok` (param `percent`, 1–90): free space from `GET /dvr` crosses the
  threshold, with a one-point margin before it counts as OK again. Each automation fires at its own
  threshold: the monitor collects the enabled thresholds (`dvrDiskThresholds`), keeps per-threshold
  state, and the event carries the thresholds that crossed (`paramsPass` checks the node's).

Verified against a live failure test (Dispatcharr stream stopped: recording continued and the file
turned `Corrupted`; Dispatcharr container stopped: job `Failed: true` with an error; restarted:
Channels retried). State is in memory: recording state is learned silently on the first check after
a start (no repeat of old failures), disk thresholds start OK (an alert made while space is already
low fires at once, and a restart while space is low sends one more "almost full", kept on purpose
as a reminder).

All five send one notification type, `dvr_alert` (payload `DvrAlertPayload`, built by
`PayloadBuilders.fromDvrAlert`); destinations render its own title and message, push as a text
render. Template variables: `recording.title|channel|error`, `disk.free|total|freePercent|threshold`.
Three built-in templates in the server-health group, all off until someone creates them:
`channels-dvr-recording-failed` (failed + resumed), `channels-dvr-recording-glitch`,
`channels-dvr-disk-space` (low + ok, "Warn below (% free)" input, default 10).

Also fixed in upstream code: `TemplateSentence` (gallery `TemplateCard.tsx`) put the space after each
clause inside the clause's span, so a tinted clause ended in a tinted space and read as a double
space; the space now sits outside the span, and the clause padding (`px-0.5`) became `-mx-px px-px`
so a tinted clause doesn't push its neighbours apart.

The dashboard disk pill turns amber below the highest enabled `dvr.disk_low` threshold for that
server (or an unscoped one), else 10% (`warnPercent` on `GET /sessions/recordings`).

## November 11, 2026 — Channels DVR: Coming Up, exact recording times, tuner usage

The dashboard's Recording Now panel is now a bordered card, like the resource charts, shown
whenever a Channels DVR server is selected (idle or not), and titled with the server's name as
entered in Tracearr ("Channels DVR" when several are selected), with the tuner pill beside it
and "Recording Now" and "Coming Up" as sub-headings. When nothing is recording it says so with a
light joke. It now also shows:

- **Coming Up**: recordings queued to start in the next 24 hours (time, show, episode, channel,
  artwork), five at a time with "+N more". Read from `GET /api/v1/jobs`, which lists every queued
  job with exact start and end times; finished jobs drop off it.
- **Exact recording times**: a recording in progress takes its start and end from its job
  (padding included) instead of the guide's current airing. The guide is still the fallback.
- **Disk space**: "186.6 GB free" (binary units, as Channels shows them) from the `disk` block of
  `GET /dvr`, amber below 10% free.
- **Open in Channels**: a queued show's title links to the Channels DVR schedule page
  (`/admin/dvr/jobs`). A show's own page only lists recordings already made, so it's empty for a
  show that hasn't recorded yet.
- **Cancel a queued recording** (owner/admin, with a confirmation): `DELETE /dvr/jobs/<id>`, the
  request Stop already uses, which removes the job from the schedule.
- **Tuner usage**: "2 of 5 tuners in use", amber when all are busy. The total is the sum of
  `TunerCount` across `GET /devices`; in use is one per distinct channel being watched live or
  recorded, since Channels shares a tuner between everyone on a channel.

The job list is cached for 15 s and the tuner count for 5 min (`channelsDvr/jobs.ts`,
`client.ts` `getSchedule`); if either request fails, recordings still show. `GET /sessions/recordings` returns
`{ data, upcoming, tuners }` (was `{ data }`).

## November 11, 2026 — Device icons for Channels DVR viewers

Channels DVR "users" are devices with no picture, so their avatars showed initials ("LI", "WE").
On the Now Playing card and in Session Details they now show the device maker's logo instead:
Apple, Amazon (Fire TV), Google (Chromecast) or Android, the platforms Channels apps run on
(`components/sessions/DeviceBrandIcon.tsx`, filled logos from Phosphor Icons, MIT). The web player
gets a globe, because it doesn't say which browser it runs in. `components/sessions/DeviceTypeIcon.tsx`
decides the kind of device for all servers and drives the card's small device badge, so the badge
still tells an Apple TV from an iPhone. It checks TVs before phones, which fixes a bug in the old
badge logic: "tvOS" contains "ios", so Apple TVs (Plex's too) got a phone icon. The Channels Mac app
is the iPad app, and `/dvr/clients/info` lists it as an `iPad8,6` running iPadOS, usually named
"iPad". Its `machine_id` gives it away: real iPhones, iPads and Apple TVs report a random (version 4)
UUID, the Mac app a name-based (version 5) one. `channelsDvr/macClient.ts` reports those clients as
device "Mac" on "macOS <version>", and names them "Mac" when the app only said "iPad".
Other servers' avatars are unchanged.

## November 11, 2026 — Channels DVR web player sessions

The Channels web player (a browser) writes activity keys as `7-file1109-ip192.168.30.9`, where the
apps write `6-file-1089-192.168.30.8`. `parseKey` only knew the dashed form, so browser playback was
taken for live TV: raw title, no artwork, no duration. It now reads the compact `file<id>` form and
the `ip` prefix, and marks such sessions as web player ones. Channels names a browser after whichever
app last used its address (here "iPad"), so web player sessions are named "Web Browser (<address>)",
shown as product "Channels Web" on platform "Web", never matched to a registered app in
`/dvr/clients/info`, and never asked for status on :57000 (pause falls back to server-side detection).
When the web player reaches the end of a file, Channels keeps listing it but drops the "at …"
position. Such a file stream is now shown paused at its last known position, and the poller's
time-since-first-seen fallback (`getChannelsDvrElapsedMs`) applies to live TV only, so a finished
episode no longer counts up from 0 as if playing.

Terminate is refused for them, on the card and in `services/termination.ts`: there is no app to
send the stop to, and an app that once had the browser's address could be stopped instead. The X
says "Tracearr can't stop Channels DVR streams playing in a web browser."

## November 11, 2026 — Channels DVR links, episode matching, recordings and live progress

**Open on server.** `buildMediaServerItemUrl` gains a `channels_dvr` case: shows open
`/admin/shows/<id>` in the Channels DVR web UI, episodes open their show (the UI has no
episode pages), anything else falls back to the server root. Availability entries now carry
`itemType` and `showRatingKey` (from `library_items.media_type` / `grandparent_rating_key`)
so the detail page can build those links.

**Episode matching across servers.** Plex/Jellyfin/Emby key episodes by provider id
(`episode:tvdb:…`); Channels DVR has none, so its episodes were keyed by show and number and
never joined the other servers' rows (The Addams Family showed 67 + 55 episodes instead of
34 + 30). Id-less episodes now resolve to the single episode row another server holds for the
same canonical show, season and episode, when the titles agree or one side has none
(`findEpisodesByShowNumber`). `reconcileIdlessServerEpisodes` merges existing duplicates on
the next library sync that processes items. Both refuse ambiguous cases (more than one
candidate, or differing titles), which protects shows numbered differently between servers.

**Recording now.** `GET /sessions/recordings` reads "Recording ch2 for … until 4:30AM"
activity lines (`parseRecordingActivity`) from each Channels DVR server the user can see,
with programme times and artwork from the guide when its current airing is the programme
being recorded (otherwise the job start, Channels' own "until" text and the channel logo).
The dashboard shows them in a separate "Recording now" panel under Now Playing. Recordings
never enter the session pipeline, history, stats or rules.

**Stop a recording.** Admins and owners get a Stop button on each Recording Now card (with a
confirmation). `POST /sessions/recordings/stop` sends `DELETE /dvr/jobs/<jobId>` to Channels
DVR, the same call its web UI makes for DVR > Schedule > Stop; the job id comes from the
activity key (`0-job-1794391200-ch2` -> `1794391200-ch2`). Verified live: the partial
recording stays in the Channels DVR library.

**Landscape artwork in Browse.** Shows that exist only on Channels DVR carry 16:9 TV-guide
banners, which the portrait poster frame cropped hard ("KOCO 5 NEWS" -> "OCO 5 NEW").
`PosterArt` now detects landscape images on load and shows them whole over a blurred copy of
themselves; portrait posters are unchanged.

**Live TV progress.** Live sessions take the current airing's start and length from the guide,
so the card shows progress through the programme. Live TV is judged "watched" by time watched
only (`checkWatchCompletion` gets no position for `live`), so tuning in near the end of a
programme does not count as watching it.

**Terminate while pending.** New sessions are pending (not yet saved) for 30 s; the Now Playing
card now greys out Terminate during that window and explains why, instead of the request
failing with "Session not found".

## November 11, 2026 — Channels DVR playback position, pause and incremental sync

**Position and progress.** Recording activity lines end with the playback position
("at 40s", "at 4m15s", "at 1h2m3s"); the parser now reads it (`parseElapsed`) instead of
discarding it, and the client derives `progressPercent` from the file duration. The poller
prefers this reported position over `getChannelsDvrElapsedMs` (time since first seen), which
is now only the fallback for live TV. This fixes the Now Playing counter restarting from 0
on every poll and after a Tracearr restart. It also fixes a parser bug: the elapsed-time
suffix was only stripped in the plain-seconds form, so past one minute the device name
became "Living Room Apple TV at 4m15s" and created a new user per position.

**Pause state.** Local devices are asked directly: `GET http://<device>:57000/api/status`
(1 s timeout, in parallel) returns `playing`/`paused` and an exact `playback_time`, used only
when its `now_playing` matches the session (season/episode/show, or movie title). Devices that
do not answer are skipped for 60 s (`deviceStatus.ts`). Remote or unreachable devices fall back
to server-side inference (`playbackState.ts`): Channels refreshes the activity position about
every 10 s, so a recording is reported paused once its position has not moved for 20 s, and
between refreshes a playing position is carried forward so it never steps backwards. Watched
status needs no Channels-specific code: the poller's completion check now has real progress
and duration, and paused time is excluded from watch time. Live TV still has no position.

**Daily shows.** Daily recordings (news, talk) number seasons by year ("Season 2026,
Episode 1111" / S2026E1111); the parser only accepted 3-digit seasons, so they were treated
as movies with the raw activity text as title. Seasons now allow 4 digits and episodes 5.
They also often have no episode title in `/dvr/files/<id>`; they are still treated as
episodes and titled by the show name, and the Now Playing card omits an episode title that
merely repeats the show ("News 9 @ 4a" / "S2026 E1111").

**Incremental library sync (removed again).** Channels DVR cannot filter its library lists by
date, so incremental sync still downloaded everything and, worse, could not notice deleted
episodes (only full scans remove items). The Channels client therefore implements no
`getLibraryItemsSince`/`getLibraryLeavesSince`: every Channels sync (12-hourly, on start, or
manual) is a full scan, and deleted shows and episodes disappear on the next sync.

Known limitation (upstream behaviour, all server types): new sessions are pending for 30 s
before they are written to the database, so Terminate returns "Session not found" during that
window.

Validation: server typecheck and all Channels DVR test files pass; position, pause/resume via
the device API, and the restart case were checked live on an Apple TV.

## November 10, 2026 — Channels DVR termination and library

**Termination.** Tracearr can now stop Channels DVR streams. Channels DVR has no
"stop session" API, so the Tracearr server calls the Channels app on the playback
device directly (`POST http://<device-ip>:57000/api/stop`), after a 2 s reachability
probe of `/api/status`. Only sessions Tracearr classifies as local (and whose device
IP is private) are attempted; remote sessions are refused with "Tracearr can only stop
Channels DVR streams on devices within your local network." The check lives in
`services/termination.ts` (`not_local` outcome) and is returned as a 400 by the web,
mobile and public terminate routes. The web Now Playing card shows that message on
click (and on hover) for remote Channels sessions instead of opening the dialog; for
local ones the dialog names the device ("Stop … on Living Room Apple TV?", no `@`)
and hides the message field, which Channels cannot display. The iPhone app's own
terminate sheet still shows the message field and `@`, since that UI ships in the app.

**Library.** `channels_dvr` now has `mediaLibrary: true`. The client exposes three
fixed libraries — TV Shows (`/api/v1/shows` + `/api/v1/episodes` as leaves), Movies
(`/api/v1/movies`) and Videos (`/api/v1/videos`) — mapped in
`channelsDvr/library.ts`. Episode/movie ids are DVR file ids, matching session ids.
Quality (resolution, video/audio codec, channels) is parsed from filename tags;
file sizes come from one `GET /dvr/files` request per sync. `{imdb-…}`/`{tmdb-…}` path
ids are applied to movies only, since for episodes they sit on the show folder. Each
list is fetched once per sync (60 s cache). Shows match existing Plex/Emby rows by
title and year. Movies and Videos were not verified against real data (empty on the
test server).

Validation: server typecheck, web typecheck, `termination.test.ts` (33) and
`channelsDvr-library.test.ts` (13) pass; termination and library sync were checked
live against a Channels DVR server.

## November 1, 2026 — Channels DVR (experimental)

Adds a `channels_dvr` server type: sessions only, polled from the undocumented
`GET /dvr` `activity` map (no auth, no realtime, no termination, no library).
See `apps/server/src/services/mediaServer/channelsDvr/`. Server type is a varchar,
so no migration is needed. `purge-channels-dvr` (`apps/server/scripts/purge-channels-dvr.ts`) deletes every `channels_dvr` server (all related rows cascade) and its server-scoped Redis keys before switching back to the official image; it never alters the schema, because Dispatcharr's fork columns are owned by `purge-dispatcharr`. Typecheck and Vitest were not run (no node_modules or
network when this was written); only the parser was exercised against fixtures.

## October 31, 2026 — Tracearr 3.1.3 upstream merge

Upstream `main` at `f71256768` brings seven commits after `1a5fde8e4`,
including 3.1.3: Jellyfin/Emby restarts after termination no longer stay hidden,
Plex connection selection ranks local/direct URLs and rejects relay addresses,
push notifications gain collapse/TTL/priority and iOS image handling, browser
newsletters respect BASE_PATH, and 24-hour clocks zero-pad hours.
Upstream and fork migration histories are unchanged and remain separate.

Composite termination cooldowns adopt upstream's per-server hash keyed by the
full poller connection identity. Dispatcharr retains its five-minute connection
cooldown instead of the Jellyfin/Emby position heuristic: Live TV can report
zero and Catch-up progress is estimated. Empty snapshots do not release its
cooldown early. Polling and authoritative realtime share this check and retain
immediate missing-session stops. Regression tests cover zero progress in both
paths, independent parallel connections, expiry and empty snapshots; termination
and Catch-up rollover fixtures use the new cache API.

Dispatcharr auth/settings, leader-owned realtime/polling, pending/Catch-up
lifecycle, stable device identity, Live TV Activity, uncropped artwork/cache
markers, library/Seerr exclusions and two-channel versions remain intact.
All 300 fork-only localized entries survive unchanged. Exactly the unchanged
PR-only CI and four-native-build dual-registry release workflow remain; Helm
changes are excluded. Both Dockerfiles remain unchanged.
Preservation audit: `.tmp/merge-313-preservation-audit.json`.

Full non-Docker CI-equivalent validation passes with Node 24 / pnpm 12.15.0,
a frozen-lockfile install, cleared Turbo cache and a 4 GB heap. Heavy jobs run
sequentially on the 8 GB LXC with at most two Vitest workers and Turbo
concurrency one; GitHub parallelism is unchanged. Lint, typecheck, translations,
all five server groups, web, coverage and build pass. Server groups plus web
pass 10,984 tests without skips (unit 2,499; services 4,398; routes 1,396;
auth 49; security 106; web 2,536). Coverage passes 6,881 tests with 72.97%
statements, 66.88% branches, 75.15% functions and 74.47% lines, meeting every
threshold. Lint has 699 warnings and zero errors, down two: upstream removes
two poller non-null assertions, with no new normalized diagnostics.
Runtime warnings retain known classes; services and coverage each add one
listener-warning occurrence for the new cooldown suite. All 29 locales remain
in sync. Initial typecheck catches a missing progress field in a fork-only
termination fixture's expected payload; the corrected full typecheck passes.
Logs: `.tmp/merge-313-<job>-20261031.log`; sequential runners:
`.tmp/validate-merge-313{,-resume}.py` and `.tmp/finish-merge-313.py`.
Initial failed typecheck remains separate from successful reruns.
All 95 changed supported source/JSON files pass Prettier; final full lint and
typecheck pass again after build.

Docker integration/E2E are omitted at the user's request. Docker image builds,
database upgrade execution and live-provider manual smoke are not performed;
the new Redis cooldown hash and actual provider restart/termination behavior
remain unverified against running services/providers.

## October 28, 2026 — Tracearr 3.1.2 upstream merge

Upstream `main` at `1a5fde8e4` brings 44 commits after `908871aea`,
including 3.1.2: bounded/shared session reads and faster history/user/violation
queries, batched and serialized user sync, chunk-wise normalization,
range-aware library statistics, MusicBrainz duplicate matching, Plexamp download
filtering, coming-soon placeholder cleanup, owner Jellyfin/Emby account linking,
plain-HTTP copy fallbacks and Unraid storage notices. Reconnects parked at the
end of an episode no longer count watched plays without actual play time.
Upstream migrations `0120`–`0125`, snapshots and journal remain byte-for-byte
aligned; the separate Dispatcharr ledger is unchanged.

The session route split carries channel fields, Catch-up classification and
stable Dispatcharr device identity into the shared history projection/mapper,
for both started-at and sorted pages. Detail and user recent-play queries keep
the stable identity alongside provider connection IDs. Violation queries resolve
it inside the time-bounded run-session lateral and preserve it on related
sessions. Retired cache APIs stay removed; surviving atomic reads retain date
hydration and legacy device enrichment, and private Catch-up timestamp state
remains. SQL-batched identity aggregates supersede the old timestamp conversion
workaround. Dashboard retains its all-media active-person prepared statement.
Regression coverage exercises the new history, recent-play and lateral boundaries;
fork integration imports follow the new query modules.

Dispatcharr auth/settings, leader-owned realtime/polling, pending/Catch-up
lifecycle and termination, stable device identity, Live TV Activity, uncropped
artwork/cache markers, library/Seerr exclusions and two-channel versions remain
intact. New owner account links stay Jellyfin/Emby-only. All 300 fork-only
localized entries survive unchanged. Exactly PR-only CI and the unchanged
four-native-build dual-registry release workflow remain. Helm and upstream
release/insiders workflows are excluded. Both Dockerfiles install pnpm 12.15.0;
the supervised image adopts `attr` for upstream's storage probe while preserving
fork metadata, migrations and basemap generation/prefetch. Local agent/merge
instructions now use Node 24 / pnpm 12.15.0, matching packageManager/Actions.
Preservation audit: `.tmp/merge-312-preservation-audit.json`.

Validation uses a frozen-lockfile install, cleared Turbo cache and a 4 GB heap
on the 8 GB LXC. Heavy jobs run sequentially, with at most two Vitest workers
and Turbo concurrency one; GitHub parallelism is unchanged. Lint, typecheck,
translations, all five server groups, web, coverage and build pass. The server groups and web
pass 10,960 tests without skips (unit 2,499; services 4,381; routes 1,396;
auth 43; security 106; web 2,535). Coverage passes 6,858 tests with 72.92%
statements, 66.77% branches, 75.11% functions and 74.43% lines, meeting every
threshold. All changed supported source/JSON/YAML files pass Prettier. Final
lint/typecheck pass after build. Lint has 701 warnings and zero errors, down eight: nine old assertions are
removed, and upstream's HTTP clipboard fallback adds the deprecated
`execCommand` warning. Runtime warnings retain their known classes; services
and coverage add two listener-warning occurrences each. All 29 locales remain
in sync. The initial
lint catches a conflict-marker remnant and unused import, both corrected before
the complete successful rerun. Initial services catches the fork sync fixture's
old argument list; it now supplies account maps and asserts the batch context,
with the catalog exclusion intact, and the complete services rerun passes.
Logs: `.tmp/merge-312-<job>-20261028.log`; runners:
`.tmp/validate-merge-312{,-resume,-resume2}.py` and
`.tmp/finish-merge-312{,-final}.py`. Failed logs remain separate from successful reruns.

Docker integration/E2E are omitted at the user's request. Docker image builds,
database upgrade execution and live-provider manual smoke are not performed;
new session/violation/device SQL, migration execution, batched sync locks and
image package installation remain unverified against running services/images.

## October 23, 2026 — Tracearr 3.1.1 upstream merge

Upstream `main` at `908871aea` brings 3.1.0/3.1.1: library Watch/ROI/patterns
follow the selected range and media identity, imported history gains title-based
identity resolution, and session/history writes use shared time-bounded row
predicates. Termination logs store session start times, user pages batch session
counts, unused indexes are dropped and library sync pacing accounts for work
already elapsed. Telegram connection/retry handling, share previews, regional
date formatting/week starts and pinned Node 24.22.1 images are retained.
Upstream migrations `0118_drop_unused_indexes` and
`0119_termination_log_session_started_at`, snapshots and journal remain
byte-for-byte aligned; the separate Dispatcharr migration ledger is unchanged.

Unknown-key library discovery is guarded by `supportsMediaLibrary`, so a
Dispatcharr VOD session cannot schedule catalog work. A poller regression
exercises that REST fallback path. The fork's authoritative stop retry carries
the original session start time with its exact active-session ID. Catch-up
clocks use upstream's new shared date formatter, keeping invalid-EPG placeholders
and time-format preferences. The Watch tab adopts the new summary while keeping
library-capable server scope and an explicit empty-library state; component
coverage includes Dispatcharr-only selection. Existing Dispatcharr auth/settings,
leader-owned realtime/polling, pending/catch-up rollover and termination,
stable device identity, Live TV Activity, uncropped artwork/cache markers,
library/Seerr exclusions and two-channel versions remain intact.

Exactly the existing PR-only CI and dual-registry release workflows remain
unchanged, including the four native-build publication gate. Helm, Renovate and
Vouch changes are excluded. Both Dockerfiles adopt upstream's Node image pins
while preserving fork metadata, fork migrations, basemap generation/prefetch
and pnpm 12.14.0. All 300 fork-only localized entries survive unchanged.
Preservation audit: `.tmp/merge-311-preservation-audit.json`.

Full non-Docker CI-equivalent validation passes with Node 24 / pnpm 12.14.0,
frozen-lockfile install, a cleared Turbo cache and a 4 GB heap. Heavy jobs run
sequentially on the 8 GB LXC, with two Vitest workers and Turbo concurrency one.
Lint, typecheck, translations, all five server groups, web, coverage and build
pass; final lint/typecheck pass after build. Server groups plus web pass 10,881
tests without skips (unit 2,498; services 4,379; routes 1,362; auth 43;
security 106; web 2,493). Coverage passes 6,824 tests with 71.95% statements,
66.50% branches, 75.72% functions and 73.24% lines, meeting all thresholds.
All 29 locales remain in sync, and all 285 changed supported source/JSON/YAML
files pass Prettier. Final lint retains the same 709 normalized diagnostics
and zero errors; runtime warning counts are unchanged. Initial validation
catches retired formatter imports and two fixture mismatches; complete affected
jobs pass after correction. Logs: `.tmp/merge-311-<job>-20261023.log`; runners:
`.tmp/validate-merge-311{,-resume,-resume2,-resume3}.py` and
`.tmp/finish-merge-311.py`. Final successful job names and warning details are
recorded in `.tmp/github-ci-warning-reference.md`.

Docker integration/E2E are omitted at the user's request. Docker image builds,
database upgrade execution and live-provider manual smoke are not performed;
new library/identity/history SQL, index/migration execution and Node image
installation remain unverified against running services/images/providers.

## October 22, 2026 — Tracearr 3.0.0 release upstream merge

Upstream `main` at `e6c1cd9eb` completes the 3.0.0 release with a redesigned
map (location list, place/area panels and History links), exclusive custom
range ends, download/Telegram corrections and bounded history maintenance.
Session writes use stored start times to prune compressed history; stale
cleanup scans compressed history at startup and stops downtime-orphaned rows
at their last observation. Identity/import walks yield between batches and
library-triggered identity probes are scoped to changed keys and throttled.
Upstream migrations remain byte-for-byte aligned; the separate Dispatcharr
migration ledger is unchanged.

The map's shared location CTE resolves Dispatcharr's stable device identity
from the original session before aggregation, preserving provider device IDs
for Plex/Jellyfin/Emby in both location endpoints. A mixed-provider integration
regression covers five plays/four devices in the list and place detail; its
fixture also uses the real permission guard. The Map query memo depends on
API range parameters. Dispatcharr authentication/settings, leader-owned
realtime/polling, pending/catch-up lifecycle and termination, library/Seerr
exclusions, Live TV Activity, uncropped artwork/cache markers and two-channel
versions remain intact. All 300 existing fork-only localized entries survive.

Exactly the existing PR-only CI and dual-registry release workflows remain
unchanged, including the four native-build publication gate. Helm and
Renovate configuration changes are excluded. Both Dockerfiles retain fork
metadata, fork migrations, basemap generation/prefetch and pnpm 12.14.0,
while adopting upstream's pinned Tailscale packages and OS upgrades. Supervised
runtime now uses the builder's pinned Node image instead of NodeSource, with
explicit Redis/Timescale package versions; the standalone Timescale Dockerfile
uses the same PG15-compatible 2.28.x pin. Package pins require manual upkeep
under the fork's existing automation policy.

Full non-Docker CI-equivalent validation passes with Node 24 / pnpm 12.14.0,
frozen-lockfile install, a cleared Turbo cache and a 4 GB heap. Heavy jobs run
sequentially on the 8 GB LXC, with two Vitest workers and Turbo concurrency one.
Lint, typecheck, translations, all five server groups, web, coverage and build
pass. Server groups plus web pass 10,779 tests without skips; shared adds 465.
Coverage passes 6,774 tests with 72.55% statements, 66.93% branches, 76.53%
functions and 73.78% lines, meeting all thresholds. All 29 locales are in sync.
All 207 changed supported source/JSON/YAML files pass Prettier. Final lint and
typecheck pass after build. Lint has 709 warnings and zero errors, up two:
upstream's new LocationList/LocationPanel virtualizers add the existing
`react(incompatible-library)` diagnostic class. Two initial Map memo dependency
warnings are resolved; the normalized delta and unchanged runtime warning
counts are recorded in the local warning reference.
Logs: `.tmp/merge-300-final-<job>-20261022.log`; sequential runners:
`.tmp/validate-merge-300-final.py` and `.tmp/finish-merge-300-final.py`.
Preservation audit: `.tmp/merge-300-final-preservation-audit.json`.

Docker integration/E2E are omitted at the user's request. Docker image builds,
database upgrade execution and live-provider manual smoke are not performed;
the new map/device SQL regression, compressed-history maintenance and image
package installation remain unverified against running services/images.

## October 21, 2026 — Tracearr 3.0 development upstream merge

Upstream `main` at `307f421d1` adds Plex/Jellyfin/Emby download tracking,
Stats/User/Media download views, download-burst automations, Telegram delivery,
shared notification text/poster rendering and 3.0.0 release notes. This is the
current development main, including the 3.0.0 beta history. Migration
`0117_media_downloads`, its snapshot and journal remain byte-for-byte aligned
with upstream; the separate Dispatcharr fork ledger is unchanged.

The User Devices reconciliation keeps Dispatcharr's stable device identity
before provider connection IDs in upstream's shared grouping helper, while
adding provider download counts. A mixed-provider regression covers parallel
Dispatcharr connections, separate stable devices and Plex downloads.
Download polling remains limited to Jellyfin/Emby, with separate Plex events;
Dispatcharr has no catalog/download-source capability. Media Detail downloads
inherit the existing `mediaLibraryServerIds` query scope. Dispatcharr auth,
settings, leader-owned realtime/polling, catch-up rollover/lifecycle,
termination, bandwidth keys, Live TV Activity series, uncropped artwork/cache
markers and two-channel version handling remain intact.

Exactly the existing PR-only CI and dual-registry release workflows remain,
including the four native-build publication gate. Both Dockerfiles and the
fork Helm chart are unchanged. All 300 fork-only localized additions survive.

Validation uses Node 24 / pnpm 12.14.0, frozen-lockfile install, cleared Turbo
cache and a 4 GB heap. Heavy jobs run sequentially on the 8 GB LXC, with two
Vitest workers and Turbo concurrency one. Lint has 707 warnings and zero
errors, down eight with no added normalized diagnostics. Typecheck and the
translation check pass; the latter reports 1,102 absent locale entries for
new upstream strings, with English fallback. All five server groups and web
pass 10,669 tests without skips; shared adds 465 passing tests. Coverage passes
6,763 tests with 72.57% statements, 66.95% branches, 76.62% functions and 73.81%
lines, meeting all thresholds. The complete build passes. All 124 changed
supported source/JSON files pass Prettier; only the reconciled device-query
helper needed formatting. Final full lint/typecheck pass after formatting and
build. CI structure and invocation remain unchanged.
Logs: `.tmp/merge-300-<job>-20261021.log`; sequential runner:
`.tmp/validate-merge-300.py`, output `.tmp/merge-300-runner-20261021.log`.
The warning reference records runtime counts and the normalized lint delta.

Docker integration/E2E are omitted at the user's request. Docker image builds,
database upgrades and live-provider manual smoke are not performed; download
SQL, migration execution and live provider behavior remain unverified against
running PostgreSQL/Redis/providers.

## October 20, 2026 — Dispatcharr catch-up programme rollover

Rollover regression fixtures freeze `Date` for both polling and realtime and
restore it after each case. Keep the fixture anchor and parser on the same
clock: real elapsed milliseconds otherwise make exact progress assertions
flaky under coverage. Production progress estimation is unchanged.

Catch-up EPG lookups keep the programme at the playhead separate from the
programme containing the original URL timestamp. Both replies use the same
provider session ID: sending both lookups into one map lets the original
programme overwrite the current one. Fetch them in separate batches (up to 50
sessions each), including in the shared REST/realtime client.

Estimated `playback_base_secs` progress uses the signed difference between the
original and current programme starts, then clamps to the current programme
window. When a pending catch-up connection changes its known EPG start, reset
only programme-relative progress/max offsets; retain connection identity,
start time, pause accounting and the original confirmation age. Preserve the
maximum for partial/refetched data in the same EPG window. Programme titles,
clocks, duration and progress update on the next existing REST/WebSocket
refresh without splitting the connection or adding boundary timers. Public API
and database schemas are unchanged.

Validation passed with Node 24 / pnpm 12.14.0, a frozen-lockfile install,
cleared Turbo cache, a 4 GB heap, sequential heavy jobs, at most two Vitest
workers and Turbo concurrency one on this 8 GB LXC. Full lint, typecheck,
translations, unit/services/routes/auth/security, web, coverage and build pass.
The server groups and web total 10,542 passing tests; coverage passes 6,686
with 72.28% statements, 66.64% branches, 76.46% functions and 73.51% lines,
meeting all thresholds. Lint retains the same 715 normalized diagnostics.
Regression tests cover distinct EPG batches (including 51 connections), REST
and timeshift WebSocket updates, signed progress across multiple programmes,
paused/URL-seek playback, missing EPG, pending confirmation/persistence and a
same-ID card/hook rollover. Logs: `.tmp/catchup-ci-*.log`; sequential runner:
`.tmp/validate-catchup.py`. Known warning counts are in the local CI reference.
Docker integration/E2E, image builds and live-provider manual smoke were not
run; provider/network/database behavior is exercised through test fixtures,
not an actual continuously playing Dispatcharr stream.

## October 20, 2026 — Tracearr 2.9.0 upstream merge

Upstream `main` at `498193355` brings the tabbed Stats/Library interface,
People and person-range statistics, music/album browsing and shared covers,
watched-threshold play counting (aggregate schema 18), PAL 576p normalization,
restart-safe job deduplication/checkpoints and bounded shutdown. Migration
`0116_known_tomorrow_man`, its snapshot and journal remain byte-for-byte
aligned with upstream; the separate Dispatcharr migration ledger is unchanged.

Dispatcharr retains both authentication modes, anonymous filtering,
leader-owned realtime/polling, pending/catch-up lifecycle, stable device
identity, termination, provider presentation and uncropped artwork/cache markers.
The Dashboard retains separate TV metrics alongside upstream listen time.
Activity includes Live TV as its own `live` media group alongside movie,
show and music, with zero-filled day/hour series and the existing live filter.
The People service replaces the old user-stat routes and includes Live TV in
person activity. Library Genres, artist children and album sheets use
`mediaLibraryServerIds`; Dispatcharr stays in general session/server scopes.
Boot library syncs and poster precache reconciliation exclude Dispatcharr.

Version checks adopt upstream's singleton helper: each add uses a fresh UUID,
while Redis deduplication blocks only queued/running duplicates, preserving
restart checks after completion. The fork's two-channel version API and
notifications remain; the new showcase fixture uses that contract. Integration
templates still migrate both ledgers in a subprocess, propagate all failures
and keep DB imports out of Vitest global setup. Upstream policy disabling runs
inside that subprocess; the template fingerprint includes both migration trees,
aggregate source and the setup version, so existing templates are refreshed.

Exactly PR-only CI and the unchanged dual-registry release workflow remain,
including the four native-build publication gate. Helm, Vouch and upstream
release/issue automation changes are excluded. Both Dockerfiles retain fork
metadata/migrations and basemap generation/prefetch while adopting current base
images and pnpm 12.14.0, matching packageManager/Actions and updated agent
instructions.
The pre-merge source already lacks the BuildKit cache mounts and
`BASEMAP_CACHE_DIR` support described in older local cache notes; this merge
retains the existing fetch/prefetch path.

Full non-Docker CI-equivalent validation passed with Node 24 / pnpm 12.14.0,
frozen-lockfile install, cleared Turbo cache and a 4 GB heap. Heavy jobs ran
sequentially on the 8 GB LXC, with two Vitest workers and Turbo concurrency one.
Lint, typecheck, translations, unit/services/routes/auth/security, web, shared,
coverage and build all passed. Server groups plus web passed 10,499 tests;
shared passed another 458. Coverage passed 6,660 tests (71.98% statements,
66.23% branches, 76.32% functions, 73.23% lines), meeting every threshold.
Final lint has 715 warnings, down 38 with no added normalized diagnostics;
all 29 locales are in sync and all 300 fork-only localized additions survive.
All 534 changed supported source/JSON/CSS/YAML files pass Prettier. Final
lint and typecheck passed after formatting/build. Initial checks caught the
showcase version mock, a queue fixture's missing provider type, two unused
imports/variables and stale Activity SQL/translated-label assertions. Complete
services, routes and web reruns passed after reconciliation; contract checks
passed without regenerating or relaxing the public API fixture. Runtime
warning counts are recorded in `.tmp/github-ci-warning-reference.md`.
Logs: `.tmp/merge-290-<job>-20261020.log`; sequential runners:
`.tmp/merge-290-ci[-resume|-resume2|-resume3]-20261020.log`.
Successful reruns use `services-final`, `routes-final`, `web-final`, `lint-final`
and `typecheck-final`; initial failed runs remain in their own logs.
Docker integration and E2E are omitted at the user's request. Docker image
builds, database upgrades and live-provider manual smoke are not performed;
new SQL, aggregate rebuilds, queue recovery and template policy changes remain
unverified against running PostgreSQL/Redis.

## October 15, 2026 — Tracearr 2.8.3 upstream merge

Upstream `main` at `eb338121b` brings 2.8.1–2.8.3: member library
permissions, media-account merge/split fixes, server/Seerr version refresh,
media-subject run-list SQL correction, replaced library-copy retirement,
image-specific precache backoff and a reachable admin Dashboard toggle when
recent personal activity is empty or fails. Migration
`0115_server_user_library_ids` and its snapshot/journal are byte-for-byte
aligned with upstream; the separate Dispatcharr migration ledger is unchanged.

Jellyfin/Emby user sync maps folder permissions to library IDs, while
Dispatcharr sync keeps fetching only users and never requests a media catalog.
A regression exercises that boundary with library sync enabled. Dispatcharr
stays in general server/session scopes and outside library/Seerr/member-sign-in
capabilities. The Personal Dashboard retains `mediaLibraryServerIds` for its
catalog shelf. Auth modes, anonymous filtering, realtime/polling, lifecycle,
device identity, termination, uncropped artwork and its cache markers, and
two-channel versions are preserved. The image proxy adopts upstream failure
classification alongside all fork URL/request/resize behavior.

Exactly the unchanged PR-only CI and dual-registry release workflows remain,
including the four native-build publication gate. Both Dockerfiles are unchanged;
Helm and Vouch changes are excluded.

Full non-Docker CI-equivalent validation passed with Node 24.22.0 / pnpm 12.10.1,
a frozen-lockfile install, cleared Turbo cache and 4 GB heap. Heavy jobs ran
sequentially on the 8 GB LXC, with two Vitest workers and Turbo concurrency one.
Lint, typecheck, translations, all five server test groups, web, coverage and
build passed on the first run. Server groups plus web passed 10,105 tests;
coverage passed 6,552 tests (71.48% statements, 65.63% branches,
75.69% functions, 72.69% lines), satisfying every threshold. Lint retains
753 warnings and zero errors; its normalized delta replaces the removed server
route assertion with an upstream merge-service assertion. Translations retains
3,857 absent locale entries with English fallback. All 53 changed supported
source/JSON files pass Prettier after formatting the new sync regression.
Runtime warning counts are recorded in `.tmp/github-ci-warning-reference.md`.
Logs: `.tmp/merge-283-<job>-20261015.log`; runner:
`.tmp/merge-283-ci-20261015.log`.
Docker integration and E2E are explicitly omitted at the user's request.
Docker image builds, database upgrade execution and live-provider manual smoke
are not performed. Library-access/merge SQL, copy retirement and migration
execution therefore remain unverified against a running PostgreSQL database.

## October 12, 2026 — Tracearr 2.8.0 upstream merge

Upstream `main` at `3965a1aa4` adds member sign-in, account-scoped reads,
owner impersonation, a Personal Dashboard, origin/proxy and image-path
hardening, push preference defaults and BullMQ 6 job schedulers with Redis
recovery. Its upgrade intentionally converts existing admins/viewers into
members; the owner must grant Admin again where needed. Member sign-in is off
by default. Upstream migrations `0111`–`0114` and their snapshots/journal are
byte-for-byte aligned with source; the separate Dispatcharr migration ledger
is unchanged.

Dispatcharr retains token/credentials add/edit, secret redaction, anonymous
filtering, leader-owned realtime/polling, pending/catch-up lifecycle, stable
device identity, provider labels and termination. Member selectors retain
Dispatcharr but omit private connection settings, and TV dashboard SQL uses
the same member account scope as VOD. Dispatcharr connection status now uses
upstream's staff socket room. Dispatcharr is excluded from member sign-in
switches/usable-method detection and from library/Seerr queries. The new
Personal Dashboard catalog shelf uses `mediaLibraryServerIds`, with empty
library selections idle; its watching statistics still include Dispatcharr.
Its generic Plays/Watch Time translations coexist with the fork's VOD/TV labels.
Explicit server selection respects owner impersonation without overwriting
the owner's stored pick. Focused regressions cover these merge boundaries.

Uncropped Dashboard artwork, transparency/brightness behavior, shared cache,
startup cleanup and browser markers are unchanged. The fork's two-channel
version API and fork-only update badges remain; member UI respects upstream
staff-only update controls. All 300 existing fork-only localized entries
remain. Exactly PR-only CI and the unchanged dual-registry release workflow
remain, preserving the four native-build publication gate. CI adopts upstream
web sharding (two), E2E sharding (three), built E2E artifacts/headless-shell
cache and action pins; manual integration stays outside PR CI. Helm changes
are excluded. Both Dockerfiles retain fork metadata/migrations/basemap cache
and now install pnpm 12.10.1, matching the root packageManager and CI.
AGENTS.md and MERGE_INSTRUCTION.md use the new toolchain and E2E invocation.

Full non-Docker CI-equivalent validation passed with Node 24.21.0 /
pnpm 12.10.1, a cleared Turbo cache, frozen-lockfile install and a 4 GB heap.
Heavy jobs ran sequentially on the 8 GB LXC, Vitest with two workers and
Turbo concurrency one. Lint, typecheck, translations, unit/services/routes/
auth/security, web, coverage and build all passed. Server groups plus web
passed 10,088 tests; coverage passed 6,539 tests (71.49% statements,
65.62% branches, 75.67% functions, 72.70% lines), meeting all thresholds.
The initial routes run caught a missing requirePermission decorator in the
fork's Live TV user-activity fixture; the complete rerun passed after repair.
Final lint has 753 warnings and zero errors, three above the previous merge;
normalized warning changes are recorded in the local warning reference.
Translations exits zero with 3,857 absent keys (133 new upstream keys in each
of 29 locales), served by English fallback. All 474 changed supported source,
JSON, CSS and YAML files pass Prettier; 39 formatting drifts were corrected.
Final lint/typecheck/translations passed again after formatting and another
Turbo cache clear. Logs: `.tmp/merge-280-<job>-20261012.log`; sequential runner:
`.tmp/merge-280-ci-20261012.log` (final static jobs use `-final`, the initial
failed routes log uses `routes-initial`).

Docker integration and E2E were explicitly omitted at the user's request.
Docker image builds, database upgrade execution and live-provider manual smoke
were not performed. New member SQL/migrations and BullMQ/ioredis upgrade and
reconnection behavior are not validated against running PostgreSQL/Redis;
automated mocked regression coverage is not a substitute for those checks.

## October 9, 2026 — Tracearr 2.7.1 upstream merge

Upstream `main` at `1ba57a73f` gives Jellyfin/Emby episodes and seasons
without their own Primary image a tagged parent/series poster. Library scan
version 3 forces one full scan to refresh existing paths. Background precache
counts and selects only known artwork, skipping untagged `/Items/` paths that
otherwise stall warming in server backoff; live browsing can still request
those images. The fork's uncropped image proxy, shared cache and artwork
markers remain intact, as does Dispatcharr's library-capability exclusion.
Dispatcharr auth, realtime/polling, session/device identity, library/Seerr
scope and two-channel versions are unchanged.

The only merge conflict was the excluded Helm chart change, resolved by
retaining the fork chart. Exactly the unchanged PR CI and dual-registry release
workflows remain, including the four native-build gate and platform checks.
Both Dockerfiles and fork migrations are unchanged; upstream migrations remain
byte-for-byte aligned with source. Changed TS/JSON files pass Prettier.

Full non-Docker CI-equivalent validation passed on the first run with Node 24 /
pnpm 12.4.2, a cleared Turbo cache, frozen-lockfile install and a 4 GB heap.
Heavy jobs ran sequentially on the 8 GB LXC, with two Vitest workers and Turbo
concurrency one. Lint, typecheck, translations, unit/services/routes/auth/
security, web, coverage and build all passed. Server groups plus web passed
9,563 tests; coverage passed 6,172 tests (71.45% statements, 65.41% branches,
75.64% functions, 72.67% lines). Lint retains 750 warnings and zero errors;
normalized diagnostics and runtime warning counts match the October 7 baseline.
All 29 locales remain in sync. Logs: `.tmp/merge-271-<job>-20261009.log`;
sequential runner: `.tmp/merge-271-ci-20261009.log`.

Docker integration and E2E were explicitly omitted at the user's request.
The new image-precache SQL selection regression was not executed against
PostgreSQL. Docker image builds, database upgrade execution and live-provider
manual smoke were not performed.

## October 7, 2026 — Tracearr 2.7.0 upstream merge

Upstream `main` at `16aca41f1` adds public V2 event streams, server health
listing and violation endpoints, strict public API contract snapshots,
atomic server-health transitions, server rekey recovery through known users,
media-title links and readable automation condition references. The Dispatcharr
URL/auth flow retains access verification without the unsupported identity
gate; Plex/Jellyfin/Emby adopt upstream's identity and known-user fallback.
Pending confirmation still updates the existing session without a second
start, alongside upstream's per-session progress events. Public event and
server-list regressions cover Dispatcharr metadata and both connection modes.

Media-title links retain Dispatcharr Live TV channel/programme presentation,
Catch-up badges and clocks, fixed History widths, complete artwork and cache
markers. The new OpenAPI fixture is regenerated against the fork schemas:
Dispatcharr enums, TV daily statistics, programme titles, optional show titles
and provider names are pinned without weakening the strict comparator.
Both upstream and fork migrations, both Dockerfiles and the two workflows
remain unchanged. Upstream Helm changes are excluded. Dispatcharr device
identity, library/Seerr exclusions and two-channel versions remain intact.

Full non-Docker CI-equivalent validation passed with Node 24 / pnpm 12.4.2,
a cleared Turbo cache, frozen-lockfile install, 4 GB heap, two Vitest workers
and Turbo concurrency one. Heavy jobs ran sequentially on the 8 GB LXC.
Lint, typecheck, translations, unit/services/routes/auth/security, web,
coverage and build all passed. Server groups plus web passed 9,561 tests;
coverage passed 6,171 tests (71.44% statements, 65.37% branches,
75.63% functions, 72.65% lines). Lint has 750 warnings, down three from 753,
with no new diagnostics; all 29 locales remain in sync. The first routes run
failed only the upstream-only contract fixture; the full rerun passed after
its deliberate fork reconciliation. All changed TS/TSX/JSON/CSS files pass
Prettier after formatting the auto-merged publicV2 test. Logs:
`.tmp/merge-270-<job>-20261007.log`; sequential runner:
`.tmp/merge-270-ci-20261007.log` (successful routes/lint/typecheck use `-final`).

Docker integration and E2E were explicitly omitted at the user's request.
Docker image builds, live-provider manual smoke and database upgrade execution
were not performed. Public-event Redis subscription/registry and new violation
SQL integration tests remain unverified against running Redis/PostgreSQL.
The pre-existing README edit is included in the merge commit at the user's request.

This file documents the local fork overlay so future upstream updates can preserve the fork-specific behavior intentionally.

## October 6, 2026 — Tracearr 2.6.3 upstream merge

Upstream `main` at `5060d2f80` adds the mobile language-switch fix: plural
fallbacks use `one` and `other` when the runtime lacks `Intl.PluralRules`.
It also updates Sharp to 0.35.5, Drizzle ORM, Fastify plugins, React Query,
Turbo, Oxlint and image digests. Both Dockerfiles adopt upstream frontend
pins and supervised base-image digests while preserving fork metadata,
fork migrations and the shared basemap cache.

Workflow conflicts retain the fork's CI structure and accept its E2E Redis
digest update. Exactly PR CI (`opened`, `synchronize`) and the unchanged
fork dual-registry image-release workflow (`release: published`) remain.
Upstream release/insiders/Renovate/Snyk workflows and Helm changes are excluded.
Upstream migrations remain byte-for-byte aligned; fork migrations and the
Dispatcharr overlay, two-channel versions and uncropped artwork are unchanged.

Full non-Docker CI-equivalent validation passed with Node 24 / pnpm 12.4.2,
a cleared Turbo cache, frozen-lockfile install, 4 GB heap, two Vitest workers
and Turbo concurrency one. Heavy jobs ran sequentially on the 8 GB LXC.
Lint, typecheck, translations, unit/services/routes/auth/security, web,
coverage and build all passed. Server groups plus web passed 9,425 tests;
coverage passed 6,054 tests (71.24% statements, 65.19% branches,
75.42% functions, 72.43% lines). Lint retains 753 warnings and zero errors;
Oxlint 1.86 replaces two `react(refs)` diagnostics with two `react(purity)`
diagnostics in unchanged files. All 29 locales remain in sync. Other
runtime/build warnings retain their known classes. Local plural checks cover
native Polish categories and a missing `Intl.PluralRules` implementation;
changed source, release notes and CI YAML pass Prettier.
Logs: `.tmp/merge-263-<job>-20261006.log`; sequential runner:
`.tmp/merge-263-ci-20261006.log`.

Docker integration and E2E were explicitly omitted at the user's request.
Docker image builds, live-provider manual smoke and database upgrade execution
were not performed; updated image digests and Drizzle SQL execution remain
unverified against running containers/databases in this validation.

## October 6, 2026 — Dispatcharr Live TV provider labels

Web Dashboard Live TV cards display `2.54x (Provider A)` or `(Provider A)`
when channel FFmpeg speed is unavailable. Paused/buffering labels use the
existing application translations and append the same provider. Catch-up
keeps its programme clocks; VOD/mobile/history presentation is unchanged.

The provider is the M3U account owning the channel's current `m3u_profile_id`,
resolved from `/api/m3u/accounts/` and its nested profiles, never an input or
output profile name. This handles both `<account> Default` and arbitrary
custom profiles without deleting real account-name words. Account lookup is
background-only, single-flight, cached for 60 seconds and isolated by URL
and authentication fingerprint. The cache retains only profile IDs and
account names; failures back off without affecting sessions or realtime mode.
Realtime applies completed lookups through its existing update queue against
the latest clients/profile IDs, and ignores stopped/disconnected channels.

The optional `transcodeInfo.dispatcharrProviderName` passes through existing
JSONB, pending-session, active-cache and API mappings, with matching public
OpenAPI documentation. Provider-only Live TV metadata must persist even
before codecs are discovered. No database migration is needed. Preserve
current profile IDs over cached details during stream switches; do not
replace the provider with `stream_profile` or `output_profile_id` names.

Validation passed with Node 24 / pnpm 12.4.2: full unit (2,205), services
(4,081), routes (1,153), auth (42), security (54) and web (1,887) tests,
typecheck, translations, lint (753 existing warnings) and the complete build.
The final 17-case provider suite also verifies API-key, JWT and credentials
authentication. Heavy jobs ran sequentially on the 8 GB LXC, with at most two
Vitest workers, Turbo concurrency one and a 4 GB Node heap. Chromium checked
seven local fixture variants, real Polish/German playback translations and
non-overlapping labels at 240/300/420 px widths. Logs:
`.tmp/dispatcharr-provider-*.log`; screenshot: `.tmp/provider-check/card.png`.
Docker integration/E2E, coverage, image builds and live-provider manual smoke
were not run. Local fixtures and automated tests do not substitute for the
full live Dispatcharr smoke checklist.

## Dual-registry fork releases

The fork-owned `fork-ghcr-release.yml` workflow now publishes each stable fork
release to GHCR and Docker Hub. Four uncached native builds produce standalone
and supervised AMD64/ARM64 digests in GHCR. After all four builds succeed, the
workflow creates five multi-platform GHCR tags, copies both indexes to
`darkalchemy2137/distracearr` with the same tags, and verifies both
architectures on all ten tags. Docker Hub authentication uses the repository
Actions secret `DOCKERHUB_TOKEN`. A failure between registries can leave GHCR
tags updated while Docker Hub remains on the previous release; rerun the failed
release workflow after correcting the cause.

The Docker Hub images are copies of GHCR images and retain
`APP_IMAGE_REPO=ghcr.io/d4rk-4lchemy/distracearr` in their build metadata.
`UpdateDialog` therefore shows explicit GHCR and Docker Hub pull commands for
the same standalone or supervised tag, independent of `current.imageRepo`.
Preserve this dual-registry publication and UI during upstream merges; releases
are still created manually and prereleases remain excluded.

Docker Hub registry copies retry up to four times with quadratic backoff. A
copy can intermittently fail after the Hub accepts some blobs (for example an
HTTP/2 `PROTOCOL_ERROR`); `imagetools create` is idempotent, so the retry also
repairs partially updated tags. If all attempts fail, rerun the release
workflow: GHCR content is already complete and no image rebuild is needed.

The publish job allows 30 minutes for registry copies and verification. The
`v2.5.1-r2` release run on September 28, 2026 spent 9 minutes 37 seconds in a
successful Docker Hub copy; its former 10-minute job limit then cancelled the
platform check after all ten manifest checks printed `true`. This was a job
timeout, not a failed `jq` check. Keep enough headroom for slow copies and
verification when changing the release workflow.

Local validation passed with Node 24 / pnpm 12.4.2: 1,803 web tests,
typecheck, lint (751 existing warnings), translations check (seven existing
missing `uk-UA/nav.json` keys), and web build. The mocked release check covered
the four-build gate, matching Docker Hub tags, and both-platform verification
on all ten tags; workflow Bash syntax and Prettier also passed. No image was
pushed or release created in this validation.

## Comparison Snapshot

- Fork working tree: `/home/dev/work/Tracearr`
- Fork branch: `develop`
- Source repository checkout: `/tmp/Tracearr`
- Source branch/SHA inspected: `main` at `f71256768`
- Last shared upstream commit found during inspection: `1a5fde8e4` (before merge)
- Latest upstream commit merged into the current working tree: `f71256768`
- Temporary comparison ref used locally: `source-tmp/main`

Useful commands for re-checking this later:

```bash
git fetch /tmp/Tracearr main:refs/remotes/source-tmp/main
git merge-base HEAD source-tmp/main
git diff --stat source-tmp/main..HEAD
git diff --name-status source-tmp/main..HEAD
```

## October 5, 2026 — Tracearr 2.6.2 upstream merge

Upstream `main` at `540bcd25b` adds shared mobile authentication error codes,
strict session-store lookup with HTTP 503 on outages, revoked-token tombstones,
legacy pairing conversion to Better Auth on refresh, race-safe refresh/revoke
handling, push-secret IDs, updated pairing copy, translations and Scalar
API-reference dependencies. The shared error-code move preserves the fork's
`DISPATCHARR_ERROR` (`EXT_005`) and server `ExternalServiceError` mapping,
with a regression asserting the serialized Dispatcharr error. Mobile pairing
still accepts a Dispatcharr primary server. The push encryption null guard
remains intact.

The Finnish translation conflict retains upstream localization and the fork's
`noLibraryServers` key. All 300 fork-only translation entries were checked
against the pre-merge English key delta and retained. Helm chart changes were
excluded under MERGE_INSTRUCTION.md. Exactly the unchanged PR CI and fork
dual-registry release workflows remain; both Dockerfiles, upstream migrations
and fork migrations are unchanged. Dispatcharr auth/settings, session and
device identity, realtime/polling, library exclusions, two-channel versions,
and permanent uncropped artwork/cache markers remain intact.

Full non-Docker CI-equivalent validation passed with Node 24 / pnpm 12.4.2,
a cleared Turbo cache, frozen-lockfile install, 4 GB heap, two Vitest workers
and Turbo concurrency one. Heavy jobs ran sequentially on the 8 GB LXC.
Lint, typecheck, translations, unit/services/routes/auth/security, web,
coverage and build all passed on the first run. Server groups plus web passed
9,374 tests, shared passed another 426, and coverage passed 6,034 tests
(71.11% statements, 65.01% branches, 75.34% functions, 72.32% lines).
Lint has 753 warnings, down 11: upstream removed five return-await warnings
in auth.ts and six non-null assertions in mobile.ts. Translation keys are
in sync for all 29 locales; upstream now supplies the former 290 missing
codec/browse keys. Routes and coverage each emit one more instance of the
existing MaxListenersExceededWarning; other test groups retain their counts.
Conflict-resolution files and the new error regression passed Prettier.
Logs: `.tmp/merge-262-<job>-20261005.log`; the sequential runner is
`.tmp/merge-262-ci-20261005.log`. The warning reference records final counts.

Docker integration and E2E were explicitly excluded at the user's request.
Docker image builds, live-provider manual smoke and database upgrade execution
were not performed. Mobile refresh/revoke race behavior has mocked test
coverage, but the updated mobile integration job was not run against PostgreSQL.

## October 3, 2026 — Tracearr 2.6.1 upstream merge

Upstream `main` at `7eb029ab6` adds catalog video/audio codec and channel
filters, links from quality charts into filtered browsing, episode numbering
for watched items removed from the library, explicit trailer labels, and
Crowdin updates. The new codec-options query uses `mediaLibraryServerIds`,
preserving Dispatcharr's exclusion from library browsing. Dashboard trailer
labels are applied after the fork's channel/programme title mapping; uncropped
artwork, brightness dimming, transparent slots and Catch-up presentation remain
intact. The mixed-server codec scope and trailer/year cases have regression
coverage alongside the existing Dispatcharr and artwork tests.

The basemap conflict combines upstream's three-newest-build fallback with the
fork's v4 metadata selection, explicit build-pin validation and atomic output.
Each failed attempt removes its partial file before trying the next archive;
an exhausted download leaves any existing output intact. A pinned build never
falls back to another date. Ten stubbed script checks and shell syntax validation
passed without contacting Protomaps. Both Dockerfiles remain unchanged.

Exactly the PR-only CI and fork dual-registry release workflows remain
unchanged, including the four native build publication gate. Helm version
changes were excluded per MERGE_INSTRUCTION.md. Upstream migrations remain
byte-for-byte aligned with the source checkout, and fork migrations are unchanged.

Full non-Docker validation passed with Node 24.21.0 / pnpm 12.4.2, a cleared
Turbo cache, frozen-lockfile install, 4 GB heap, two Vitest workers and Turbo
concurrency one. Heavy jobs ran sequentially on the 8 GB LXC. Lint, typecheck,
translations, unit/services/routes/auth/security, web, coverage and build all
passed. The five server groups plus web passed 9,340 tests; coverage passed
6,000 tests (71.12% statements, 65.00% branches, 75.33% functions, 72.33% lines).
The first web run caught missing translation setup in the two new trailer
tests; after fixing the fixture, all 1,873 web tests passed. Final lint has
764 warnings, down two from the previous 766 baseline; upstream removed two
non-null assertions in watched-media pagination. Initial lint ran against
stale shared declarations and reported 777 warnings; rebuilding dependencies
and rerunning the full lint removed those transient diagnostics.
Translations reports 290 absent keys (ten new codec/browse labels in each of
29 locales), with English fallback; no translation-check errors. Warning
counts and logs are recorded in `.tmp/github-ci-warning-reference.md` and
`.tmp/merge-261-<job>-20261003.log` (successful web/lint/typecheck reruns use
`-final`). Changed conflict-resolution files also passed Prettier.

Docker integration and E2E were explicitly omitted at the user's request.
Docker image builds, live-provider smoke checks and database upgrade execution
were not performed. SQL changes to catalog filters and removed-episode
numbering therefore have automated unit/route coverage but were not executed
against PostgreSQL in this validation.

## October 3, 2026 upstream merge

Upstream `main` at `dd6818583` (Tracearr 2.6.0) adds historical servers,
audio/Atmos and edition metadata, buffering and transcoder presentation,
subtitle burn-in, trailer handling, notification previews, import corrections,
new translations, and image-path checks. Upstream migrations `0109` and
`0110` are byte-for-byte aligned with the source checkout; the Dispatcharr
fork-migration ledger remains separate and unchanged. Historical Dispatcharr
servers now stop polling and realtime work, while live Dispatcharr servers
remain excluded from library auto-sync schedules. Dispatcharr authentication,
device identity, session lifecycle, termination, settings, and public API
types remain present.

The shared image proxy retains uncropped `inside` resizing for every provider.
Upstream image-path restrictions remain for Plex/Jellyfin/Emby; Dispatcharr
channel logos and relative images remain pinned to the configured origin without
auth headers. Public TMDB VOD image URLs retain their CDN origin through the
narrow exception documented below. Both Dockerfiles retain fork migrations,
fork build metadata, and builder-generated basemap
copies. The release workflow can still prefetch the basemap into the build
context. Exactly the PR-only CI and fork dual-registry release workflows
remain; upstream release, geoip, nightly and insiders workflows were excluded.

Full non-Docker validation passed with Node 24 / pnpm 12.4.2, a clean Turbo
cache, frozen install, 4 GB heap, one Vitest worker, and Turbo concurrency
one: lint, typecheck, translations, unit/services/routes/auth/security, web,
coverage, and build. The five server groups plus web passed 9,302 tests;
coverage passed 5,972 tests (71.06% statements, 64.89% branches, 75.27%
functions, 72.26% lines). The final Dispatcharr VOD poster regression passed
in a focused 54-test image-proxy run. Lint has 766 warnings, 15 more than the
previous baseline, all from upstream-touched files. Runtime warning counts
and translation results are recorded in `.tmp/github-ci-warning-reference.md`.
Logs: `.tmp/merge-<job>-20261003.log` (final reruns include `-final`).
Docker integration, E2E, image builds, database upgrade execution, and
live-provider smoke checks were omitted at the user's request; the new
historical-server migrations and runtime behavior have not been checked
against a running database.

Follow-up on October 3: the fallback basemap fetch in both Docker builders
failed because `scripts/fetch-basemap.sh` pinned `20260926.pmtiles`, which
Protomaps now returns as 404. When no archive is already in the build context,
the script now selects the newest published v4 build from the Protomaps builds
metadata. `BASEMAP_BUILD=YYYYMMDD` can pin a build manually, including through
the Docker build arguments. Extraction writes a temporary file and moves it
into place only after success; an interrupted or failed fetch cannot look like
a valid cached archive. The script hash change also rotates the release
workflow's basemap cache key. An actual zoom-8 extract of `20261003.pmtiles`
completed (556,799,472 bytes, PMTiles header); the validation file was
removed. A forced stale-build fetch returned nonzero and left no output or
partial file. Buildx `--check` passed for both Dockerfiles. Full Docker image
builds were not rerun on this 95%-full host.

## September 29, 2026 upstream merge

Upstream `main` at `762c15e45` (Tracearr 2.5.2) adds an audit-backed
`mergedIn` flag so only accounts actually moved by a user merge offer Split.
Merging preserves the kept user's displayed name, and undo clears only a name
that the merge itself set. Plex bandwidth history is trimmed to the live
window without spreading a very large sample array onto the JavaScript stack.
The image proxy applies EXIF orientation before converting phone photos to
WebP; the fork's uncropped poster and Dispatcharr image fit remains in place.
The merge also brings dependency updates, interface layout changes, Crowdin
translations and 2.5.2 release notes. The Polish translation conflict retains
upstream's new translated library strings and the fork's `noLibraryServers`
key. Upstream migrations and Dispatcharr fork migrations are unchanged.

Exactly the PR-only CI and fork dual-registry release workflows remain.
Dispatcharr auth, identity, realtime/polling, session lifecycle, two-channel
version API, and permanent artwork cache markers remain intact. Docker-backed
integration and E2E were omitted at the user's request; the new merge/split
queries have not been exercised against PostgreSQL in this run.

Full non-Docker CI-equivalent validation passed with Node 24 / pnpm 12.4.2,
a clean Turbo cache, frozen install, 4 GB heap, one Vitest worker, and Turbo
concurrency one: lint, typecheck, translations, unit/services/routes/auth/
security, web, coverage and build. The server groups plus web passed 9,064
tests; coverage passed 5,813 tests (70.41% statements, 64.23% branches,
74.68% functions, 71.63% lines). Lint retained 751 warnings. All
warning-like counts match the September 27 reference, including seven
existing absent `uk-UA/nav.json` translation keys. Logs:
`.tmp/github-ci-<job>-20260929.log`; the runner reports `FAILED_JOBS=0`.
No live-provider Dispatcharr smoke checks, database upgrade execution,
Docker image builds, or registry publication were performed.

## September 27, 2026 upstream merge

Upstream `main` at `ef0fb45f` (Tracearr 2.5.1) changes play counting in
`user_media_plays_daily`: aggregate schema version 17 groups by resume chain
and UTC day, marks a chain counted when any segment reaches two minutes, and
readers count distinct chain IDs across days. Import duplicate cleanup now
requires a counted segment on the imported session's UTC day. The upstream
aggregate is rebuilt on upgrade; the upstream migration ledger and separate
Dispatcharr fork migrations are unchanged. Keep the distinct-chain readers in
library, request analytics, and public V2 queries together with this schema.

The map now uses an extracted zoom-8 Protomaps archive and adjusts maximum zoom
to its header; it also decodes multi-server popup properties returned by the
map worker. The archive is no longer committed. The fork GHCR release workflow
must run `.github/actions/fetch-basemap` after checkout in each native build job
before either Dockerfile copies `data/basemap.pmtiles`. Both variants still use
uncached AMD64/ARM64 builds, digest artifacts, a four-build publication gate,
and five multi-platform GHCR tags. Upstream release, nightly, insiders, Discord,
Vouch, and Helm changes remain excluded; exactly the PR CI and fork GHCR
workflows remain. Dispatcharr auth, identity, lifecycle, uncropped artwork and
two-channel version behavior remain intact. Newsletter tests retain their
fixed clock and watermark; upstream's relative watermark would fall outside
the frozen test window.

Full non-Docker validation passed with Node 24 / pnpm 12.4.2, a clean Turbo
cache, frozen install, 4 GB heap, one Vitest worker, and Turbo concurrency one:
lint, typecheck, translations, all five server test groups, web, coverage and
build. Server groups plus web passed 9,058 tests; coverage passed 5,809 tests
(70.42% statements, 64.27% branches, 74.65% functions, 71.64% lines).
Lint retained 751 warnings. Routes and coverage logged one extra occurrence
of the existing MaxListenersExceededWarning; no new warning class appeared.
The translation checker still reports seven pre-existing absent keys in
`uk-UA/nav.json`. The GHCR mocked publication check, shell syntax check and
Prettier check passed. Logs: `.tmp/github-ci-<job>-20260927.log`.
Docker integration (including both TimescaleDB versions), E2E, image builds,
database upgrade execution and live-provider smoke checks were omitted at the
user's request. The aggregate rebuild and basemap download in a live image
remain unverified.

Follow-up after the merge: plain local Docker builds failed when the generated
`data/basemap.pmtiles` was absent. Both Dockerfile builder stages now generate
the archive on demand and copy it from the builder stage; the GHCR workflow
continues to prefetch and cache it before Buildx. This keeps a fresh checkout
buildable without a separate host-side `pnpm basemap` step. The first uncached
build requires network access and downloads roughly 550 MB.
Both full Docker images built successfully from a checkout without the archive
using the local AMD64 Docker daemon, and each runtime image contained the
generated ~530 MB file. The supervised builder was also checked separately.
Build logs: `.tmp/docker-basemap-standalone.log`,
`.tmp/docker-basemap-supervised-builder.log`, and
`.tmp/docker-basemap-supervised.log`. Test image tags were removed. ARM64 and
GHCR publication were not exercised locally.

## September 24, 2026 upstream merge

Upstream `main` at `db54cfb1` (Tracearr 2.5.0) brings deterministic,
case-insensitive list ordering, History sort-aware pagination, Jellystat
episode relinking, Plex duplicate-identity fixes, Seerr request corrections,
Expo push-token validation, persistent-cache diagnostics, dependency updates
and translations. Migration `0108_warm_toad` remains identical to upstream;
Dispatcharr migrations stay in their separate, unchanged ledger.

Library query conflicts adopt upstream first-row guards; Jellystat retains
both upstream relinking and the fork's media-stream array validation. Locale
conflicts retain upstream translations plus the fork's channel-count and
upstream-version keys. Dispatcharr auth, session metadata, library/Seerr
exclusions, uncropped artwork and cache markers remain intact. Exactly the
PR-only CI and fork GHCR release workflows remain, unchanged; upstream
Renovate and Vouch metadata stay removed. Both Dockerfiles retain fork
metadata and fork migrations while adopting server-only runtime dependencies.

Full non-Docker validation passed on the first run with Node 24 / pnpm 12.4.2,
`HUSKY=0`, a 4 GB heap, a clean Turbo cache and frozen-lockfile install:
lint, typecheck, translations, unit/services/routes/auth/security, web,
coverage and build. Server groups plus web passed 9,037 tests with no skips;
shared passed another 384. Coverage passed 5,796 tests (70.40% statements,
64.21% branches, 74.58% functions, 71.63% lines). Upstream fixes the previously
skipped Plex auth test and removes an empty poller placeholder. Lint reports
751 warnings, down two; runtime/build counts and normalized warning classes
match the preceding baseline. Automated Dispatcharr auth/settings, lifecycle,
images, termination and History regressions passed. Logs use
`.tmp/github-ci-<job>-20260924.log`; the runner exits 0 with `FAILED_JOBS=0`.
Docker integration, E2E and image builds are omitted at the user's request;
migration execution and database upgrade paths are not covered. Live-provider
manual smoke checks have not been performed.

## September 25, 2026 — Dispatcharr device identity

Dispatcharr `client_id` identifies a connection, not a physical device. Keep
its existing `deviceId`, `sessionKey` and termination/cooldown keys intact.
Device views and automation comparisons instead use `dispatcharrDeviceId`,
a versioned SHA-256 of the JSON tuple `[serverId, serverUserId, trimmedUserAgent]`.
IP, media and playback kind are deliberately excluded. The exact same agent
on one server account is one logical device, including parallel connections;
a different agent/version or account/server is a different device.

Fork migration `0005_dispatcharr_user_agent` adds nullable text to sessions.
New Dispatcharr sessions store their full agent (empty string for missing);
other providers leave this column NULL. Read-time SQL recovers older agents
from product/player_name and treats the three parser placeholder names as
missing. Previously truncated agents cannot be recovered. This groups the
entire history without rewriting connection IDs or compressed chunks. New
missing-agent sessions share one unknown device per server account.

History/detail APIs and active sessions add optional `dispatcharrDeviceId`;
existing `deviceId` retains its provider meaning. User Devices returns the
stable identity in its existing deviceId field. The raw text column is not
part of session API payloads. SQL and TypeScript helpers must stay equivalent.
Device counts, new-device triggers and same-device exclusions use this identity;
concurrent playback lifecycle and termination still use connection identity.
Plex/Jellyfin/Emby retain their previous behavior. Old active cache entries are
enriched from their server type and preserved agent on read.

Validation passed with Node 24 / pnpm 12.4.2: lint (751 warnings), typecheck,
translations, unit/services/routes/auth/security/web (9,051 tests), coverage
(5,807 tests; 70.42% statements, 64.28% branches, 74.65% functions, 71.64% lines)
and build. Focused PG18/Timescale 2.29.1 integration passed: three device/upgrade
cases and three location-reader cases. E2E exited 0 with 55 passes and one
automation-editor retry. Logs: `.tmp/github-ci-devices-<job>-20260925.log`.
The broad integration attempt ran out of disk during the large catalog fixture;
it is incomplete. No PG15 or live-provider manual smoke was performed. Test
containers/volumes were cleaned up. Services/coverage have one additional
existing MaxListenersExceededWarning each; no new normalized warning class.

## September 26, 2026 — CI fixture repair

Newsletter send tests now freeze Date around their fixed watermark. Media E2E
seeding explicitly refreshes library_stats_daily after commit so fresh databases
expose the overview without waiting for background aggregation. Production
behavior, Dispatcharr overlay and both GitHub workflows are unchanged.
Local validation must run heavy jobs sequentially on the 8 GB LXC, with up to two
Vitest/Playwright workers and Turbo concurrency one (user-approved October 3);
see AGENTS.md and the warning reference.
Validation passed with Node 24 / pnpm 12.4.2: services 3,917/3,917, fresh-volume
E2E 56 passed / 26 skipped without retries, lint (751 existing warnings), and
typecheck (11 tasks, nine cached). Services retains 108 warning-like messages.
Test containers and volumes were removed. The initial concurrent run was
interrupted by host exhaustion and is not counted as validation.

## What This Fork Adds

The primary fork-owned change is first-class Dispatcharr support. The fork lets Tracearr track Dispatcharr Live TV and VOD streams alongside Plex, Jellyfin, and Emby.

General fork rule:

- When upstream changes touch server models, auth flows, polling/realtime, or UI around media-server management, treat Dispatcharr support as an intentional overlay that must be ported forward explicitly. Do not assume those changes are incidental drift that can be dropped during merge conflict resolution.

User-facing Dispatcharr behavior:

- Add Dispatcharr as a selectable server type.
- Connect to Dispatcharr with either an API key/JWT token or username/password credentials.
- Edit an existing Dispatcharr server in place to switch between API key/JWT token auth and username/password auth without deleting and re-adding the server.
- Cache username/password JWT acquisition by a non-reversible fingerprint of
  the complete credential set, preserving cross-client single-flight without
  allowing a warm token to validate a changed password.
- Use username/password mode for WebSocket-capable realtime updates; API-key mode falls back to REST polling.
- Legacy Dispatcharr servers upgraded from older fork versions remain in polling mode until username/password credentials are entered again, because older stored tokens do not contain recoverable credentials for automatic migration.
- Show Live TV streams, VOD movies, and VOD shows.
- Dispatcharr does not provide a Media library catalog or VOD library synchronization; it remains supported for sessions, history, Live TV/VOD streams, and user synchronization.
- Optionally ignore streams reported as anonymous.
- Terminate Dispatcharr live/VOD streams from Tracearr.
- Display Live TV channel/programme information, channel logos, stream bitrate, codecs, resolution, and FFmpeg speed where available. Live TV clients with
  `output_profile_id` retain the same channel-level `ffmpeg_speed` as clients
  without an output profile, even when profile details are unavailable. This
  value describes the channel input process; it is not a separate measurement
  of the output-profile process. Preserve this mapping in REST and realtime.
  September 28 validation passed: 60 focused Dispatcharr parser/client/realtime
  and realtime-processor tests, 20 NowPlayingCard tests, server typecheck,
  lint (751 existing warnings), and changed TypeScript formatting. Jobs ran
  sequentially with Node 24 / pnpm 12.4.2 and one Vitest worker on the 8 GB LXC.
  Live-provider smoke, Docker jobs and full builds were not run for this
  metadata-only change.
- Jellyfin and Emby Live TV sessions are enriched from `/LiveTv/Programs`; the current programme is stored in `mediaTitle` while the channel remains in `live.*`. The EPG cache is shared per server/channel and refreshes the existing poller at programme boundaries. Web and mobile Live TV cards use the same channel-title/programme-subtitle layout as Dispatcharr; Plex keeps its legacy Live TV card for now.
- Show Dispatcharr active sessions immediately from healthy WebSocket snapshots.
- When a Dispatcharr Live TV channel gains its first client, enrich its card
  from the detailed channel status immediately and retry for up to ten seconds
  while Dispatcharr initializes stream metadata. This avoids waiting for a
  later `channel_stats` update; retries stop when core technical fields arrive
  or the channel becomes inactive.
- Reconcile connector-owned server configuration (type, name, normalized URL,
  token, and anonymous-stream filtering) on the Redis leader, replacing stale
  connectors after local or cross-replica edits.
- Dispatcharr Live TV, VOD, and catch-up sessions use the shared pending playback lifecycle: they become history after the global 30-second confirmation threshold. While a session is pending, every REST/WebSocket snapshot refreshes its metadata in place and retains the highest observed progress.

The fork also carries local maintenance/distribution changes:

- README has fork-specific warnings, Docker image names, and Dispatcharr feature notes.
- Exactly two GitHub Actions workflows are allowed: `.github/workflows/ci.yml`
  (only PR `opened` / `synchronize`) and the fork-owned
  `.github/workflows/fork-ghcr-release.yml` (only `release: published`).
  This dual-registry publication is the sole allowed automation outside PR validation.
  Never delete, replace, or overwrite this workflow with upstream automation.
  Follow `MERGE_INSTRUCTION.md` when reconciling upstream workflows; verify
  manually that exactly these two workflows remain after every merge.
- Releases are still created manually. A published stable `vX.Y.Z-rN` release
  (N >= 1) builds both existing Dockerfiles, without cache, for `linux/amd64`
  and `linux/arm64` on native `ubuntu-24.04` and `ubuntu-24.04-arm` runners.
  All four builds use the same resolved release commit and build timestamp.
  Like upstream, Buildx pushes images by digest, then assembles multi-platform
  manifests. All four builds and digest artifacts must succeed before any
  versioned tag or stable alias is published; failed builds may leave untagged
  content in GHCR. It publishes
  `ghcr.io/d4rk-4lchemy/distracearr` tags `X.Y.Z-rN`, `latest`, `standalone`,
  `supervised-X.Y.Z-rN`, and `supervised`, with fork version metadata and GHCR
  as `APP_IMAGE_REPO`, then copies the same five tags to
  `darkalchemy2137/distracearr`. Prereleases are skipped; malformed stable tags fail.
  GHCR authentication uses `GITHUB_TOKEN` with `contents: read` / `packages: write`;
  Docker Hub uses `DOCKERHUB_TOKEN`; its idempotent image-copy operation retries
  transient registry failures four times before the job fails. Do not introduce separate release workflows,
  scheduled/nightly/insiders builds, manual-dispatch, tag-push, release creation,
  Helm pushes, issue automation, Renovate, stale, or Vouch workflows.
- Manifest publication checks all five tags in both registries for both Linux architectures.
  Preserve the variant/architecture artifact names and the shared publication
  gate when merging upstream changes. Registry updates across tags are not
  atomic; a publication failure can require rerunning the failed job.
  The September 25 workflow change passed actionlint, Prettier and local
  mocked-Docker checks for metadata, digest handling, publication gating and
  platform verification. Actual native builds and registry publication were
  not run locally; verify them in the next GitHub release run.
- Preservation is documented in `MERGE_INSTRUCTION.md` and this file; no
  CODEOWNERS changes or extra CI policy checks are required. Historical merge
  notes below describe the earlier CI-only/manual-release policy; this policy
  takes precedence.
- The Snyk security workflow and README badge are disabled in this fork.
- The Docker-backed integration matrix (PG15/Timescale 2.28 and PG18/Timescale
  2.29) is intentionally not part of GitHub PR CI. Run it manually when
  validating database, migration, or integration-test changes.
- Local Husky hooks were removed.
- `.tmp/`, `.plans/`, `AGENTS.md`, and `COMMON_REGRESSIONS.md` are ignored locally;
  `FORK_INFO.md` is tracked and updated alongside upstream merges.
- `AGENTS.md` documents the Pull Request CI workflow warning baseline. Read both `AGENTS.md` and this file before making changes, and update either file when a change affects repo instructions, fork overlay behavior, validation workflow expectations, warning counts, or future merge guidance.

## Typical Dispatcharr-Specific Changes

Most fork-only changes made for Dispatcharr fall into a few recurring categories:

- Shared model extensions:
  - add `dispatcharr` to server enums, schema validation, and frontend/backend shared types
  - carry Dispatcharr-only settings such as auth mode and anonymous-stream filtering
- Server configuration flow:
  - accept both token-based auth and username/password auth
  - allow switching auth mode in place while editing an existing server
  - avoid exposing stored token values back to the frontend response shape
- Realtime and polling:
  - use a dedicated Dispatcharr realtime connector instead of the existing Plex/Jellyfin/Emby SSE path
  - keep fallback polling when realtime is unavailable or when token auth cannot support realtime
  - bypass normal poller processing while healthy Dispatcharr realtime snapshots are active
- Session semantics:
  - treat Live TV and VOD differently
  - use the shared pending confirmation lifecycle for Dispatcharr Live TV, VOD, and catch-up
- Metadata and media presentation:
  - map channel/programme-specific live metadata
  - classify Dispatcharr catch-up/timeshift sessions as Live TV with estimated progress and a separate playback kind
  - support Dispatcharr images, logos, codecs, bitrate, and FFmpeg speed details
- Termination and sync:
  - route session termination through Dispatcharr-specific identifiers/endpoints
  - sync Dispatcharr users through the generic server sync path
- Frontend/mobile presentation:
  - expose Dispatcharr as a first-class server option
  - show Dispatcharr-specific setup guidance, polling/realtime state, and Live TV labels/cards/history rows
- Tests:
  - cover Dispatcharr parser/client/realtime behavior
  - extend server routes, public API formatting, image proxy, and UI tests for Dispatcharr cases

## Where The Fork Changes Code

Shared contracts:

- `packages/shared/src/schemas.ts` adds `dispatcharr` to server type validation and extends server create/update schemas with Dispatcharr credentials/settings.
- `packages/shared/src/types.ts` extends server-related types with `dispatcharr`, `dispatcharrAuthMode`, and `ignoreAnonymousStreams`.
- `packages/shared/src/constants.ts` adds Dispatcharr brand color support.

Database:

- `apps/server/src/db/schema.ts` extends `serverTypeEnum` and adds the Dispatcharr server column:
  - `ignore_anonymous_streams boolean default true not null`
- It also adds Dispatcharr playback metadata to `sessions`:
  - `dispatcharr_playback_kind varchar(20)`
  - `progress_estimated boolean default false not null`
- `apps/server/src/db/migrations/` is the upstream-only migration history. It must remain directly mergeable with the source repository.
- `apps/server/src/db/fork-migrations/` is the Dispatcharr overlay, with its own `meta/_journal.json` and `tracearr_fork.__drizzle_migrations` database ledger. Its current files `0000`–`0005` replace the historical main-ledger migrations `0067`–`0069`; `0004` removes the retired Dispatcharr live-history column and `0005` adds full User-Agent storage for device identity.
- Before upstream migrations, the runtime removes the exact legacy `0069_steady_squadron_supreme` ledger entry only when `media` is absent. This is a one-time compatibility bridge: its timestamp would otherwise cause Drizzle to skip upstream `0067_cold_maggott`, which creates `media`.
- The overlay runs after upstream migrations. Its SQL is idempotent so installations that previously ran `0067`–`0069`, installations where they were skipped, and original Tracearr databases all converge without data loss.

Server-side Dispatcharr integration:

- `apps/server/src/services/mediaServer/dispatcharr/client.ts` implements the Dispatcharr media server client.
- `apps/server/src/services/mediaServer/dispatcharr/parser.ts` normalizes Dispatcharr status, user, Live TV, VOD, codec, profile, programme, and image data into Tracearr session shapes.
- `apps/server/src/services/mediaServer/dispatcharr/realtime.ts` implements Dispatcharr WebSocket handling with REST bootstrap/fallback behavior, including `timeshift_stats` catch-up updates and periodic EPG refresh.
- `apps/server/src/services/mediaServer/index.ts` registers `DispatcharrClient` in the media server factory.
- `apps/server/src/services/mediaServer/types.ts` carries Dispatcharr-specific config through the generic media server interface.

Server routes and services:

- `apps/server/src/routes/servers.ts` accepts Dispatcharr credentials/settings, verifies connections, stores encoded username/password credentials when token auth is not used, and returns Dispatcharr settings.
- `apps/server/src/services/sync.ts` syncs Dispatcharr users through the generic user sync path.
- `apps/server/src/services/termination.ts` passes Dispatcharr config into session termination.
- `apps/server/src/services/imageProxy.ts` normalizes Dispatcharr image paths, supports Dispatcharr channel logos, and uses `inside` resize fit for Dispatcharr images.
- Dispatcharr VOD posters may use the public TMDB CDN. Preserve absolute HTTPS
  `image.tmdb.org/t/p/<size>/<image>` URLs with raster filenames and no query,
  fragment or credentials. Fetch with empty headers and reject redirects;
  never allow arbitrary external origins or extend the exception to other
  providers. Relative posters and absolute channel logos still normalize onto
  the configured Dispatcharr origin. A live October 3 investigation of
  2.6.0-r1 confirmed that stripping the TMDB origin caused Dispatcharr's SPA
  HTML to be fetched instead of the available JPEG. Existing history paths
  already contain the full URL, so this needs no data migration or cache purge.
  Validation passed with Node 24 / pnpm 12.4.2: 258 selected image/cache,
  image/public API, security, Dispatcharr parser/client, SSRF and Dashboard
  tests, server typecheck/build, and lint (766 existing warnings). Heavy jobs
  ran sequentially with two Vitest workers. An isolated process in the live
  container exercised the compiled patch on three actual VOD posters and a
  channel logo, producing uncropped WebPs and cache hits. Server configuration
  was read from the live DB; writes used a stub and a temporary cache, which
  was removed. The running application was not patched or restarted.
  Full CI, Docker builds/E2E and complete provider smoke were not run.
  The absent local warning reference was restored as a scoped summary rather
  than claiming historical per-job warning counts.
- Dispatcharr channel-logo proxy requests must use the configured server origin
  and an empty header set. Do not reintroduce generic `Accept` or auth headers
  when refactoring the shared image-proxy request builder; preserve URL
  normalization and `fit: inside` while retaining upstream cache/LQIP behavior
  for other server types.
- Session Details artwork uses `object-contain` in its existing fixed image
  slot, so Live TV logos and VOD posters remain fully visible. Preserve this
  fit when merging the shared active/history detail panel; it has no artwork
  mask or playback overlay.
- Uncropped Dashboard artwork is a permanent, intentional fork behavior,
  not a temporary workaround:
  preserve it when merging upstream image-proxy or Dashboard changes.
  Dashboard artwork reserves the normal poster slot, but an inner visual
  element takes the image's actual bounded aspect ratio. Shared
  poster cache entries preserve the full image with Sharp `fit: inside` for
  every provider; avatars/art retain their prior sizing behavior. Jellyfin/Emby
  thumbnails constrain both dimensions, while Plex posters use the source
  image to avoid fill-transcoder cropping, including background warming.
  Background warming suppresses the retry while preserving these request shapes.
  Cache keys are unchanged. The cache directory follows `IMAGE_CACHE_DIR`, with
  `/data/tracearr/image-cache` in Docker images and the original working-directory
  `data/image-cache` fallback elsewhere. Startup removes recognized cached WebP files once, before
  serving requests, then writes `.uncropped-artwork-v1` in the image-cache
  directory. Later starts retain the regenerated files. Dashboard URLs append
  `artwork=2` only to refresh browser caches; this is not a server cache variant.
  The artwork container is transparent when an image exists, exposing the
  card's blurred backdrop in letterbox/pillarbox space; it keeps `bg-muted`
  only for the missing-image server-icon placeholder. Real artwork has no
  shadow. On hover or while paused, `brightness(0.5)` dims only the image
  element's source colors, preserving its alpha channel and transparent padding.
  The Play/Pause icon is a separate sibling and stays white. Do not restore a
  separate alpha-masked black dimmer: it applies alpha twice at partially
  transparent edges, leaving a bright fringe even with matching bounds.
  Enlarging that mask by 1px also misaligns transparent logo details on hover.
  Images with `mediaType === 'live'` (including Dispatcharr catch-up) have
  square corners for every provider; other artwork remains rounded.
  Outer card corners and the missing-image placeholder remain unchanged.
  Play appears on hover; Pause stays visible while paused.
  The `32px` Play/Pause icon is `shrink-0` and may extend past an extremely
  small image, so it must never be clipped by the artwork container.
  Validated with Node 24 / pnpm 12.3.4: services (3,347 passed, one skipped),
  web (1,224 passed with two workers), typecheck, lint (754 warnings, unchanged),
  and build. Docker and live-provider manual smoke checks were not run.
  October 3 artwork follow-up: removed image shadows and playback dimming,
  and made Live TV/catch-up image corners square. Validation passed on Node 24 /
  pnpm 12.4.2: 30 component tests, 1,868 web tests, full typecheck and lint
  (766 existing warnings). Heavy jobs ran sequentially; the full web run
  started with one worker before the user approved two. Chromium fixture
  inspection covered transparent logos before/after hover, paused catch-up,
  rounded VOD and the no-image placeholder. No live-provider smoke was run.
  Subsequent alpha-mask follow-up restores hover/paused dimming only over
  visible artwork pixels. The same 30 component / 1,868 web tests, typecheck
  and lint passed with two Vitest workers and Turbo concurrency one.
  Chromium checked transparent and opaque pixels before/after hover;
  the icon remains unmasked and transparent pixels remain unchanged.
  The final hover alignment follow-up replaces the separate alpha-masked
  dimmer with an image-only brightness filter. Removing the 1px margin fixed
  stretched lettering, but the separate mask still left semitransparent edge
  pixels too bright. The filter preserves source alpha and leaves the sibling
  Play/Pause icon and transparent backdrop unchanged.
  Validation passed with Node 24 / pnpm 12.4.2: 30 focused component tests,
  all 1,868 web tests, full typecheck, lint (766 warnings) and web build.
  Heavy jobs ran sequentially, with two Vitest workers and Turbo concurrency
  one. Chromium checked the actual proxied TVN 7 logo at scales 1, 1.01 and
  1.02 against independently darkened source RGB with unchanged alpha;
  transparent samples were identical and color differences stayed within
  one channel value of rounding. Paused catch-up, VOD corners, the placeholder
  and undimmed controls also passed. Sessions were mocked for these browser
  fixtures; live-provider smoke and Docker jobs were not run.
- `apps/server/src/routes/public.ts` and `apps/server/src/routes/public.openapi.ts` expose Dispatcharr-aware live media fields in public API responses.
- Dashboard daily stats keep `todayPlays`, `todaySessions`, and `watchTimeHours` as VOD-only metrics, add `tvSessions`, `tvChannels`, and `tvWatchTimeHours` for `mediaType === 'live'`, and count `activeUsersToday` across all media types so Dispatcharr Live TV/catch-up activity is no longer invisible on the homepage.
- Dispatcharr Server Resources are supplied by the separate `Dispatcharr-Metrics` v1 plugin. The plugin broadcasts sanitized `tracearr_server_stats` schema version `1` messages on the existing authenticated `updates` WebSocket; Tracearr accepts only finite timestamps and 0–100 utilization values. `process*` samples describe the complete Docker `web` container cgroup (including FFmpeg and cache-backed memory), not the host. If Docker has no explicit memory limit, the container memory percentage uses host-visible `MemTotal` as denominator, matching Docker Stats' no-limit behavior. `host*` samples are true host-wide CPU and memory utilization via Dispatcharr's bundled `psutil`, constrained to `0.00–100.00%`; they include every process visible to the host. The same plugin publishes `tracearr_bandwidth_stats` schema version `1` aggregate one-second samples (`lanBytes` and `wanBytes`) for the dashboard Bandwidth card; Tracearr retains 156 samples. A zero-valued sample is valid and shows the card; missing or invalid fields do not. Username/password authentication is required to keep the Dispatcharr WebSocket; API-key mode remains REST-only and has no resource or bandwidth samples. v1 supports Docker AIO and modular `web` deployments only; bare-metal/systemd is intentionally unsupported.
- The same plugin broadcasts `tracearr_plugin_info` schema version `1` on the authenticated `updates` WebSocket, with `pluginId: tracearr-sse-metrics`, name, and the runtime version from `plugin.json`. Dispatcharr realtime status treats a valid message as the active plugin/version signal and reports `pluginIssue: missing` when a connected WebSocket receives no such message within the detection grace period. This is active-plugin detection, not proof that disabled plugin files exist on disk.
- Plugin update checks use separate version families: Jellyfin/Emby continue using the configured SSE manifest, while Dispatcharr-Metrics uses the latest stable GitHub release from `d4rk-4lchemy/Tracearr-SSE-Metrics`. GitHub `vX.Y.Z` tags are normalized before comparison, and a failure in one source does not suppress checks for the other family.
- Activity stats (`plays`, `concurrent`, day/hour activity, platforms, quality, users, and top users) include `movie`, `episode`, and `live` sessions from every supported server type. The two-minute intentional-play threshold remains limited to the plays/activity charts; Dashboard, engagement, and other primary-statistics filters remain VOD-only.
- `apps/server/src/routes/sessions.ts` carries `dispatcharrPlaybackKind` through `/sessions/history` so History UI can distinguish Dispatcharr catch-up/timeshift rows from ordinary Live TV.

Realtime and polling:

- `apps/server/src/services/sseManager.ts` manages Dispatcharr WebSocket connectors in addition to Plex/Jellyfin/Emby SSE.
- `apps/server/src/jobs/dispatcharrRealtimeProcessor.ts` consumes healthy Dispatcharr WebSocket snapshots directly, updates the active-session cache, and publishes existing `session:started`, `session:updated`, and `session:stopped` events.
- `apps/server/src/index.ts` starts and stops the Dispatcharr realtime processor with other background services.
- `apps/server/src/jobs/poller/processor.ts` skips normal Dispatcharr session processing while WebSocket mode is healthy. Dispatcharr polling remains the fallback for API-key/token mode, disconnected/fallback WebSocket mode, and explicit reconciliation after realtime loss.
- Dispatcharr Live TV, VOD, and catch-up history confirmation uses the shared playback lifecycle and global confirmation threshold. Pending REST/WebSocket snapshots replace metadata in place while protecting maximum progress from partial/out-of-order data.
- Authoritative Dispatcharr stop results retain the exact active-session ID
  through pending/database stop, cache removal, pub/sub, and notifications, so
  catch-up clients sharing a provider session key cannot stop one another.
- Dispatcharr catch-up/timeshift sessions are also keyed to `media.type === 'live'`, but carry `dispatcharrPlaybackKind === 'catchup'` and `progressEstimated === true`. Catch-up uses `/proxy/stats/` plus `/proxy/catchup/programs/` for enrichment. Programme title and EPG timeline update in place like Dispatcharr Live TV; the resolved programme must not be part of catch-up session identity.
- `apps/server/src/jobs/poller/stateTracker.ts` supports a configurable confirmation threshold and detects media-title changes for DB writes.
- `apps/server/src/jobs/poller/types.ts` extends poller server/session types to include Dispatcharr.

Web UI:

- `apps/web/src/components/settings/servers/` contains the Dispatcharr overlay
  on upstream's split settings UI: `Connections.tsx` creates servers,
  `AddServerDialog.tsx` and `EditServerDialog.tsx` use `DispatcharrFields.tsx`
  for auth modes and anonymous filtering, and `RealtimeSetupDialog.tsx`
  provides Metrics plugin and legacy-token migration guidance.
- `apps/web/src/components/icons/MediaServerIcon.tsx` and `apps/web/public/images/servers/dispatcharr.png` add Dispatcharr branding.
- `apps/web/src/components/sessions/NowPlayingCard.tsx` shows Live TV channel/programme-oriented cards.
- Catch-up cards must continue to use the Live TV visual grouping, but favor progress/remaining-time presentation over FFmpeg live-speed presentation.
- `apps/web/src/components/dashboard/PersonalDashboard.tsx` uses the library-only
  server scope for its catalog-backed top-title shelf, while personal watching
  metrics keep every selected server. `useMyTopTitles` stays idle when that
  library scope is empty. Preserve generic Plays/Watch Time translations.
- Member server selectors omit private connection fields; Dispatcharr sign-in
  switches are excluded, but linked members keep their own Dispatcharr sessions.
  Fork TV metrics carry the same account scope as upstream VOD metrics.
- `apps/web/src/pages/Dashboard.tsx` now renders six daily stat cards in this order: Alerts, VOD Plays, VOD Watch Time, TV Sessions, TV Watch Time, Active Users.
- `apps/web/src/components/history/HistoryTable.tsx` fixes column sizing/truncation for long Live TV content, improves history layout, and shows the Dispatcharr catch-up indicator for catch-up rows.
- `apps/web/src/components/history/StreamDetailsPanel.tsx` shows FFmpeg speed and Dispatcharr-oriented stream details.
- `apps/web/src/lib/api.ts`, `apps/web/src/hooks/queries/useServers.ts`, and `apps/web/src/hooks/useServer.tsx` carry Dispatcharr server settings through the frontend API/cache layer.
- `apps/web/src/components/charts/ServerResourceCharts.tsx` temporarily owns the
  live-data lifecycle for Server Resources only while a legend entry is
  hidden. With every series visible, it uses the ordinary upstream
  HighchartsReact update flow. While hidden, samples for that series are held
  outside Highcharts and applied when its native legend entry shows it again,
  avoiding Highcharts 13's crashing hidden-point destruction path.
  This is only a stopgap: when upstream Tracearr fixes the chart lifecycle,
  its implementation must overwrite and remove this fork-owned code and tests
  during the merge; do not retain parallel chart lifecycle code.
- `SERVER_STATS_CONFIG.DATA_POINTS` is temporarily `21`: a two-minute range at
  six-second cadence has 20 intervals and therefore needs both endpoint
  samples. If upstream changes the Server Resources window model, adopt its
  implementation and remove this fork-specific endpoint correction.

Mobile UI:

- `apps/mobile/src/lib/mediaConfig.ts` and `apps/mobile/app/session/[id].tsx` add Dispatcharr label/color metadata.
- `apps/mobile/src/components/sessions/NowPlayingCard.tsx` displays Live TV as channel plus programme instead of generic media title.
- `apps/mobile/src/components/history/HistoryRow.tsx` fixes Live TV history content labels and shows the Dispatcharr catch-up indicator for catch-up rows.
- `apps/mobile/src/hooks/useImageUrl.ts` accepts absolute image URLs for Dispatcharr images.

Tests:

- Dispatcharr server tests live mainly under `apps/server/src/services/mediaServer/__tests__/dispatcharr-*.test.ts`.
- Supporting tests cover public API formatting, image proxy behavior, server routes/settings including Dispatcharr auth-mode edits, poller pending progress, web server selector/settings, Now Playing, history table, and stream details.

## Why These Changes Exist

Dispatcharr differs from the original supported media servers in several ways:

- Live TV state comes from Dispatcharr transport-stream status endpoints and can be enriched with channel/logo/current-programme APIs.
- VOD state can be included in Dispatcharr realtime snapshots and follows the same global pending confirmation lifecycle as Live TV.
- Catch-up state arrives from `/proxy/stats/` and `timeshift_stats`, while EPG enrichment comes from `/proxy/catchup/programs/`; both sources are required to keep programme titles, boundaries, and estimated progress current without splitting a single catch-up viewing session.
- WebSocket auth needs a JWT, while API keys can still support REST polling.
- Catch-up playhead is approximate: Dispatcharr reports anchors such as `programme_start`, `position_anchor_at`, and optional `playback_base_secs`, not a guaranteed client-authoritative position.
- Dispatcharr can report anonymous clients; the fork defaults to ignoring them to reduce noise.
- Session identifiers and termination endpoints differ between live and VOD streams.

## Future Upstream Update Notes

When merging or rebasing on source `main`, preserve the Dispatcharr overlay deliberately instead of treating it as incidental drift.

### Latest upstream merge

- Upstream `main` at `86db792d` was merged into `develop` on September 23,
  2026. It adds dated server locations, a local/remote classification for
  sessions, a location backfill job, local badges and History filters, and
  location editing in server settings. The upstream `0107` migration and
  snapshot are preserved byte-for-byte in the upstream migration history;
  the Dispatcharr fork migration ledger is unchanged. Poller changes combine
  upstream location placement with the fork's Dispatcharr realtime/polling
  lifecycle. The Dashboard card retains uncropped artwork and Catch-up
  presentation alongside the new local badge. The server editor keeps
  Dispatcharr token/credentials and anonymous-stream settings while adding
  location editing, with a regression test for saving both together.
  Fork-only History and Now Playing fixtures now provide the required
  `isLocal` field. The two-workflow policy remains intact. Full non-Docker CI
  passed with Node 24 / pnpm 12.4.2: lint, typecheck, translations, all five
  server test groups, web, coverage and build. Server groups plus web passed
  9,005 tests with two skipped; coverage passed 5,782 with two skipped
  (70.36% statements, 64.23% branches, 74.54% functions, 71.59% lines).
  The first typecheck caught the two fork-only fixtures; after repair the full
  typecheck passed. Lint has 753 warnings, one more than the preceding run,
  from upstream `LocationPicker.tsx` accessing a ref during render. Services
  and coverage each logged one extra instance of an existing warning class;
  the other job warning counts match the prior baseline. Logs and counts are
  in `.tmp/github-ci-warning-reference.md`. Docker integration, E2E, image
  builds, database upgrades and live-provider checks were omitted at the
  user's request.

- Upstream `main` at `ae9b34fe` was merged into `develop` on September 23,
  2026. It adds persistent image-cache configuration, adaptive background
  warming, cache estimates and sweep diagnostics; duplicate-file existence
  checks; recently updated library shelves and newsletter corrections;
  stream metadata in automation conditions/notifications; configurable email
  system titles; active-stream counts in the browser title; device hover text;
  import aggregate refreshes, dependency updates, translations and 2.5.0 notes.
  Image-proxy conflicts combine upstream's single-attempt warm requests with
  the fork's normalized Dispatcharr paths and uncropped poster requests.
  Dashboard conflicts retain all artwork/Catch-up behavior and add device
  hover text, with both upstream and fork regression coverage. Locale conflicts
  retain upstream translations and the fork's English key delta. Only PR CI
  remains; removed workflows and Vouch metadata stay removed. Upstream and
  fork migration histories are unchanged. Dispatcharr auth, leader-owned
  realtime, session lifecycle, library exclusions and two-channel versions
  remain intact. CI now selects Node 24 / pnpm 12.4.2; local instructions and
  both Docker images' explicit pnpm installations match that version.
  Full non-Docker CI passed on the first run with Node 24.21.0 / pnpm 12.4.2,
  `HUSKY=0` and a 4 GB heap after moving Turbo's cache aside and a frozen
  install: lint, typecheck, translations, unit/services/routes/auth/security,
  web, coverage and build. Server groups plus web passed 8,922 tests with two
  skipped; shared passed another 384. Coverage passed 5,729 with two skipped
  (70.27% statements, 64.10% branches, 74.78% functions, 71.49% lines).
  Lint has 752 warnings, down from 753; the removed warning is the upstream
  DuplicatesTable accessibility diagnostic, and Oxlint rewords an existing IP
  utility diagnostic. Services and coverage each add two occurrences of
  existing warning classes; all other warning counts/classes are unchanged.
  Logs use `.tmp/github-ci-<job>-20260923.log`; the runner exits zero.
  Validation results are recorded in `.tmp/github-ci-warning-reference.md`.
  Docker integration, E2E and image builds are omitted at the user's request;
  live-provider manual smoke tests and database upgrades are not exercised.

- Upstream `main` at `7ad41635` (Tracearr 2.4.1) was merged into `develop`
  on September 20, 2026 without textual conflicts. It adds state-aware iOS
  widget wake pushes and their distributed rate limiting, restores Seerr
  requests to landed status when approved media is available, updates map
  basemap styling, Helm metadata, shared release/version constants, and the
  2.4.1 release notes. The merge retains the Dispatcharr-only server type
  color and cache keys, leader-gated Dispatcharr realtime lifecycle and
  fork-migration wiring in startup, the request-service exclusion of
  Dispatcharr from Seerr/library behavior, uncropped Dashboard artwork, and
  the PR-only CI policy. Upstream migrations are unchanged and the separate
  Dispatcharr migration ledger is untouched.
  Full non-Docker CI passed with Node 24 / pnpm 12.3.4, `HUSKY=0`, and a 4 GB
  Node heap after moving the local Turbo cache aside and performing a frozen
  install: lint (753 known warnings), typecheck, translations,
  unit/services/routes/auth/security, web, coverage, and build. Web passed
  1,728 tests; coverage passed 5,665 with two skipped (69.53% statements,
  63.41% branches, 74.51% functions, 70.70% lines). Docker integration,
  E2E, image builds, database-upgrade checks, and live-provider manual smoke
  tests were intentionally omitted at the user's request.

- Upstream `main` at `19db484d` (Tracearr 2.4.0) was merged into `develop`
  on September 18, 2026. Jellystat uploads are spooled to disk rather than
  carried in Redis, and JSONL imports retain only consumed tables. Imported
  history keeps existing provider IDs when matched media lacks them. Shared
  playback-decision/trust helpers, server-statistics access checks, ISO user
  dates, mobile push/widget updates, map framing and job-progress fixes,
  automation version requirements, translations and release notes are retained.
  Conflicts preserve Dispatcharr channel/programme and Catch-up presentation,
  Live TV engagement-badge exclusion and fixed History column widths while
  adopting upstream's unknown-position behavior (no percentage/badge for null
  progress; measured zero remains 0%). History tests cover both overlays.
  Dashboard changes only relocate playback-decision imports; uncropped artwork,
  transparent slots, fixed Play/Pause controls and cache markers are intact.
  Dispatcharr auth/realtime/lifecycle, two-channel version API and fork CI/release
  policy remain unchanged. Upstream migration history is unchanged and identical
  to source; Dispatcharr migrations remain in their separate ledger.
  Full non-Docker CI passed with Node 24 / pnpm 12.3.4, `HUSKY=0` and a
  4 GB heap after clearing Turbo: frozen install, lint, typecheck, translations,
  unit/services/routes/auth/security, web, coverage and build. The first lint
  caught an unused conflict-resolution variable; the complete lint rerun passed.
  Server groups plus web passed 8,807 tests with two skipped; shared passed 374.
  Coverage passed 5,652 with two skipped (69.50% statements, 63.37% branches,
  74.45% functions, 70.67% lines). Lint decreased from 754 to 753 warnings
  because upstream map framing removes a non-null assertion. Other job warning
  counts and normalized classes are unchanged. Automated Dispatcharr regressions
  passed. Logs use `.tmp/github-ci-<job>-20260918-19db.log`, with `lint-final`
  for the successful lint rerun; details are in the local warning reference.
  Docker integration, E2E and image builds are omitted at the user's request;
  real-provider manual smoke checks are not covered by this local run.


- Upstream `main` at `b415b44e` was merged into `develop` on September 17,
  2026. It adds Plex GUID library identity, imported-history linking and manual
  duplicate cleanup, Jellystat JSONL/episode import improvements, tracking-time
  cutoffs and runtime bounds, container-identity unlinking, and hidden progress
  bars for sessions without a known duration. Migration `0106_smart_queen_noir`
  is retained unchanged in the upstream ledger; the Dispatcharr ledger remains
  separate. Server-route and library-sync conflicts combine upstream linking
  hooks with Dispatcharr auth and library-capability guards; test mocks retain
  both behaviors without duplicate SSE mocks. Duplicate cleanup explicitly
  skips Dispatcharr, whose session keys have no supported history-import
  format; a mixed-provider regression covers that boundary. Plex linking stays
  Plex-only. Dispatcharr realtime/lifecycle, uncropped Dashboard artwork and
  cache markers, two-channel version API and fork CI/release policy remain
  intact. The upstream 2.4.0 release-note source and privacy policy are retained.
  Full non-Docker CI passed with Node 24 / pnpm 12.3.4, `HUSKY=0` and a
  4 GB Node heap after clearing Turbo: frozen install, lint, typecheck,
  translations, unit/services/routes/auth/security, web, coverage and build.
  Initial typecheck and services failures exposed the cleanup provider boundary
  and queue mock mismatch above; all affected full jobs passed after repair.
  Server groups plus web passed 8,775 tests with two skipped; shared passed 361.
  Coverage passed 5,630 with two skipped (69.28% statements, 63.19% branches,
  74.25% functions, 70.43% lines). Lint decreased from 755 to 754 warnings;
  services/coverage each add three occurrences of existing warning classes.
  Logs use `.tmp/github-ci-<job>-20260917-b415.log`; successful reruns are
  `services-final`, `lint-recheck` and `typecheck-recheck`. See the local warning
  reference for details. Docker integration, E2E and image builds were omitted
  at the user's request; migration execution, database upgrade paths and
  live-provider manual smoke checks remain unverified.


- Upstream `main` at `89202893` was merged into `develop` on September 17,
  2026. Resolution classification now prioritizes pixels, with separate 8K,
  1440p and 480p library buckets, shared display casing and translated playback
  labels. Migration `0105_breezy_wind_dancer` is unchanged in the upstream
  ledger; aggregate schema version 16 adds the corresponding snapshot columns.
  The Dispatcharr migration ledger remains separate. The library-sync import
  conflict retains `supportsMediaLibrary()` and its Dispatcharr exclusion;
  the concurrent-chart conflict combines upstream translations with the fork's
  existing timestamp fallback. Dispatcharr session/catch-up presentation,
  History column widths, permanent uncropped artwork and both cache markers
  remain intact. Dockerfiles retain fork metadata and fork-migration copies
  while adopting upstream's npm installation of pnpm. Fork PR-only CI and
  manual-only releases are unchanged. Upstream privacy-policy updates are
  retained.
  Full non-Docker CI passed on its first run with Node 24 / pnpm 12.3.4,
  `HUSKY=0` and a 4 GB Node heap after clearing Turbo: frozen install, lint,
  typecheck, translations, unit/services/routes/auth/security, web, coverage
  and build. Server groups plus web passed 8,605 tests with two skipped;
  shared passed another 360. Coverage passed 5,468 with two skipped
  (66.85% statements, 61.01% branches, 72.83% functions, 67.93% lines).
  Lint retains 755 warnings; all jobs retain September 15 warning counts and
  normalized message classes. Automated Dispatcharr auth/settings, lifecycle,
  images and termination coverage passed. Details are recorded in
  `.tmp/github-ci-warning-reference.md`; logs use
  `.tmp/github-ci-<job>-20260917-8920.log`. Docker integration,
  E2E and image builds are omitted at the user's request, so migration execution
  and database upgrade paths are not validated by this run. Live-provider
  Dispatcharr manual smoke checks are not covered by this local run.

- Upstream `main` at `452cef79` (Tracearr 2.3.0) was merged into `develop`
  on September 15, 2026. It adds bundled release notes, the owner's What's New
  dialog, reopening notes from the sidebar, and upgrade warnings downloaded
  from release assets. Shared semantic-version helpers replace the old queue
  implementation; fork `vX.Y.Z-rN` comparison remains separate.
  The version API retains `fork`, `upstream`, and `recommended`; both latest
  payloads now include `upgradeWarnings`. Fork warnings are bounded by the
  target fork's upstream base, so a newer upstream release does not put its
  warnings on an older fork update. Old cached releases default to an empty
  warning list, and the route removes warnings for already-installed versions.
  What's New reads the installed upstream version and `upstream.latest`;
  fork update badges, image repository, release URLs, cooldown, and fresh
  startup-job IDs remain intact. Crowdin changes retain intentional fork keys.
  The manual release workflow now validates and renders bundled release notes
  and attaches `release-notes.json`; it remains manual-only with the Helm push
  job disabled. PR CI structure and toolchain are unchanged. Upstream migrations,
  the separate Dispatcharr migration ledger, auth/realtime/session behavior,
  and permanent uncropped artwork/cache markers are unchanged.
  Full non-Docker CI passed on its first run with Node 24 / pnpm 12.3.4,
  `HUSKY=0`, and a 4 GB Node heap after clearing Turbo: frozen install,
  lint, typecheck, translations, unit/services/routes/auth/security, web,
  coverage and build. Server groups plus web passed 8,603 tests with two
  skipped; the separate shared suite passed 360. Coverage passed 5,463 with
  two skipped (66.86% statements, 61.01% branches, 72.90% functions,
  67.95% lines). The release-note renderer also passed for `v2.3.0`.
  Lint has 755 warnings; all jobs retain September 14 warning counts/classes.
  Logs use `.tmp/github-ci-<job>-20260915-452c.log`; the overall runner exits
  zero. Validation details are in `.tmp/github-ci-warning-reference.md`.
  Docker integration and E2E are omitted at the user's request; Docker image
  builds and live-provider manual smoke checks are not covered by this run.

- Upstream `main` at `9d2e17ab` was merged into `develop` on September 14,
  2026. Jellyfin/Emby API keys can now be edited, and Plex/Jellyfin/Emby URL
  or key changes must reach the saved server identity. Dispatcharr does not
  expose `getServerIdentity`, so its URL and credential edits retain the
  existing admin-access verification without the unsupported identity check.
  The generic `apiKey` field is rejected for Dispatcharr; its token and complete
  username/password modes remain separate in the schema, route, hooks and UI.
  All connector changes still reconcile on the Redis leader. Invalid
  Jellyfin/Emby keys return HTTP 400 rather than 401 in both connection routes
  and the fork's shared access helper, preserving the logged-in browser session.
  Crowdin locale order and the removal of redundant `en-US` are retained,
  applying only the intentional English fork key delta to upstream locales.
  Upstream removes translation `composite` mode to prevent stale declarations.
  The new form's missing `servers.apiKeyKeepCurrent` source string is supplied
  with empty non-English placeholders, restoring typed translation coverage.
  Requests navigation and dependency updates are retained; migrations,
  Dispatcharr lifecycle, uncropped artwork and fork CI/release policy are unchanged.
  Full non-Docker CI passed with Node 24 / pnpm 12.3.4 and a 4 GB Node heap:
  frozen install, lint, typecheck, translations, unit/services/routes/auth/
  security, web, coverage and build. Server groups plus web passed 8,599 tests
  with two skipped; coverage passed 5,491 with two skipped (66.87% statements,
  61.05% branches, 72.88% functions, 67.95% lines). Lint remains at 755 warnings;
  timestamp/PID-normalized warning classes match September 13 for every job.
  Initial lint/typecheck/routes failures exposed a duplicated test import and
  the missing translation above; all affected full jobs passed after repair.
  Logs use `.tmp/github-ci-<job>-20260914-9d2e.log`, with final dependency,
  lint/typecheck/translations/routes logs using `-final-` before the date.
  Docker integration and E2E were omitted at the user's request. Docker image
  builds and live-provider manual smoke checks were not performed; automated
  Dispatcharr auth/settings, lifecycle, images and termination coverage passed.

- Upstream `main` at `fc7a0603` was merged into `develop` on September 13,
  2026. This adds request analytics and requested-season watched lenses,
  newsletter recipient management, richer user merges and dismissed suggestions,
  and scheduled library-server user refresh. Migration `0104_numerous_miek`
  remains unchanged in the upstream ledger; the Dispatcharr ledger is separate.
  Auth conflicts adopt upstream cookie-based Jellyfin/Emby connection responses
  (`{ serverId }`) without issuing owner tokens. The retired token-in-query
  `/servers/:id/image/*` route stays removed; the shared image proxy, uncropped
  Dashboard artwork and both cache markers remain intact. Dispatcharr add/edit,
  credentials, leader-owned realtime, library and Seerr exclusions are preserved.
  Locale reconciliation uses upstream values and only the fork-owned English
  key delta, avoiding restoration of obsolete localized keys. The obsolete
  `_template` directory is removed as upstream now relies on Crowdin.
  Full non-Docker CI passed with Node 24 / pnpm 12.3.4: frozen install,
  lint, typecheck, translations, unit/services/routes/auth/security, web,
  coverage and build. Server groups plus web passed 8,592 tests with two
  skipped; coverage passed 5,485 with two skipped (66.87% statements,
  61.05% branches, 72.87% functions, 67.95% lines). Lint has 755 warnings,
  down from 766; runtime warnings remain in existing message classes.
  Logs use `.tmp/github-ci-<job>-20260913-fc7a.log`; the final locale check
  uses `translations-final`. Docker integration and E2E were omitted at the
  user's request. Docker builds and live-provider manual smoke checks were
  not performed.

- Upstream `main` at `03f3248a` was merged into `develop` on September 11,
  2026. This adds Seerr request tracking, per-server linking, media/user request
  panels, Plex genre refresh, Jellyfin 12 collection-aware library listings,
  removal confirmation, and the showcase capture tools. Upstream migration
  `0103_luxuriant_wolfpack` remains unchanged in the upstream ledger; the
  Dispatcharr overlay remains separate. Media-detail conflict resolution keeps
  `mediaLibraryServerIds` for every query, including the new requests query.
  Seerr server lookups and Connections exclude Dispatcharr, which has no media
  catalog or Seerr integration; Dispatcharr remains available for sessions,
  history, auth edits, and realtime. Focused regression tests cover the Seerr
  eligibility boundary and mixed-server media query scope. Ukrainian locales
  retain upstream translations and fork-owned keys. The showcase active-session
  fixture supplies the fork's `progressUpdatedAt` from its sampled `lastSeenAt`.
  Dashboard artwork/cache markers, Dispatcharr leader ownership, library-sync
  exclusions, and fork distribution policies remain intact. E2E dependency
  builds now include emails; `AGENTS.md` mirrors that upstream CI correction.
  Full non-Docker CI passed with Node 24 / pnpm 12.3.4: frozen install,
  lint, typecheck, translations, unit/services/routes/auth/security, web,
  coverage, and build. Server groups plus web passed 8,549 tests with two
  skipped; emails passed 49. Coverage passed 5,460 with two skipped
  (66.86% statements, 61.10% branches, 73.02% functions, 67.95% lines).
  Lint has 766 warnings (one above the previous merge); runtime diagnostics
  remain within existing message classes. Typecheck passed after supplying
  the missing showcase progress timestamp. Logs use
  `.tmp/github-ci-<job>-20260911-03f3.log`, with successful final lint and
  typecheck logs using `-final-` before the date. Docker integration and E2E are
  explicitly omitted at the user's request. Live-provider manual smoke checks
  and Docker image builds are not covered by this local run.

- Upstream `main` at `32c9d378` was merged into `develop` on September 10,
  2026 (merge commit `f97efbcb`). This adds newsletters/email destinations, the emails workspace package,
  split settings components, public Jellyfin/Emby addresses, Emby connection
  diagnostics, library-name sanitization, and resilient Tautulli page imports.
  Upstream migrations `0097`–`0102` remain unchanged in the upstream ledger;
  Dispatcharr migrations remain separate and are still copied into both images.
  Conflicts were reconciled by porting Dispatcharr creation, auth edits,
  anonymous filtering, and Metrics setup onto the new settings components and
  combining public URL updates with the fork's server-access validation.
  Localized JSON was merged by key, retaining fork labels and upstream values.
  Dashboard uncropped artwork, image-cache markers, leader-owned realtime, and
  Dispatcharr library exclusions remain intact. CI remains PR-only with no
  integration matrix, and release remains manual with the Helm push job disabled.
  Build shared, emails, and test-utils before server validation; local command
  instructions were updated. Full non-Docker CI passed with Node 24 and
  pnpm 12.3.4: frozen install, lint, typecheck, translations, all five server
  groups, web, coverage, and build. Server groups plus web passed 8,359 tests
  with two skipped; emails passed another 49. Coverage passed 5,365 tests with
  two skipped (66.62% statements, 60.83% branches, 72.91% functions, 67.69% lines).
  Lint has 765 warnings (up from 754); new upstream settings/newsletter
  diagnostics and existing warning classes are recorded in the warning reference.
  Local stale incremental translation declarations required forced TypeScript
  regeneration and replacement of the Turbo build artifact before typecheck
  passed. Logs use `.tmp/github-ci-<job>-20260910-32c9.log`; final lint and
  typecheck logs include `-final-` before the date.
  Docker integration, E2E, and Docker builds are omitted at the user's request.
  Live-provider Dispatcharr manual smoke checks were not performed; automated
  add/edit, auth, realtime/lifecycle, image and termination coverage passed.

- Upstream `main` at `28b8c344` was merged into `develop` on September 10,
  2026 without textual conflicts. The watched-media API now scopes all results
  by `user_id`, removes `window` and `watched_state_user`, includes episode
  numbering scoped by server, and pages a bounded Redis-cached candidate list.
  React, MapLibre, undici, Expo server SDK, jsdom, and image digests were updated.
  The toolchain is now Node 24 / pnpm 12.3.4, as selected by CI through the root
  `packageManager`; current local validation commands in `AGENTS.md` and
  `MERGE_INSTRUCTION.md` were updated accordingly. No migrations changed.
  Dispatcharr API types, library exclusions, and fork distribution policies
  remain intact. Docker integration and E2E are omitted at the user's request.
  Full non-Docker CI passed: install, lint, typecheck, translations, all five
  server groups, web, coverage, and build. The group/web jobs passed 7,687 tests
  with two skipped; coverage passed 5,068 with two skipped (65.34% statements,
  59.87% branches, 72.44% functions, 66.39% lines). Lint reported 756 warnings
  before rebuilding shared and 754 afterwards (two new upstream non-null
  assertions); other warning counts match September 9. Logs use
  `.tmp/github-ci-<job>-20260910.log`, with the final lint result in
  `.tmp/github-ci-lint-after-build-20260910.log`. Live Dispatcharr manual smoke
  checks and Docker image builds were not performed.

- Upstream `main` at `877c7f8a` was merged into `develop` on September 9,
  2026. The merge adds the public API v2 watched-media endpoint, two-part
  server-version normalization, shared table spacing improvements, Helm and
  Compose port configuration fixes, dependency updates, and Crowdin translations.
  Locale conflicts were reconciled by key, retaining fork-only labels while
  accepting updated upstream translations. The Snyk modify/delete conflict
  retains the fork's removal; PR-only CI, removed Renovate/Stale workflows, and manual-only
  releases with the Helm push job disabled remain intact. No migrations changed.
  Dispatcharr library-sync exclusions and API server types remain intact, and
  History retains its fixed column widths and mobile minimum table width.
  Full non-Docker CI passed with Node 24 and pnpm 11.11.0: lint (752 warnings,
  unchanged), typecheck, translations, unit/services/routes/auth/security,
  web, coverage, and build. The individual test jobs passed 7,677 tests with
  two skipped; the separate coverage run passed 5,063 tests with two skipped
  (65.46% statements, 59.93% branches, 72.65% functions, 66.50% lines).
  No live Dispatcharr instance was exercised in this local validation.
  Docker-backed integration and E2E validation are explicitly omitted at the
  user's request for this merge.

- Upstream `main` at `5c7912a1` was merged into `develop` on September 3,
  2026 (merge commit `a20477e3`). The merge retains upstream migrations
  `0095` and `0096` in the upstream ledger while preserving the separate
  Dispatcharr fork-migration ledger. It also carries upstream's TypeScript 7 /
  Oxlint transition, `session.first_seen` automation trigger, map and browser
  recovery improvements, user-merge hardening, dependency updates, and Crowdin
  translations. Dispatcharr realtime processing remains leader-gated, its
  polling/library exclusions remain in place, and the progress hook keeps its
  server timestamp anchoring while using the upstream fallback anchor for
  sessions that do not provide one.

- Upstream `main` at `7066c7a9` (Tracearr `v2.2.2`) was merged into
  `develop` on August 28, 2026 (merge commit `f9552a54`). The web automation
  builder now falls back to an RFC 4122 v4 UUID generated with
  `crypto.getRandomValues()` when a plain-HTTP LAN origin lacks
  `crypto.randomUUID`; the reducer regression coverage came with it. The
  supervised Docker image already contained the upstream basemap update, and
  the Helm chart version was advanced to 2.2.2. No migrations or
  Dispatcharr-specific control paths changed. Fork CI remains PR-only,
  Renovate/Stale workflows remain removed, and release automation remains manual-only with
  the Helm-chart push job disabled.

- Upstream `main` at `64401f0c` (Tracearr `v2.2.0`) was merged into
  `feature/prepare-for-2.2.0` on August 27, 2026. The built-in MapLibre/PMTiles
  map, richer media-added and media-upgraded notifications, Fastify 5.12.1,
  translation refresh, and release/Helm maintenance were retained. The merge
  added no upstream migrations. Translation conflicts were resolved with the
  refreshed upstream locales as the baseline and the fork's channel-count,
  VOD/TV dashboard, no-library, and upstream-version keys restored as English
  fallbacks in every locale. Dispatcharr remains excluded from media-library
  synchronization while retaining session, history, realtime, resource, and
  dashboard support; the fork's PR-only CI and manual-only release policy also
  remain intact. The upstream Helm-chart push job was subsequently disabled in
  the fork so it cannot use a release PAT to write directly to `main`.

- Upstream `main` at `6fc80e54` was merged into `feature/prepare-for-2.2.0`
  on August 20, 2026. The upstream `0089_zippy_frank_castle` migration,
  user identity rollups, server-list filtering, dashboard/navigation refresh,
  dependency/toolchain updates, and translation refresh were retained.
  Dispatcharr remains present in shared server contracts and settings; its
  fork migrations remain in the separate `fork-migrations` ledger. The History
  table now uses upstream's data-table structure while preserving Dispatcharr
  Live TV labels and the catch-up indicator. A post-`develop` shared-session
  mapper refactor had dropped Catch-up classification between `ProcessedSession`,
  active/pending cache entries, and session persistence; the fork restores
  `dispatcharrPlaybackKind` and active-card EPG fields across those boundaries.

- Upstream `main` at `bf662a89` was merged into `feature/prepare-for-2.2.0`
  on August 18, 2026. The upstream Plex re-authentication/token-reconciliation
  flow, dependency updates, Docker image refreshes, and translation fallbacks
  were retained. The `sseManager` conflict preserves the fork's leader-owned
  Dispatcharr-aware configuration comparison (type, name, normalized URL,
  token, and anonymous-stream setting), so it still replaces stale connectors
  after edits. GitHub Actions retain fork policy: CI is PR-only,
  Renovate/Stale workflows are removed, release is manual-only, and the integration matrix remains a
  manual validation path; upstream action/image pin updates were accepted.

- Upstream `main` at `da2828d1` was merged into `feature/prepare-for-2.2.0`
  on August 17, 2026. Upstream migration `0088`, the destinations-based
  notification system, and the rule lifecycle changes were retained.
  Dispatcharr continues to be included in the shared server and rule types;
  its WebSocket processor remains leader-lease owned, and authoritative stops
  retain the exact active-session ID through cache and notification handling.
  Upstream removed the mobile application, so the former mobile Dispatcharr
  presentation overlay was removed with it.

- Upstream `main` at `22199d26` (Tracearr `v2.1.0-beta.8`) was merged into
  `feature/prepare-for-2.1.0` on Friday, August 14, 2026 (merge commit
  `7b7e79e7`). Upstream security hardening, queue/Redis cleanup, media-detail
  replacement history, and migrations `0086`–`0087` were retained. Conflicts
  in the session cache and image proxy were reconciled: Redis active sessions
  still hydrate date fields for Dispatcharr lifecycle operations, while all
  image requests now receive upstream origin/SSRF validation; Dispatcharr
  retains normalized image paths, no added channel-logo headers, and
  `fit: inside` resizing.
- The upstream locale refresh omitted keys used by the fork's VOD/TV dashboard
  and update-status UI. The translation checker was run with `--fix`, adding
  the English fallback values to all locale files, after which the full
  translation check passed.

- Upstream `main` at `73e00663` (Tracearr `v2.1.0-beta.7`) was merged into
  `feature/prepare-for-2.1.0` on Tuesday, August 11, 2026. The upstream
  server-identity backfill, media-server deep links, login-role hardening,
  and scoped server listing were retained. Dispatcharr remains a first-class
  server type: its credentials/settings are returned only through the
  Dispatcharr-aware route formatting, it participates in identity backfill,
  and library sync stays guarded by `supportsMediaLibrary()`.
- Upstream Crowdin locale updates and package/workspace changes were retained.
  Future locale updates should continue to use upstream as the baseline;
  Dispatcharr UI labels are implemented in the server settings components and
  must be smoke-tested after translation changes.

- Upstream `main` at `36d82db5` was merged into
  `feature/prepare-for-2.1.0` on Monday, August 10, 2026 (merge commit
  `a1595115`). The upstream live-statistics time-window implementation was
  retained across server, mobile, shared contracts, and web charts.
- The temporary fork-only Highcharts hidden-series lifecycle workaround was
  removed as required: upstream now owns the chart update lifecycle. Its
  time-window model also supersedes the fork's 21-point endpoint correction;
  `SERVER_STATS_CONFIG` now uses the upstream time-bound retention settings.
- Dispatcharr server-resource samples continue to use the same generic
  `ServerResourceDataPoint` path, so no Dispatcharr-specific chart control
  flow was retained.

General merge rules:

- Prefer upstream as the baseline for auth hardening, security fixes, dependency/toolchain updates, generic SSE robustness, and identity/user model changes.
- Prefer the fork for Dispatcharr-specific capabilities, but port them onto the upstream structure instead of keeping older fork control flow wholesale.
- Do not resolve high-risk conflicts by taking the entire fork file or entire upstream file in:
  - shared server schemas/types
  - `apps/server/src/routes/servers.ts`
  - `apps/server/src/services/sseManager.ts`
  - `apps/server/src/jobs/poller/processor.ts`
  - Dispatcharr web/mobile settings and status UI
- Reconcile schema intent first, then regenerate migrations and lockfile artifacts afterwards.
- If a commit is labeled as lint/typecheck cleanup, still inspect it for hidden behavioral overlap before replaying it after a merge. Some recent CI-cleanup commits also touched active Dispatcharr integration points.

High-conflict areas to review manually:

- `apps/server/src/services/imageProxy.ts`, `imageCacheMigration.ts`, startup
  wiring in `apps/server/src/index.ts`, and web `NowPlayingCard.tsx`: preserve
  full poster images for all providers, the shared cache, the one-time cleanup
  marker, and the browser refresh marker. Do not restore upstream poster
  `cover` resizing or restore a fixed poster-shaped visual wrapper. Preserve the
  transparent artwork container for real images and the `bg-muted` missing-image
  placeholder, inner aspect-ratio-bound effects, and unclipped fixed-size
  Play/Pause control. Keep the existing
  image-proxy, cache-migration, and NowPlayingCard regression tests. An upstream
  replacement is acceptable only if it preserves this behavior end to end.
- Shared server type definitions and schemas.
- Drizzle migrations and `servers` table shape.
- `apps/server/src/routes/servers.ts`.
- `apps/server/src/services/mediaServer/index.ts` and media server generic types.
- `apps/server/src/services/sseManager.ts`.
- `apps/server/src/jobs/poller/processor.ts`, `stateTracker.ts`, and poller types.
- `apps/server/src/services/imageProxy.ts`, `sync.ts`, and `termination.ts`.
- Public API current-session formatting and OpenAPI schema.
- Web `ServerSettings`, Now Playing/history components, and API hooks.
- Mobile server metadata and Live TV display.

Current upstream merge notes:

- Upstream `main` at `2483fe68` (Tracearr `v2.1.0-beta.5`) was merged into
  `feature/prepare-for-2.1.0` on Monday, August 10, 2026 (merge commit
  `bf28c7df`). The upstream `0085_far_captain_universe` migration and
  `library_items(server_id, thumb_path)` index were retained, along with the
  short-lived image-proxy server-row cache. The Dispatcharr image overlay was
  verified after the automatic merge: absolute paths remain normalized to the
  configured server origin, channel-logo proxy requests use no added headers,
  and Dispatcharr images retain `fit: inside`.

- Upstream `main` at `d058577d` (Tracearr `v2.1.0-beta.4`) was merged into
  `feature/prepare-for-2.1.0` on Sunday, August 9, 2026 (merge commit
  `e3b84559`). The upstream migration lock, TimescaleDB drift/degradation
  checks, PostgreSQL 18 test volume layout, server-side image resizing,
  live-resource stats, and playback-reporting import work were retained.
  The guarded migration runner now applies the upstream history and the
  Dispatcharr fork overlay under the same advisory lock while retaining their
  separate ledgers and the legacy-ledger repair. Dispatcharr-specific image
  normalization and header-free channel-logo requests remain intact before
  the upstream resize/fallback candidates are built.

- Upstream `main` at `55af7da5` (Tracearr `v2.0.1`) was merged into
  `feature/better-live-tv-for-jellyfin-and-emby` on Thursday, August 7, 2026
  (merge commit `a28c0103`). The upstream full-scan and snapshot aggregation
  rewrite was retained. `LibrarySyncService.syncServer()` keeps the fork's
  `supportsMediaLibrary()` guard, so Dispatcharr remains excluded from library
  catalog work while retaining session/history and realtime support.
- Jellyfin/Emby SSE retains upstream's bounded event-burst debounce, plugin
  diagnostics, leader-only connection refresh, and library-event sync. The
  fork additionally carries immediate terminal-event polling; Dispatcharr
  continues to use its separate authenticated WebSocket snapshot processor.
- Session producers are leader-lease gated: the Redis lease holder runs the
  poller, Jellyfin/Emby SSE processor, plugin checker, and Dispatcharr
  realtime snapshot processor. On lease loss or shutdown they all stop before
  the lease is released, preventing duplicate polling or realtime consumers
  during failover.

- Upstream `main` at `c600f88f` was merged into `feature/version-2.0-preparation` on Wednesday, August 5, 2026 (merge commit `6a284d7a`). The merge retains the Dispatcharr library-capability guard: Dispatcharr remains excluded from library-sync scheduling and media catalog work while receiving session/history support.
- Upstream's Timescale maintenance, session-identity backfill, library-sync queue, import transaction, supervised Docker, and translation changes were retained. The database-client test conflict was resolved by retaining both the fork migration-ledger coverage and upstream raw-client error-listener coverage; the Dutch settings translation retains Dispatcharr configuration/realtime and fork-version keys alongside upstream localization updates.

- Upstream `main` at `367f6c69` has been merged into `feature/version-2.0-preparation` in the current working tree on Tuesday, August 4, 2026 (merge commit `0f7e1597`, followed by Dispatcharr reconciliation `368c460f`).
- The merge ports the Dispatcharr overlay onto Tracearr 2.0: the new media/version schema, public API v2, mobile navigation and SSE plugin recovery behavior are retained alongside Dispatcharr auth, polling/realtime snapshots, shared history-confirmation semantics, catch-up metadata, and image handling.
- Upstream migration history is now aligned through `0082_backfill_last_activity.sql`; the Dispatcharr overlay remains in its separate fork ledger.
- Migration `0063_long_maria_hill.sql` must keep upstream's login-username collision auto-rename block before creating `users_login_username_unique`; without it, `loginUsernameCollision.integration.test.ts` fails.
- Dispatcharr migrations now live in the separate fork overlay, leaving `apps/server/src/db/migrations/` aligned to upstream through `0066`.
- Local CI-equivalent validation for that merge used Node 24 and pnpm 11.11.0;
  use the current toolchain in `AGENTS.md` for subsequent validation.

### Migration History Policy

- Drizzle compares the latest `created_at` only within one ledger. The upstream and fork ledgers are intentionally separate so an original Tracearr database with newer upstream migrations still receives all missing Dispatcharr migrations.
- The pre-ledger Dispatcharr `0069_steady_squadron_supreme` entry remains a special upgrade case: before upstream migration, remove only its known hash/timestamp pair when `public.media` is missing. Do not generalize this to deleting arbitrary ledger rows.
- Keep upstream migration files and journal entries immutable and merge them from source as-is. Create fork schema changes only with `pnpm --filter @tracearr/server db:fork:generate -- <name>`; it creates a new overlay SQL file and monotonic journal entry.
- `db:generate` and `db:push` are deliberately disabled in this fork because the combined runtime schema would otherwise emit Dispatcharr DDL into the upstream history.
- Before releasing a migration-affecting merge, test a fresh database, an upgrade from the latest upstream release, and an upgrade from the prior fork release. Confirm `servers` rows survive, the fork ledger is populated, and all Dispatcharr columns exist.

Recommended merge workflow:

```bash
git fetch /tmp/Tracearr main:refs/remotes/source-tmp/main
git checkout develop
git checkout -b merge/upstream-main-2026-07-18
git merge source-tmp/main
pnpm install
pnpm test:unit
pnpm test:services
pnpm test:routes
pnpm test:security
```

For this environment, if global `pnpm` or Node is unavailable, use:

```bash
npx --yes -p node@24 -p pnpm@12.3.4 pnpm test:unit
```

## Minimum Dispatcharr Smoke Test After Merge

After an upstream merge that touched any server, auth, polling, realtime, or UI flow, do at least this minimum manual verification for Dispatcharr:

1. Add a new Dispatcharr server with token auth and verify it saves successfully.
2. Add or edit a Dispatcharr server with username/password auth and verify the server can switch into realtime-capable mode.
3. Open the server settings UI and confirm Dispatcharr-specific controls are still present:
   - auth mode handling
   - anonymous-stream filtering
   - shared global history-confirmation behavior
4. Verify a Dispatcharr Live TV session appears in active sessions.
5. Verify Dispatcharr VOD and catch-up use the shared history-confirmation lifecycle.
6. Confirm Dispatcharr channel/logo or image URLs still render through the current frontend/mobile image flow.
7. Confirm terminating a Dispatcharr session still works.
