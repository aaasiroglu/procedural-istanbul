# The project site and the 3D twin on your own server, with İBB's feed proxied live (GitHub Pages can only show a copy).
#   docker build -f deploy/Dockerfile -t procedural-istanbul .
#   docker run -p 8080:80 procedural-istanbul      → http://localhost:8080/app/
FROM nginx:1.29-alpine
# Another server with the same three endpoints can take İBB's place, e.g. a mirror inside a closed network.
ENV TRAFFIC_UPSTREAM=https://tkmservices.ibb.gov.tr \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docs /usr/share/nginx/html
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/healthz || exit 1
