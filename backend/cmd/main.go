package main

import (
	"context"
	"fmt"
	"log/slog"
	"os"
	"time"

	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/internal/app"
	"github.com/miketsu-inc/reservations/backend/pkg/assert"
)

func main() {
	// pgx uses the local time for db queries
	// and I did not find a way to configure it to not do so
	time.Local = time.UTC

	logger := slog.New(slog.NewJSONHandler(os.Stderr, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}))
	slog.SetDefault(logger)

	cfg := config.LoadEnvVars()
	cfg.Validate()

	ctx := context.Background()

	application, err := app.New(ctx, cfg)
	if err != nil {
		slog.Error("cannot create application", "error", err)
		os.Exit(1)
	}
	defer application.Stop(ctx)

	err = application.Start(ctx)
	assert.Nil(err, fmt.Sprintf("cannot start server: %s", err))
}
