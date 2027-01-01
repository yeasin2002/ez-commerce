import type { InferTypeOf } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  acquireLockStep,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  releaseLockStep,
} from "@medusajs/medusa/core-flows";
import { STEADFAST_MODULE } from "../modules/steadfast";
import Consignment from "../modules/steadfast/models/consignment";
import SteadfastModuleService from "../modules/steadfast/service";
import { BD_DISTRICTS } from "../utils/bd-districts";
import { normalizePhone } from "../utils/phone";

type ConsignmentRecord = InferTypeOf<typeof Consignment>;

export type SendToSteadfastInput = {
  order_id: string;
  sent_by: string;
  /** A parcel that Steadfast has already, when we never received its answer */
  existing?: { consignment_id: string; tracking_code: string };
};

type Parcel = Parameters<SteadfastModuleService["courier"]["createParcel"]>[0];

type Shipment = {
  /** The package that is ready to go. Without one, all remaining items are packed. */
  fulfillment_id: string | null;
  items: { id: string; quantity: number }[];
  /** An earlier try stopped after the order was marked as shipped */
  is_shipped: boolean;
};

/** The customer enters the tracking code there. Steadfast documents no link to a single parcel. */
const TRACKING_PAGE = "https://steadfast.com.bd/tracking";
type Prepared = { parcel: Parcel | null; shipment: Shipment };

const MAX_ADDRESS_LENGTH = 250;

const refuse = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

/** Checks everything that can be wrong before the courier hears about the order. */
const prepareParcelStep = createStep(
  "prepare-steadfast-parcel",
  async ({ order_id }: SendToSteadfastInput, { container }) => {
    const service = container.resolve<SteadfastModuleService>(STEADFAST_MODULE);
    if (!service.isEnabled) throw refuse("Steadfast is not set up.");

    const {
      data: [order],
    } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "status",
        "is_draft_order",
        "currency_code",
        "summary",
        "shipping_address.*",
        "items.id",
        "items.quantity",
        "items.detail.fulfilled_quantity",
        "fulfillments.id",
        "fulfillments.canceled_at",
        "fulfillments.shipped_at",
        "fulfillments.labels.tracking_number",
        "payment_collections.payments.provider_id",
        "payment_collections.payments.canceled_at",
        "payment_collections.payments.captures.id",
      ],
      filters: { id: order_id },
    });
    if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found");
    const [record] = await service.listConsignments({ order_id });

    const fulfillments = (order.fulfillments ?? []).filter(
      (fulfillment) => fulfillment && !fulfillment.canceled_at
    );
    const shipped = record?.tracking_code
      ? fulfillments.find((fulfillment) =>
          fulfillment!.labels?.some((label) => label?.tracking_number === record.tracking_code)
        )
      : undefined;
    if (record?.fulfillment_id || shipped) {
      const shipment: Shipment = {
        fulfillment_id: record.fulfillment_id ?? shipped!.id,
        items: [],
        is_shipped: true,
      };
      return new StepResponse<Prepared>({ parcel: null, shipment });
    }

    if (order.status === "canceled") throw refuse("This order is cancelled.");
    if (order.is_draft_order) throw refuse("This order is still a draft.");
    if (order.currency_code !== "bdt") throw refuse("Steadfast only collects payments in taka.");
    const isOnHold = (order.payment_collections ?? [])
      .flatMap((collection) => collection?.payments ?? [])
      .some(
        (payment) =>
          payment &&
          !payment.provider_id.startsWith("pp_system") &&
          !payment.canceled_at &&
          !payment.captures?.length
      );
    if (isOnHold) {
      throw refuse("The online payment is held for review. Check it and capture it before you send the order.");
    }

    const ready = fulfillments.filter((fulfillment) => !fulfillment!.shipped_at);
    const remaining = (order.items ?? []).flatMap((item) => {
      const quantity = Number(item!.quantity) - Number(item!.detail?.fulfilled_quantity ?? 0);
      return quantity > 0 ? [{ id: item!.id, quantity }] : [];
    });
    if (!ready.length && !remaining.length) throw refuse("All items of this order are already shipped.");
    if (ready.length > 1 || (ready.length && remaining.length)) {
      throw refuse(
        "Steadfast gets one parcel for the whole order, but only a part of it is packed, or it is packed in several packages. Cancel those packages first."
      );
    }

    const address = order.shipping_address;
    const recipient_name = `${address?.first_name ?? ""} ${address?.last_name ?? ""}`.trim();
    const recipient_phone = normalizePhone(address?.phone ?? "");
    const district = BD_DISTRICTS[address?.province?.toUpperCase() ?? ""];
    const recipient_address = [
      address?.address_1,
      address?.address_2,
      address?.city,
      district !== address?.city && district,
      address?.postal_code,
    ]
      .filter(Boolean)
      .join(", ");
    if (address?.country_code !== "bd") throw refuse("Steadfast only delivers in Bangladesh.");
    if (!recipient_name || !address.address_1) throw refuse("The name or address of the customer is missing.");
    if (!/^01\d{9}$/.test(recipient_phone)) {
      throw refuse("The phone number isn't a Bangladeshi mobile number with 11 digits. Correct it on the order first.");
    }
    if (recipient_name.length > 100 || recipient_address.length > MAX_ADDRESS_LENGTH) {
      throw refuse(
        `Steadfast accepts names up to 100 characters and addresses up to ${MAX_ADDRESS_LENGTH}. Shorten them on the order first.`
      );
    }

    // What the customer still owes: 0 when the order was paid online
    const unpaid = Number((order.summary as { pending_difference?: unknown }).pending_difference);
    const parcel = {
      // Part of the order's ID keeps it unique when the order numbers start again
      invoice: `${order.display_id}-${order.id.slice(-6)}`,
      recipient_name,
      recipient_phone,
      recipient_address,
      cod_amount: Math.max(0, Math.round(unpaid * 100) / 100),
    };
    const shipment: Shipment = {
      fulfillment_id: ready[0]?.id ?? null,
      items: remaining,
      is_shipped: false,
    };
    return new StepResponse<Prepared>({ parcel, shipment });
  }
);

