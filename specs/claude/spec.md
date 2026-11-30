# Capability: claude

The Claude group, titled `Claude`: this session and the plan.

## Requirements

**R1.** The group SHALL start with `Context <used> / <window>` (for example `Context 265k / 1.0M`) and a bar with the
percent used.

**R1a (composition).** Where the session reports what fills the context, the bar SHALL be drawn in runs, one per
consumer in proportion to its tokens, each run a fill of `▬`: messages blue, system (the prompt and the tools) violet, MCP tools teal, anything
else (memory files, skills, agents) amber; then the autocompact reserve, also `▬`, in grey, and the free space as the
thin empty track `─`. The runs keep that order. A consumer with tokens SHALL get at least one cell. Tools loaded on demand
are outside the window and SHALL NOT be drawn. Without the breakdown the bar is the plain one.

- *Given* messages 100k, MCP tools 37k, a 33k reserve and 830k free in a 1.0M window, *Then* the bar has a blue run, a
  teal run, a grey hatched run and the empty track, and its number is the percent used.

**R1b (legend).** Under the bar, up to two rows SHALL name the runs: a square `■` (grey for the reserve) in the run's
colour, a short name and its tokens (`■ msgs 100k  ■ mcp 37k  ■ buffer 33k  ■ sys 21k`), largest first, what does
not fit left out. Free space is never listed as a consumer.

**R2.** The group SHALL draw one bar per plan window the session reports: `Session` (five hours) then `Weekly` (seven
days), then any other window under its own name (a spend limit is `Spend`). With no reading yet the bar SHALL be
empty and the number a dash.

**R2a (time left).** A window's row SHALL end with the time left in the window, dim and short (`2h30m`, `1d4h`, `45m`),
while its bar keeps at least 8 cells, and not at all for a window that does not say when it ends.

- *Given* `Session` with 1h 9m left in a band 28 columns wide, *Then* its row ends with `1h9m`.
- *Given* the same band 27 columns wide, *Then* the row carries no time.

**R3.** The Session and Weekly bars, and the Context label and its percent, SHALL turn **yellow from 70%** and
**red from 85%**.

**R4 (pace tick).** Each plan bar that knows when its window ends SHALL carry a green `┃` at the share of the window's
time that has gone by. A `┃` inside the fill means the user is spending faster than time passes; beyond it, under
pace.

- *Given* a five-hour window with 1h09m left and 41% used, *Then* the tick sits at 77% of the bar, beyond the
  fill: under pace.
- *Given* a window with no known end, *Then* its bar carries no tick.

**R5.** No legend row follows the bars, in the stacked band or in the strip, and no footnote explains the tick. The
`┃` is green.

**R6.** There is no footnote and no `(*)`.

**R6a.** A faint rule SHALL separate the legend of the context runs from the plan windows (stacked band).

**R7 (removed).** There is no `↻` row: each window carries its own time left (R2a).

**R8.** After the plan windows, under a faint rule (stacked band only), the group SHALL draw:

- `Cost $4.82  $3.04/h`: what the session has cost, in green, and, after three minutes, the cost per hour, dim; under
  it `Time 1h35m`, how long the session has run;
- `tools <n> calls ▸ <running>` (just `tools <n> calls` when none runs), and under it a stacked bar lying across the
  whole width of the band: the tools used this session as runs of `▬`, each run as long as its share of all the calls
  (not scaled: a tool with a quarter of the calls has a quarter of the bar), the busiest first, up to six tools. The
  runs are whole cells that add up to the width, the remainders going to the largest; every run has at least one cell,
  so a tool with few calls still shows. The tools past the sixth share a last grey run (`#718096`); where the band is
  so short that there are not cells for them all, fewer tools have a run of their own. Each run has its own colour
  (cyan `#4dd0e1`, green `#68d391`, violet `#b794f4`, yellow `#ecc94b`, blue `#63b3ed`, pink `#f687b3`, in that order).
  There is no track: the bar is always full. With no tool used there is no bar;
