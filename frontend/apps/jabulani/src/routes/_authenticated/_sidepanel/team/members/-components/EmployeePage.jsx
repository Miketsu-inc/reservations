import {
  Button,
  Card,
  Form,
  Input,
  Select,
  Switch,
} from "@reservations/components";
import { useAuth } from "@reservations/jabulani/lib";
import { MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from "@reservations/lib";
import { Link, useRouter } from "@tanstack/react-router";
import { useMemo, useState } from "react";

const employeeFields = [
  "first_name",
  "last_name",
  "email",
  "phone_number",
  "role",
  "is_active",
];

export default function EmployeePage({ employee, onSave }) {
  const { can } = useAuth();
  const originalData = useMemo(() => {
    return {
      id: employee?.id,
      first_name: employee?.first_name || "",
      last_name: employee?.last_name || "",
      email: employee?.email || "",
      phone_number: employee?.phone_number || "",
      role: employee?.role || "",
      is_user: employee?.is_user || false,
      is_active: employee?.is_active ?? true,
    };
  }, [employee]);
  const [employeeData, setEmployeeData] = useState(originalData);

  const router = useRouter();

  function updateEmployeeData(data) {
    setEmployeeData((prev) => ({ ...prev, ...data }));
  }

  async function submitHandler() {
    const changes = {};

    if (employeeData.id) {
      changes.id = employeeData.id;
    }

    const fields = employeeData.is_user
      ? ["role", "is_active"]
      : employeeFields;

    // first_name, last_name and role cannot be "" as they are required fields
    fields.forEach((field) => {
      if (employeeData[field] === "") {
        changes[field] = null;
      } else {
        changes[field] = employeeData[field];
      }
    });

    await onSave(changes);
  }

  return (
    <div className="flex justify-center">
      <Form
        onSubmit={submitHandler}
        className="flex w-full flex-col gap-4 px-3 lg:w-2/3 lg:px-0 2xl:w-1/2"
      >
        <Card>
          <p className="text-xl font-semibold">
            {employee ? "Edit team member" : "Add new team member"}
          </p>
        </Card>
        <Card styles="flex flex-col gap-4">
          <div className="flex flex-col gap-4 md:flex-row">
            <Input
              id="FirstName"
              name="FirstName"
              type="text"
              labelText="First Name"
              placeholder="Travis"
              maxLength={MAX_NAME_LENGTH}
              value={employeeData.first_name}
              disabled={employeeData.is_user}
              inputData={(data) =>
                updateEmployeeData({ first_name: data.value })
              }
            />
            <Input
              id="LastName"
              name="LastName"
              type="text"
              labelText="Last Name"
              placeholder="Scott"
              maxLength={MAX_NAME_LENGTH}
              value={employeeData.last_name}
              disabled={employeeData.is_user}
              inputData={(data) =>
                updateEmployeeData({ last_name: data.value })
              }
            />
          </div>
          <Input
            id="Email"
            name="Email"
            type="email"
            labelText="Email"
            placeholder="example@gmail.com"
            maxLength={MAX_EMAIL_LENGTH}
            required={false}
            disabled={employeeData.is_user}
            value={employeeData.email}
            inputData={(data) => updateEmployeeData({ email: data.value })}
          />
          <Input
            id="PhoneNumber"
            name="PhoneNumber"
            type="tel"
            labelText="Phone Number"
            placeholder="+36 20 678 2012"
            required={false}
            disabled={employeeData.is_user}
            value={employeeData.phone_number}
            inputData={(data) =>
              updateEmployeeData({ phone_number: data.value })
            }
          />
          <Select
            name="role"
            labelText="Role"
            styles="w-full"
            value={employeeData.role}
            disabled={employee?.role === "owner"}
            options={[
              { value: "staff", label: "Staff" },
              { value: "admin", label: "Admin" },
            ].filter(
              (option) =>
                can.manage(option.value) || option.value === employee?.role
            )}
            allOptions={[
              { value: "staff", label: "Staff" },
              { value: "admin", label: "Admin" },
              { value: "owner", label: "Owner" },
            ]}
            onSelect={(option) => updateEmployeeData({ role: option.value })}
            placeholder="Pick a role"
          />
          <div className="flex flex-row items-center gap-4">
            <p>Is active</p>
            <Switch
              size="large"
              disabled={employee?.role === "owner"}
              defaultValue={employeeData.is_active}
              onSwitch={() =>
                updateEmployeeData({ is_active: !employeeData.is_active })
              }
            />
          </div>

          <div className="flex w-full justify-end gap-2">
            <Link from={router.fullPath}>
              <Button
                variant="secondary"
                styles="sm:py-2 sm:px-4 w-fit p-2"
                buttonText="Cancel"
                type="button"
                onClick={() => router.history.back()}
              />
            </Link>
            <Button
              styles="py-2 px-4"
              variant="primary"
              type="submit"
              buttonText={employee ? "Save" : "Create team member"}
            />
          </div>
        </Card>
      </Form>
    </div>
  );
}
