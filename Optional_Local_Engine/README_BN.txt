Resize File V4.0 — WASM + Persistent Queue + 10 GB Edition
================================================

প্রযুক্তি
HTML5 / CSS3 / JavaScript / PDF.js / PDF-Lib / JSZip / WebAssembly,
Python / PyMuPDF / Pillow / openpyxl / LibreOffice / Tesseract,
FastAPI / Uvicorn / REST API / SQL (SQLite default; PostgreSQL optional),
Docker / Docker Compose.
কোনো cloud AI service বা API key প্রয়োজন নেই। ফাইল লোকালি প্রসেস হয়।

১. GitHub Pages (আপনার আগের portfolio)
---------------------------------------
আলাদা GitHub Ready ZIP থেকে resize-file.html রিপোজিটরির root-এ upload করুন।
আগে Resize File মেনু যুক্ত না করা থাকলে index.html-ও upload করুন (আগে backup নিন)।
এই index.html আগের সরবরাহ করা portfolio সংস্করণের কপি; নতুন website changes থাকলে
নিজের বর্তমান index.html বজায় রাখুন। CNAME বা অন্য files মুছবেন না।
GitHub Pages-এ সরাসরি JavaScript browser processing হয়; মোট source selection 150 MB সীমা।
GitHub Pages Python/FastAPI/PostgreSQL backend চালায় না। 10 GB-এর জন্য ২/৩ নম্বর পদ্ধতি।
Browser-এ সব existing 35 tool choices থাকবে; local-labelled কাজের জন্য local engine লাগবে।

২. Windows — সবচেয়ে সহজ (SQLite সহ FastAPI)
--------------------------------------------
a) এই ZIP Extract করুন; Python 3.11 বা 3.12 ইনস্টল করুন (python.org)।
b) Install_Once.bat একবার চালান; ইন্টারনেট প্রয়োজন।
c) Start_Local.bat চালান। Browser-এ http://127.0.0.1:8765/ খুলুন।
d) PDF/DOCX নির্বাচন করে target হিসেবে 100MB, 500KB, 1GB ইত্যাদি দিন; engine Auto
   বা Local server নির্বাচন করুন। 150 MB-এর বেশি PDF/DOCX local engine-এ যাবে।
e) Job History থেকে finished file Download/Delete; interrupted upload Resume।
   Resume-এর সময় original file পুনরায় নির্বাচন করতে হবে। নাম, আকার ও ইতিমধ্যে
   upload করা অংশের SHA-256 মিলিয়ে নেয়; saved target/quality অপরিবর্তিত রাখতে হবে।
   একই folder/SQL database বজায় রাখতে হবে। Missing/expired job resume হবে না।
   Resume-এর জন্য upload-করা prefix আবার disk থেকে hash হবে, কিন্তু পুনরায় upload হবে না।
f) Terminal Ctrl+C দিয়ে server বন্ধ করুন। API-তে job metadata persistent SQLite-এ থাকে।
   এক IP/কম্পিউটারের private engine। সর্বোচ্চ ১২টি active job জমা, default ১টি worker।
Linux/macOS: python3 -m pip install -r requirements.txt; python3 fastapi_server.py
পুরোনো command: python server.py (V4 compatibility wrapper)।

৩. 10 GB Direct Disk mode — বড় ফাইলের জন্য সবচেয়ে কার্যকর
-----------------------------------------------------------
Install_Once.bat একবার চালানোর পর Direct_Resize_GUI.bat চালান, Browse থেকে PDF/DOCX
নির্বাচন করুন, Output path এবং target/quality দিন।
অথবা PDF/DOCX সরাসরি Direct_Resize.bat-এর উপর drag করুন।
CLI উদাহরণ:
  python direct_resize.py "C:\path\file.docx" --target 200MB --quality lossless
  python direct_resize.py "C:\path\file.pdf" --target 1GB --quality balanced --output "C:\path\smaller.pdf"

Direct mode কোনো HTTP upload copy তৈরি করে না; original source পরিবর্তন করে না।
Temporary output-এর জন্য প্রায় 2x input + 512 MB free space সুপারিশ; কম storage থাকলে
সতর্ক করে, তবে নির্ভর করে actual output-এর আকারে। Native Tk GUI Windows-এ রান করে
পরীক্ষা করা হয়নি। GUI cancellation-এর পরে প্রয়োজনে output folder-এর .resize-work-* 
temporary folder পরিষ্কার করুন। CLI Ctrl+C করে থামানো যায়।

৪. Docker / PostgreSQL (advanced setup, optional)
--------------------------------------------------
Docker + Compose ইনস্টল থাকলে এই folder-এ:
  1. .env.example কপি করে .env বানান।
  2. RESIZE_DB_PASSWORD-এ একটি দীর্ঘ, random URL-safe password দিন (letters/digits/-/_).
     .env কখনো GitHub-এ upload করবেন না।
  3. docker compose up -d --build
  4. http://127.0.0.1:8765/ খুলুন।
  5. docker compose logs -f engine
  6. docker compose down (named volumes রেখে দেয়)।
