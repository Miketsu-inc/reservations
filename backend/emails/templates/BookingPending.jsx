import React from "react";
import { If, t, v } from "../template";
import {
  ActionButton,
  Actions,
  BookingEmail,
  DateOrRecurrence,
  DetailRow,
  PriceRow,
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

export default function BookingPending() {
  return (
    <BookingEmail
      preview={t("BookingPending.preview")}
      heading={
        <If field="Recurrence" otherwise={t("BookingPending.heading")}>
          {t("BookingPending.heading_series")}
        </If>
      }
      intro={
        <If
          field="Recurrence"
          otherwise={
            <If
              field="AddedByMerchant"
              otherwise={t("BookingPending.main_text")}
            >
              {t("BookingPending.main_text_merchant")}
            </If>
          }
        >
          {t("BookingPending.main_text_series")}
        </If>
      }
      note={t("BookingPending.modification_note")}
    >
      <Ticket>
        <TicketSection tone="sunken">
          <TicketDate>
            <DateOrRecurrence />
          </TicketDate>
          <TicketTime>{v("Time")}</TicketTime>
          <SeriesRange />
          <TicketNote>{v("TimeZone")}</TicketNote>
        </TicketSection>
        <TicketDetails>
          <WhereRow label={t("BookingPending.where")} />
          <If field="EmployeeName">
            <DetailRow label={t("BookingPending.with")}>
              <Value>{v("EmployeeName")}</Value>
            </DetailRow>
          </If>
          <DetailRow label={t("BookingPending.service_name")}>
            <Value>{v("ServiceName")}</Value>
          </DetailRow>
          <PriceRow label={t("BookingPending.price")} />
        </TicketDetails>
      </Ticket>

      <Actions>
        <ActionButton href={v("ModifyLink")}>
          {t("BookingPending.primary_button")}
        </ActionButton>
      </Actions>
    </BookingEmail>
  );
}
