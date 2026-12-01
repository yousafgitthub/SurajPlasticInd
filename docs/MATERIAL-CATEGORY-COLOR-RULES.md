# Material category and color rules (raw plastic)

These rules match how stock lots are created in `PlasticReceiptPostingService`: each line becomes stock keyed by `category_id` + **`color` (label)** + `sorted_state`.

## Receiving

| Category type | Color on form | `color_id` in DB | `color` label on post |
|---------------|---------------|------------------|------------------------|
| **Unsorted bucket** (`is_unsorted_bucket`) | Optional; defaults to master color **Mixed** when left blank | Nullable; auto-filled with Mixed when present in master data | Mixed (or selected color name) |
| **Sorted categories** (White, Colorful, Milky, …) | **Required** | Required, active master color | Master color name (snapshot) |

Sorted categories must have a color so staff can distinguish shades (e.g. Green under Colorful). Unsorted arrivals are later split on the **Plastic Sorting** screen, where color is required on each classified output line.

## Sorting outputs

Every classified output line with KG &gt; 0 requires an active **category** (not the unsorted bucket) and an active **color**.

## Dana / bag modules

Dana production and purchase use **dana category** `default_color` text and output color strings for dana stock—not `mis_material_colors`. That is unchanged.