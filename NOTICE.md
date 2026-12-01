# Notices

## RESO Data Dictionary content

`data/schema.json` contains field names, definitions, data types and lookup values derived
from the **RESO Data Dictionary 2.1**, published by the Real Estate Standards Organization
(RESO). RESO owns the intellectual property in its standards.

This project uses that content under the [RESO End User License Agreement](https://www.reso.org/eula/),
which permits reproducing, distributing and making derivative works of a RESO Standard
**for incorporation into an end user's products or services**. Accordingly:

- The original RESO spreadsheet is **not** committed to this repository. Only a derived,
  restructured JSON file is included, and only for use by the tools in this repository.
- The JSON is not offered as a standalone product, and this project is not a technical
  standard.
- The MIT License in `LICENSE` applies to this project's source code, **not** to the
  RESO-derived content.
- If you reuse `data/schema.json` outside this project, review the RESO EULA yourself.

To regenerate the JSON from your own copy of the dictionary, download the spreadsheet from
RESO and run:

```bash
npm run schema -- path/to/RESODataDictionary-2.1.xlsx
```

## Trademarks

"RESO" and related marks belong to the Real Estate Standards Organization. This project is
independent and is **not affiliated with, endorsed by, or certified by RESO**. References to
RESO describe compatibility only.

## Not legal advice

These notices describe this project's approach. They are not legal advice.