PostgreSQL server port public করা হয় না; app port শুধুই loopback।
Managed named volumes: pgdata (SQL metadata), jobs (temporary files).
SQL এবং job files pair হিসেবে রাখতে হবে। Volume মুছে ফেললে job history/files হারাবে।
PostgreSQL + Redis + Docker runtime এখানে পাওয়া যায়নি, তাই compose integration বাস্তবে run করা হয়নি।
Local SQLite/FastAPI এবং browser integration পরীক্ষা হয়েছে। সাধারণ ব্যবহারকারীর জন্য ২ নম্বর পদ্ধতি।

Docker SQLite-only:
  docker build -t resize-file-v3 .
  docker run --rm -p 127.0.0.1:8765:8765 -v resize-v3-work:/data resize-file-v3
PostgreSQL আলাদা local service থাকলে requirements-postgresql.txt ইনস্টল করে
RESIZE_DATABASE_URL-এ valid psycopg connection URI দিন; একটি dedicated database ব্যবহার করুন।
RESIZE_TMP-এ পর্যাপ্ত খালি disk-এর folder নির্ধারণ করুন।
একাধিক Uvicorn worker চালাবেন না; এক server process একটি work folder-এর lock নেয়।

৫. Persistent API ও নিরাপত্তা
------------------------------
GET /api/health
GET /api/capabilities
POST /api/jobs
PUT /api/upload/{id} [raw binary; chunk 1–32 MiB, final chunk smaller okay;
  X-Upload-Offset; X-Chunk-SHA256]
GET /api/jobs/{id}
GET /api/jobs/{id}/chunks
GET /api/history
POST /api/cancel/{id}
DELETE /api/jobs/{id}
GET /api/download/{id}?token=...
GET /openapi.json (OpenAPI schema)
Authenticated endpoint-এ X-Resize-Token প্রয়োজন, local capabilities response-এ পাওয়া যায়।
V4-এর 32 MiB chunk bounded transfer, SHA-256 receipt ও fsync এরপর SQL confirmed offset commit।
Processing worker launch-এর আগে saved input bytes সব receipt-এর বিপরীতে পুনরায় hash যাচাই করে।
Upload interruption/server restart-এর পরে DB offset দিয়ে retry; uncommitted tail truncate হয়।
Worker lock দিয়ে restart-এর সময় জীবিত worker-এর status adopt করতে পারে; interrupted worker
নিজে থেকে rerun হয় না। Cancel marker দিয়ে local worker থামানো হয়; result delete করা যায়।
Range download resume একই job/token ও file বিদ্যমান থাকলে সম্ভব।
SQL-এ ফাইলের bytes রাখা হয় না; metadata, state, received bytes, chunk SHA-256/size/offset থাকে।
Job file/name ব্যক্তিগত। Local API token, job storage, SQL access private রাখুন।
কোনো permissive CORS নেই; Origin/Host localhost-এ সীমাবদ্ধ; public internet-এ expose করবেন না।
Job expiry: নিষ্ক্রিয় 1 hour; hard 24 hours; cancelled payload cleanup. Crash-এর পরে orphan files
থাকলে server বন্ধ করে নিজের job folder যাচাই করুন।
Public multi-user hosting-এর জন্য authentication, tenant isolation, HTTPS, reverse proxy,
quota, worker queue, malware scanning, backup ও storage policy আলাদা করে implement করতে হবে।

৬. সীমা ও ফলাফলের সততা
------------------------
1 KB=1,000 bytes, 1 MB=1,000,000 bytes, 1 GB=1,000,000,000 bytes।
Input limit exactly 10,000,000,000 bytes inclusive; তার বেশি reject।
Local web upload job-এর জন্য শুরুতে 3x input + 500 MB free disk প্রয়োজন
(10 GB input-এর ক্ষেত্রে প্রায় 30.5 GB)। Direct mode-এ input copy লাগে না।
RAM, PDF complexity, image data, DOCX expanded size সীমা প্রযোজ্য।
10 GB মূল PDF/DOCX compression-এর সীমা; অন্যান্য tools-এর নিজস্ব কম সীমা আছে
(Office 300 MB; OCR/tables 500 MB; encrypt/unlock/repair/redact 1 GB; page limits apply)।
PDF browser >150 MB নয়; 10 GB online GitHub Pages-only সম্ভব বলে দাবি করা হচ্ছে না।
Lossless mode images অপরিবর্তিত রাখে/structure optimize করে; Balanced/Strong image re-encode
করতে পারে, details ও appearance বদলাতে পারে। 100% visual/layout guarantee নেই।
DOCX non-media parts SHA-256/CRC যাচাই; Word rendering/pagination ও fonts review করুন।
PDF local mode extracted text/page geometry verified, visual-equivalence proof নয়;
PDF to Word text-only, PDF OCR rasterizes, forms/other layout loss possible.
Image signature শুধুই visual mark; digital certificate নয়।
Target maximum সব input-এর জন্য অর্জন সম্ভব নয়। Actual size, MET/NOT MET দেখায়।
Signed/macro Word files ও signed PDF-এ পরিবর্তন প্রত্যাখ্যান; encrypted PDF-এর উপযুক্ত password জরুরি।
10 GB synthetic ZIP64/DOCX test highly compressible zero-filled sparse test, real Word বই নয়।
10 GB PDF পরীক্ষা হয়নি। Windows GUI/Docker/PostgreSQL runtime পরীক্ষা হয়নি।
VALIDATION_V4.txt, VALIDATION_V3.txt এবং VALIDATION_V2.txt দেখুন।

