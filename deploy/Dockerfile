# The Cloud Run copy of Sexton: nginx serving the built site under /sexton/.
# Nothing is built here. dist/ is built before deploy (scripts/deploy-cloud-run.sh runs npm run build).
# The tag is pinned on purpose, so the same files give the same image.
FROM nginxinc/nginx-unprivileged:1.30.6-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/sexton/
EXPOSE 8080
