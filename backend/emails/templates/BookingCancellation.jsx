import React from "react";
import { Column, Row } from "react-email";
import { If, t, v } from "../template";
import {
  ActionButton,
  Actions,
  BookingEmail,
  DateOrRecurrence,
  DetailRow,
  SeriesRange,
  Ticket,
  TicketDate,
  TicketDetails,
  TicketNote,
  TicketSection,
  TicketTime,
  Value,
  WhereRow,
} from "../components/BookingEmail";

void React;

export default function BookingCancellation() {
  return (
    <BookingEmail
      preview={t("BookingCancellation.preview")}
      heading={
        <If field="Recurrence" otherwise={t("BookingCancellation.heading")}>
          {t("BookingCancellation.heading_series")}
        </If>
      }
      intro={
        <If field="Recurrence" otherwise={t("BookingCancellation.main_text")}>
          {t("BookingCancellation.main_text_series")}
        </If>
      }
      note={t("BookingCancellation.contact_note")}
    >
      <Ticket>
        <TicketSection tone="sunken">
          <Row>
            <Column className="align-top">
              <TicketDate>
                <DateOrRecurrence />
              </TicketDate>
            </Column>
            <Column className="align-top" align="right">
              <TicketDate className="text-fg-danger">
                {t("BookingCancellation.cancelled")}
              </TicketDate>
            </Column>
          </Row>
          <TicketTime
            className="text-fg-muted"
            style={{ textDecoration: "line-through" }}
          >
            {v("Time")}
          </TicketTime>
          <SeriesRange />
          <TicketNote>{v("TimeZone")}</TicketNote>
        </TicketSection>
        <TicketDetails>
          <WhereRow label={t("BookingCancellation.where")} />
          <DetailRow label={t("BookingCancellation.service_name")} className="">
            <Value>{v("ServiceName")}</Value>
          </DetailRow>
          <If field="Reason">
            <DetailRow
              label={t("BookingCancellation.reason")}
              className="mt-3"
              labelClassName="text-fg-danger"
            >
              <Value>{v("Reason")}</Value>
            </DetailRow>
          </If>
        </TicketDetails>
      </Ticket>

      <Actions>
        <ActionButton href={v("NewBookingLink")}>
          {t("BookingCancellation.primary_button")}
        </ActionButton>
      </Actions>
    </BookingEmail>
  );
}
