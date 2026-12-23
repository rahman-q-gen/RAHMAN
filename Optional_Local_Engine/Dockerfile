FROM node:22-alpine AS ui
WORKDIR /src/frontend
COPY frontend/package.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer libreoffice-calc libreoffice-impress tesseract-ocr tesseract-ocr-eng tesseract-ocr-ben fonts-noto-core fonts-liberation && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt requirements-postgresql.txt requirements-server.txt ./
RUN pip install --no-cache-dir -r requirements-server.txt
COPY fastapi_server.py server.py job_db.py redis_queue.py locking.py worker_runner.py engine.py resize-file.html direct_resize.py ./
COPY --from=ui /src/dashboard-dist /app/dashboard-dist
RUN useradd --create-home --uid 10001 resize && mkdir /data && chown resize:resize /data
USER resize
ENV RESIZE_TMP=/data/jobs
EXPOSE 8765
CMD ["python","fastapi_server.py","--bind","0.0.0.0"]
