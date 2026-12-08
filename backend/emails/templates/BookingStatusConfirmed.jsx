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
import { If, IfNot, t, v } from "../template";
import EmailTailwind from "../components/EmailTailwind";
import Footer from "../components/Footer";

void React;

const JABULANI_URL = process.env.JABULANI_URL;

// Tailwind's default font-sans, which the app uses, with the platform UI fonts
// spelled out for mail clients that don't understand system-ui.
const appFont =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function MerchantHeader() {
  return (
    <Section className="mb-4 px-2">
      <Row>
        <Column className="w-[52px]">
          <If field="MerchantLogoUrl">
            <Img
              src={v("MerchantLogoUrl")}
              alt={v("MerchantName")}
              width="40"
              height="40"
              style={{ borderRadius: "10px" }}
            />
          </If>
          {/* same fallback as MerchantLogo in the booking flow */}
          <IfNot field="MerchantLogoUrl">
            <Text
              className="m-0 box-border h-[40px] w-[40px] border border-solid
                border-border bg-bg-raised text-center
                text-[14px] leading-[40px] font-semibold text-fg-muted"
              style={{ borderRadius: "10px" }}
            >
              {v("MerchantInitials")}
            </Text>
          </IfNot>
        </Column>
        <Column>
          <Text className="m-0 text-[16px] font-semibold text-fg">
            {v("MerchantName")}
          </Text>
        </Column>
      </Row>
    </Section>
  );
}

function DetailRow({ label, value, last }) {
  return (
    <Row className={last ? "" : "mb-3"}>
      <Column className="w-[96px] align-top">
        <Text className="m-0 text-[14px] leading-[22px] text-fg-muted">
          {label}
        </Text>
      </Column>
      <Column className="align-top">
        <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg">
          {value}
        </Text>
      </Column>
    </Row>
  );
}

export default function BookingStatusConfirmed() {
  return (
    <EmailTailwind>
      <Html>
        <Head />
        <Preview>{t("BookingStatusConfirmed.preview")}</Preview>
        <Body
          className="m-0 bg-canvas py-8 text-fg"
          style={{ fontFamily: appFont }}
        >
          <Container className="mx-auto max-w-[480px] px-2">
            <MerchantHeader />

            <Section
              className="border border-solid border-border bg-bg-raised px-7
                pt-7 pb-7"
              style={{ borderRadius: "16px" }}
            >
              {/* same treatment as the app's status badges */}
              <Text
                className="m-0 mb-4 inline-block bg-success-subtle px-2.5 py-1
                  text-[13px] leading-[18px] font-semibold text-fg-success"
                style={{ borderRadius: "8px" }}
              >
                {t("BookingStatusConfirmed.status")}
              </Text>
              <Heading
                as="h1"
                className="m-0 mb-3 text-[26px] leading-[32px] font-bold text-fg"
                style={{ letterSpacing: "-0.02em" }}
              >
                {t("BookingStatusConfirmed.heading")}
              </Heading>
              <Text className="m-0 mb-7 text-[15px] leading-[24px] text-fg-muted">
                {t("BookingStatusConfirmed.main_text")}
              </Text>

              <Section
                className="border border-solid border-border"
                style={{ borderRadius: "12px" }}
              >
                <Section
                  className="bg-primary-subtle px-6 py-5 border-0 border-b
                    border-dashed border-border-primary"
                  style={{
                    borderTopLeftRadius: "12px",
                    borderTopRightRadius: "12px",
                  }}
                >
                  <Text className="m-0 text-[15px] leading-[22px] font-semibold text-fg-primary">
                    {v("Date")}
                  </Text>
                  <Text
                    className="m-0 text-[40px] leading-[48px] font-bold text-fg"
                    style={{ letterSpacing: "-0.03em" }}
                  >
                    {v("Time")}
                  </Text>
                  <Text className="m-0 text-[13px] leading-[20px] text-fg-muted">
                    {v("TimeZone")}
                  </Text>
                </Section>
                <Section className="px-6 py-5">
                  <DetailRow
                    label={t("BookingStatusConfirmed.service_name")}
                    value={v("ServiceName")}
                  />
                  <DetailRow
                    label={t("BookingStatusConfirmed.price")}
                    value={v("PriceDisplay")}
                  />
                  <DetailRow
                    label={t("BookingStatusConfirmed.location")}
                    value={v("Location")}
                    last
                  />
                </Section>
              </Section>

              <Section className="mt-7">
                <Button
                  href={`${JABULANI_URL}/calendar`}
                  className="mr-2 mb-2 bg-primary px-5 py-3 text-[15px]
                    font-semibold text-fg-on-primary"
                  style={{ borderRadius: "8px" }}
                >
                  {t("BookingStatusConfirmed.primary_button")}
                </Button>
                <Button
                  href={v("ModifyLink")}
                  className="mb-2 bg-primary-subtle px-5 py-3 text-[15px]
                    font-semibold text-fg-primary"
                  style={{ borderRadius: "8px" }}
                >
                  {t("BookingStatusConfirmed.secondary_button")}
                </Button>
              </Section>

              <Text className="m-0 mt-5 text-[13px] leading-[20px] text-fg-muted">
                {t("BookingStatusConfirmed.modification_note")}
              </Text>
            </Section>

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}
