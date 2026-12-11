import {
  Button,
  Form,
  Input,
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
} from "@reservations/components";
import { serviceMutations } from "@reservations/jabulani/api/services";
import { useAuth } from "@reservations/jabulani/lib";
import { useToast } from "@reservations/lib";
import { useMutation } from "@tanstack/react-query";

const SERVER_ERRORS = {
  service_category_name_not_unique: {
    field: "name",
    message: "You already have a category with this name",
  },
};

export default function AddServiceCategoryModal({ isOpen, onClose }) {
  const { showToast } = useToast();
  const { merchantId } = useAuth();
  const createCategory = useMutation(
    serviceMutations.createCategory(merchantId)
  );

  async function submitHandler({ name }) {
    await createCategory.mutateAsync({ name });

    showToast({
      variant: "success",
      message: `New service category added successfully`,
    });

    onClose();
  }

  return (
    <ResponsiveDialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ResponsiveDialogContent>
        <div className="md:w-lg md:p-4">
          <p className="pb-8 text-xl font-semibold">Create a new category</p>
          <p className="pb-6">
            Order your services by categorizing them. The services will get
            displayed under their categories.
          </p>
          <Form
            className="flex flex-col gap-6"
            serverErrors={SERVER_ERRORS}
            onSubmit={submitHandler}
          >
            <Input
              name="name"
              type="text"
              labelText="Category name"
              placeholder="e.g. hair"
              maxLength={50}
            />
            <div className="flex items-center justify-end gap-2">
              <ResponsiveDialogClose asChild>
                <Button
                  styles="py-2 px-4 hidden lg:block"
                  buttonText="Cancel"
                  variant="secondary"
                  type="button"
                />
              </ResponsiveDialogClose>
              <Button
                styles="py-2 px-4 w-full lg:w-auto"
                buttonText="Create"
                variant="primary"
                type="submit"
              />
            </div>
          </Form>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
