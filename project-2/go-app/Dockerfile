FROM golang:1.27.4
WORKDIR /app
COPY main.go .
RUN go build -o server main.go
CMD ["./server"]