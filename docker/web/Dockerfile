FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY apps/web/package.json apps/web/
RUN npm install --workspace=@task-management/web --include-workspace-root
COPY apps/web ./apps/web
RUN npm run build -w @task-management/web

FROM nginx:1.27-alpine AS runtime
RUN apk add --no-cache wget
COPY docker/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
