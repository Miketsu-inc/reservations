import {
  Button,
  DeleteModal,
  Form,
  ScrollSpyNav,
  ScrollSpyProvider,
  ScrollSpySection,
} from "@reservations/components";
import { TeamMemberMultiSelect } from "@reservations/jabulani/components";
import { RESOURCES, useAuth } from "@reservations/jabulani/lib";
import { invalidateLocalStorageAuth, useToast } from "@reservations/lib";
import { Block, Link, useRouter } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import ProductAdder from "./ProductAdder";
import { ServiceBasicDetails } from "./ServiceBasicDetails";
import ServiceBookingSettings from "./ServiceBookingSettings";
import { ServicePricingDuration } from "./ServicePricingDuration";
import { canEditService, normalizeServicePhases } from "./servicehooks";

const SERVICE_FORM_ID = "service-form";

const SERVER_ERRORS = {
  service_phases_required: {
    field: "duration",
    message: "Set a duration",
  },
  group_service_requires_max_participants: {
    field: "max_participants",
    message: "Set the max capacity",
  },
};

export default function ServicePage({
  // Fix for react compiler bug
  //
  // The new-service route does not provide a service. Providing a default value here
  // keeps React Compiler's generated memo-cache checks from dereferencing an
  // undefined value before the optional-chain fallback can run.
  service = {},
  categories,
  products,
  onSave,
  route,
}) {
  const { merchantId, employeeId, can } = useAuth();
  const canEdit = !service?.id || canEditService(can, service.employee_ids);
  const canEditAll = can.editAll(RESOURCES.SERVICES);

  const originalData = useMemo(
    () => ({
      id: service?.id,
      booking_type: service?.booking_type ?? "appointment",
      name: service?.name || "",
      description: service?.description || "",
      color: service?.color || "#2334b8",
      price: service?.price ?? null,
      price_type: service?.price_type || "fixed",
      category_id: service?.category_id || null,
      is_active: service?.is_active ?? true,
      duration: service?.total_duration || "",
      duration_unit: service?.duration_unit || "min",
      min_participants: service?.min_participants || undefined,
      max_participants: service?.max_participants || undefined,
      settings: {
        cancel_deadline: service?.settings?.cancel_deadline ?? null,
        booking_window_min: service?.settings?.booking_window_min ?? null,
        booking_window_max: service?.settings?.booking_window_max ?? null,
        buffer_time: service?.settings?.buffer_time ?? null,
        approval_policy: service?.settings?.approval_policy ?? null,
      },
      phases: service?.phases || [],
      employee_ids: service?.employee_ids || (canEditAll ? [] : [employeeId]),
      used_products: service?.used_products || [],
    }),
    [service, canEditAll, employeeId]
  );
  const router = useRouter();
  const [serviceData, setServiceData] = useState(originalData);
  const lastSavedData = useRef(originalData);

  // reads the ref at call time, so a save right before navigating doesn't block it
  const hasUnsavedChanges = () =>
    JSON.stringify(serviceData) !== JSON.stringify(lastSavedData.current);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const { showToast } = useToast();

  const isGroupService = serviceData.booking_type !== "appointment";

  function updateServiceData(data) {
    setServiceData((prev) => ({ ...prev, ...data }));
  }

  async function deleteHandler() {
    const response = await fetch(
      `/api/v1/merchants/${merchantId}/services/${service.id}`,
      {
        method: "DELETE",
        headers: {
          Accept: "application/json",
          "content-type": "application/json",
        },
      }
    );

    if (!response.ok) {
      invalidateLocalStorageAuth(response.status);
      const result = await response.json();
      showToast({ message: result.error.message, variant: "error" });
    } else {
      lastSavedData.current = serviceData;
      router.navigate({
        from: route.fullPath,
        to: "/services",
      });
      showToast({
        message: "Service deleted successfully",
        variant: "success",
      });
    }
  }

  async function saveService() {
    const phases = normalizeServicePhases(serviceData.phases);

    if (phases.length === 0) {
      showToast({
        message: "Please set a duration",
        variant: "error",
      });
      return;
    }

    if (serviceData.employee_ids.length === 0) {
      showToast({
        message: "Select at least one team member",
        variant: "error",
      });
      return;
    }

    const data = {
      ...serviceData,
      phases: isGroupService
        ? [{ ...phases[0], sequence: 1, phase_type: "active" }]
        : phases,
    };

    delete data.duration;
    delete data.duration_unit;

    await onSave(data);

    lastSavedData.current = serviceData;
    router.navigate({ from: route.fullPath, to: "/services" });
  }

  return (
    <Block
      shouldBlockFn={() =>
        hasUnsavedChanges() &&
        !confirm("You have unsaved changes, are you sure you want to leave?")
      }
      enableBeforeUnload={hasUnsavedChanges}
    >
      {service?.id && (
        <DeleteModal
          open={showDeleteModal}
          onOpenChange={setShowDeleteModal}
          onDelete={deleteHandler}
          itemName={service.name}
        />
      )}
      <ScrollSpyProvider scrollOffset={80}>
        <div
          className="w-full md:flex md:h-full md:min-h-0 md:flex-col
            md:overflow-hidden"
        >
          <div className="mx-auto w-full max-w-6xl md:shrink-0">
            <div
              className="flex flex-row items-center justify-between px-4 pt-6
                pb-2 md:shrink-0 md:py-4"
            >
              <p className="text-xl font-semibold">
                {serviceData.id ? "Edit service" : "New service"}
              </p>
              {canEdit && (
                <div
                  className="bg-bg-raised border-t-border fixed bottom-0 left-0
                    z-30 w-full border-t p-4 md:static md:w-auto md:border-t-0
                    md:bg-transparent md:p-0"
                >
                  <Button
                    type="submit"
                    form={SERVICE_FORM_ID}
                    styles="py-2 px-6 w-full"
                    variant="primary"
                    buttonText="Save"
                  />
                </div>
              )}
            </div>
          </div>
          <div className="w-full md:min-h-0 md:flex-1 md:overflow-y-auto">
            <div
              className="mx-auto grid w-full max-w-6xl grid-cols-1
                md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 md:px-4"
            >
              <ScrollSpyNav />
              <div className="min-w-0 px-4 pt-4 pb-16 md:px-0 md:pt-0 md:pb-0">
                <fieldset disabled={!canEdit} className="contents">
                  <div className="flex flex-col gap-16">
                    <Form
                      id={SERVICE_FORM_ID}
                      className="flex flex-col gap-16"
                      onSubmit={saveService}
                      serverErrors={SERVER_ERRORS}
                    >
                      <ScrollSpySection id="basicDetails" label="Basic details">
                        <p className="mb-5 font-semibold">Basic details</p>
                        <ServiceBasicDetails
                          service={serviceData}
                          categories={categories}
                          onUpdate={updateServiceData}
                        />
                      </ScrollSpySection>
                      <ScrollSpySection
                        id="pricingDuration"
                        label="Pricing & duration"
                      >
                        <p className="mb-5 font-semibold">Pricing & duration</p>
                        <ServicePricingDuration
                          service={serviceData}
                          setService={setServiceData}
                          onUpdate={updateServiceData}
                        />
                      </ScrollSpySection>
                      <ScrollSpySection id="teamMembers" label="Team members">
                        <p className="mb-5 font-semibold">Team members</p>
                        <TeamMemberMultiSelect
                          values={serviceData.employee_ids}
                          disabled={!canEditAll}
                          onSelect={(employeeIds) =>
                            updateServiceData({ employee_ids: employeeIds })
                          }
                        />
                        {service?.id && (
                          <div className="pt-8">
                            <p className="font-medium">
                              Advanced team member settings
                            </p>
                            <p className="text-fg-muted text-sm">
                              Manage assignments and override service defaults.
                            </p>
                            <Link
                              to={`/services/team-member-settings/${service.id}`}
                              className="text-fg-primary inline-block py-2
                                text-sm hover:underline"
                            >
                              Advanced settings
                            </Link>
                          </div>
                        )}
                      </ScrollSpySection>
                    </Form>
                    <ScrollSpySection id="products" label="Products">
                      <p className="mb-5 font-semibold">Products</p>
                      <ProductAdder
                        availableProducts={products}
                        usedProducts={serviceData.used_products}
                        onUpdate={(updated) =>
                          updateServiceData({ used_products: updated })
                        }
                      />
                    </ScrollSpySection>
                    <ScrollSpySection id="bookings" label="Bookings">
                      <p className="mb-5 font-semibold">Bookings</p>
                      <ServiceBookingSettings
                        onUpdate={updateServiceData}
                        settings={serviceData.settings}
                      />
                    </ScrollSpySection>
                    {service?.id && canEdit && (
                      <Button
                        type="button"
                        styles="py-4 mb-2 shadow-none bg-transparent
                          hover:bg-transparent! text-fg-danger!"
                        buttonText="Delete service"
                        onClick={() => setShowDeleteModal(true)}
                      ></Button>
                    )}
                  </div>
                </fieldset>
              </div>
            </div>
          </div>
        </div>
      </ScrollSpyProvider>
    </Block>
  );
}
