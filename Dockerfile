# The app with a small web server: ghcr.io/yazilim-vip/bookmark-manager. The workflow release.yml publishes it.
# It only copies files, so a build for another processor type needs no emulation.
# The base runs without root rights. Take its newest digest before a release:
#   docker buildx imagetools inspect docker.io/nginxinc/nginx-unprivileged:alpine-slim
FROM docker.io/nginxinc/nginx-unprivileged:alpine-slim@sha256:a8cb0f33d51fa107c96fd2bd3a71aaf564ec131e9d2bdf8700944f0ed8b170d7
LABEL org.opencontainers.image.source="https://github.com/yazilim-vip/bookmark-manager" \
      org.opencontainers.image.title="Bookmark Manager" \
      org.opencontainers.image.description="A local bookmark manager without a browser extension" \
      org.opencontainers.image.licenses="MIT"
COPY container/default.conf /etc/nginx/conf.d/default.conf
COPY app /srv/app
# The scripts of the base change its settings at the start. This image needs none of them.
ENTRYPOINT ["nginx", "-g", "daemon off;"]
