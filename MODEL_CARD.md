# Local Bangla AI — model card (1.0.0)
Two hashed character n-gram logistic classifiers (SGD log loss; 8192 dimensions, 1–4 grams, L2 normalization, int16 weights). Inference in JavaScript, entirely local. No LLM, external service or private user file in training or the shipped project.
 
## Training data
Tatoeba CC0 sentence exports, retrieved 2026-12-23:
- https://downloads.tatoeba.org/exports/per_language/ben/ben_sentences_CC0.tsv.bz2 — 7,151 Bengali sentences, SHA-256 f00b90c7bc19dfd20a6e149c74945d102a0d4a0c6f99a3f5d009b20e8d9798b4
- https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences_CC0.tsv.bz2 — 41,516 available English sentences, SHA-256 5f618742ccf2485934b2f56573d6b4f61bc7a6ccc6e87e0c12ddb6a47f554cfa
- License/data information: https://tatoeba.org/en/downloads
Bengali fragments encoded with the existing Bijoy converter and accepted only after an exact canonical round-trip. Negative examples include English fragments and synthetic science expressions; separate Bengali model compares valid text to synthetic malformed vowel/virama placement. Split by original sentence, excluding duplicate exact training fragments in evaluation. No claim that all held-out encoded strings represent real DOCX data.

## Held-out evaluation (quantized deployed weights)
See metrics.json. Legacy detection: accuracy 99.87% at 0.5, precision 99.98% and recall 94.50% at 0.97, 10722 held-out examples. Validity detection: accuracy 88.25% at 0.5, precision 96.68% and recall 44.42% at 0.80, 11152 held-out examples. These metrics are on constructed examples, not end-to-end Word conversion or real-world accuracy. Scores are not calibrated probabilities. English/science text and uncommon fonts can be misclassified, and repairs may be missed. Only approval enables changes. Repairs require the same NFD character multiset and base-letter order, and exact encoding round-trip.

## Reproduction (optional developer workflow; not needed to use the app)
Download the CC0 archives listed above into this developer folder, saving them as ben_cc0.tsv.bz2 and eng_cc0.tsv.bz2 respectively. With Python 3, NumPy, SciPy, scikit-learn and Node installed, run prepare.py, encode.cjs and train.py from this folder. Replace the model-data placeholder in runtime.js with model.json and output the resulting script to ../ai-model.js. Data exports may change; the checksums identify the training snapshots. Training sample ordering can vary with Python hash randomization. The exact shipped weights are in model.json.
