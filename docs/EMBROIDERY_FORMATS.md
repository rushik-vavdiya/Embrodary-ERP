# Stitch file formats

| Format | Export | Import | Longest move per record | Checked against |
| --- | --- | --- | --- | --- |
| Tajima DST | yes | yes | 12.1 mm | own reader, reference tests, pyembroidery |
| Melco EXP | yes | yes | 12.7 mm | own reader, pyembroidery |
| Barudan DSB | yes | no | 12.7 mm | own reader, pyembroidery |
| Janome JEF | yes | no | 12.7 mm | own reader, pyembroidery |
| Brother PES (with PEC) | yes | no | 204.7 mm | own reader, pyembroidery |
| SVG | yes | SVG shapes can be imported as editable objects | | preview and drawing |
| JSON (internal, editable) | yes | | | |

**No file has been tried on a physical machine.** "Checked" means software could read it back with the same
stitch points and colour blocks. Run a sample on your machine before production.
The pyembroidery comparison was a one-off check during the build, not part of `npm test`.

- Longer moves are split into jumps.
- DST, DSB and EXP carry colour changes but not thread colours. Print the colour sequence sheet.
- JEF and PES use fixed palettes, so each colour becomes the nearest one in that palette.
- Imported DST and EXP files are stitches only: preview, count, costing and resizing with warnings.
- Wilcom EMB is proprietary and not supported.
