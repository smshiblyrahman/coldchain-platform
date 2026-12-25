FROM node:20-alpine
RUN apk add --no-cache openssl
WORKDIR /app

COPY package.json ./
RUN npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

EXPOSE 5000
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && npm start"]
