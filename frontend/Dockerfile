FROM node:24-alpine AS dev

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

FROM dev AS build

RUN npm run build

# Production: static bundle served by nginx, which also proxies /api and /health
FROM nginx:1.29-alpine AS prod

ENV API_PROXY_TARGET=http://backend:8000
# The nginx image runs envsubst on /etc/nginx/templates/*.template at startup.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
