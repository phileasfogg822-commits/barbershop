FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY migrations ./migrations
RUN mkdir -p uploads && chmod 755 uploads
EXPOSE 3001
CMD ["node", "src/index.js"]
