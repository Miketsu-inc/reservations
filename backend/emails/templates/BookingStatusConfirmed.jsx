import React from "react";
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Section,
  Text,
} from "react-email";
import { t, v } from "../template";
import EmailTailwind from "../components/EmailTailwind";
import Footer from "../components/Footer";
import LogoHeader from "../components/LogoHeader";

void React;

const JABULANI_URL = process.env.JABULANI_URL;

export default function BookingStatusConfirmed() {
  return (
    <EmailTailwind>
      <Html>
        <Head />
        <Preview>{t("BookingStatusConfirmed.preview")}</Preview>
        <Body className="bg-canvas font-sans text-fg">
          <Container
            className="mx-auto max-w-md bg-bg-raised p-4"
            style={{ borderRadius: "6px" }}
          >
            <LogoHeader />
            <Heading
              as="h1"
              className="mb-[16px] text-[22px] font-bold text-fg"
            >
              {t("BookingStatusConfirmed.heading")}
            </Heading>

            <Text className="mb-6 text-sm">
              {t("BookingStatusConfirmed.main_text")}
            </Text>

            <Section
              className="mb-6 bg-bg-sunken pt-3 pr-4 pb-4 pl-4 text-fg border-l-2 border-l-success"
              style={{
                borderRadius: "6px",
              }}
            >
              <Row>
                <Column>
                  <Text
                    className="m-0 text-xs font-medium tracking-wide
                      text-fg-muted uppercase"
                  >
                    {v("Date")}
                  </Text>
                </Column>
                <Column className="w-[110px]" align="right">
                  <Text
                    className="m-0 inline-block border-2 border-success px-1.5
                      py-0.5 text-[14px] font-medium text-fg-success"
                    style={{ borderRadius: "6px" }}
                  >
                    {t("BookingStatusConfirmed.confirmed")}
                  </Text>
                </Column>
              </Row>

              <Text className="mb-4 text-2xl font-bold text-fg">
                {v("Time")}
              </Text>

              <Text className="text-sm">
                <span className="font-semibold">
                  {t("BookingStatusConfirmed.timezone")}
                </span>
                {v("TimeZone")}
              </Text>

              <Text className="text-sm">
                <span className="font-semibold">
                  {t("BookingStatusConfirmed.service_name")}
                </span>
                {v("ServiceName")}
              </Text>
              <Text className="m-0 text-sm">
                <span className="font-semibold">
                  {t("BookingStatusConfirmed.location")}
                </span>
                {v("Location")}
              </Text>
            </Section>

            <Section className="mb-8 text-left">
              <Button
                href={`${JABULANI_URL}/calendar`}
                className="mr-2 inline-block w-fit bg-primary px-4 py-3
                  text-[14px] font-medium text-fg-on-primary"
                style={{
                  boxSizing: "border-box",
                  borderRadius: "6px",
                }}
              >
                {t("BookingStatusConfirmed.primary_button")}
              </Button>
              <Button
                href={v("ModifyLink")}
                className="ml-2 inline-block w-fit bg-primary-subtle px-4 py-3
                  text-[14px] font-semibold text-fg-primary"
                style={{
                  boxSizing: "border-box",
                  borderRadius: "6px",
                }}
              >
                {t("BookingStatusConfirmed.secondary_button")}
              </Button>
            </Section>

            <Text className="mb-6 text-xs text-fg-muted">
              {t("BookingStatusConfirmed.modification_note")}
            </Text>

            <Hr className="mt-4 border-border" />

            <Footer />
          </Container>
        </Body>
      </Html>
    </EmailTailwind>
  );
}
