# Search quality · public snapshot

For each indexed topic with at least one exact active subject label in PhD or research, the evaluation creates a natural query and applies the same category to all three systems. The 262 cases in benchmark.json include expected public IDs and method scores. Run scripts/discovery/evaluate.mjs on the same snapshot to reproduce them. A new snapshot may legitimately differ.

| Method | Mean reciprocal rank at 5 | Mean recall at 5 |
| --- | ---: | ---: |
| Existing keyword and synonym SQL | 0.368 | 32.5% |
| E5 cosine alone | 0.551 | 52.6% |
| Parsed filters and hybrid retrieval | 0.957 | 88.6% |

Reciprocal rank is zero when there is no exact-label hit among the first five. Recall uses the full labelled set, including queries with more than five possible matches, and averages across queries. Labels were derived from the same taxonomy used for retrieval. These numbers measure recovery of known tags on this snapshot. They cannot estimate independent human relevance, comprehensive PDF recall or eligibility accuracy. The comparison gives the original engine the full sentence and the vector-only method the cached topic. Gains therefore include parsing and explicit filters. The earlier 61-case run used a narrower catalogue and is superseded here.

## Specific examples

| Search | Prior keyword results | Preview results | Interpretation |
| --- | ---: | ---: | --- |
| PhD in Geography without JRF | 0 | 14 | Includes related subjects. Verify each admission route. |
| Research projects related to river morphology | 0 | 2 | Related work in Himalayan water security and land dynamics. No exact river morphology claim. |
| Government jobs for MSc graduates | 0 | 2 | Additional qualifications and work experience may apply. |
| Hydrology projects without GATE | 0 | 2 | Originally 16 before removing broad discipline expansion. GATE waivers remain unconfirmed. |
| PhD opportunities in West Bengal | 0 | 3 | IIEST Shibpur, IIIT Kalyani and IIM Calcutta. |

A separate 30-query run covered the 25 requested categories, including Bengali, Hindi, deadlines, pay, archive, misspelling, related terms, negative and contradictory queries. See scenarios.json. The query “watershed management” surfaced a page-one passage from the Uttarakhand Space Application Centre notice. The original keyword method also returned a result for this phrase. PDF evidence was independently exercised by searching for a term present only in an isolated test passage.

## Eligibility boundaries

A verified exhaustive mandatory GATE condition and a verified minimum-score failure excluded the controlled cases. Alternative routes and advisory conditions remained available. CGPA was not converted into percentage. Incomplete eligibility stayed unconfirmed. No adjudicated real-world eligibility labels were available for a false-positive rate. Age, payable amount, degree and qualification parsing are deliberately limited to recognisable text. For example, a percentage query may return notices without a known threshold, with a warning to verify. A NET admission-only score cannot establish a JRF, Assistant Professor status or entry through an unrecognised pathway.

## Controlled rerun, 15 December 2026

The original labels and all 262 query texts in benchmark.json are unchanged. The latest build prioritises exact catalogue subjects over incidental mentions. Labels come from the same taxonomy, so this improvement is specific to that benchmark. It does not prove better admission decisions. Run the read-only evaluator on an isolated indexed copy, then add `--scenarios` for the 54-query list.

| Mean Recall@5 | Original rerun | More PDF evidence | More evidence and subject priority |
| --- | ---: | ---: | ---: |
| Keyword | 32.47% | 32.47% | 32.47% |
| E5 cosine | 52.60% | 53.38% | 53.38% |
| Hybrid | 88.55% | 88.50% | 90.89% |

The five visible examples returned 14, 2, 2, 2 and 3 results on the fixture. The expanded scenarios use 24 more queries. Seven Bengali, Hindi and mixed-language comparisons returned the same ordered top five as their English equivalents (including shorter lists). This includes Geography PhD, West Bengal Geography PhD, government MSc jobs and hydrology projects without GATE. Full IISER Pune and abbreviated wording agreed. Environmental Science jobs for MSc graduates, Climate science PhD in West Bengal and CHIRPS or ERA5 research returned zero. A zero does not rule out relevant work outside the index. The test set includes no independently adjudicated eligibility outcomes. The mandatory JRF, NET-only, optional, alternative entrance, GATE and exemption branches have synthetic assertions. Results retain verification warnings.

The 54-query file records total hits, first ID, ordered first five IDs and elapsed milliseconds per method on local PGlite. The original 30 queries in this run had median / nearest-rank p95 of 60.5 / 240 ms hybrid and 96 / 251 ms keyword. Across all 54 they measured 54.5 / 224 ms hybrid and 97.5 / 251 ms keyword. These measure search functions including database reads. Concurrent local checks and machine differences affect latency. The historical 38.5 / 137 ms cannot be treated as a hosted baseline.
