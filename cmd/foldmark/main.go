// SPDX-License-Identifier: GPL-3.0-only
// Command foldmark runs the M1 browser prototype on a loopback address.
package main

import (
	"context"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/olelbis/foldmark-public/frontend"
	"github.com/olelbis/foldmark-public/internal/appserver"
)

// run validates the address, serves embedded assets, and shuts down on cancellation.
func run(ctx context.Context, address string) error {
	host, _, err := net.SplitHostPort(address)
	if err != nil || (host != "127.0.0.1" && host != "::1") {
		return fmt.Errorf("use a numeric loopback address, such as 127.0.0.1:4174")
	}
	assets, err := fs.Sub(frontend.Assets, "dist")
	if err != nil {
		return fmt.Errorf("load editor build: %w", err)
	}
	handler, err := appserver.New(assets)
	if err != nil {
		return err
	}
	listener, err := net.Listen("tcp", address)
	if err != nil {
		return fmt.Errorf("listen on %s: %w", address, err)
	}
	server := &http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second}
	go func() {
		<-ctx.Done()
		shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdown)
	}()
	log.Printf("Foldmark M1 prototype: http://%s", listener.Addr())
	if err := server.Serve(listener); err != nil && err != http.ErrServerClosed {
		return fmt.Errorf("serve editor: %w", err)
	}
	return nil
}

// main binds command-line options and the operating system's shutdown signals.
func main() {
	address := flag.String("addr", "127.0.0.1:4174", "numeric loopback listen address")
	flag.Parse()
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()
	if err := run(ctx, *address); err != nil {
		log.Fatal(err)
	}
}
