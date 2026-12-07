// SPDX-License-Identifier: GPL-3.0-only
package main

import (
	"context"
	"net"
	"net/http"
	"testing"
	"time"
)

// TestLoopbackLifecycle verifies the real embedded application and graceful shutdown.
func TestLoopbackLifecycle(t *testing.T) {
	probe, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	address := probe.Addr().String()
	_ = probe.Close()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	finished := make(chan error, 1)
	go func() { finished <- run(ctx, address) }()
	client := &http.Client{Timeout: time.Second}
	deadline := time.Now().Add(5 * time.Second)
	for {
		response, requestErr := client.Get("http://" + address + "/healthz")
		if requestErr == nil {
			_ = response.Body.Close()
			if response.StatusCode != http.StatusOK {
				t.Fatalf("health status %d", response.StatusCode)
			}
			break
		}
		if time.Now().After(deadline) {
			t.Fatal(requestErr)
		}
		time.Sleep(10 * time.Millisecond)
	}
	cancel()
	select {
	case err := <-finished:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("server did not shut down")
	}
}

// TestInvalidListenAddress prevents accidental exposure on non-loopback interfaces.
func TestInvalidListenAddress(t *testing.T) {
	for _, address := range []string{"invalid", "0.0.0.0:4174", "localhost:4174"} {
		if err := run(context.Background(), address); err == nil {
			t.Fatalf("accepted %q", address)
		}
	}
}

// TestOccupiedPort returns a useful startup failure instead of hanging or changing ports.
func TestOccupiedPort(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if err := run(ctx, listener.Addr().String()); err == nil {
		t.Fatal("expected occupied-port error")
	}
}
