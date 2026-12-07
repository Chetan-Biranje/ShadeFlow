FROM node:24-bookworm-slim
WORKDIR /shadeflow
ENV NEXT_TELEMETRY_DISABLED=1
COPY --chown=node:node . .
RUN chown node:node /shadeflow
USER node
RUN npm ci && npm run build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "apps/web", "--hostname", "0.0.0.0"]
