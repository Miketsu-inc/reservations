import React from "react";
import { Text } from "react-email";
import { If, t, v } from "../template";
import {
  ActionButton,
  Actions,
  BookingEmail,
  DetailRow,
  PriceRow,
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

const struck = { textDecoration: "line-through" };

function OldValue({ className, style, children }) {
  return (
    <Text
      className={`m-0 font-semibold text-fg-muted ${className}`}
      style={{ ...struck, ...style }}
    >
      {children}
    </Text>
  );
}

function ByChange({ series, single }) {
  return (
    <If
      field="Recurrence"
      otherwise={
        <If field="EmployeeChanged" otherwise={single.moved}>
          {single.updated}
        </If>
      }
    >
      <If field="EmployeeChanged" otherwise={series.moved}>
        {series.updated}
      </If>
    </If>
  );
}

export default function BookingModification() {
  return (
    <BookingEmail
      preview={t("BookingModification.preview")}
      heading={
        <ByChange
          single={{
            moved: t("BookingModification.heading_moved"),
            updated: t("BookingModification.heading_updated"),
          }}
          series={{
            moved: t("BookingModification.heading_series_moved"),
            updated: t("BookingModification.heading_series_updated"),
          }}
        />
      }
      intro={
        <ByChange
          single={{
            moved: t("BookingModification.main_text_moved"),
            updated: t("BookingModification.main_text_updated"),
          }}
          series={{
            moved: t("BookingModification.main_text_series_moved"),
            updated: t("BookingModification.main_text_series_updated"),
          }}
        />
      }
      note={t("BookingModification.modification_note")}
    >
      <Ticket>
        <TicketSection tone="sunken" className="py-4">
          <Text className="m-0 mb-2 text-[13px] leading-[20px] font-bold text-fg-muted">
            {t("BookingModification.before")}
          </Text>
          <If field="TimeChanged">
            <OldValue className="text-[14px] leading-[22px]">
              <If field="Recurrence" otherwise={v("OldDate")}>
                {v("OldRecurrence")}
              </If>
            </OldValue>
            <OldValue
              className="text-[28px] leading-[36px] font-bold"
              style={{ letterSpacing: "-0.02em" }}
            >
              {v("OldTime")}
            </OldValue>
          </If>
          <If field="EmployeeChanged">
            <Text className="m-0 mt-1 text-[15px] leading-[22px] text-fg-muted">
              {t("BookingModification.with")}{" "}
              <span className="font-semibold" style={struck}>
                {v("OldEmployeeName")}
              </span>
            </Text>
          </If>
        </TicketSection>

        <TicketSection top={false}>
          <TicketDate>
            <If field="Recurrence" otherwise={v("Date")}>
              {v("Recurrence")}
            </If>
          </TicketDate>
          <TicketTime>{v("Time")}</TicketTime>
          <If field="Recurrence">
            <TicketNote>{t("BookingModification.series_range")}</TicketNote>
          </If>
          <TicketNote>{v("TimeZone")}</TicketNote>
        </TicketSection>

        <TicketDetails>
          <WhereRow label={t("BookingModification.where")} />
          <If field="EmployeeName">
            <DetailRow label={t("BookingModification.with")}>
              <Value>{v("EmployeeName")}</Value>
            </DetailRow>
          </If>
          <DetailRow label={t("BookingModification.service_name")}>
            <Value>{v("ServiceName")}</Value>
          </DetailRow>
          <PriceRow label={t("BookingModification.price")} />
        </TicketDetails>
      </Ticket>

      <Actions>
        <ActionButton href={v("ModifyLink")}>
          {t("BookingModification.primary_button")}
        </ActionButton>
      </Actions>
    </BookingEmail>
  );
}
