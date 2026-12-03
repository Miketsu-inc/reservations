package repository

import "github.com/miketsu-inc/reservations/backend/pkg/db"

const (
	UniqueUserEmailConstraint                db.ConstraintName = "unique_user_email"
	UniqueUserOauthIdentityConstraint        db.ConstraintName = "unique_user_oauth_identity"
	UniqueLocationNameConstraint             db.ConstraintName = "unique_location_name"
	UniqueServiceCategoryNameConstraint      db.ConstraintName = "unique_service_category_name"
	UniqueBlockedTimeTypeNameConstraint      db.ConstraintName = "unique_blocked_time_type_name"
	UniqueBookingParticipantConstraint       db.ConstraintName = "unique_booking_participant"
	UniqueBookingSeriesParticipantConstraint db.ConstraintName = "unique_booking_series_participant"
)
