# Capability: appearance

The rules every group follows. If a change breaks one of these, it changes this spec first.

## Requirements

**R1.** The separators between groups SHALL be orange: the heavy rule that opens a group (`━━ Claude ━━━…`) in bright
orange `#a05800`, and the bars between the columns of the strip (`┊`) in dark orange `#744000`. The rules inside a
group SHALL be a thin line across the band (`────`) in a very faint grey `#3a3a3a`, seen only when looked for. The
credit sits right under the orange rule of a group's name with no title (`━━━━`), with no blank row around it.
In the `bottom` position the thin rule (`─`) on top of the strip is the bright orange too (see [band](../band/spec.md) R19c).
The oranges are dark, so they frame without glaring.

**R2.** A text that is drawn with a colour SHALL NOT also be dimmed: on the terminal, dimming replaces the colour
with the theme's dim one. Where a row needs two looks, it SHALL be drawn in cells, runs of text each with its own
colour.

**R3.** Dim SHALL be used only for secondary text: the outlook under the frame, the activity rows, the legend.

**R4.** The frame of the time group SHALL be heavy (`┏━┓ ┃ ┗━┛`) and bright orange. Only the frame is orange; what is
inside keeps its own colours.

**R5.** The pace tick `┃` SHALL be green wherever it is drawn (bars).

**R6.** The credit SHALL be one row, centred like the time, with no frame, no name and no bar:
`© 2026 a@webtory.es  GNU/GPL` (two spaces before the license), 28 cells, so it fits the band it is designed for. The
year and the license SHALL be dark orange `#744000`; the email bright orange `#a05800`. Where the row is wider than the
band it SHALL wrap, each row centred, and the email SHALL stay whole.

**R7.** The system palette SHALL be muted and dark. Bar colour / text colour; the icon before a name takes the text
colour (see [system](../system/spec.md) R1):

| Resource | Bar | Icon, name and number |
| --- | --- | --- |
| CPU | `#2f855a` | `#68d391` |
| GPU | `#2b6cb0` | `#63b3ed` |
| VRAM | `#0e7490` | `#4dd0e1` |
| NPU | `#4c51bf` | `#9aa5ff` |
| RAM | `#6b21a8` | `#c084fc` |
| Swap | `#8a6d0b` | `#e0b83a` |
| Disk | `#0f766e` | `#5eead4` |
| Down | `#4d7c0f` | `#bef264` |
| Up | `#64748b` | `#a0aec0` |

No resource SHALL use orange (reserved for separators and frames) or pink. The container bars SHALL use the CPU and GPU
colours. The rule that opens a group of containers, and the name of its network on it, SHALL be a very faint blue
`#3d5a80`, apart from the faint grey `#3a3a3a` of the rules inside a group.

**R7a.** The Claude group's graphics SHALL use the same muted palette and no orange: the context runs are blue
`#2b6cb0` (messages), violet `#6b21a8` (system), teal `#0f766e` (MCP tools) and amber `#8a6d0b` (other), the reserve
grey `#64748b`; the cost is green `#68d391`, the runs of the tools bar and the dots of the list, each tool its own colour (cyan, green, violet, yellow, blue, pink, the busiest first), the GentleAI tasks the green of the CPU bar, the effort pips cyan `#4dd0e1` lit and
`#4a5568` faint.

**R7b (bars).** Every bar (the context, plan windows, resources, network rates, containers, tools and tasks) SHALL be a fill of `▬` (`▌`, a half cell wide, where the bar stands up: R7c)
that ends in a half cell `╸` where it falls halfway, over a thin track `─`, in the bar's colour: a gauge, not a hatched
block. A bar keeps its width whatever its fill.

- *Given* 43% of a 10-cell bar, *Then* it is `▬▬▬▬╸─────`.
- *Given* 1% of a 10-cell bar, *Then* it is `──────────`: a fill is drawn from a quarter of a cell.

**R7c (stacked bars).** A bar that divides a whole among its parts (the tools) SHALL be drawn as one run of `▬` per part,
each in its own colour and as long as the part's share, with no track and no half cell: the cells are whole and add up to
the bar's length, every part has at least one. Standing up, the cell is `▌` (a solid half cell, thicker than the `┃` of the pace tick), one for each row, from the top.

- *Given* shares of 3 to 1 in an 8-cell bar, *Then* the runs are 6 and 2 cells long.
- *Given* shares of 1000 to 1 in a 10-cell bar, *Then* the runs are 9 and 1 cells long.

**R8.** No row SHALL be wider than the band: text is wrapped, never allowed to push the right edge out. In the stacked
band nothing a row says is lost to the width: what does not fit goes on further rows (the weather items, the outlook,
the cost, tools, turn and model rows, the branch and its state). Only the strip, where a column keeps its height, cuts.

**R8a.** On a few days of the year the time frame MAY be dressed: a very dark colour behind the whole frame, its top and bottom lines included, a
small motif in light grey in the margins of its rows, a slanted tag with the day's name flush left on its top border. The colour SHALL be dark enough for the time and the weather to read on
it, and the motif SHALL never sit between or over what is written. The dressing SHALL change no text and no width of the frame and SHALL not move. In the stacked band a dressed day
adds one row under the frame: a blank one that sets the outlook apart from it, or, on one day, a centred line of text
in its place. In the strip it costs no row.

**R9.** The README screenshots SHALL be drawn from the lines the mod really draws (`tools/screenshots`), and SHALL be
regenerated with any visible change.
