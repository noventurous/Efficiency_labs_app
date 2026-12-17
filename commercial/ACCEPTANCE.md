# Launch evidence register

COMMERCIALISATION.md defines A01–E06 and preserves historical evidence. The following register tracks dependencies and current scope. Local means tested but unpublished. Open includes partial implementation. Baseline B is 4e388389dbcf1248b7f1a2c27871818770ceace1. See BASELINE.md for test and run references. No production acceptance is implied.

| ID | Scope | Status | Dependency | Evidence / commit |
|---|---|---|---|---|
| P00 | Manual main-only Pages job | Local | Adoption on main by owner | b1b4522, test_publishing.py and test_build_preview.py passed |
| P01 | External publishing boundary | Open | Owner control of non-main uploads | B, GitHub checks for efficiency-labs-app and patient-rice-ad16 failed on version upload and preview respectively. Both production triggers target main. Staging has no trigger. Pages on main uploads root automatically. |
| R01 | Free and refunded calendar review | Open | B08, verified anchors | B, test-retention.mjs covers paid only |
| R02 | Notice and hold review | Open | R01, D01 | No dispatch or deletion |
| L01 | OCR and WASM provenance | Open | D03, upstream notices | B, approved-evidence.json |
| V01 | Independently verify baseline artifact | Verified for B | B02 | Run 49865937070, artifact 17029854289, merge c6ca93a3fd2b6d1bfb512f2ca132ba9762c7e0da. All 75 SHA-256 entries equal local combined dist and archive. Repeat for every new candidate. |
| V02 | Runtime dependencies | Open | D02 | B, compiled guide passes CSP. Source Tailwind and managed Clerk require review. |
| V03 | Approved policy links | Open | D03 | B, policy wording approved. Publication withheld. |
| V04 | Support exercises | Open | D06 | B, internal targets approved |
| V05 | Staging connectivity | Open | B04, authorized development credentials | Last failed run 48699402003. No remote retest authorized. |

## Original criteria index

Scope and historical test evidence are in the corresponding numbered entries of COMMERCIALISATION.md at B. Status below preserves their stated scope. Production and human acceptance require separate evidence.

| ID | Status | Dependency | Reference |
|---|---|---|---|
| A01 | Historical pass | Original assets | B / A01 |
| A02 | Historical pass | Original assets | B / A02 |
| A03 | Historical pass | Original assets | B / A03 |
| A04 | Historical pass | Original assets | B / A04 |
| A05 | Historical pass | Original assets | B / A05 |
| A06 | Historical pass | Original assets | B / A06 |
| B01 | Historical pass | A01–A06 | B / B01 |
| B02 | Historical pass | A01–A06 | B / B02 |
| B03 | Historical pass | A01–A06 | B / B03 |
| B04 | Historical pass | A01–A06 | B / B04 |
| B05 | Open | A01–A06 | B / B05 |
| B06 | Open | A01–A06 | B / B06 |
| B07 | Historical pass | A01–A06 | B / B07 |
| B08 | Open | A01–A06 | B / B08 |
| C01 | Open | B01, B05–B08 | B / C01 |
| C02 | Open | B01, B05–B08 | B / C02 |
| C03 | Open | B01, B05–B08 | B / C03 |
| C04 | Open | B01, B05–B08 | B / C04 |
| C05 | Open | B01, B05–B08 | B / C05 |
| C06 | Open | B01, B05–B08 | B / C06 |
| C07 | Open | B01, B05–B08 | B / C07 |
| D01 | Open | Privacy and operations review | B / D01 |
| D02 | Open | Privacy and operations review | B / D02 |
| D03 | Open | Privacy and operations review | B / D03 |
| D04 | Open | Privacy and operations review | B / D04 |
| D05 | Open | Privacy and operations review | B / D05 |
| D06 | Open | Privacy and operations review | B / D06 |
| D07 | Open | Privacy and operations review | B / D07 |
| D08 | Open | Privacy and operations review | B / D08 |
| E01 | Open | B, C and D gates by release scope | B / E01 |
| E02 | Open | B, C and D gates by release scope | B / E02 |
| E03 | Open | B, C and D gates by release scope | B / E03 |
| E04 | Open | B, C and D gates by release scope | B / E04 |
| E05 | Open | B, C and D gates by release scope | B / E05 |
| E06 | Open | B, C and D gates by release scope | B / E06 |
