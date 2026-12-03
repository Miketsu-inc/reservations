package repository

import "github.com/miketsu-inc/reservations/backend/pkg/db"

const (
	UniqueUserEmailConstraint                db.ConstraintName = "unique_user_email"
	UniqueUserOauthIdentityConstraint        db.ConstraintName = "unique_user_oauth_identity"
	UniqueBookingParticipantConstraint       db.ConstraintName = "unique_booking_participant"
	UniqueBookingSeriesParticipantConstraint db.ConstraintName = "unique_booking_series_participant"
)
