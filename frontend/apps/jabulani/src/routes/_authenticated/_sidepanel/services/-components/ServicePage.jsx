import {
  Button,
  DeleteModal,
  Form,
  ScrollSpyNav,
  ScrollSpyProvider,
  ScrollSpySection,
} from "@reservations/components";
import {
  FormOverlayFooter,
  TeamMemberMultiSelect,
} from "@reservations/jabulani/components";
import { serviceMutations } from "@reservations/jabulani/api/services";
import { RESOURCES, useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";
import { Block, Link, useRouter } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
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
  employees_required: {
    field: "employee_ids",
    message: "Select at least one team member",
  },
  service_price_required: {
    field: "price",
    message: "Set a price",
  },
  service_price_invalid_precision: {
    field: "price",
    message: "This currency doesn't allow that many decimals",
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
      duration: service?.duration || "",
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
  const deleteService = useMutation(serviceMutations.delete(merchantId));

  const isGroupService = serviceData.booking_type !== "appointment";

  function updateServiceData(data) {
    setServiceData((prev) => ({ ...prev, ...data }));
  }

  function deleteHandler() {
    deleteService.mutate(service.id, {
      onSuccess: () => {
        lastSavedData.current = serviceData;
        router.navigate({
          from: route.fullPath,
          to: "/services",
        });
        showToast({
          message: "Service deleted successfully",
          variant: "success",
        });
      },
      onError: (error) =>
        showToast({ message: error.message, variant: "error" }),
    });
  }

  async function saveService() {
    const phases = normalizeServicePhases(serviceData.phases);

    if (phases.length === 0) throw { code: "service_phases_required" };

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
          className="w-full lg:flex lg:h-full lg:min-h-0 lg:flex-col
            lg:overflow-hidden"
        >
          <div className="mx-auto w-full max-w-6xl max-lg:hidden lg:shrink-0">
            <div className="flex flex-row items-center justify-between p-4">
              <p className="text-xl font-semibold">
                {serviceData.id ? "Edit service" : "New service"}
              </p>
              {canEdit && (
                <Button
                  type="submit"
                  form={SERVICE_FORM_ID}
                  styles="py-2 px-6"
                  variant="primary"
                  buttonText="Save"
                />
              )}
            </div>
          </div>
          <div className="w-full lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            <div
              className="mx-auto grid w-full max-w-6xl grid-cols-1
                lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 lg:px-4"
            >
              <ScrollSpyNav />
              <div className="min-w-0 px-4 pt-4 lg:px-0 lg:pt-0">
                <fieldset disabled={!canEdit} className="contents">
                  <div className="flex flex-col gap-16 max-lg:pb-6">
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
                          name="employee_ids"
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
                {canEdit && (
                  <FormOverlayFooter styles="lg:hidden">
                    <Button
                      type="submit"
                      form={SERVICE_FORM_ID}
                      styles="py-2 px-6 w-full"
                      variant="primary"
                      buttonText="Save"
                    />
                  </FormOverlayFooter>
                )}
              </div>
            </div>
          </div>
        </div>
      </ScrollSpyProvider>
    </Block>
  );
}
