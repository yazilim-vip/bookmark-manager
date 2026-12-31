# The app with its local program: ghcr.io/yazilim-vip/bookmark-manager. The workflow release.yml publishes it.
# It only copies files, so a build for another processor type needs no emulation.
# docs/install.md holds the start command. It mounts the bookmark folder at /data, and it names the user who owns the files.
# Take the newest digest of the base before a release:
#   docker buildx imagetools inspect docker.io/library/node:24-alpine
FROM docker.io/library/node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
LABEL org.opencontainers.image.source="https://github.com/yazilim-vip/bookmark-manager" \
      org.opencontainers.image.title="Bookmark Manager" \
      org.opencontainers.image.description="A local bookmark manager that a coding agent can use" \
      org.opencontainers.image.licenses="MIT"
COPY app /srv/app
# The program then reads no config: the folder is /data, and the start command names its place on the computer.
ENV BOOKMARKS_CONTAINER=1
EXPOSE 8080
USER node
ENTRYPOINT ["node", "/srv/app/server/main.mjs", "serve"]
