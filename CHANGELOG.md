# Changelog

All notable changes to this mod are written here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.11.2] - 2026-11-30

### Added
- In the bottom position a thin orange line (`─`) is drawn on top of the strip, as wide as the row, to set the band
  apart from the conversation above it. It takes one row of the room the row has: the strip keeps its 8 rows and
  gives up one only where the row is shorter.

## [1.11.1] - 2026-11-30

### Fixed
- The strip fills the width of the window however wide it is: the columns no longer have a most width, the width left
  over is shared evenly among them and the bars grow with it. Before, in a wide window it stopped at 179 columns and
  left the rest empty.

## [1.11.0] - 2026-11-30

### Changed
- The tools are condensed: the radial chart is now a stacked bar, one run for each tool in its own colour and as long
  as its share of the calls, the busiest first. In the right band it lies across the band, in `▬`; in the bottom band
  it stands up, in `▌` cells (a half cell wide), under a blank row that sets it apart from the `tools N calls` header.
- Each tool in the list has only a dot in its colour and its name, cut at 5 letters, and the list goes in two columns
  where they fit, in one where they do not. Names that would be cut to the same are shortened to tell them apart: the
  words they share shrink to their initial (`mem_context` and `mem_current` read `m_con` and `m_cur`).
- In the bottom band the number of calls of each tool stands at the left of the bar, in the tool's colour, level with
  its run; the right band keeps the calls in the list.
- The tools block of the bottom band is narrower (16 to 26 columns instead of 34 to 56), so more groups fit: every
  group is drawn from 131 columns instead of 149, and the tools take two rows less.

## [1.10.0] - 2026-11-27

### Changed
- In the strip GentleAI and Project share one column, GentleAI above and Project below, each under its own rule, in
  the width Project had; what does not fit is cut where the column ends.
- The tools are drawn as a radial chart instead of the braille bar chart: one ring cut in slices,
  each tool a slice as wide as its share of the calls, the busiest first, in its own colour; the list wears the same colours. The list stands beside the chart in both bands, the chart smaller in the right band, where it is narrow. The header no longer says `last 10 min`. In the bottom band, with room and more tools than rows, the list
  goes in two columns.
- In the right band, from 32 columns, System draws its resources two to a row, as the strip does; the network keeps
  its rows.
- In the strip Claude draws its tools to the right of its bars as the stacked band does (header, chart, list), and
  System draws its bars in one column with the containers to their right, a third narrower than before, and the
  width it gave up goes to the tools.

## [1.9.0] - 2026-11-27

### Added
- `/band position right|bottom` chooses where the band sits, whatever the window size, and remembers it: on the right
  (the docked pane, as before) or at the bottom (the strip as the row above the prompt, even in a fullscreen window
  wide enough to dock). A window that cannot dock a pane still shows the strip on `right`.
- At the bottom, collapsing the row with the engine's `[-]` raises a toast that says how to expand it again
  (ctrl+x ctrl+a), since a collapsed row draws nothing.
- The strip draws the version of the mod as the last row of the Time column.

### Changed
- In the strip the outlook is always one row: where `UV` does not fit it is left out instead of taking a row of its
  own, and the clock gets that row.

## [1.8.1] - 2026-11-23

### Fixed
- The GentleAI group follows ODD: the `Tasks` row counts the rows of a task table (done with a commit hash or a
  merge), and the `Step` row reads `ODD · explore`, `implement` or `close` instead of staying empty.

## [1.8.0] - 2026-11-20

### Added
- A **Docker** group after System, drawn only where docker is available: the count, and per container its name over its
  CPU bar (and a GPU bar for one that has a GPU), a blank row between containers and, with several networks, a faint
  blue rule that names each network.

### Changed
- The turn time (`turn 0:42`), the repository state (`3 changed · ↑2`) and the container count (`3 running`) are at the
  right edge of the band.
- The tools (chart, list and bars) take the green of the CPU bar instead of violet, and so do the GentleAI tasks.
- Every bar (context, plan windows, resources, network, tools, tasks) is drawn with `▬` over a thin `─` track, ending in
  a half step `╸`. The autocompact reserve of the context bar is a grey `▬` too, no longer a hatched block.

## [1.7.1] - 2026-11-20

### Changed
- In the GentleAI group, `Now` shows `-` instead of `idle` when nothing is running, and `Step` shows its empty pips and a
  `-` when there is no step yet, and `Tasks` shows `-/-` when there is no checklist or all of it is done.

## [1.7.0] - 2026-11-20

### Added
- A **GentleAI** group after Claude, drawn only where that harness is installed: the step of its workflow (`●●●●●●○○ 6/8
  apply`), what is running now (read whole, over as many rows as it needs), and the tasks of the project's feature
  document as a thin bar.
- A faint rule inside the Claude group between the cost, the tools and the turn.

### Changed
- The tools: a fine braille chart three rows tall across the whole width, between two blank rows (not drawn when no call fell in the last ten
  minutes), and under it a list like `htop`, one row per tool used with its name, a thin bar and its count; the
  running tool is marked `▸`.
