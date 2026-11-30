import {
  Button,
  CloseButton,
  Form,
  Input,
  Modal,
  ModalClose,
  ModalContent,
  Select,
  Textarea,
} from "@reservations/components";
import {
  convertFromBaseUnit,
  convertToBaseUnit,
  unitConversionMap,
  unitOptions,
} from "@reservations/lib";
import { useState } from "react";

const defaultProductData = {
  id: null,
  name: "",
  description: "",
  price: {
    number: "",
    currency: "HUF",
  },
  duration: "",
  max_amount: "",
  max_amount_unit: "",
  current_amount: "",
  current_amount_unit: "",
  services: [],
};

export default function ProductModal({ data, isOpen, onClose, onSubmit }) {
  const [productData, setProductData] = useState(
    data
      ? {
          ...data,
          current_amount: convertFromBaseUnit(data.current_amount, data.unit)
            .value,
          current_amount_unit: convertFromBaseUnit(
            data.current_amount,
            data.unit
          ).unit,
          max_amount: convertFromBaseUnit(data.max_amount, data.unit).value,
          max_amount_unit: convertFromBaseUnit(data.max_amount, data.unit).unit,
          services: data.services || [],
        }
      : defaultProductData
  );

  function submitHandler() {
    const currentBase = convertToBaseUnit(
      productData.current_amount,
      productData.current_amount_unit
    );

    const maxBase = convertToBaseUnit(
      productData.max_amount,
      productData.max_amount_unit
    );

    let didChange = false;

    if (data) {
      for (var key in productData) {
        if (productData[key] !== data[key]) {
          didChange = true;
        }
      }
    } else {
      didChange = true;
    }
    if (didChange) {
      onSubmit({
        id: productData.id,
        name: productData.name,
        description: productData.description,
        price: productData.price?.number ? productData.price : null,
        unit: unitConversionMap[productData.current_amount_unit].base,
        max_amount: maxBase,
        current_amount: currentBase,
      });
    }

    setProductData(defaultProductData);
    onClose();
  }

  function updateProductData(data) {
    setProductData((prev) => ({ ...prev, ...data }));
  }

  return (
    <Modal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <ModalContent>
        <Form onSubmit={submitHandler} className="m-2 mx-3">
          <div className="flex flex-col">
            <div className="my-1 flex flex-row items-center justify-between">
              <p className="text-lg md:text-xl">Product</p>
              <ModalClose asChild>
                <CloseButton />
              </ModalClose>
            </div>
            <hr className="py-2 md:py-3" />
          </div>
          <div className="flex flex-col gap-3 pb-1 md:flex-row md:gap-8">
            <div className="flex flex-col gap-4 md:w-80">
              <Input
                labelText="Product Name"
                id="name"
                name="name"
                type="text"
                placeholder="Product name"
                value={productData.name}
                inputData={(data) => updateProductData({ name: data.value })}
              />
              <Input
                id="price"
                labelText="Price"
                name="price"
                type="number"
                placeholder="0"
                required={false}
                min={0}
                max={10000000}
                value={productData.price?.number || ""}
                inputData={(data) =>
                  updateProductData({
                    price: {
                      number: data.value,
                      currency: productData.price?.currency || "HUF",
                    },
                  })
                }
              >
                <p
                  className="border-border-strong rounded-r-lg border px-4 py-2
                    md:py-1.5"
                >
                  {productData.price?.currency || "HUF"}
                </p>
              </Input>
              <Textarea
                styles="p-2 md:max-h-32 md:min-h-32 max-h-20 min-h-20 text-sm"
                id="description"
                name="description"
                labelText="Description"
                required={false}
                placeholder="About this product..."
                value={productData.description}
                inputData={(data) =>
                  updateProductData({ description: data.value })
                }
              />
            </div>
            <div className="flex flex-col gap-4 md:w-96 md:justify-between">
              <div className="flex flex-col gap-2 md:gap-4">
                <div className="flex items-end justify-center gap-1">
                  <Input
                    id="current_amount"
                    labelText="Current Amount"
                    name="current_amount"
                    type="number"
                    placeholder="0"
                    min={0}
                    step={1}
                    value={productData.current_amount}
                    validate={(value, values) => {
                      if (value && !values.current_amount_unit) {
                        return "Select a unit";
                      }
                    }}
                    inputData={(data) =>
                      updateProductData({ current_amount: data.value })
                    }
                  >
                    <Select
                      name="current_amount_unit"
                      required={false}
                      options={unitOptions}
                      value={productData.current_amount_unit}
                      onSelect={(selected) => {
                        updateProductData({
                          current_amount_unit: selected.value,
                        });
                      }}
                      placeholder=""
                      styles="w-24! rounded-l-none"
                    />
                  </Input>
                </div>
                <div className="flex items-end justify-center gap-1">
                  <Input
                    id="max_amount"
                    labelText="Max Amount"
                    name="max_amount"
                    type="number"
                    placeholder="0"
                    min={0}
                    step={1}
                    value={productData.max_amount}
                    validate={validateMaxAmount}
                    inputData={(data) =>
                      updateProductData({ max_amount: data.value })
                    }
                  >
                    <Select
                      name="max_amount_unit"
                      required={false}
                      options={unitOptions}
                      value={productData.max_amount_unit}
                      onSelect={(selected) => {
                        updateProductData({ max_amount_unit: selected.value });
                      }}
                      placeholder=""
                      styles="w-24! rounded-l-none"
                    />
                  </Input>
                </div>
                {productData.services.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <span>Connected Services</span>
                    <div
                      className="mt-1 flex gap-2 overflow-x-auto scroll-smooth
                        rounded-lg pb-2 outline-none md:max-h-24 md:flex-wrap
                        md:overflow-y-auto dark:scheme-dark"
                    >
                      {productData.services.map((service) => (
                        <div
                          key={service.id}
                          className="bg-hover flex max-w-44 items-center gap-2
                            rounded-full px-3 py-1 text-sm md:max-w-36"
                        >
                          <span
                            className="size-3 shrink-0 rounded-full"
                            style={{ backgroundColor: service.color }}
                          ></span>
                          <span className="text-fg truncate">
                            {service.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="text-right">
                <Button
                  variant="primary"
                  type="submit"
                  name="add product"
                  styles="md:py-2 py-1 px-4"
                  buttonText="Submit"
                />
              </div>
            </div>
          </div>
        </Form>
      </ModalContent>
    </Modal>
  );
}

function validateMaxAmount(value, values) {
  const { current_amount, current_amount_unit, max_amount_unit } = values;

  if (!value) return;
  if (!max_amount_unit) return "Select a unit";
  if (!current_amount_unit) return;

  if (
    unitConversionMap[current_amount_unit].type !==
    unitConversionMap[max_amount_unit].type
  ) {
    return "Use the same kind of unit as the current amount";
  }

  if (
    current_amount &&
    convertToBaseUnit(current_amount, current_amount_unit) >
      convertToBaseUnit(value, max_amount_unit)
  ) {
    return "Max amount can't be less than the current amount";
  }
}
