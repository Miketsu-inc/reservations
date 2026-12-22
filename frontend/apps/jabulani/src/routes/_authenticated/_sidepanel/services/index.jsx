import { ArrowDown01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import {
  Button,
  DeleteModal,
  Icon,
  Loading,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
  SearchInput,
  ServerError,
} from "@reservations/components";
import {
  serviceMutations,
  serviceQueries,
} from "@reservations/jabulani/api/services";
import {
  BottomNavAction,
  BottomNavPlusButton,
  MenuBackLink,
} from "@reservations/jabulani/components";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { useToast, useWindowSize } from "@reservations/lib";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import AddServiceCategoryModal from "./-components/AddServiceCategoryModal";
import ServiceCard from "./-components/ServiceCard";
import ServiceCategorySection from "./-components/ServiceCategorySection";

function reorderArray(items, itemId, direction) {
  const currentIndex = items.findIndex((item) => item.id === itemId);
  const itemIds = items.map((item) => item.id);

  // remove id from item ids
  itemIds.splice(currentIndex, 1);

  if (direction === "forward") {
    if (currentIndex === 0) return null;
    // put id one index before it's original spot
    itemIds.splice(currentIndex - 1, 0, itemId);
  } else if (direction === "backward") {
    if (currentIndex === items.length - 1) return null;
    // put id on index after it's original spot
    itemIds.splice(currentIndex + 1, 0, itemId);
  } else {
    console.error("wrong direction ", direction);
    return null;
  }

  return itemIds;
}

export const Route = createFileRoute("/_authenticated/_sidepanel/services/")({
  component: ServicesPage,
  loader: async ({
    context: {
      queryClient,
      authContext: { merchantId },
    },
  }) => {
    await queryClient.query({
      ...serviceQueries.list(merchantId),
      staleTime: "static",
    });
  },
  errorComponent: ({ error }) => {
    return <ServerError error={error.message} />;
  },
});

function ServicesPage() {
  const [serverError, setServerError] = useState();
  const { showToast } = useToast();
  const { merchantId, can } = useAuth();
  const canManageServices = can.do(ACTIONS.MANAGE_SERVICES);
  const { isWindowSmall } = useWindowSize();

  const [selected, setSelected] = useState({ id: 0, name: "" });
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [searchText, setSearchText] = useState("");

  const {
    data: services,
    isLoading,
    isError,
    error,
  } = useQuery(serviceQueries.list(merchantId));
  const deleteService = useMutation(serviceMutations.delete(merchantId));
  const reorderServices = useMutation(serviceMutations.reorder(merchantId));
  const reorderCategories = useMutation(
    serviceMutations.reorderCategories(merchantId)
  );

  if (isLoading) {
    return <Loading />;
  }

  if (isError) {
    return <ServerError error={error.message} />;
  }

  const filteredServicesGroupedByCategories = services.map((category) => ({
    ...category,
    services: category.services.filter((service) =>
      service.name.toLowerCase().includes(searchText.toLowerCase())
    ),
  }));

  function deleteHandler(selected) {
    deleteService.mutate(selected.id, {
      onSuccess: () => {
        setServerError();
        showToast({
          message: "Service deleted successfully",
          variant: "success",
        });
      },
      onError: (error) => setServerError(error.message),
    });
  }

  function moveCategoryHandler(id, direction) {
    const categories = services.filter((category) => category.id !== null);
    if (categories.length === 1) return;

    const categoryIds = reorderArray(categories, id, direction);
    if (!categoryIds) return;

    reorderCategories.mutate(categoryIds, {
      onSuccess: () => {
        setServerError();
        showToast({
          message: "Service categories reordered successfully",
          variant: "success",
        });
      },
      onError: (error) => setServerError(error.message),
    });
  }

  function moveServiceHandler(categoryId, id, direction) {
    const servicesInCategory = services.find(
      (category) => category.id === categoryId
    ).services;
    if (servicesInCategory.length === 1) return;

    const serviceIds = reorderArray(servicesInCategory, id, direction);
    if (!serviceIds) return;

    reorderServices.mutate(
      { categoryId, serviceIds },
      {
        onSuccess: () => {
          setServerError();
          showToast({
            message: "Services reordered successfully",
            variant: "success",
          });
        },
        onError: (error) => setServerError(error.message),
      }
    );
  }

  return (
    <div className="flex justify-center px-4 pt-4">
      <div className="w-full max-w-4xl">
        <DeleteModal
          itemName={selected.name}
          open={showDeleteModal}
          onOpenChange={setShowDeleteModal}
          onDelete={() => deleteHandler(selected)}
        />
        <AddServiceCategoryModal
          isOpen={showAddCategoryModal}
          onClose={() => setShowAddCategoryModal(false)}
        />
        <MenuBackLink />
        <h1 className="pb-6 text-xl font-semibold">Services</h1>
        <div className="flex flex-col gap-6">
          <div className="flex w-full flex-col">
            <ServerError error={serverError} />
            <div className="flex flex-row items-center justify-between">
              <SearchInput
                searchText={searchText}
                onChange={(text) => setSearchText(text)}
              />
              {isWindowSmall ? (
                <BottomNavAction>
                  <NewServiceMenu
                    canManageServices={canManageServices}
                    onAddCategory={() => setShowAddCategoryModal(true)}
                    isFloating
                  />
                </BottomNavAction>
              ) : (
                <NewServiceMenu
                  canManageServices={canManageServices}
                  onAddCategory={() => setShowAddCategoryModal(true)}
                />
              )}
            </div>
          </div>
          <ul className="flex flex-col gap-4">
            {filteredServicesGroupedByCategories.map((category) => (
              <li className="w-full" key={category.id}>
                <ServiceCategorySection
                  category={category}
                  // -1 due to uncategorized. Which should always be the last
                  categoryCount={services.length - 1}
                  onMove={moveCategoryHandler}
                >
                  <ul className="flex flex-col gap-2">
                    {category.services.map((service) => (
                      <li className="w-full" key={service.id}>
                        <ServiceCard
                          service={service}
                          serviceCount={category.services.length}
                          onDelete={() => {
                            setSelected({ name: service.name, id: service.id });
                            setShowDeleteModal(true);
                          }}
                          onMove={(id, direction) =>
                            moveServiceHandler(category.id, id, direction)
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </ServiceCategorySection>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function NewServiceMenu({ canManageServices, onAddCategory, isFloating }) {
  if (!canManageServices) {
    return (
      <Link to="/services/new">
        {isFloating ? (
          <BottomNavPlusButton aria-label="New service" />
        ) : (
          <Button
            variant="primary"
            styles="py-2.5 pr-3 pl-2.5 text-sm w-fit md:py-2"
            buttonText="New Service"
          >
            <Icon icon={PlusSignIcon} styles="size-4 mr-1.5" />
          </Button>
        )}
      </Link>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        {isFloating ? (
          <BottomNavPlusButton />
        ) : (
          <Button
            styles="py-2.5 pr-2.5 pl-3.5 text-sm md:py-2"
            childSide="right"
            variant="primary"
            buttonText="New"
          >
            <Icon icon={ArrowDown01Icon} styles="size-4 ml-1.5" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side={isFloating ? "top" : undefined}
        sideOffset={isFloating ? 8 : undefined}
      >
        <div
          className="*:hover:bg-hover flex flex-col items-start *:w-full
            *:rounded-lg *:p-2"
        >
          <Link to="/services/new">Service</Link>
          <PopoverClose asChild>
            <button
              onClick={onAddCategory}
              className="cursor-pointer text-left"
            >
              Category
            </button>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
