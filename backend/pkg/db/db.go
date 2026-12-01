package db

import (
	"context"
	"fmt"
	"net"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/miketsu-inc/reservations/backend/cmd/config"
	"github.com/miketsu-inc/reservations/backend/pkg/assert"
)

type DBTX interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

type AfterConnectFunc func(context.Context, *pgx.Conn) error

func New(ctx context.Context, afterConnect AfterConnectFunc) *pgxpool.Pool {
	cfg := config.LoadEnvVars()

	connURL := url.URL{
		Scheme: "postgres",
		User:   url.UserPassword(cfg.DB_USERNAME, cfg.DB_PASSWORD),
		Host:   net.JoinHostPort(cfg.DB_HOST, cfg.DB_PORT),
		Path:   "/" + cfg.DB_DATABASE,
		// pgx follows libpq and treats "+" in query values literally, so spaces must be "%20"
		RawQuery: strings.ReplaceAll(url.Values{"sslmode": {"disable"}, "search_path": {cfg.DB_SCHEMA}, "timezone": {"UTC"}}.Encode(), "+", "%20"),
	}

	poolConfig, err := pgxpool.ParseConfig(connURL.String())
	assert.Nil(err, "Connection string parsing failed", err)

	poolConfig.AfterConnect = afterConnect

	dbpool, err := pgxpool.NewWithConfig(ctx, poolConfig)
	assert.Nil(err, "Connection to database could not be openned", err)

	return dbpool
}

// Health checks the health of the database connection by pinging the database.
// It returns a map with keys indicating various health statistics.
func Health(db *pgxpool.Pool) map[string]string {
	ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
	defer cancel()

	stats := make(map[string]string)

	// Ping the database
	err := db.Ping(ctx)
	if err != nil {
		stats["status"] = "down"
		stats["error"] = fmt.Sprintf("db down: %v", err)
		return stats
	}

	// Database is up, add more statistics
	stats["status"] = "up"
	stats["message"] = "It's healthy"

	// Get database stats (like open connections, in use, idle, etc.)
	dbStats := db.Stat()
	stats["open_connections"] = strconv.Itoa(int(dbStats.AcquiredConns()))
	stats["in_use"] = strconv.Itoa(int(dbStats.TotalConns()))
	stats["idle"] = strconv.Itoa(int(dbStats.IdleConns()))
	stats["wait_count"] = strconv.FormatInt(dbStats.AcquireCount(), 10)
	stats["wait_duration"] = dbStats.AcquireDuration().String()
	stats["max_idle_closed"] = strconv.FormatInt(dbStats.MaxIdleDestroyCount(), 10)
	stats["max_lifetime_closed"] = strconv.FormatInt(dbStats.MaxLifetimeDestroyCount(), 10)

	// Evaluate stats to provide a health message
	if dbStats.AcquiredConns() > 40 { // Assuming 50 is the max for this example
		stats["message"] = "The database is experiencing heavy load."
	}

	if dbStats.AcquireCount() > 1000 {
		stats["message"] = "The database has a high number of wait events, indicating potential bottlenecks."
	}

	if dbStats.MaxIdleDestroyCount() > int64(dbStats.AcquiredConns())/2 {
		stats["message"] = "Many idle connections are being closed, consider revising the connection pool settings."
	}

	if dbStats.MaxLifetimeDestroyCount() > int64(dbStats.AcquiredConns())/2 {
		stats["message"] = "Many connections are being closed due to max lifetime, consider increasing max lifetime or revising the connection usage pattern."
	}

	return stats
}
