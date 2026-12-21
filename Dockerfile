FROM python:3.13-alpine
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && apk add --no-cache su-exec
COPY app/ .
COPY docker-entrypoint.sh /usr/local/bin/
ENV PINEAPPLEHOME_DATA=/data PORT=8080 PYTHONUNBUFFERED=1 PUID=1000 PGID=1000
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["python", "server.py"]