/**
 * Steadfast can't undo a parcel, so this step has no compensation. When a later step fails, the
 * saved parcel is used by the next try.
 */
const bookParcelStep = createStep(
  "book-steadfast-parcel",
  async (
    {
      order_id,
      existing,
      parcel,
    }: Pick<SendToSteadfastInput, "order_id" | "existing"> & {
      parcel: Parcel | null;
    },
    { container }
  ) => {
    const service = container.resolve<SteadfastModuleService>(STEADFAST_MODULE);
    let [record] = await service.listConsignments({ order_id });
    if (!parcel || record?.consignment_id) return new StepResponse(record);

    const { invoice, cod_amount } = parcel;
    const isRetry = !!record;
    // Saved first, so we know about the try even if the answer never arrives
    record = record
      ? await service.updateConsignments({ id: record.id, cod_amount })
      : await service.createConsignments({ order_id, invoice, cod_amount });

    if (existing) {
      const [byInvoice, byId, byCode] = await Promise.all([
        service.courier.getStatus("invoice", invoice),
        service.courier.getStatus("cid", existing.consignment_id),
        service.courier.getStatus("trackingcode", existing.tracking_code),
      ]);
      if (!byInvoice || !byId || !byCode) {
        throw refuse(
          `Steadfast doesn't know this parcel. Look for invoice ${invoice} in the Steadfast panel and copy both numbers.`
        );
      }
      return new StepResponse(
        await service.updateConsignments({ id: record.id, ...existing, status: byId })
      );
    }

    if (isRetry && (await service.courier.getStatus("invoice", invoice))) {
      throw refuse(
        `Steadfast already has a parcel for invoice ${invoice}. Copy its consignment ID and tracking code from the Steadfast panel.`
      );
    }
    const booked = await service.courier.createParcel(parcel);
    return new StepResponse(await service.updateConsignments({ id: record.id, ...booked }));
  }
);

const saveFulfillmentStep = createStep(
  "save-steadfast-fulfillment",
  async (data: { id: string; fulfillment_id: string }, { container }) =>
    new StepResponse(
      await container.resolve<SteadfastModuleService>(STEADFAST_MODULE).updateConsignments(data)
    )
);

/** Books one parcel for the whole order and marks the order as shipped. Safe to run again. */
export const sendToSteadfastWorkflow = createWorkflow(
  "send-to-steadfast",
  function (input: SendToSteadfastInput) {
    // The order's own lock, so the customer can't cancel while the parcel is being booked
    acquireLockStep({ key: input.order_id, timeout: 60, ttl: 180 });

    const { parcel, shipment } = prepareParcelStep(input);
    const booked = bookParcelStep({
      order_id: input.order_id,
      existing: input.existing,
      parcel,
    });

    const packed = when(
      "order-is-not-packed",
      { shipment },
      ({ shipment }) => !shipment.is_shipped && !shipment.fulfillment_id
    ).then(() =>
      createOrderFulfillmentWorkflow.runAsStep({
        input: { order_id: input.order_id, items: shipment.items, created_by: input.sent_by },
      })
    );
    const fulfillment_id = transform(
      { shipment, packed },
      ({ shipment, packed }) => (shipment.fulfillment_id ?? packed?.id) as string
    );

    when({ shipment }, ({ shipment }) => !shipment.is_shipped).then(() => {
      createOrderShipmentWorkflow.runAsStep({
        input: transform({ input, booked, fulfillment_id }, ({ input, booked, fulfillment_id }) => ({
          order_id: input.order_id,
          fulfillment_id,
          created_by: input.sent_by,
          items: [],
          labels: [
            {
              tracking_number: booked.tracking_code!,
              tracking_url: TRACKING_PAGE,
              label_url: "",
            },
          ],
        })),
      });
    });

    const consignment = saveFulfillmentStep(
      transform({ booked, fulfillment_id }, ({ booked, fulfillment_id }) => ({
        id: booked.id,
        fulfillment_id,
      }))
    );
    releaseLockStep({ key: input.order_id });
    return new WorkflowResponse(consignment as unknown as ConsignmentRecord);
  }
);
