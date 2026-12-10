FROM rust:1-slim-bookworm AS build
WORKDIR /src
COPY . .
RUN cargo build --release --locked -p moneybox-server

FROM gcr.io/distroless/cc-debian12:nonroot
COPY --from=build /src/target/release/moneybox-server /usr/local/bin/moneybox-server
ENTRYPOINT ["/usr/local/bin/moneybox-server"]
CMD ["serve"]
