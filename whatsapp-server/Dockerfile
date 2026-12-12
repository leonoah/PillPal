# For hosts that run containers (Railway, Render, Fly). Mount a volume at /data to keep the WhatsApp session.
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-noto-core ca-certificates git \
  && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_SKIP_DOWNLOAD=1 CHROME_PATH=/usr/bin/chromium HOST=0.0.0.0 PORT=3002 WWEBJS_AUTH_DIR=/data/wwebjs_auth
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY index.js ./
EXPOSE 3002
CMD ["node", "index.js"]
