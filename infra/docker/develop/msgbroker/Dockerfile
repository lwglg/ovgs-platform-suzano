FROM nats:2.14.2-alpine3.22

EXPOSE 4222 8222 6222

HEALTHCHECK \
    --interval=10s \
    --timeout=5s \
    --retries=3 \
    CMD [ "wget", "-qO-", "http://localhost:8222/healthz" ]

CMD ["-c", "/etc/nats/nats.conf"]