- under the bar a list of the tools used this session, the most used first (ties by name), each one only its name and
  the number of times used: `● Bash 14` (in the strip the number stands at the left of the bar, R8b). The name is an MCP tool's own (`mem_save`, without its server), cut at 5
  cells where it is longer (`mem_s`), and the names of all the rows are padded to the same width; the count is right-aligned. A
  tool that has a run in the bar wears its colour on the `●`; the running tool has a `▸` in its place and its name lit,
  the others are dim; a tool without a run has no dot. The list is in two columns, 2 cells apart, filled down the first
  and then the second (as even as they go), where both fit across the band; where they do not it is one column. At
  most six rows to a column, the last cell of the list `+N more` where tools are left out;
- the current turn's time or the last one's, dim and at the right edge of the band (`turn 0:42`, `last 1:14`);
- under a faint rule, the model by its short name (`claude-sonnet-5-5` is `Sonnet 5.5`) and the effort as five pips
  filled up to its level, then its word (`Opus 5.5 ●●●○○ high`): low 1, medium 2, high 3, xhigh 4, max 5.

**R8b (strip).** In the strip the tools are the aside of the column (see [band](../band/spec.md) R15): the header over
its whole width, a blank row, then a stacked bar standing up, one `▌` cell for each row, each run in its tool's colour
and as tall as its share of the calls (the runs as in R8, rows for cells). At the left of the bar, 1 cell away and
right-aligned, each run has the calls of its tool, in the run's colour, level with the middle row of the run (the grey run
has the sum of the calls of the tools it stands for); at its right, 2 cells away, the list, which has only the dot and
the name of each tool, without its calls. The bar is as tall as the rows left after the header and the blank row, at
most 6. With fewer than 2 rows left, or where the list would be under 7 cells wide, there is no bar, nor blank row,
and the list goes under the header as in R8, with the calls of each tool and without dots. The list is in two columns
where they fit, one where they do not. A band too narrow for a name of three cells draws no list.

- *Given* calls of Bash 30, Read 8 and Edit 4 in 6 rows, *Then* the bar is 4 cyan, 1 green and 1 violet cells, `30` is
  in cyan beside the second row, `8` in green and `4` in violet beside the last two, and the list reads `● Bash  ● Edit`
  over `● Read`.

- *Given* calls of Bash 4, Read 2 and `mem_save` 1 in a band 30 cells wide, *Then* the bar is 17 cyan, 9 green and 4
  violet cells of `▬`, and under it `▸ Bash  4  ● mem_s 1` and `● Read  2`.
- *Given* a tool named `a_very_long_name`, *Then* its row reads `a_ver` and its count.
- *Given* a band 19 cells wide and tools with names of 5 cells, *Then* the list is one column; in 20 it is two.
- *Given* `mem_get_observation`, `mem_context`, `mem_current_project` and `mem_search` among the tools, *Then* they read
  `m_get`, `m_con`, `m_cur` and `m_sea`, and a tool like `ToolSearch` that is alone in its cut reads `ToolS`.

**R8d (names told apart).** Tools whose names are cut to the same 5 cells SHALL be shortened so that they can be told
apart: the words that the colliding names start with (`mem_` in `mem_context` and `mem_current`) shrink to their
initial, joined to what follows by `_`, and the whole is cut to 5 cells; every name that starts with those words is
shortened alike, so the list reads the same way. Words are split at `_`, `-`, `.` and at the capitals of a camel case
name. Where two names are still equal, their last cell is a number (`abcd1`, `abcd2`). A name that is alone in its cut
keeps the plain cut.

**R8c (separators).** In the stacked band a faint rule SHALL set apart the cost block (`Cost` and `Time`), the tools block
(the bar and the list) and the turn row; a block that is not drawn leaves no rule.

**R8a (narrow band).** In the stacked band, where a row of the facts or the model does not fit the band, it SHALL go
on further rows, at its spaces, each part keeping its colour; nothing is cut.

**R9.** When the session cannot report its usage the group SHALL say `Usage unavailable`. Without a subscription
that reports limits, the plan bars SHALL NOT be drawn.

**R10.** Overlapping tool calls SHALL be counted correctly: the running tool is cleared only when the last one ends.