৭. V4-এর নতুন সুবিধা
----------------------
Local UI-তে “Queue PDF/DOCX files in background” চালু করুন। একাধিক ফাইল নির্বাচন
করে Resize File-এ চাপলে sequential chunk upload হবে; প্রথম job processing শেষ হওয়ার
আগেই পরের job submit হতে পারে। Job History-এ Running/Queued/Completed count দেখা যাবে;
সেখান থেকে progress, Resume, Cancel, Delete ও Download করুন।
SQL persistent queue: verified uploaded job প্রথমে queued হয়; default এক worker।
১২টি active (waiting/uploading/queued/processing) job পর্যন্ত রাখা যায়। প্রতিটি active
job-র storage reservation আগে হিসাব হয়। RESIZE_WORKERS=2 দিয়ে পর্যাপ্ত RAM ও disk থাকলে
দুই worker পর্যন্ত configure করা যায় (default এক worker পরীক্ষিত; দুই worker load-test হয়নি)।
বড় 10 GB PDF-র ক্ষেত্রে এক worker সুপারিশ।
Redis queue accelerator ঐচ্ছিক; Docker Compose-এ অভ্যন্তরীণ Redis service সংযুক্ত।
Redis unavailable হলে SQL queue চলবে। Redis-এ শুধু job ID থাকবে। Redis runtime পরীক্ষা হয়নি।
Standalone browser-এর নতুন ছোট WebAssembly CRC32 module 1.15KB, 1 MiB CRC chunks;
নিজস্ব self-test ব্যর্থ হলে JavaScript fallback। Benchmark কেবল CRC validation অংশের,
পুরো PDF/DOCX conversion সময়ের নয়। V3 engine/direct mode source অপরিবর্তিত।

৮. Optional developer dashboard ও GitHub Actions
--------------------------------------------------
Main standalone resize-file.html ব্যবহার করতে Node/npm প্রয়োজন নেই। এটি পরীক্ষিত।
React + TypeScript + Tailwind CSS + Vite-এর optional queue dashboard source frontend/
folder-এ আছে। Node.js 22+ হলে একই engine folder থেকে:
    cd frontend
    npm install
    npm run build
    cd ..
    python fastapi_server.py
তারপর http://127.0.0.1:8765/dashboard/ খুলুন।
Vite React build dashboard-dist/ তৈরি করবে; FastAPI একই origin-এ serve করে।
Dockerfile-এ Node multi-stage build আছে। এখানে npm dependencies/React build runtime
উপস্থিত ছিল না, তাই dashboard build/render ও Docker runtime পরীক্ষা করা হয়নি।
Next.js Vite-এর বিকল্প পূর্ণ framework; অকারণে দুইটি একসঙ্গে যোগ করা হয়নি।
Shadcn/UI dependency যোগ করা হয়নি; Tailwind ও React-এর নিজস্ব accessible components রাখা হয়েছে।
GitHub Actions workflow .github/workflows/resize-v4-ci.yml আলাদা developer repository-তে
engine package source সহ রাখলে build এবং tests run করবে। Portfolio-তে শুধু দুই HTML আপলোড যথেষ্ট।
CI workflow-তে Node-based CRC test, portable Python/FastAPI test, frontend build ও Rust build আছে।
Node ও Python test এখানেই pass করেছে; GitHub-hosted workflow run করা হয়নি।
Rust/wasm-bindgen optional example rust-crc/ folder-এ দেওয়া হয়েছে। wasm-pack install করে
    cd rust-crc
    wasm-pack build --target web
source alternative compile হবে (এখানে Rust toolchain unavailable, তাই compile হয়নি)।
Shipped WASM kernel Rust source দিয়ে build করা নয়; build_wasm_crc.py দিয়ে deterministic
standard WASM bytecode তৈরি, সেটিই browser-এ পরীক্ষা হয়েছে।
Source edit করলে python build_wasm_crc.py এবং python rebuild_standalone.py ব্যবহার করুন।
