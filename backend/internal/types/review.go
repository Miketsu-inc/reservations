package types

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"strings"
)

type ReviewStatus struct {
	status string
}

func (s ReviewStatus) String() string {
	return s.status
}

var (
	ReviewStatusPublished = ReviewStatus{"published"}
	ReviewStatusReported  = ReviewStatus{"reported"}
	ReviewStatusRemoved   = ReviewStatus{"removed"}
)

func NewReviewStatus(statusStr string) (ReviewStatus, error) {
	switch strings.ToLower(statusStr) {
	case "published":
		return ReviewStatusPublished, nil
	case "reported":
		return ReviewStatusReported, nil
	case "removed":
		return ReviewStatusRemoved, nil
	default:
		return ReviewStatus{}, fmt.Errorf("invalid review status: %s", statusStr)
	}
}

func (s ReviewStatus) Value() (driver.Value, error) {
	return s.status, nil
}

func (s *ReviewStatus) Scan(src any) error {
	statusStr, ok := src.(string)
	if !ok {
		return fmt.Errorf("value is not a string: %v", src)
	}

	if len(statusStr) == 0 {
		return nil
	}

	status, err := NewReviewStatus(statusStr)
	if err != nil {
		return nil
	}

	*s = status

	return nil
}

func (s ReviewStatus) MarshalJSON() ([]byte, error) {
	return json.Marshal(s.status)
}

type ReportReason struct {
	reason string
}

func (r ReportReason) String() string {
	return r.reason
}

var (
	ReportReasonSpam        = ReportReason{"spam"}
	ReportReasonOffensive   = ReportReason{"offensive"}
	ReportReasonOffTopic    = ReportReason{"off_topic"}
	ReportReasonPrivateInfo = ReportReason{"private_info"}
	ReportReasonOther       = ReportReason{"other"}
)

func NewReportReason(reasonStr string) (ReportReason, error) {
	switch strings.ToLower(reasonStr) {
	case "spam":
		return ReportReasonSpam, nil
	case "offensive":
		return ReportReasonOffensive, nil
	case "off_topic":
		return ReportReasonOffTopic, nil
	case "private_info":
		return ReportReasonPrivateInfo, nil
	case "other":
		return ReportReasonOther, nil
	default:
		return ReportReason{}, fmt.Errorf("invalid report reason: %s", reasonStr)
	}
}

func (r ReportReason) Value() (driver.Value, error) {
	return r.reason, nil
}

func (r *ReportReason) Scan(src any) error {
	reasonStr, ok := src.(string)
	if !ok {
		return fmt.Errorf("value is not a string: %v", src)
	}

	reason, err := NewReportReason(reasonStr)
	if err != nil {
		return err
	}

	*r = reason

	return nil
}

func (r *ReportReason) UnmarshalJSON(data []byte) error {
	var s string
	if err := json.Unmarshal(data, &s); err != nil {
		return err
	}

	reason, err := NewReportReason(s)
	if err != nil {
		return err
	}

	*r = reason

	return nil
}

func (r ReportReason) MarshalJSON() ([]byte, error) {
	return json.Marshal(r.reason)
}
