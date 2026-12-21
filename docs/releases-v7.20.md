# Loadnote v7.20.0 — Review repeated screenshot names together

Version 7.20.0 · unsigned native build 40223.

When reviewing a photographed spreadsheet, compare the original crop for each uncertain lift. Identical names on the same day now use separate source coordinates. Editing the raw grid hides the crops because rows may have moved.

A correction applies to one row by default. Check the listed days and lines before choosing to apply it to every identical unresolved name in this image. Undo the latest name review while the grid is unchanged. Previously confirmed names, skipped-only rows and differently spelled names are excluded. The final import review is still required.

Common letter and digit confusions can surface additional catalog suggestions, including short aliases. No suggestion is accepted automatically. The OCR engine, training values, pasted-grid flow and storage format are unchanged. Check the original for incorrect numbers or misreads that happen to be valid exercise names.

Tests cover mixed delimiters, skipped weeks, effort and weight preservation, stale rows, short aliases, distinct crop coordinates, single and grouped correction, and undo. Rollback baseline is v7.19.0.
