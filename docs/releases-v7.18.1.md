# Loadnote v7.18.1 — Automatic spreadsheet screenshot detection

Version 7.18.1 · unsigned native build 40212.

The screenshot importer defaults to **Detect automatically**. It routes recognizable wide worksheets with repeated colored Day rows and clear column borders to the existing on-device grid reader, which checks numbered Week headers and retains empty cells. Ordinary workout screenshots still use text mode. Manual layout choices stay available and can reread the selected photo without opening the image picker again.

The editable grid, explicit training weekdays and weight units, and review before import still apply. Completed workout history does not turn prescribed effort into actual RPE or fill in missing sets. No network recognition, automatic save or scheduling. Crop to the full table including Week and Day labels if the scan cannot identify them.

Rollback baseline: v7.18.0 / build 40211. Browser regression coverage uses a synthetic spreadsheet, never a user screenshot.
