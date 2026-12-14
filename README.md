# zukoai-tmsnat-adh-mcp — Open MCP Server for German Medical Admissions (TMSnat 2027 & AdH/ZEQ)

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24613730.svg)](https://doi.org/10.5281/zenodo.24613730)

Zero-dependency **Model Context Protocol (MCP)** stdio server exposing verified selection statutes, **TMSnat 2027** transition rules, **Herbst-TMS 2026** validity (`ab 18.12.2026`), and 100-point **AdH / ZEQ** model calculators across all **38 public German medical faculties** (*Staatsexamen Humanmedizin*).

- **Interactive AdH & ZEQ Calculator:** [https://zukoai.de/adh-rechner](https://zukoai.de/adh-rechner)
- **90-Day TMSnat 2027 Preparation Guide:** [https://zukoai.de/tmsnat-vorbereitung](https://zukoai.de/tmsnat-vorbereitung)
- **TMSnat vs. Legacy TMS 2027 Transition Matrix:** [https://zukoai.de/tmsnat-vs-tms](https://zukoai.de/tmsnat-vs-tms)
- **TMSnat Preparation Format Comparison:** [https://zukoai.de/tmsnat-vorbereitung-vergleich](https://zukoai.de/tmsnat-vorbereitung-vergleich)
- **Subtest Hub — Naturwissenschaftliche Kenntnisse:** [https://zukoai.de/untertests/naturwissenschaftliche-kenntnisse](https://zukoai.de/untertests/naturwissenschaftliche-kenntnisse)
- **Free TMSnat Anki Decks (.apkg & AnkiWeb 1865597710):** [https://zukoai.de/anki-decks](https://zukoai.de/anki-decks)
- **Herbst-TMS 2026 Decision Check:** [https://zukoai.de/tms-ergebnis-check](https://zukoai.de/tms-ergebnis-check)
- **2027/2028 Transition Rules Table:** [https://zukoai.de/uebergangsregeln](https://zukoai.de/uebergangsregeln)
- **Open CC-BY-4.0 Dataset & Methodology:** [https://zukoai.de/datensatz](https://zukoai.de/datensatz)
- **CERN Zenodo Archive:** [https://doi.org/10.5281/zenodo.24613730](https://doi.org/10.5281/zenodo.24613730)

## Tools Exposed Over MCP (`stdio`)

1. `list_medical_faculties` — Lists all 38 public German medical faculties with state (*Bundesland*), Group A/B statute status, and maximum written test points in AdH and ZEQ.
2. `get_faculty_transition_rule` — Returns the exact 2027/2028 transition rule (`WS 2027/28`, `SoSe 2028`, `WS 2028/29`), quota rows, and canonical URL (`https://zukoai.de/uni/<slug>`) for a specific faculty.
3. `calculate_adh_zeq_points` — Computes transparent model point allocations on the 100-point AdH and ZEQ scales given `abiGrade` (`1.0`–`4.0`) and `tmsStandardwert` (`70`–`130`).

## Quickstart (`mcp_config.json` / Claude Desktop / Cursor / Antigravity)

```json
{
  "mcpServers": {
    "tmsnat-adh": {
      "command": "npx",
      "args": ["-y", "zukoai-tmsnat-adh-mcp"]
    }
  }
}
```

## License

Data and code released under **CC-BY-4.0** by **ZukoAI** ([https://zukoai.de](https://zukoai.de)).