- The cost reads `Cost $4.82  $3.04/h`, with the session's time under it as `Time 1h35m`.

## [1.6.0] - 2026-11-19

### Added
- A little something on a few days of the year.

## [1.5.1] - 2026-11-19

### Changed
- The strip no longer draws the `┃ time elapsed in the window` row under the plan bars.

## [1.5.0] - 2026-11-19

### Changed
- In a narrow band nothing disappears: the weather items, today's outlook, the cost, tools, turn and model rows and the
  branch and its state go on further rows where they do not fit on one, instead of being dropped or cut. The strip,
  where a column keeps its height, is unchanged.

## [1.4.0] - 2026-11-18

### Changed
- Every resource of the System group has an icon before its name: `▦` CPU, `▣` GPU, `▤` VRAM, `◈` NPU, `≡` RAM,
  `⇄` Swap, `◉` Disk, and the arrows `↓` Down and `↑` Up for the network.
- The timer row is centred and led by an hourglass: `⧗ Timer 29:13`.

## [1.3.1] - 2026-11-18

### Changed
- `/band demo` and the README screenshots show new example names for the containers and the branch.

## [1.3.0] - 2026-11-18

### Added
- The mod updates itself: at session start and every 6 hours it checks the repository for a newer version and
  installs it (`claude plugin update` for a marketplace install, `git pull --ff-only` for a clean working copy on
  `main`). Its version, or what to do to load the new one, is drawn right-aligned above `━━ Claude`.

## [1.2.3] - 2026-11-18

### Changed
- A group's name has a blank row above it and none below it; the orange rule above the credit has none around it.

## [1.2.2] - 2026-11-18

### Changed
- The Context label, its bar and the legend sit together again, with no blank rows between them.

### Removed
- The footnote that explained the pace tick, and the faint grey rule above it. The credit keeps its orange rule,
  with a blank row above and below it.

## [1.2.1] - 2026-11-18

### Changed
- A group's name now has a blank row below it as well as above it, so it sits apart from the group's content.
- In the Claude group a blank row sets the `Context` label, its bar and the legend apart.
- A blank row sits above and below the orange rule that closes the footnote, before the credit.

## [1.2.0] - 2026-11-18

### Added
- `/band demo` turns a demonstration on or off: the band draws every element with made-up readings that move, so all
  of it can be seen working on any machine. It lasts for the session and is never shared.

### Changed
- The footnote sits between a faint grey rule above it and an untitled orange rule below it, and the credit follows
  that rule at once.
- The oranges are darker: `#a05800` for the rules, the group names, the clock's frame and the email (was `#ff8c00`),
  `#744000` for the credit and the strip's bars (was `#b36200`).

## [1.1.2] - 2026-11-18

### Changed
- The credit is one centred row with no frame: `© 2026 a@webtory.es  GNU/GPL` (no name, no bar, the license short).
- The footnote that explains the pace tick is shorter: `┃ inside the fill: over pace; beyond it: under pace.`
- The rules inside a group are more discreet: a thin line in a very faint grey `#3a3a3a`.
- No rule before the footnote and the credit: a blank row sets them apart.
- The outlook under the clock sets the weather icon apart with two spaces and ` · ` and leaves out sunrise and sunset, so it sits
  centred on one row.

## [1.1.1] - 2026-11-18

### Changed
- Every bar is a solid gauge that ends in eighths of a cell over a thin track (`████▎─────`) instead of a hatched
  `░` block.

### Added
- The README explains how to set the dock to the 32 columns the band is designed for, by dragging its edge or in
  `~/.claude.json` (`pluginPanes.dockColumns`), once per machine.

## [1.1.0] - 2026-11-18

### Changed
- The machine (CPU, GPU, VRAM, NPU, RAM, Swap, Disk, network, containers) and the weather are now shared between the
  bands of all open sessions through `~/.claude/side-band-state.json`, so every session shows the same figures. A band
  whose turn comes while another's reading is younger than its refresh interval shows that reading instead of taking a
  new one. Context, cost, tools, model and the repository of each session's folder stay per session.

## [1.0.0] - 2026-11-18

First stable version. What the band does is written in [`specs/`](specs/README.md).

### Added
- A docked pane with four groups: Time (big clock, weather, timer), Claude (context, plan windows with the pace tick,
  cost, tools, model), Project (branch and state) and System (CPU, GPU, memory, disk, network, Docker).
- The context bar drawn in coloured runs by consumer, with a legend; the time left on each plan window; a ten-minute
  chart of tool calls; the effort as pips.
- A strip layout: where the pane cannot be docked, the groups stand side by side as compact columns.
- `/band`, `/band open`, `/band refresh <seconds>` and `/band timer <minutes>|off`.
- Plan limits shared between the bands of all open sessions.

### Changed
- The dock asks for one twelfth of the window width, never fewer than 28 columns of content. The engine keeps the
  width the dock was last resized to and uses it instead.
