# Bijoy to Unicode Converter — V4.1 | Portfolio integration

## GitHub deployment (বাংলা)
এই ZIP-টি আপনার **বিদ্যমান RAHMAN GitHub repository**-এর জন্য update package।

1. ZIP Extract করুন। এর root-এ `index.html`, `style.css` এবং `bijoy-converter/` folder থাকবে।
2. GitHub-এ আপনার existing repository-এর যে branch/folder থেকে GitHub Pages website প্রকাশিত হয় সেটি খুলুন (আগের মতো main/root হলে সেখানেই রাখুন)।
3. Add file → Upload files-এ **index.html, style.css ও সম্পূর্ণ bijoy-converter folder** upload করুন। চাইলে GitHub Desktop বা Git দিয়ে একই তিনটি path copy/commit/push করুন। ZIP নিজে upload করবেন না।
4. আগে থাকা index.html ও style.css নতুন দুটি দিয়ে replace করুন। নতুন converter folder-এর সব subfolder ও assets অক্ষত রাখুন। CNAME, .nojekyll, _headers, profile.png, CV PDF, PDF tool, Question Generator এবং অন্য পুরোনো files **delete করবেন না**।
5. Commit changes করুন, আগের Pages deployment শেষ হওয়া পর্যন্ত অপেক্ষা করুন এবং website refresh করুন।
6. WORK → Data & Document Projects expand করলে PDF Merge & Split-এর ঠিক নিচে Bijoy to Unicode Converter পাবেন। Converter থেকে Back to portfolio দিয়ে আগের website-এ ফেরা যাবে।

The relative links work with a project-site subpath (for example /RAHMAN/) and at a custom-domain root. The existing site's Pages settings and CNAME are not changed. No server, API key, installation or configuration is required for the new converter. Live publication is not performed by this package.

## What's included
- Updated portfolio index.html: exactly one additional link; all original HTML remains intact.
- Updated portfolio style.css: original bytes intact; isolated matching button styles appended.
- bijoy-converter/: complete static app, JavaScript and CSS, both trained local AI classifiers, mapping and ZIP libraries, WebAssembly integrity runtime and licenses, developer model documentation, testing notes.
- No original private Word files, personal credentials, API secrets or training corpus is included.

## Existing files
Only the two supplied portfolio files were available for modification. Existing PDF-tool files, Question Generator, profile image, CV PDF, CNAME and other portfolio dependencies are intentionally not included here. Keep the existing repository files. This is an update package, not a replacement for the entire repository.

## V4.1 safeguards
- Exact bidirectional mapping checks; Bengali spans decoded from legacy encoding are checked for stable Unicode→Bijoy→Unicode round trips. This is a diagnostic, not proof of exact original glyph semantics.
- Model-scored AI suggestions plus lower-confidence exact character reorder candidates separately marked for manual review. Same normalized character multiset and base-letter order are mandatory, and the candidate must pass exact reverse mapping. User approval is required for any proposed change.
- New converter requests no network inference; CSP forbids browser connection APIs. The site serves static assets only, and DOCX processing/download remains on-device.
- Warned DOCX download requires affirmative confirmation. Strict review mode blocks DOCX download when any issue remains. An audit is always available after successful package verification.
- Field instructions, formula/glyph/object protection, unchanged entry byte comparison, XML structure and ZIP integrity checks remain active.
- A different font may change line wrapping and pagination. Unknown encodings, protected text, and non-reversible chunks can need manual review. Neither the classifier metrics nor integrity checks establish universal DOCX accuracy. Review important documents in Microsoft Word before publishing.

## Model documentation
The same V4.0 trained classifier weights are used in V4.1. They were not retrained; deterministic review checks were improved. See developer/MODEL_CARD.md and metrics.json for the held-out synthetic evaluation scope, precision and recall, and limitations.

New converter files use standard HTML/CSS/JavaScript, local WebAssembly or JavaScript fallback, and static assets. Maximum input 20 MB compressed, 250 MB uncompressed, 15,000 ZIP entries; signed, macro-enabled, encrypted or damaged files are rejected.
