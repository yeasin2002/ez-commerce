import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types";
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  StatusBadge,
  Text,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormEvent, useState } from "react";
import { fetchAdmin } from "../lib/client";
import { formatTaka } from "../lib/online-payment";

type Consignment = {
  invoice: string;
  cod_amount: number;
  consignment_id: string | null;
  tracking_code: string | null;
  status: string | null;
  fulfillment_id: string | null;
};

type ExistingParcel = { consignment_id: string; tracking_code: string };

const getStatusColor = (status: string | null) => {
  if (status?.startsWith("delivered")) return "green";
  if (status?.startsWith("cancelled")) return "red";
  return "orange";
};

const OrderSteadfast = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const queryClient = useQueryClient();
  const prompt = usePrompt();
  const [showForm, setShowForm] = useState(false);
  const url = `/admin/orders/${order.id}/courier`;

  const { data, isError, refetch } = useQuery({
    queryKey: ["steadfast", order.id],
    queryFn: () =>
      fetchAdmin<{ is_enabled: boolean; consignment: Consignment | null }>(url),
  });

  const send = useMutation({
    mutationFn: (existing?: ExistingParcel) =>
      fetchAdmin(url, { method: "POST", body: JSON.stringify({ existing }) }),
    onSuccess: () => {
      setShowForm(false);
      toast.success("The order is at Steadfast and marked as shipped");
    },
    onError: (error) => toast.error(error.message),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["steadfast", order.id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
      ]),
  });

  const refresh = useMutation({
    mutationFn: () => fetchAdmin(`${url}/refresh`, { method: "POST" }),
    onSuccess: () => toast.success("Status updated"),
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["steadfast", order.id] }),
  });

  if (isError) {
    return (
      <Container className="flex items-center justify-between gap-4" role="alert">
        <Text size="small">Failed to load the Steadfast parcel.</Text>
        <Button size="small" variant="secondary" onClick={() => refetch()}>
          Retry
        </Button>
      </Container>
    );
  }

  const parcel = data?.consignment;
  const isBooked = !!parcel?.consignment_id;
  // Without a parcel there is nothing to show for these orders
  const canSend = order.status !== "canceled" && order.currency_code === "bdt";
  if (!data?.is_enabled || (!isBooked && !canSend)) return null;

  const handleSend = async () => {
    const confirmed = await prompt({
      title: "Send this order to Steadfast?",
      description:
        "Steadfast gets the name, phone number and address of the customer and the amount to collect. The order is marked as shipped. You can only cancel the parcel in the Steadfast panel.",
      confirmText: "Send",
      variant: "confirmation",
    });
    if (confirmed) send.mutate(undefined);
  };

  const handleExisting = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    send.mutate({
      consignment_id: String(form.get("consignment_id")),
      tracking_code: String(form.get("tracking_code")),
    });
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <Heading level="h2">Steadfast</Heading>
        {isBooked && (
          <StatusBadge color={getStatusColor(parcel.status)}>
            {(parcel.status ?? "unknown").replace(/_/g, " ")}
          </StatusBadge>
        )}
      </div>

      {isBooked && (
        <div className="space-y-1 px-6 py-4 text-ui-fg-subtle">
          <Text size="small">Tracking code: {parcel.tracking_code}</Text>
          <Text size="small">Consignment ID: {parcel.consignment_id}</Text>
          <Text size="small">To collect: {formatTaka(parcel.cod_amount)}</Text>
        </div>
      )}

      {isBooked && parcel.fulfillment_id ? (
        <div className="px-6 py-4">
          <Button
            size="small"
            variant="secondary"
            isLoading={refresh.isPending}
            onClick={() => refresh.mutate()}
          >
            Update status
          </Button>
        </div>
      ) : (
        <div className="space-y-4 px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isBooked
              ? "Steadfast has the parcel, but the order isn't marked as shipped yet."
              : parcel
                ? `The last try didn't finish. Look for invoice ${parcel.invoice} in the Steadfast panel. If the parcel is there, enter its numbers.`
                : "Books one parcel for the whole order and marks it as shipped."}
          </Text>
          <div className="flex flex-wrap gap-2">
            <Button size="small" isLoading={send.isPending} onClick={handleSend}>
              {isBooked ? "Mark as shipped" : "Send to Steadfast"}
            </Button>
            {parcel && !isBooked && (
              <Button
                size="small"
                variant="secondary"
                aria-expanded={showForm}
                onClick={() => setShowForm(!showForm)}
              >
                Enter existing parcel
              </Button>
            )}
          </div>
          {showForm && !isBooked && (
            <form onSubmit={handleExisting} className="space-y-3">
              <div className="space-y-1">
                <Label size="small" htmlFor="steadfast-consignment-id">
                  Consignment ID
                </Label>
                <Input
                  id="steadfast-consignment-id"
                  name="consignment_id"
                  inputMode="numeric"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label size="small" htmlFor="steadfast-tracking-code">
                  Tracking code
                </Label>
                <Input id="steadfast-tracking-code" name="tracking_code" required />
              </div>
              <Button size="small" type="submit" isLoading={send.isPending}>
                Save parcel
              </Button>
            </form>
          )}
        </div>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "order.details.side.before" });

export default OrderSteadfast;
