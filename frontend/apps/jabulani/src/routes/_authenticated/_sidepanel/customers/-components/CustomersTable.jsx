import {
  CheckmarkCircle02Icon,
  Delete02Icon,
  Edit03Icon,
  UnavailableIcon,
  User03Icon,
  UserSwitchIcon,
} from "@hugeicons/core-free-icons";
import { Avatar, DeleteModal, Icon, Loading } from "@reservations/components";
import { ACTIONS, useAuth } from "@reservations/jabulani/lib";
import { toAvatar, useWindowSize } from "@reservations/lib";
import {
  BottomNavAction,
  BottomNavPlusButton,
} from "@reservations/jabulani/components";
import { lazy, Suspense, useState } from "react";
import BookingRing from "./BookingRing";

const Table = lazy(() => import("@reservations/components/Table"));

export default function CustomersTable({
  customersData,
  onDelete,
  onEdit,
  onTransfer,
  onNewItem,
  onBlackList,
  onRowClick,
  noRowsOverlayComponent,
  filters,
}) {
  const { isWindowSmall } = useWindowSize();
  const { can } = useAuth();
  const canManage = can.do(ACTIONS.MANAGE_CUSTOMERS);
  const [selected, setSelected] = useState({
    id: 0,
    first_name: "",
    last_name: "",
  });
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const columnDef = [
    { field: "id", hide: true },
    {
      field: "name",
      headerName: "Name",
      flex: 1,
      resizable: false,
      ...(isWindowSmall ? { minWidth: 180 } : {}),
      valueGetter: (params) => toAvatar(params.data).name,
      cellRenderer: (params) => {
        const { img, initials, name } = toAvatar(params.data);

        return (
          <div className="flex h-full flex-row items-center gap-3">
            <Avatar
              styles={`size-9! text-xs! shrink-0 ${
                params.data.is_blacklisted ? "grayscale opacity-60" : ""
              }`}
              img={img}
              initials={initials}
            />
            <div className="flex flex-col justify-center">
              <p className="flex items-center gap-2 text-sm">
                <span
                  className={params.data.is_blacklisted ? "text-fg-muted" : ""}
                >
                  {name}
                </span>
                {params.data.is_blacklisted && (
                  <span
                    className="bg-danger-subtle text-fg-danger rounded-md px-1.5
                      text-xs leading-5 font-medium"
                  >
                    Blacklisted
                  </span>
                )}
              </p>
              <p className="text-fg-muted text-xs">{params.data.email}</p>
            </div>
          </div>
        );
      },
    },
    {
      field: "phone_number",
      headerName: "Phone number",
      flex: 1,
      resizable: false,
      ...(isWindowSmall ? { minWidth: 120 } : {}),
      cellStyle: {
        display: "flex",
        alignItems: "center",
      },
    },
    {
      field: "booking_history",
      headerName: "Booking history",
      flex: 1,
      resizable: false,
      hide: isWindowSmall,
      cellRenderer: (params) => {
        return (
          <div className="flex h-full flex-row items-center gap-2">
            <p>
              {params.data.times_booked} / {params.data.times_cancelled}
            </p>
            {params.data.times_booked || params.data.times_cancelled ? (
              <BookingRing
                booked={params.data.times_booked}
                cancelled={params.data.times_cancelled}
              />
            ) : (
              <></>
            )}
          </div>
        );
      },
    },
    {
      field: "times_booked",
      headerName: "Total Bookings",
      sort: "desc",
      hide: true,
    },
    {
      field: "times_cancelled",
      headerName: "Cancellations",
      hide: true,
    },
    {
      field: "actions",
      flex: 1,
      headerName: "",
      cellRenderer: (params) => {
        return (
          <div
            key={params.data.id}
            className="flex h-full flex-row items-center justify-center"
          >
            <button
              className="text-fg-muted hover:bg-hover hover:text-fg
                cursor-pointer rounded-lg p-2"
              onClick={() => onEdit(customersData[params.node.sourceRowIndex])}
            >
              <Icon icon={Edit03Icon} styles="size-4.5" />
            </button>
            {canManage &&
              (params.data.is_dummy ? (
                <>
                  {params.data.times_booked || params.data.times_cancelled ? (
                    <button
                      className="text-fg-muted hover:bg-hover hover:text-fg
                        cursor-pointer rounded-lg p-2"
                      onClick={() => onTransfer(params.data.id)}
                    >
                      <Icon icon={UserSwitchIcon} styles="size-4.5" />
                    </button>
                  ) : (
                    <></>
                  )}
                  <button
                    className="text-fg-muted hover:bg-hover hover:text-fg
                      cursor-pointer rounded-lg p-2"
                    onClick={() => {
                      setSelected({
                        id: params.data.id,
                        first_name: params.data.first_name,
                        last_name: params.data.last_name,
                      });
                      setShowDeleteModal(true);
                    }}
                  >
                    <Icon
                      icon={Delete02Icon}
                      styles="size-4.5 text-fg-danger"
                    />
                  </button>
                </>
              ) : (
                // the handler will decide to blacklist or to delete from blacklist
                <>
                  {params.data.is_blacklisted ? (
                    <button
                      className="text-fg-muted hover:bg-hover hover:text-fg
                        cursor-pointer rounded-lg p-2"
                      onClick={() => onBlackList(params.data)}
                    >
                      <Icon icon={CheckmarkCircle02Icon} styles="size-4.5" />
                    </button>
                  ) : (
                    <button
                      className="text-fg-muted hover:bg-hover hover:text-fg
                        cursor-pointer rounded-lg p-2"
                      onClick={() => onBlackList(params.data)}
                    >
                      <Icon icon={UnavailableIcon} styles="size-4.5" />
                    </button>
                  )}
                </>
              ))}
          </div>
        );
      },
      resizable: false,
      sortable: false,
      minWidth: 180,
      maxWidth: 180,
    },
  ];

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col">
      <DeleteModal
        itemName={`${selected.first_name} ${selected.last_name}`}
        open={showDeleteModal}
        onOpenChange={setShowDeleteModal}
        onDelete={() => onDelete(selected)}
      />
      <BottomNavAction>
        <BottomNavPlusButton onClick={onNewItem} aria-label="New customer" />
      </BottomNavAction>
      <Suspense fallback={<Loading />}>
        <Table
          rowData={customersData}
          columnDef={columnDef}
          onNewItem={onNewItem}
          showControls={!isWindowSmall}
          exportName="customers_table"
          onRowClick={onRowClick}
          columnsToExport={[
            "name",
            "email",
            "phone_number",
            "times_booked",
            "times_cancelled",
          ]}
          noRowsOverlayComponent={
            noRowsOverlayComponent || DefaultNoRowsOverlay
          }
          filters={filters}
          rowHeight={64}
        />
      </Suspense>
    </div>
  );
}

function DefaultNoRowsOverlay() {
  return (
    <div className="text-fg-muted mb-16 flex flex-col items-center gap-4 px-2">
      <Icon icon={User03Icon} styles="text-fg-disabled size-12" />
      <div className="flex flex-col items-center gap-2">
        <p className="text-fg text-base font-medium">No customers found</p>
        <p className="text-sm md:w-2/3">
          Once a customer makes a booking or a purchase, their information will
          appear here. You can use this list to track and manage your regular
          clients.
        </p>
      </div>
    </div>
  );
}
