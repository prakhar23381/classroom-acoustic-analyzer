# Backbench web app + analyzer (python app/server.py), for Render or any Docker host
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN mkdir -p recordings
ENV PYTHONUNBUFFERED=1 MPLBACKEND=Agg
# the server listens on $PORT (Render sets it); set BACKBENCH_KEY to require a passcode for changes
CMD ["python", "app/server.py"]
