import React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import { Choose, If, t, v } from "../template";
import EmailTailwind from "../components/EmailTailwind";
import Footer from "../components/Footer";

void React;

// Tailwind's default font-sans, which the app uses, with the platform UI fonts
// spelled out for mail clients that don't understand system-ui.
const appFont =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

const struck = {
  textDecoration: "line-through",
  textDecorationThickness: "2px",
};

// Our own brand, same placeholder as the other emails until the real logo exists.
function BrandHeader() {
  return (
    <Section className="mb-4 px-2">
      <Row>
        <Column className="w-[40px]">
          <Img
            src="https://dummyimage.com/64x64/5b5bd6/ffffff.png&text=%20"
            alt="Company Name"
            width="32"
            height="32"
            style={{ borderRadius: "8px" }}
          />
        </Column>
        <Column>
          <Text className="m-0 text-[15px] font-semibold text-fg">
            Company Name
          </Text>
        </Column>
      </Row>
    </Section>
  );
}

function DetailRow({ label, children, className = "mb-3" }) {
  return (
    <Row className={className}>
      <Column className="w-[120px] pr-3 align-top max-sm:block max-sm:w-full max-sm:pr-0">
        <Text className="m-0 text-[14px] leading-[22px] text-fg-muted">
          {label}
        </Text>
      </Column>
      <Column className="align-top max-sm:block max-sm:w-full">
        {children}
      </Column>
    </Row>
  );
}

function Value({ children, style }) {
  return (
    <Text
      className="m-0 text-[15px] leading-[22px] font-semibold text-fg"
      style={style}
    >
      {children}
    </Text>
  );
}

function OldValue({ children, className = "", style }) {
  return (
    <Text
      className={`m-0 font-semibold text-fg-muted ${className}`}
      style={{ ...struck, ...style }}
    >
      {children}
    </Text>
  );
}

// The confirmation ticket with the old details torn off the top as a voided
// stub. Only the fields that changed appear in the stub. For a recurring
// booking the date is replaced by the repeat pattern, e.g. "Every Monday".
export default function BookingModification() {
  return (
    <EmailTailwind>
      <Html>
        <Head />
        <Preview>{t("BookingModification.preview")}</Preview>
        <Body
          className="m-0 bg-canvas py-8 text-fg"
          style={{ fontFamily: appFont }}
        >
          <Container className="mx-auto max-w-[480px] px-2">
            <BrandHeader />

            <Section
              className="border border-solid border-border bg-bg-raised px-7 max-sm:px-5
                pt-7 pb-7"
              style={{ borderRadius: "16px" }}
            >
              <Heading
                as="h1"
                className="m-0 mb-3 text-[26px] leading-[32px] font-bold text-fg"
                style={{ letterSpacing: "-0.02em" }}
              >
                <If
                  field="Recurrence"
                  otherwise={
                    <If
                      field="EmployeeChanged"
                      otherwise={t("BookingModification.heading_moved")}
                    >
                      {t("BookingModification.heading_updated")}
                    </If>
                  }
                >
                  <If
                    field="EmployeeChanged"
                    otherwise={t("BookingModification.heading_series_moved")}
                  >
                    {t("BookingModification.heading_series_updated")}
                  </If>
                </If>
              </Heading>
              <Text className="m-0 mb-7 text-[15px] leading-[24px] text-fg-muted">
                <If
                  field="Recurrence"
                  otherwise={
                    <If
                      field="EmployeeChanged"
                      otherwise={t("BookingModification.main_text_moved")}
                    >
                      {t("BookingModification.main_text_updated")}
                    </If>
                  }
                >
                  <If
                    field="EmployeeChanged"
                    otherwise={t("BookingModification.main_text_series_moved")}
                  >
                    {t("BookingModification.main_text_series_updated")}
                  </If>
                </If>
              </Text>

              <Section
                className="border border-solid border-border"
                style={{ borderRadius: "12px" }}
              >
                <Section
                  className="bg-bg-sunken px-6 max-sm:px-4 py-4 border-0 border-b
                    border-dashed border-border-strong"
                  style={{
                    borderTopLeftRadius: "12px",
                    borderTopRightRadius: "12px",
                  }}
                >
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
                </Section>

                <Section
                  className="bg-primary-subtle px-6 max-sm:px-4 py-5 border-0 border-b
                    border-dashed border-border-primary"
                >
                  <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg-muted">
                    <If field="Recurrence" otherwise={v("Date")}>
                      {v("Recurrence")}
                    </If>
                  </Text>
                  <Text
                    className="m-0 text-[40px] leading-[48px] max-sm:text-[32px] max-sm:leading-[40px] font-bold text-fg"
                    style={{ letterSpacing: "-0.03em" }}
                  >
                    {v("Time")}
                  </Text>
                  <If field="Recurrence">
                    <Text className="m-0 text-[13px] leading-[20px] text-fg-muted">
                      {t("BookingModification.series_range")}
                    </Text>
                  </If>
                  <Text className="m-0 text-[13px] leading-[20px] text-fg-muted">
                    {v("TimeZone")}
                  </Text>
                </Section>

                <Section className="px-6 max-sm:px-4 py-5">
                  <DetailRow label={t("BookingModification.where")}>
                    <Value>{v("MerchantName")}</Value>
                    <Text className="m-0 text-[14px] leading-[20px] text-fg-muted">
                      {v("Location")}
                    </Text>
                  </DetailRow>
                  <If field="EmployeeName">
                    <DetailRow label={t("BookingModification.with")}>
                      <Value>{v("EmployeeName")}</Value>
                    </DetailRow>
                  </If>
                  <DetailRow label={t("BookingModification.service_name")}>
                    <Value>{v("ServiceName")}</Value>
                  </DetailRow>
                  <DetailRow
                    label={t("BookingModification.price")}
                    className=""
                  >
                    <Value>
                      <Choose
                        field="PriceType"
                        cases={{
                          free: t("Price.free"),
                          from: t("Price.from"),
                        }}
                        fallback={v("Price")}
                      />
                    </Value>
                  </DetailRow>
                </Section>
              </Section>

              <Section className="mt-7">
                <Button
                  href={v("ModifyLink")}
                  className="bg-primary px-5 py-3 text-[15px] font-semibold
                    text-fg-on-primary"
                  style={{ borderRadius: "8px" }}
                >
                  {t("BookingModification.primary_button")}
                </Button>
              </Section>

              <Text className="m-0 mt-5 text-[13px] leading-[20px] text-fg-muted">
                {t("BookingModification.modification_note")}
              </Text>
            </Section>

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}
