FROM node:22-alpine

WORKDIR /app

COPY package.json server.json glama.json README.md LICENSE ./
COPY bin ./bin

RUN chmod +x /app/bin/libra-logs-mcp.mjs && chown -R node:node /app

USER node

ENTRYPOINT ["node", "/app/bin/libra-logs-mcp.mjs"]
